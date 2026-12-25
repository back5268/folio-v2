import 'fake-indexeddb/auto'
import { beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { db, personal, seed, editEntry } from '../database/db'
import { createSession, answer, rate, undo, writeSession } from '../database/study'
import { loadCatalog } from '../database/catalog'
import { defaults } from '../stores/useFolio'
import { backup, restore } from '../database/backup'
import { stats } from '../services/practice'
import { scheduleCard, preview } from '../services/scheduler'
let catalog, word
beforeAll(async () => {
  catalog = await loadCatalog()
  word = catalog.words[0]
})
beforeEach(async () => {
  for (const name of personal) await db[name].clear()
  await db.settings.put({ id: 'preferences', value: defaults })
})
const make = (mode = 'flashcards', opts = {}) =>
  createSession(word.topicId, mode, [word], catalog, opts)
test('khởi tạo đúng kho riêng và cập nhật nội dung giữ dữ liệu cá nhân', async () => {
  expect(db.name).toBe('folio-v2-db')
  await editEntry(word.id, { note: 'vẫn còn', saved: true })
  await loadCatalog()
  await loadCatalog()
  expect(await db.words.count()).toBe(2303)
  expect(await db.topics.count()).toBe(55)
  expect(await db.lessons.count()).toBe(0)
  const changed = structuredClone(catalog)
  changed.words[0].meaning = 'Đã sửa'
  expect(await seed(changed)).toBe(true)
  expect(await seed(changed)).toBe(false)
  expect((await db.words.get(word.id)).meaning).toBe('Đã sửa')
  expect(await db.entries.get(word.id)).toMatchObject({ note: 'vẫn còn', saved: true })
  await loadCatalog()
  expect((await indexedDB.databases()).map((d) => d.name)).not.toContain('folio-learning')
})
test('FSRS dự báo cùng kết quả với lịch thật và hỗ trợ học lại', async () => {
  const at = Date.now()
  const options = await preview(null, word.id, at)
  expect(options.map((o) => o.label)).toEqual(['1 phút', '6 phút', '10 phút', '5 ngày'])
  for (const o of options) {
    const { card } = await scheduleCard(null, word.id, o.grade, at)
    expect(card.due).toBe(o.due)
    expect(card.state).toBe(o.grade === 4 ? 2 : 1)
    const again = await scheduleCard(card, word.id, 1, card.due)
    if (o.grade === 4) expect(again.card.state).toBe(3)
  }
})
test('một rating duy nhất, ôn sớm giữ lịch, hoàn tác cả thẻ mới', async () => {
  const id = word.id
  const first = { ...make(), lastRated: id, ratings: { [id]: 1 } }
  await writeSession(first)
  expect(await db.cards.count()).toBe(0)
  await Promise.all([rate(first, id, 1), rate(first, id, 1)])
  const before = await db.cards.get(id)
  expect(before.reps).toBe(1)
  expect(stats({}, before).forgotten).toBe(false)
  const second = { ...make(), lastRated: id, ratings: { [id]: 1 } }
  await rate(second, id, 1)
  const after = await db.cards.get(id)
  expect(stats({}, after).forgotten).toBe(true)
  expect(before.due).toBe(after.due)
  expect(await db.reviews.count()).toBe(2)
  await undo(second)
  expect(await db.cards.get(id)).toEqual(before)
  await undo(first)
  expect(await db.cards.count()).toBe(0)
  expect(await db.reviews.count()).toBe(0)
})
test('phân biệt sai hai lượt độc lập, lịch sử làm lại và hồi phục', async () => {
  const s = make('writing')
  const record = (run, correct = false) =>
    answer(run, { wordId: word.id, correct, value: 'trả lời' })
  const status = async () => stats(await db.entries.get(word.id))
  await record(s)
  await record(s)
  await record(make('writing', { root: s.root }))
  expect((await status()).incorrect).toBe(false)
  await record(make('quiz'))
  expect((await status()).incorrect).toBe(true)
  for (let i = 0; i < 3; i++) await record(make('quiz'), true)
  expect((await status()).incorrect).toBe(false)
  expect(await db.attempts.count()).toBe(6)
  expect(await db.cards.count()).toBe(0)
  expect(await db.entries.get(word.id)).toMatchObject({ total: 6, wrong: 3 })
})
test('sao lưu có thể khôi phục, lỗi giữa giao dịch phải rollback', async () => {
  await editEntry(word.id, { saved: true, note: 'trước' })
  await rate(make(), word.id, 3)
  const payload = JSON.parse(JSON.stringify(await backup()))
  await editEntry(word.id, { note: 'sau' })
  const invalid = structuredClone(payload)
  invalid.tables.sessions[0].index = 100
  await expect(restore(invalid)).rejects.toThrow()
  await expect(restore({ ...payload, version: 42 })).rejects.toThrow()
  const spy = vi.spyOn(db.reviews, 'bulkAdd').mockImplementationOnce(() => {
    throw Error('disk full')
  })
  await expect(restore(payload)).rejects.toThrow('disk full')
  spy.mockRestore()
  expect((await db.entries.get(word.id)).note).toBe('sau')
  await restore(payload)
  expect((await backup()).tables).toEqual(payload.tables)
})
test('các chế độ đều sao lưu được cùng bài ngữ pháp dở dang và lần ôn sớm', async () => {
  const id = word.id
  const question = { id: 'folio-vn-a1-01-q1', lessonId: 'folio-vn-a1-01' }
  await db.grammar.put({
    id: question.lessonId,
    step: 5,
    seen: [0, 1, 2, 3, 4],
    practice: [{ id: question.id, value: 'I', correct: true }],
    test: [],
    wrong: [],
    completed: false,
    history: [],
  })
  await rate({ ...make(), lastRated: id, ratings: { [id]: 4 } }, id, 4)
  await rate({ ...make(), lastRated: id, ratings: { [id]: 2 } }, id, 2)
  for (const mode of ['writing', 'learn', 'matching', 'test', 'quiz']) {
    const response = { wordId: id, value: 'test', correct: false }
    const s = make(mode)
    await answer({ ...s, answers: [response] }, response)
  }
  const payload = JSON.parse(JSON.stringify(await backup()))
  await restore(payload)
  expect(JSON.parse(JSON.stringify(await backup())).tables).toEqual(payload.tables)
})
test('hướng dẫn ưu tiên từ yếu, không gán nhầm từ mới là hay quên', () => {
  const words = catalog.words.slice(0, 10)
  const target = words.at(-1)
  const s = createSession(target.topicId, 'learn', words, catalog, {
    status: (id) => ({ weak: id === target.id }),
  })
  expect(s.ids[0]).toBe(target.id)
  expect(stats()).toMatchObject({ studied: false, weak: false, forgotten: false, due: false })
})
