import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import reference from '../../Folio_Grammar_Reference.json'
import { indexReference, lookup, oldTarget } from '../services/reference'
import { oldLessons, oldPatterns } from '../services/legacy'
import { readCatalog } from '../database/catalog'
import { db, seed, editEntry } from '../database/db'
import { backup, restore, inspectBackup } from '../database/backup'
import { activeSession, createSession, rate, writeSession, switchCombined } from '../database/study'
import { defaults } from '../stores/useFolio'
import { activeTopicIds } from '../services/library'
const groups = indexReference(reference)
const catalog = readCatalog()
const dump = async () => JSON.parse(JSON.stringify(await backup()))
const first = catalog.words[0]
const phrase = catalog.byId['A1:phrase:good morning']
const retired = oldPatterns.find((w) => w.id === 'A2:pattern:prepare-event')
const legacyTopics = [{ id: retired.topicId, level: retired.level, contentType: 'pattern' }]
const testCatalog = {
  ...catalog,
  byId: { ...catalog.byId, [retired.id]: retired },
  topics: [...catalog.topics, ...legacyTopics],
  words: [...catalog.words, retired],
}

test('the handbook has the full numbered sequence, without exercises or progress', () => {
  expect(groups.map((g) => g.number)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1))
  expect(groups.map((g) => g.topics.length)).toEqual([
    5, 8, 5, 4, 7, 5, 4, 5, 7, 6, 10, 8, 6, 12, 4,
  ])
  const topics = groups.flatMap((g) => g.topics)
  expect(new Set(topics.map((t) => t.id)).size).toBe(96)
  expect(topics.filter((t) => t.example)).toHaveLength(80)
  expect(topics.filter((t) => t.usage)).toHaveLength(82)
  expect(topics.every((t) => t.title && t.formula && !t.questions && !t.final)).toBe(true)
  for (const { level, id } of oldLessons) {
    const visible = lookup(groups, level, '').flatMap((g) => g.topics.map((t) => t.id))
    expect(visible).toContain(oldTarget(level, id))
  }
})
test('lookup respects level, accent folding and formula spacing', () => {
  const find = (l, q) => lookup(groups, l, q).flatMap((g) => g.topics.map((t) => t.title))
  expect(find('A1', 'some/any')).toContain('Some / any')
  expect(find('A2', 'verb + N')).toContain('Verb + N')
  expect(find('A1', 'VErb + N')).not.toContain('Verb + N')
  expect(find('A2', 'S + HAVE/HAS+V3')).toContain('Present Perfect')
  expect(find('A1', 'trang tu tan suat')).toContain('Trạng từ tần suất')
  expect(find('A1', 'gone')).toContain('go, come, get')
})
test('every retired ID is known to backups, never added as an active item', () => {
  const old = Object.fromEntries(oldLessons.map((l) => [l.id, l]))
  const inactive = Object.fromEntries(oldPatterns.map((w) => [w.id, w]))
  for (const level of ['A1', 'A2']) {
    const { lessons } = JSON.parse(readFileSync('Folio_Grammar_' + level + '.json', 'utf8'))
    for (const l of lessons) {
      expect(old[l.id].title).toBe(l.title)
      expect(old[l.id].questions).toEqual([...l.questions, ...l.final].map((q) => q.id))
      for (const q of l.extension?.checks ?? []) expect(old[l.id].checks[q.id]).toEqual(q.options)
    }
    const lines = readFileSync('Folio_Patterns_' + level + '.tsv', 'utf8')
      .trim()
      .split(/\r?\n/)
      .slice(1)
    for (const line of lines) {
      const [slug, group, title, meaning] = line.split('\t')
      const id = level + ':pattern:' + slug
      expect(inactive[id]).toMatchObject({
        title,
        meaning,
        topicId: level.toLowerCase() + '-pattern-0' + group,
      })
      expect(catalog.byId[id]).toBeUndefined()
    }
  }
  expect(oldPatterns).toHaveLength(150)
  expect(
    catalog.words.every(
      (w) => !w.practice && (!w.relatedItemIds || w.relatedItemIds.every((id) => catalog.byId[id])),
    ),
  ).toBe(true)
})

