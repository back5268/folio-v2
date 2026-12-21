import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import {
  blankPrompt,
  combinedId,
  interleave,
  mixRemaining,
  planWords,
  roundStats,
  scopes,
} from '../services/combined'
import { stats } from '../services/practice'
import {
  beginCombined,
  createSession,
  nextCombined,
  repeatCombined,
  switchCombined,
  rate,
  answer,
  writeSession,
} from '../database/study'
import { db, editEntry } from '../database/db'
import { loadCatalog } from '../database/catalog'
import { backup, restore } from '../database/backup'
import { defaults } from '../stores/useFolio'

const deck = (...sizes) =>
  sizes.flatMap((size, topicId) =>
    Array.from({ length: size }, (_, n) => ({ topicId: String(topicId), id: topicId + '-' + n })),
  )
const tally = (words) =>
  Object.values(Object.groupBy(words, (w) => w.topicId))
    .map((b) => b.length)
    .sort((a, b) => a - b)
const balanced = (words, size) => planWords(words, { order: 'balanced', size })
const ids = (words) => words.map((w) => w.id)

test.each([
  [[38], 10, [10]],
  [[14, 30, 51], 30, [10, 10, 10]],
  [[5, 10, 20], 8, [2, 3, 3]],
  [[2, 13, 12], 10, [2, 4, 4]],
  [[0, 11, 22], 10, [5, 5]],
  [[2, 1, 3], 20, [1, 2, 3]],
  [[8, 5, 2], 0, [2, 5, 8]],
])('chia đều %j với lượt %i và chuyển suất của chủ đề đã hết', (sizes, size, expected) => {
  const words = deck(...sizes)
  const planned = balanced(words, size)
  expect(tally(planned.slice(0, size || planned.length))).toEqual(expected)
  expect(ids(planned).sort()).toEqual(ids(words).sort())
})

test('lượt nhỏ hơn số chủ đề luân phiên qua toàn bộ chủ đề trước khi lặp', () => {
  const planned = balanced(deck(5, 5, 5, 5, 5, 5), 2)
  for (let i = 0; i < planned.length; i += 6)
    expect(tally(planned.slice(i, i + 6))).toEqual([1, 1, 1, 1, 1, 1])
})

test('trộn xen kẽ khi có thể, không lặp từ hoặc sửa nguồn', () => {
  const words = deck(10, 6, 4)
  const original = ids(words)
  for (const plan of [
    interleave(words),
    planWords(words, { size: 0, order: 'shuffle' }),
    balanced(words, 0),
  ]) {
    expect(plan.every((w, i) => !i || w.topicId !== plan[i - 1].topicId)).toBe(true)
    expect(new Set(ids(plan))).toEqual(new Set(original))
  }
  expect(ids(words)).toEqual(original)
  expect(planWords(words, { order: 'topic', size: 3 })).toEqual(words)
})

test('bảy phạm vi chỉ dùng từ đã chọn và ưu tiên hay sai rồi đến từ yếu', () => {
  const words = deck(3, 2, 1)
  const entries = {
    '0-1': { saved: true },
    '1-0': { total: 3, mistakes: 2, wrong: 2, streak: 0 },
    '2-0': { saved: true },
  }
  const cards = { '0-2': { due: 0, state: 1, rating: 2 }, '1-1': { due: 100, state: 2, rating: 4 } }
  const lib = { words, entries, cards, status: (id) => stats(entries[id], cards[id], 50) }
  const pools = scopes(lib, ['0', '1', '1'])
  expect(Object.fromEntries(Object.entries(pools).map(([k, v]) => [k, ids(v)]))).toEqual({
    all: ['0-0', '0-1', '0-2', '1-0', '1-1'],
    new: ['0-0', '0-1'],
    learning: ['0-2', '1-0'],
    weak: ['0-2', '1-0'],
    due: ['0-2'],
    saved: ['0-1'],
    incorrect: ['1-0'],
  })
  expect(scopes(lib, ['2']).due).toEqual([])
  expect(ids(planWords(pools.all, { order: 'weak', size: 2 }, lib)).slice(0, 2)).toEqual([
    '1-0',
    '0-2',
  ])
})

test('điền từ chỉ dùng câu có từ hoặc cụm từ đầy đủ', () => {
  expect(blankPrompt({ en: 'a' })).toBe('')
  expect(blankPrompt({ en: 'a', example: 'An apple.' })).toBe('')
  expect(blankPrompt({ en: 'ice cream', example: 'Ice cream or ice cream?' })).toBe(
    '_____ or _____?',
  )
  expect(blankPrompt({ en: 'U.S.', example: 'The U.S. is large.' })).toBe('The _____ is large.')
})

