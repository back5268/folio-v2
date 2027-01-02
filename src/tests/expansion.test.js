import 'fake-indexeddb/auto'
import { expect, test, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { readCatalog, loadCatalog } from '../database/catalog'
import { db, editEntry, seed } from '../database/db'
import {
  answer,
  rate,
  createSession,
  beginCombined,
  writeSession,
  switchCombined,
  nextCombined,
} from '../database/study'
import { backup, restore } from '../database/backup'
import { defaults } from '../stores/useFolio'
import {
  checkWord,
  distinct,
  makeQuestions,
  makeMatches,
  phraseDiff,
  writingMeaning,
  stats,
  normalize,
} from '../services/practice'
import { blankPrompt, planWords } from '../services/combined'
import { scopeOf, sessionFits, matchesQuery } from '../services/library'

const catalog = readCatalog()
const legacyLessons = ['A1', 'A2'].flatMap(
  (level) => JSON.parse(readFileSync('Folio_Grammar_' + level + '.json', 'utf8')).lessons,
)
const { words, topics, byId } = catalog
const phrase = byId['A2:phrase:take care of']
const decks = [
  ['Oxford_A1', 'oxford-a1', 'word', 900, 16],
  ['Oxford_A2', 'oxford-a2', 'word', 867, 16],
  ['Folio_Phrases_A1', 'phrases-a1', 'phrase', 250, 12],
  ['Folio_Phrases_A2', 'phrases-a2', 'phrase', 286, 11],
]

test.each(decks)(
  '%s matches every original field and row in order',
  (file, source, type, count, n) => {
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(file + '.tsv'))
    const [header, ...lines] = raw.trimEnd().split(/\r?\n/)
    const keys = header.split('\t')
    const items = words.filter((w) => w.sourceDataset === source)
    expect(items).toHaveLength(count)
    expect(
      items.every((w) => w.contentType === type && w.en === w.word && w.level === file.slice(-2)),
    ).toBe(true)
    expect(items.map((w) => keys.map((key) => w[key]).join('\t'))).toEqual(lines)
    const groups = topics.filter((t) => t.sourceDataset === source)
    expect(groups).toHaveLength(n)
    for (const t of groups) expect(items.filter((w) => w.topicId === t.id)).toHaveLength(t.count)
  },
)

test('both IPA readings cover the active catalog and follow the sense of each entry', () => {
  const ipa = JSON.parse(readFileSync('src/content/ipa.json', 'utf8'))
  expect(Object.keys(ipa).sort()).toEqual(Object.keys(byId).sort())
  expect(words.every((w) => w.ipa.us && w.ipa.uk)).toBe(true)
  expect(byId['A1:use'].ipa.us).toBe('/juːz/')
  expect(byId['A2:use'].ipa.us).toBe('/juːs/')
  expect(byId['A1:close'].ipa.uk).toBe('/kləʊz/')
  expect(byId['A2:close'].ipa.uk).toBe('/kləʊs/')
  expect(byId['A1:present'].ipa.us).toBe('/ˈprezənt/')
  expect(byId['A2:present'].ipa.us).toBe('/prɪˈzent/')
  expect(byId['A2:phrase:a piece of furniture'].ipa.uk).toBe('/ə piːs əv ˈfɜːnɪtʃə/')
})

test('source identity preserves English homographs and multiword Oxford keys', () => {
  expect(Object.keys(byId)).toHaveLength(2303)
  expect(new Set(topics.map((t) => t.id)).size).toBe(55)
  const repeated = words.filter((w) => w.level === 'A2' && byId['A1:' + normalize(w.en)])
  expect(repeated).toHaveLength(74)
  for (const w of repeated) expect(w.part).not.toBe(byId['A1:' + normalize(w.en)].part)
  expect(byId['A1:book'].meaning).toBe('sách')
  expect(byId['A2:book'].meaning).toBe('đặt trước; đặt chỗ')
  for (const en of ['because of', 'have to', 'next to', 'no one', 'ice cream'])
    expect(byId['A1:' + en].contentType).toBe('word')
  expect(byId['A2:according to'].contentType).toBe('word')
  expect(phrase).toMatchObject({ contentType: 'phrase', level: 'A2', meaning: 'chăm sóc' })
  for (const query of ['take', 'care of', 'cham soc', 'thien nhien'])
    expect(matchesQuery(phrase, query)).toBe(true)
})

test('writing feedback looks up exact words and phrases across both levels', () => {
  expect(writingMeaning(words, ' BoRRoW ')).toBe('mượn; vay')
  expect(writingMeaning(words, 'good   MORNING')).toBe('chào buổi sáng')
  expect(writingMeaning(words, ' TAKE\t care   OF ')).toBe('chăm sóc')
  expect(writingMeaning(words, 'ice  cream')).toBe(byId['A1:ice cream'].meaning)
  expect(writingMeaning(words, 'a')).toBe(byId['A1:a'].meaning)
  for (const miss of ['', 'borro', 'borrow!', 'bórrow', 'take cares of', 'care of take'])
    expect(writingMeaning(words, miss)).toBe('')
})

