import { describe, expect, test } from 'vitest'
import tsv from '../../Oxford_A1.tsv?raw'
import A1 from '../../Folio_Grammar_A1.json'
import A2 from '../../Folio_Grammar_A2.json'
import { readContent } from '../services/content'
import {
  normalize,
  grade,
  fold,
  shuffle,
  groups,
  makeQuestions,
  makeMatches,
  checkWord,
  distinct,
} from '../services/practice'
const catalog = readContent({ A1: tsv }, { A1, A2 })
const { words, topics, lessons, types } = catalog
describe('Nguồn chính thức', () => {
  test('giữ 900 dòng, đúng trường và đúng thứ tự', () => {
    expect(words).toHaveLength(900)
    expect(topics).toHaveLength(16)
    expect(
      words.map((w) => [w.en, w.meaning, w.part, w.topic, w.level, w.deck].join('\t')).join('\n'),
    ).toBe(tsv.trimEnd().split(/\r?\n/).slice(1).join('\n'))
    expect(words[1]).toMatchObject({
      en: 'about',
      part: 'preposition, adverb',
      meaning: 'về; khoảng',
    })
    for (const en of ['because of', 'have to', 'next to', 'ice cream'])
      expect(words.filter((w) => w.en === en)).toHaveLength(1)
  })
  test('ID không phụ thuộc vào thứ tự và nghĩa', () => {
    const data = readContent({ A1: tsv.replace('về; khoảng', 'nghĩa mới') }, { A1, A2 })
    expect(data.words[1].id).toBe(words[1].id)
  })
  test('từ chối thiếu dòng hoặc sai mã hóa', () => {
    for (const raw of [tsv.split('\n').slice(0, 890).join('\n'), tsv.replace('khoảng', '�')])
      expect(() => readContent({ A1: raw }, { A1, A2 })).toThrow()
  })
  test('32 bài, 224 câu với ID duy nhất', () => {
    expect(lessons).toHaveLength(32)
    expect(lessons.flatMap((l) => l.questions)).toHaveLength(160)
    expect(lessons.flatMap((l) => l.final)).toHaveLength(64)
    expect(types).toEqual({ choice: 128, order: 32, translation: 64 })
    const questions = lessons.flatMap((l) => [...l.questions, ...l.final])
    expect(new Set(questions.map((q) => q.id)).size).toBe(224)
    for (const q of questions)
      if (q.type === 'order')
        expect(grade(q, ' ' + q.answer.toUpperCase().replace(/[.?]/g, '') + ' ')).toBe(true)
    expect(lessons[0].parts[0][3]).toBeNull()
  })
  test.each(['id', 'answer', 'lessonId', 'order'])('báo lỗi %s', (key) => {
    const bad = structuredClone(A1)
    const qs = bad.lessons[0].questions
    if (key === 'order') qs[3].prompt = 'missing'
    else qs[0][key] = key === 'id' ? qs[1].id : 'missing'
    expect(() => readContent({ A1: tsv }, { A1: bad, A2 })).toThrow()
  })
})
describe('Luyện tập', () => {
  test('chia nhóm theo kích thước mới không thay đổi bản ghi', () => {
    const first = words.filter((w) => w.topicId === topics[0].id)
    expect(groups(first, 10)).toHaveLength(14)
    expect(groups(first, 10).at(-1)).toHaveLength(5)
    for (const size of [0, 5, 10, 15, 20, 23]) expect(groups(first, size).flat()).toEqual(first)
  })
  test('không chấm sai do hoa thường và khoảng trắng, vẫn bắt lỗi chính tả', () => {
    expect(normalize('  ArrIVE  ')).toEqual('arrive')
    expect(normalize('aprove')).not.toEqual('approve')
    expect(normalize('The   train')).toEqual('the train')
  })
  test('trộn không thay đổi dữ liệu gốc hay làm mất từ', () => {
    const original = Object.freeze(['a', 'b', 'c'])
    expect(shuffle(original).sort()).toEqual(original)
  })
  test('tìm không dấu, kiểm tra chính tả cụm từ', () => {
    expect(fold('Đồ Ăn')).toBe('do an')
    const w = words.find((w) => w.en === 'ice cream')
    expect(checkWord(w, ' ICE    CREAM ', words)).toBe(true)
    expect(checkWord(w, 'icecream', words)).toBe(false)
    const word = (en) => words.find((w) => w.en === en)
    expect(checkWord(word('a'), 'an', words)).toBe(false)
    expect(checkWord(word('bike'), 'BICYCLE', words)).toBe(true)
    expect(checkWord(word('five'), 'year', words)).toBe(false)
  })
  test('loại cả nghĩa giao nhau và phương án trùng', () => {
    const small = [
      { id: 1, en: 'bike', meaning: 'xe đạp; xe máy' },
      { id: 2, en: 'bicycle', meaning: 'xe đạp' },
      { id: 3, en: 'eat', meaning: 'ăn' },
    ]
    expect(makeQuestions(small, 'quiz')[0].options).toHaveLength(2)
    expect(makeQuestions(small.slice(0, 1), 'quiz')[0].type).toBe('write')
    const byId = Object.fromEntries(words.map((w) => [w.id, w]))
    for (const q of makeQuestions(words, 'quiz')) {
      expect(q.options.filter((id) => id === q.wordId)).toHaveLength(1)
      expect(
        q.options.every((id) =>
          q.options.filter((x) => x !== id).every((x) => distinct(byId[id], byId[x])),
        ),
      ).toBe(true)
    }
    const batches = makeMatches(words, words)
    expect(new Set(batches.flatMap((m) => m.ids)).size).toBe(900)
    expect(batches.every((m) => m.ids.every((id) => m.right.includes(id)))).toBe(true)
  })
})