test('kết hợp, đổi chế độ, ôn lại và học tiếp giữ dữ liệu gốc qua sao lưu', async () => {
  const lib = await loadCatalog()
  const topicIds = lib.topics.slice(0, 3).map((t) => t.id)
  const words = lib.words.filter((w) => topicIds.includes(w.topicId))
  const settings = { size: 5, filter: 'all', order: 'balanced', mode: 'flashcards' }
  await db.settings.put({ id: 'preferences', value: { ...defaults, combined: settings } })
  const s = beginCombined(lib, words, { topicIds, ...settings })
  const first = lib.byId[s.ids[0]]
  const solo = createSession(first.topicId, 'flashcards', [first], lib)
  await editEntry(first.id, { saved: true, note: 'Ghi chú ban đầu' })
  await rate(solo, first.id, 3)
  const prior = await db.cards.get(first.id)
  const rated = { ...s, lastRated: first.id, ratings: { [first.id]: 1 }, index: 1 }
  await rate(rated, first.id, 1)
  expect(await rate(rated, first.id, 1)).toBe(false)
  expect(await db.cards.count()).toBe(1)
  expect((await db.cards.get(first.id)).due).toBe(prior.due)
  expect(await db.reviews.count()).toBe(2)
  expect((await db.words.get(first.id)).topicId).toBe(first.topicId)
  expect(await db.words.count()).toBe(lib.words.length)
  const row = { wordId: s.ids[1], correct: false, value: 'x' }
  let exercise = switchCombined(lib, rated, 'writing')
  exercise = {
    ...exercise,
    answers: [{ wordId: first.id, correct: true, value: first.en }, row],
    index: 1,
  }
  await answer(exercise, row)
  for (const mode of ['test', 'quiz', 'matching', 'list', 'learn']) {
    exercise = switchCombined(lib, exercise, mode)
    expect(exercise.ids).toEqual(s.ids)
    expect(exercise.plan).toEqual(s.plan)
  }
  await writeSession(exercise)
  const payload = JSON.parse(JSON.stringify(await backup()))
  const invalid = structuredClone(payload)
  const mixed = invalid.tables.sessions.find((s) => s.plan)
  mixed.plan.remaining.push(first.id)
  await expect(restore(invalid)).rejects.toThrow()
  await restore(payload)
  expect(JSON.parse(JSON.stringify(await backup())).tables).toEqual(payload.tables)
  const resumed = switchCombined(lib, await db.sessions.get(combinedId), 'flashcards')
  expect(resumed).toMatchObject({ index: 1, ratings: rated.ratings, run: s.run, ids: s.ids })
  const batch = resumed.ids.map((id) => lib.byId[id])
  const summary = roundStats(resumed, batch)
  expect(summary).toMatchObject({
    studied: 2,
    remembered: 0,
    wrong: [batch[1]],
    weak: batch.slice(0, 2),
  })
  let next = repeatCombined(lib, resumed, summary.weak)
  expect(next.ids).toEqual(s.ids.slice(0, 2))
  expect(next.root).toBe(s.root)
  const seen = [...s.ids]
  while (next.plan.remaining.length) {
    next = nextCombined(lib, next)
    expect(next.ids.length).toBeLessThanOrEqual(5)
    seen.push(...next.ids)
  }
  expect(seen).toHaveLength(words.length)
  expect(new Set(seen)).toEqual(new Set(ids(words)))
  await db.sessions.delete(combinedId)
  expect(await db.sessions.get(solo.id)).toMatchObject({ run: solo.run })
  expect(await db.entries.get(first.id)).toMatchObject({ saved: true, note: 'Ghi chú ban đầu' })
  expect(await db.reviews.count()).toBe(2)
  expect(await db.attempts.count()).toBe(1)
})

test('trộn rồi tắt trộn giữa lượt chỉ sắp xếp phần chưa đi qua', () => {
  const words = deck(5, 5, 5)
  const original = ids(words)
  const shuffled = mixRemaining({ ids: original, index: 4, original }, words)
  expect(shuffled.slice(0, 4)).toEqual(original.slice(0, 4))
  expect(shuffled[4]).not.toBe(original[4])
  expect(new Set(shuffled)).toEqual(new Set(original))
  const back = mixRemaining({ ids: shuffled, index: 7, original, mixed: true }, words)
  expect(back.slice(0, 7)).toEqual(shuffled.slice(0, 7))
  expect(back.slice(7)).toEqual(original.filter((id) => !shuffled.slice(0, 7).includes(id)))
})