test('writing feedback combines senses once across parts of speech', () => {
  expect(writingMeaning(words, 'BOOK')).toBe('sách; đặt trước; đặt chỗ')
  expect(writingMeaning(words, 'all')).toBe('tất cả; hoàn toàn')
  expect(writingMeaning(words, 'better')).toBe('tốt hơn')
})

test('strict phrase spelling, word order and differences', () => {
  expect(checkWord(phrase, ' TAKE    care OF. ', words)).toBe(true)
  expect(checkWord(byId["A2:phrase:how's it going?"], 'How’s it GOING!', words)).toBe(true)
  for (const attempt of [
    'look after',
    'take cares of',
    'take care',
    'take of care',
    'take care on',
    'take the care of',
  ])
    expect(checkWord(phrase, attempt, words)).toBe(false)
  expect(phraseDiff('take care of', 'take of')).toEqual([
    ['take', 'care', 'of'],
    ['take', '', 'of'],
  ])
  const target = words.find((w) => w.contentType === 'phrase' && / a /.test(w.en))
  expect(checkWord(target, target.en.replace(' a ', ' '), words)).toBe(false)
})

test('both quiz directions use four distinct options from the same deck, even for a tiny mixed round', () => {
  const quiz = makeQuestions(
    [phrase, byId['A1:a'], ...words],
    'quiz',
    [phrase, byId['A1:a']],
    words,
  )
  expect(quiz.slice(0, 2).map((q) => q.type)).toEqual(['meaning', 'english'])
  expect(
    quiz.every((q) => {
      const options = q.options.map((id) => byId[id])
      return (
        options.length === 4 &&
        q.options.includes(q.wordId) &&
        options.every(
          (w, i) =>
            w.sourceDataset === byId[q.wordId].sourceDataset &&
            options.slice(i + 1).every((other) => distinct(w, other)),
        )
      )
    }),
  ).toBe(true)
  const pairs = makeMatches(words, words)
  expect(new Set(pairs.flatMap((m) => m.ids)).size).toBe(2303)
  for (const m of pairs)
    expect(
      m.right.every((id, i) => m.right.slice(i + 1).every((x) => distinct(byId[id], byId[x]))),
    ).toBe(true)
})

test('cloze needs both an exact form and surrounding text from the supplied example', () => {
  expect(blankPrompt(phrase)).toBe('I _____ my plants.')
  expect(blankPrompt(byId['A2:phrase:have difficulty doing something'])).toBe('')
  expect(blankPrompt(byId['A2:phrase:what do you do?'])).toBe('')
  expect(
    ['A1', 'A2'].map((level) => words.filter((w) => w.level === level && blankPrompt(w)).length),
  ).toEqual([207, 187])
})

test('balanced rotation gives each type half the slots across topics, levels and consecutive rounds', () => {
  const planned = planWords(words, { size: 30, order: 'balanced' })
  expect(new Set(planned.map((w) => w.id)).size).toBe(2303)
  for (let i = 0; i < 300; i += 30) {
    const group = planned.slice(i, i + 30)
    expect(group.filter((w) => w.contentType === 'phrase')).toHaveLength(15)
    expect(new Set(group.map((w) => w.topicId)).size).toBe(30)
  }
})

