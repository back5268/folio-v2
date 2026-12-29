import { test, expect } from 'vitest'
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { dayOf, split, initial, totals } from '../features/dashboard/time'
import { command, elapsed, portions } from '../features/dashboard/focus'
import { listeningDB as db } from '../database/listening'
test('opening a populated v2 database adds Focus without rewriting recordings or old study history', async () => {
  const old = new Dexie('folio-listening')
  old.version(2).stores({
    study: 'id,day,startedAt',
    manual: 'id,day',
    events: 'id,day',
    partial: 'lessonId',
    speaking: 'id,at,sessionId,item',
    recordings: 'id,item',
    comprehension: 'id,lessonId',
    lessons: 'id',
    audio: '[lessonId+name],lessonId',
    progress: 'lessonId',
    history: '++key,lessonId',
    settings: 'id',
    marks: 'lessonId',
  })
  const legacy = {
    study: { id: 'legacy', day: '2026-12-28', startedAt: 1, endedAt: 5 },
    speaking: { id: 'a', transcript: 'Hello!' },
    partial: { lessonId: 'a:normal', cursor: 's2' },
    comprehension: { id: 'b', answers: { a: 'no' } },
  }
  for (const [name, row] of Object.entries(legacy)) await old.table(name).put(row)
  await old.recordings.put({ id: 'a', blob: new Blob(['audio']) })
  old.close()
  expect(await db.focus.count()).toBe(0)
  for (const [name, row] of Object.entries(legacy))
    expect(await db.table(name).toArray()).toEqual([row])
  expect(await (await db.recordings.get('a')).blob.text()).toBe('audio')
})
test('Focus runs across midnight, excludes pauses and rejects concurrent actions', async () => {
  const t = Date.parse('2026-12-28T16:59:00Z')
  const drafts = await Promise.all([command('start', null, {}, t), command('start', null, {}, t)])
  expect(drafts.filter(Boolean)).toHaveLength(1)
  const draft = drafts.find(Boolean)
  const paused = await command('pause', draft, {}, t + 30000)
  expect(elapsed(paused, t + 90000)).toBe(30000)
  const active = await command('resume', paused, {}, t + 90000)
  expect(await command('cancel', paused)).toBeNull()
  expect(elapsed(active, t + 150000)).toBe(90000)
  const row = await command('pause', active, {}, t + 150000)
  const save = () => command('save', row, { module: 'reading', duration: elapsed(row) })
  expect((await Promise.all([save(), save()])).filter(Boolean)).toHaveLength(1)
  const [entry] = await db.focus.toArray()
  expect(await db.focus.get('current')).toBeUndefined()
  expect(portions(entry).map((p) => [p.day, p.duration])).toEqual([
    ['2026-12-28', 30000],
    ['2026-12-29', 60000],
  ])
  expect(portions({ ...entry, duration: 40000 }).map((p) => p.duration)).toEqual([30000, 10000])
  expect(
    portions({ ...entry, spans: [[t, t + 120000]], duration: 120000 }).map((p) => p.duration),
  ).toEqual([60000, 60000])
})
test('a minute either side of midnight in Vietnam', () => {
  const startedAt = Date.parse('2026-12-28T16:59:00Z')
  expect(dayOf(startedAt)).toBe('2026-12-28')
  const parts = split({ id: 'x', startedAt, endedAt: startedAt + 120000 })
  expect(parts.map((p) => [p.day, p.endedAt - p.startedAt])).toEqual([
    ['2026-12-28', 60000],
    ['2026-12-29', 60000],
  ])
})
test('overlapping windows, passive audio, module changes and goals', () => {
  const rows = [
    { startedAt: 0, endedAt: 10, module: 'grammar' },
    { startedAt: 5, endedAt: 20, module: 'speaking' },
    { startedAt: 3, endedAt: 23, passive: true },
  ]
  expect(totals(rows)).toMatchObject({
    total: 20,
    passive: 20,
    skills: { grammar: 5, speaking: 15 },
  })
  expect(totals(rows, [], { ...initial, include: true, goals: [] })).toMatchObject({
    total: 23,
    active: 20,
  })
})
