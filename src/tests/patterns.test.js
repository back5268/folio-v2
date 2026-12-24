import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { readCatalog } from '../database/catalog'
import { db, seed, editEntry } from '../database/db'
import { backup, restore, inspectBackup } from '../database/backup'
import { beginCombined, createSession, rate, switchCombined, writeSession } from '../database/study'
import { defaults } from '../stores/useFolio'
import { activities, applicationTask } from '../services/application'
import { readContent } from '../services/content'
import { matchesQuery } from '../services/library'
import { grade, normalize } from '../services/practice'
import { blankPrompt } from '../services/combined'

const catalog = await readCatalog()
const { byId, words, topics, lessons } = catalog
const patterns = words.filter((w) => w.contentType === 'pattern')
const raw = (prefix, suffix) =>
  Object.fromEntries(['A1', 'A2'].map((l) => [l, readFileSync(prefix + l + suffix, 'utf8')]))
const previousGrammar = Object.fromEntries(
  Object.entries(raw('Folio_Grammar_', '.json')).map(([level, source]) => [
    level,
    JSON.parse(source, (key, value) => (key === 'extension' ? undefined : value)),
  ]),
)
const previous = readContent(raw('Oxford_', '.tsv'), previousGrammar, raw('Folio_Phrases_', '.tsv'))