test('mixed sessions project the cursor, questions, ratings, queued work and parked views without editing stored records', () => {
  const batch = [first, retired, phrase]
  const mixed = {
    ...createSession('combined', 'flashcards', batch, testCatalog),
    id: 'combined/study-all-all',
    index: 2,
    ratings: { [retired.id]: 2, [first.id]: 3 },
    lastRated: retired.id,
    plan: {
      topicIds: batch.map((w) => w.topicId),
      remaining: [oldPatterns[0].id, catalog.words[1].id],
    },
    views: {},
  }
  const session = switchCombined(testCatalog, mixed, 'writing')
  session.answers = [
    { wordId: first.id, value: first.en, correct: true },
    { wordId: retired.id, value: '', correct: false },
  ]
  session.index = 2
  const initial = structuredClone(session)
  const visible = activeSession(session, catalog)
  expect(session).toEqual(initial)
  expect(visible.ids).toEqual([first.id, phrase.id])
  expect(visible.questions.map((q) => q.wordId)).toEqual(visible.ids)
  expect(visible.index).toBe(1)
  expect(visible.answers).toHaveLength(1)
  expect(visible.plan.remaining).toEqual([catalog.words[1].id])
  expect(activeTopicIds(visible.plan)).toEqual([first.topicId, phrase.topicId])
  expect(visible.views.flashcards.ratings).toEqual({ [first.id]: 3 })
  expect(visible.views.flashcards.lastRated).toBeUndefined()
  expect(activeSession(visible, catalog)).toBe(visible)
  const matches = {
    ...mixed,
    mode: 'matching',
    index: 1,
    matches: [retired, first, phrase].map((w) => ({ ids: [w.id], right: [w.id] })),
  }
  expect(activeSession(matches, catalog).matches).toEqual(matches.matches.slice(1))
  expect(activeSession(matches, catalog).index).toBe(0)
  const alone = createSession(retired.topicId, 'flashcards', [retired], testCatalog)
  expect(activeSession(alone, catalog)).toBeNull()
  const next = activeSession({ ...mixed, ids: alone.ids, original: alone.ids }, catalog)
  expect(next.ids).toEqual([catalog.words[1].id])
})
test('pre-upgrade backup restores on a new device, retired caches can stay on an upgraded one', async () => {
  await seed(catalog)
  const exercise = {
    ...createSession(retired.topicId, 'writing', [retired], testCatalog),
    mode: 'usage',
    id: retired.topicId + '/usage',
    pending: 'My translation',
    activity: 'translation',
  }
  await writeSession(exercise)
  await rate(createSession(retired.topicId, 'flashcards', [retired], testCatalog), retired.id, 3)
  await editEntry(retired.id, { saved: true, note: 'Cũ' })
  await editEntry(first.id, { saved: true, note: 'Còn học' })
  const lesson = oldLessons.find((l) => l.id === 'folio-vn-a1-13')
  const [check, choices] = Object.entries(lesson.checks)[0]
  await db.grammar.put({
    id: lesson.id,
    checks: { [check]: choices[0] },
    step: 1,
    seen: [0, 1],
    practice: [],
    test: [],
    history: [],
    completed: false,
    wrong: [],
  })
  await db.settings.put({ id: 'preferences', value: { ...defaults, libraryType: 'pattern' } })
  const before = await dump()
  await restore(before)
  expect((await dump()).tables).toEqual(before.tables)
  await db.words.bulkAdd(oldPatterns)
  await db.topics.bulkAdd(legacyTopics)
  await db.lessons.bulkAdd(oldLessons)
  await seed(catalog)
  expect(await seed(catalog)).toBe(false)
  expect(await db.words.count()).toBe(2453)
  expect(await db.lessons.count()).toBe(32)
  expect((await dump()).tables).toEqual(before.tables)
  await restore(before)
  expect((await dump()).tables).toEqual(before.tables)
  const bad = structuredClone(before)
  bad.tables.grammar[0].checks[check] = 'unknown'
  await expect(inspectBackup(bad)).rejects.toThrow()
  bad.tables.grammar = before.tables.grammar
  bad.tables.entries[0].id = 'A1:pattern:unknown'
  await expect(inspectBackup(bad)).rejects.toThrow()
})
