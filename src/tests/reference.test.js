import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import reference from '../../Folio_Grammar_Reference.json'
import {
  filterVerbs,
  indexReference,
  lookup,
  oldTarget,
  resolveAnchor,
} from '../services/reference'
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

const topics = groups.flatMap((g) => g.sections).filter((s) => s.number)
test('the handbook has stable IDs, a full sequence, and no exercises or progress', () => {
  const ids = topics.map((s) => s.id)
  expect(ids).toEqual(reference.groups.flatMap((g) => g.sections.map((s) => s.id)))
  expect(new Set(ids).size).toBe(ids.length)
  for (const { level, id } of oldLessons) expect(ids).toContain(oldTarget(level, id))
  expect(groups.find((g) => g.rows).rows).toHaveLength(60)
  expect(groups.find((g) => g.caption).sections.flatMap((s) => s.blocks)).toHaveLength(20)
  expect(JSON.stringify(reference)).not.toMatch(/"(questions|final|progress|level)":/)
  expect(Object.keys(reference.symbols)).toEqual([
    'S',
    'V',
    'O',
    'N',
    'Adj',
    'Adv',
    'V1',
    'V2',
    'V3',
    'V-ing',
  ])
})

test('each bilingual title and display number resolves to its own complete topic', () => {
  for (const [i, { id, title, english, number, blocks }] of topics.entries()) {
    expect(number).toBe(i + 1)
    expect(title.startsWith(number + '. ')).toBe(true)
    expect(english).toBeTruthy()
    expect(blocks.length).toBeGreaterThan(0)
    for (const query of [String(number), title, title.split('. ')[1], english]) {
      expect(lookup(groups, query)[0], query).toMatchObject({ id, title })
    }
  }
  const reordered = structuredClone(reference)
  reordered.groups.reverse()
  const next = indexReference(reordered)
  expect(lookup(next, 'present perfect')[0].id).toBe('topic-19')
  expect(lookup(next, '1')[0].id).toBe(reordered.groups[0].sections[0].id)
})

test('tenses have distinct affirmative, negative and interrogative rows', () => {
  for (const topic of groups.find((g) => g.id === 'group-4').sections) {
    expect(topic.blocks[0].type).toBe('forms')
    expect(topic.blocks[0].rows.map((r) => r.cells[0])).toEqual([
      'Khẳng định',
      'Phủ định',
      'Nghi vấn',
    ])
  }
})

test('exact titles and whole phrases come before partial matches', () => {
  for (const [q, id] of [
    ['đại từ bất định', 'topic-indefinite-pronouns'],
    ['dai tu bat dinh', 'topic-indefinite-pronouns'],
    ['Indefinite pronouns', 'topic-indefinite-pronouns'],
    ['something new', 'something-new'],
    ['have got', 'topic-have-got'],
    ['present perfect', 'topic-19'],
    ['prepare for', 'topic-30-0-1'],
    ['be', 'verb-be'],
    ['S+have / has+V3', 'topic-19-0'],
  ]) {
    expect(lookup(groups, q)[0].id, q).toBe(id)
  }
  expect(resolveAnchor('group-4-section-1-4')).toBe('topic-15-1')
})

test('existing examples remain searchable under their stable IDs', () => {
  for (const [query, n] of [
    ['lịch trình', 13],
    ['run → running', 14],
    ['lịch hẹn hoặc kế hoạch', 14],
    ['đã kết thúc', 15],
    ['hai việc cùng diễn ra', 16],
    ['lời hứa', 17],
    ['dự định từ trước', 18],
    ['how long does it take + người', 29],
    ['prepare for', 30],
    ['experience with', 31],
    ['need / want', 32],
  ])
    expect(
      lookup(groups, query).map((r) => r.title),
      query,
    ).toContain(topics.find((s) => s.id === 'topic-' + n).title)
})

test('lookup finds titles, aliases, formulas, table rows and notes across the handbook', () => {
  for (const [query, id] of [
    ['present perfect', 'topic-19'],
    ['hien tai hoan thanh', 'topic-19'],
    ['Hiện tại hoàn thành', 'topic-19'],
    ['S + HAVE / HAS+V3', 'topic-19-0'],
    ['have been', 'topic-19-3'],
    ['might be', 'topic-20-1'],
    ['enough', 'topic-23'],
    ['prepare for', 'topic-30-0-1'],
    ["didn't", 'topic-15-0-1'],
    ['phu am + y', 'simple-s-2'],
    ['irregular verbs', 'group-13'],
    ['thuc day', 'verb-wake'],
    ['chủ ngữ', 'group-1'],
    ['Sau do/does/did', 'group-14-section-1-1'],
  ])
    expect(
      lookup(groups, query).map((r) => r.id),
      query,
    ).toContain(id)
  expect(lookup(groups, '  ')).toEqual([])
  expect(lookup(groups, 'abcxyznothing')).toEqual([])
})

test('each irregular verb can be found from every cell', () => {
  const { rows } = groups.find((g) => g.rows)
  for (const row of rows) {
    for (const cell of row.cells) {
      expect(filterVerbs(rows, cell)).toContain(row)
      expect(lookup(groups, cell).map((r) => r.id)).toContain(row.id)
    }
  }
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