test('six groups per level, 300 bilingual examples and reciprocal links without duplicate items', () => {
  expect(patterns).toHaveLength(150)
  expect(topics.filter((t) => t.contentType === 'pattern').map((t) => t.count)).toEqual([
    12, 10, 12, 9, 12, 10, 18, 14, 17, 12, 14, 10,
  ])
  const original = new Set(previous.words.map((w) => normalize(w.en)))
  expect(new Set(patterns.flatMap((w) => w.examples.map(([en]) => normalize(en)))).size).toBe(300)
  for (const w of patterns) {
    expect(original.has(normalize(w.en))).toBe(false)
    expect(w.examples).toHaveLength(2)
    expect(w.relatedItemIds.length).toBeGreaterThan(0)
    expect(w.id).toMatch(/^(A1|A2):pattern:[a-z-]+$/)
  }
  for (const w of words) {
    const ids = w.relatedItemIds ?? []
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(byId[id].relatedItemIds).toContain(w.id)
  }
  expect(byId['A1:prepare'].relatedItemIds).toEqual([
    'A1:pattern:prepare-object',
    'A2:pattern:prepare-event',
    'A2:pattern:prepare-action',
  ])
  expect(byId['A1:advice'].relatedItemIds).toContain('A2:phrase:a piece of advice')
  expect(byId['A2:communicate'].relatedItemIds).toContain('A2:pattern:communication-skills')
  expect(byId['A2:instead of'].formula).toContain('V-ing')
  expect(matchesQuery(byId['A2:pattern:prepare-action'], 'prepare+to+verb')).toBe(true)
  expect(matchesQuery(byId['A1:prepare'], 'preparation')).toBe(true)
  expect(matchesQuery(byId['A2:pattern:prepare-event'], 'prepare+for+noun')).toBe(true)
  expect(byId['A2:pattern:prepare-event'].relatedItemIds).toContain('A2:pattern:prepare-action')
})
test('all five application tasks have matching answers, hints, tokens and explanations', () => {
  for (const w of patterns) {
    const { choice, gap, fix, order, translation } = Object.fromEntries(
      Object.keys(activities).map((type) => [type, applicationTask(w, type)]),
    )
    expect(gap.prompt).toBe(blankPrompt(w))
    expect(gap.prompt.replace('_____', gap.answer)).toBe(w.example)
    expect(new Set(choice.options).size).toBe(3)
    expect(choice.options.filter((v) => grade(choice, v))).toEqual([gap.answer])
    expect(grade(fix, fix.prompt)).toBe(false)
    expect(grade(gap, w.practice.error)).toBe(false)
    expect(grade(fix, w.example)).toBe(true)
    expect(grade(gap, gap.answer)).toBe(true)
    for (const alt of w.practice.alternatives) {
      expect(grade(gap, alt)).toBe(true)
      expect(grade(fix, gap.prompt.replace('_____', alt))).toBe(true)
    }
    const parts = order.prompt.split(' / ')
    expect(parts.join(' ')).not.toBe(order.answer)
    expect(parts.sort()).toEqual(order.answer.split(' ').sort())
    expect(grade(order, w.examples[1][0])).toBe(true)
    expect([translation.answer, translation.prompt]).toEqual(w.examples[1])
    expect([choice, gap, fix, order, translation].every((q) => q.explanation === w.usage)).toBe(
      true,
    )
  }
  expect(
    grade(
      applicationTask(byId['A2:pattern:help-action'], 'fix'),
      'Can you help me to carry this box?',
    ),
  ).toBe(true)
})
test('lesson extensions keep all previous exercises and add optional checks', () => {
  expect(lessons.filter((l) => l.extension).map((l) => l.id)).toEqual(
    ['a1-04', 'a1-08', 'a1-10', 'a1-13', 'a1-14', 'a2-04', 'a2-13', 'a2-14'].map(
      (id) => 'folio-vn-' + id,
    ),
  )
  expect(lessons.flatMap((l) => l.extension?.checks ?? [])).toHaveLength(25)
  expect(lessons).toMatchObject(previous.lessons)
})
test('upgrade from the 2,303-item catalog keeps personal data and accepts old and new backups', async () => {
  await seed(previous)
  expect(await db.words.count()).toBe(2303)
  expect(await db.meta.count()).toBe(6)
  const old = previous.words.find((w) => w.id === 'A1:phrase:need to')
  const session = createSession(old.topicId, 'flashcards', [old], previous)
  await rate({ ...session, lastRated: old.id, ratings: { [old.id]: 3 } }, old.id, 3)
  await editEntry(old.id, { saved: true, note: 'Cần làm gì?' })
  await db.settings.put({
    id: 'preferences',
    value: { ...defaults, libraryType: 'phrase', speechVolume: 42 },
  })
  const dump = async () => JSON.parse(JSON.stringify(await backup()))
  const before = await dump()
  await seed(catalog)
  expect(await seed(catalog)).toBe(false)
  expect(await db.meta.count()).toBe(8)
  expect(await db.words.count()).toBe(2453)
  expect(await db.words.bulkGet(previous.words.map((w) => w.id))).toMatchObject(previous.words)
  expect((await dump()).tables).toEqual(before.tables)
  await restore(before)
  expect((await dump()).tables).toEqual(before.tables)
  const planned = beginCombined(catalog, patterns, {
    topicIds: topics.filter((t) => t.contentType === 'pattern').map((t) => t.id),
    filter: 'all',
    order: 'balanced',
    mode: 'usage',
    size: 10,
  })
  const pending = { ...planned, activity: 'translation', pending: 'Another way to say it.' }
  await writeSession(switchCombined(catalog, pending, 'flashcards'))
  await db.settings.put({ id: 'preferences', value: { ...defaults, libraryType: 'pattern' } })
  const lesson = lessons[12],
    q = lesson.extension.checks[0]
  await db.grammar.put({
    id: lesson.id,
    step: 1,
    seen: [0],
    completed: false,
    practice: [],
    test: [],
    history: [],
    wrong: [],
    checks: { [q.id]: q.answer },
  })
  const after = await dump()
  await restore(after)
  expect((await dump()).tables).toEqual(after.tables)
  expect(switchCombined(catalog, await db.sessions.get(planned.id), 'usage')).toMatchObject({
    pending: pending.pending,
    activity: 'translation',
    run: planned.run,
  })
  const parked = after.tables.sessions.find((s) => s.plan).views.usage
  parked.activity = 'choice'
  await expect(inspectBackup(after)).rejects.toThrow(/Tệp không hợp lệ/)
  parked.activity = 'translation'
  after.tables.grammar[0].checks[q.id] = 'invalid'
  await expect(inspectBackup(after)).rejects.toThrow(/Tệp không hợp lệ/)
})