const serial = async () => JSON.parse(JSON.stringify(await backup()))
test('V2 migration is atomic, incremental, repeatable and keeps personal data and old backups', async () => {
  // This test file uses a dedicated, in-memory fake-indexeddb instance.
  const legacy = (rows) =>
    rows
      .filter((r) => r.sourceDataset === 'oxford-a1')
      .map((row) => {
        const old = { ...row }
        delete old.contentType
        delete old.sourceDataset
        return old
      })
  const oldWords = legacy(words),
    oldTopics = legacy(topics)
  await db.words.bulkAdd(oldWords)
  await db.topics.bulkAdd(oldTopics)
  await db.lessons.bulkAdd(legacyLessons)
  const meta = { id: 'dataset', version: 'v2-before-expansion', updated: 1 }
  await db.meta.add(meta)
  await db.settings.add({
    id: 'preferences',
    value: { ...defaults, theme: 'iris', volume: 35, speechVolume: 40 },
  })
  const target = byId['A1:ice cream']
  const solo = createSession(target.topicId, 'flashcards', [target, byId['A1:milk']], catalog)
  await rate({ ...solo, index: 1, lastRated: target.id, ratings: { [target.id]: 1 } }, target.id, 1)
  await editEntry(target.id, { saved: true, note: 'Cũ', forget: true, extra: true })
  const wrong = { wordId: target.id, value: 'ice', correct: false }
  const writing = createSession(target.topicId, 'writing', [target], catalog)
  await answer({ ...writing, answers: [wrong] }, wrong)
  for (const lesson of [legacyLessons[0], legacyLessons.at(-1)]) {
    const rows = lesson.final.map((q) => ({ id: q.id, value: q.answer, correct: true }))
    await db.grammar.add({
      id: lesson.id,
      step: 6,
      seen: [0, 1],
      completed: true,
      practice: [],
      test: rows,
      wrong: [],
      history: [{ type: 'test', at: 1, rows }],
    })
    await editEntry(lesson.id, { note: lesson.level })
  }
  const settings = { size: 10, order: 'balanced', mode: 'flashcards', filter: 'all' }
  const old = beginCombined(catalog, oldWords, {
    ...settings,
    topicIds: oldTopics.map((t) => t.id),
  })
  expect(old.id).toBe('combined/study')
  await writeSession(old)
  const before = await serial()
  expect(Object.values(before.tables).every((rows) => rows.length)).toBe(true)
  const fail = vi.spyOn(db.meta, 'bulkPut').mockRejectedValueOnce(Error('write interrupted'))
  await expect(loadCatalog()).rejects.toThrow(/Dữ liệu trước đó được giữ nguyên.*write interrupted/)
  fail.mockRestore()
  expect(await db.words.count()).toBe(900)
  expect(await db.topics.count()).toBe(16)
  expect(await db.words.get(target.id)).not.toHaveProperty('contentType')
  expect(await db.meta.toArray()).toEqual([meta])
  expect((await serial()).tables).toEqual(before.tables)
  await loadCatalog()
  const metadata = await db.meta.toArray()
  expect(metadata.filter((r) => r.id.startsWith('dataset:'))).toHaveLength(4)
  expect((await serial()).tables).toEqual(before.tables)
  expect((await db.words.bulkGet(oldWords.map((w) => w.id))).map((w) => w.id)).toEqual(
    oldWords.map((w) => w.id),
  )
  expect(await db.words.count()).toBe(2303)
  expect(await db.topics.count()).toBe(55)
  expect(await db.lessons.count()).toBe(32)
  expect(await seed(catalog)).toBe(false)
  expect(await db.meta.toArray()).toEqual(metadata)
  const changed = structuredClone(catalog)
  changed.byId[phrase.id].notes += '.'
  const write = vi.spyOn(db.words, 'bulkPut')
  await seed(changed)
  expect(write).toHaveBeenCalledTimes(1)
  expect(write.mock.calls[0][0].map((w) => w.id)).toEqual([phrase.id])
  write.mockRestore()
  expect(
    (await db.meta.toArray()).filter((m, i) => m.version !== metadata[i].version).map((m) => m.id),
  ).toEqual(['dataset:phrases-a2'])
  await seed(catalog)
  expect(stats(await db.entries.get(phrase.id), await db.cards.get(phrase.id)).studied).toBe(false)
  await editEntry(phrase.id, { saved: true, note: 'Dễ quên of' })
  expect(await db.cards.get(phrase.id)).toBeUndefined()
  const a2 = words.filter((w) => w.sourceDataset === 'phrases-a2')
  const session = beginCombined(catalog, a2, {
    ...settings,
    order: 'topic',
    topicIds: topics.filter((t) => t.sourceDataset === 'phrases-a2').map((t) => t.id),
  })
  expect(session.id).not.toBe(old.id)
  expect(sessionFits(session, catalog, scopeOf(a2))).toBe(true)
  expect(sessionFits(session, catalog, scopeOf(oldWords.map((w) => byId[w.id])))).toBe(false)
  const switched = switchCombined(catalog, session, 'writing')
  expect(nextCombined(catalog, switched).id).toBe(session.id)
  await writeSession(switched)
  await writeSession(createSession(phrase.topicId, 'blank', [phrase], catalog))
  const trial = createSession(phrase.topicId, 'flashcards', [phrase], catalog)
  await rate(trial, phrase.id, 1)
  const card = await db.cards.get(phrase.id)
  expect(await rate(trial, phrase.id, 1)).toBe(false)
  await rate(createSession('notebook', 'flashcards', [phrase], catalog), phrase.id, 1)
  const next = await db.cards.get(phrase.id)
  expect(next.due).toBe(card.due)
  for (const mode of ['writing', 'quiz']) {
    const result = { wordId: phrase.id, value: 'take care', correct: false }
    await answer(
      { ...createSession('notebook', mode, [phrase], catalog), answers: [result] },
      result,
    )
  }
  expect(stats(await db.entries.get(phrase.id), next)).toMatchObject({
    forgotten: true,
    incorrect: true,
    studied: true,
  })
  const latest = await serial()
  await restore(before)
  expect((await serial()).tables).toEqual(before.tables)
  expect(await db.words.count()).toBe(2303)
  expect((await db.words.get(phrase.id)).meaning).toBe(phrase.meaning)
  await restore(latest)
  expect((await serial()).tables).toEqual(latest.tables)
  expect((await db.entries.get(phrase.id)).note).toBe('Dễ quên of')
  expect((await db.sessions.get(old.id)).run).toBe(old.run)
})
