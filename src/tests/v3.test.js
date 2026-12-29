import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { test, expect, vi } from 'vitest'
import { listeningDB } from '../database/listening'
import { db } from '../database/db'
import { backup, restore, inspectBackup } from '../database/backup'
import { loadCatalog } from '../database/catalog'
import { defaults } from '../stores/useFolio'
import { recognize } from '../services/speaking/capture'
import { seeds, readLibrary } from '../services/listening/repository'
import { validateBook, asJson } from '../services/listening/exchange'
import { mask, baseForms, classifyError, gradeQuestion } from '../services/listening/analysis'
import { score, gradeSlots } from '../services/listening/scoring'
import { newSession, practice } from '../services/listening/progress'
import speaking from '../content/speaking.json'
test('the 30 bilingual texts and all evidence references, answers and prompts round-trip', async () => {
  expect(validateBook(JSON.parse(asJson(seeds)))).toEqual(seeds)
  expect(
    validateBook({
      schemaVersion: 1,
      lessons: [{ ...seeds[0], comprehensionQuestions: undefined, speakingQuestions: undefined }],
    }),
  ).toHaveLength(1)
  const categories = new Set()
  for (const l of seeds) {
    expect((await readLibrary(l.id)).lessons[0].title).toBe(l.title)
    expect(l.comprehensionQuestions).toHaveLength(5)
    expect(l.speakingQuestions).toHaveLength(5)
    const ids = l.sentences.map((s) => s.id)
    for (const q of [...l.comprehensionQuestions, ...l.speakingQuestions]) {
      expect(q.evidenceSentenceIds.length).toBeGreaterThan(0)
      expect(q.evidenceSentenceIds.every((id) => ids.includes(id))).toBe(true)
      if (q.type) {
        categories.add(q.category)
        const evidence = q.evidenceSentenceIds
          .map((id) => l.sentences.find((s) => s.id === id).text)
          .join(' ')
        const answer = q.acceptedAnswers?.[0] ?? q.correctOptionId ?? String(q.correct)
        expect(gradeQuestion(q, answer)).toBe(true)
        expect(gradeQuestion(q, undefined)).toBe(false)
        if (q.type === 'short-answer') expect(evidence).toContain(answer)
        if (q.type === 'multiple-choice' && q.category !== 'main-idea')
          expect(evidence).toContain(q.options.find((o) => o.id === answer).text)
        if (q.type === 'true-false') expect(q.question.includes(evidence)).toBe(q.correct)
      } else expect(q.sampleAnswers.length).toBeGreaterThanOrEqual(2)
    }
  }
  expect(categories.size).toBe(8)
  const [pack] = validateBook(speaking)
  expect(pack.sentencePractice).toHaveLength(100)
  expect(new Set(pack.sentencePractice.map((s) => s.topic)).size).toBe(10)
  expect(pack.speakingTopics).toHaveLength(20)
  for (const t of pack.speakingTopics) {
    expect(t.questions.length).toBeGreaterThanOrEqual(4)
    expect(t.keywordHints.length).toBeGreaterThanOrEqual(5)
    expect(t.sample.text.split(' ').length).toBeGreaterThanOrEqual(50)
    expect(t.sample.text.split(' ').length).toBeLessThanOrEqual(100)
  }
  expect(pack.interviewQuestions).toHaveLength(30)
  expect(pack.interviewQuestions.every((q) => q.sampleAnswers.length >= 2)).toBe(true)
})
test('error labels require evidence and hidden slots are stable', () => {
  const sentence = { text: "I'm a programmer at a small company." }
  const { diff } = score(sentence, 'I am a programer in a small company')
  expect(
    diff
      .filter((d) => d.type !== 'correct')
      .map((d) => classifyError(d, [{ en: 'programmer', part: 'noun' }])),
  ).toEqual(['Chính tả', 'Khác giới từ'])
  expect(mask(sentence).hidden).toHaveLength(2)
  expect(mask(sentence)).toEqual(mask({ ...sentence }))
  expect(mask({ text: 'We went home.' }).hidden).toHaveLength(1)
  const sample = {
    text: 'I usually spend an hour learning English.',
    targetWords: ['spend', 'learning'],
  }
  expect(mask(sample).hidden).toEqual([2, 5])
  expect(gradeSlots(sample.targetWords, ['spend', ''])).toMatchObject({
    accuracy: 50,
    correct: false,
  })
  expect(gradeSlots(sample.targetWords, ['spend learning', ''])).toMatchObject({
    accuracy: 0,
    correct: false,
  })
  expect(gradeSlots(sample.targetWords, ['Spend', 'learning'])).toMatchObject({
    accuracy: 100,
    correct: true,
  })
  expect(baseForms('running', [{ en: 'run', part: 'verb' }])).toEqual(['run'])
})
test('Word uses one or two slots across the library and retains first-attempt errors', () => {
  for (const l of seeds)
    for (const sentence of l.sentences) {
      const result = mask(sentence)
      expect(result.hidden.length).toBe(result.list.length < 6 ? 1 : 2)
    }
  const lesson = seeds[0]
  const sentence = { ...lesson.sentences[0], slots: ['spend', 'learning'] }
  let s = newSession(lesson)
  for (const [action, value] of [
    ['listen'],
    ['hint', 's'],
    ['blanks', ['spend', 'learn']],
    ['check'],
    ['listen'],
    ['blanks', ['spend', 'learning']],
    ['check'],
  ])
    s = practice(s, sentence, action, value)
  expect(s.records[sentence.id]).toMatchObject({
    firstAttemptAccuracy: 50,
    latestAccuracy: 100,
    reviewWords: ['learning'],
    attemptCount: 2,
    listenCount: 2,
    hintUsed: true,
    completed: true,
  })
  const book = {
    schemaVersion: 2,
    lessons: [
      {
        ...lesson,
        sentences: lesson.sentences.map((s, i) => (i ? s : { ...s, targetWords: ['unrelated'] })),
      },
    ],
  }
  expect(() => validateBook(book)).toThrow(/targetWords/)
})
test('silence restarts recognition without double append, stale results or retry after errors', () => {
  vi.useFakeTimers()
  try {
    const calls = [],
      update = vi.fn(),
      warn = vi.fn()
    class Speech {
      start() {
        calls.push(this)
      }
      stop() {}
      abort() {}
    }
    const stop = recognize('en-GB', update, warn, Speech)
    const result = (i, transcript) =>
      calls[i].onresult({ results: [{ isFinal: true, 0: { transcript } }] })
    result(0, 'First.')
    result(0, 'First.')
    calls[0].onend()
    vi.advanceTimersByTime(11000)
    result(0, 'Stale.')
    result(1, 'Second.')
    expect(update).toHaveBeenLastCalledWith('First. Second.', '')
    calls[1].onerror({ error: 'network' })
    calls[1].onend()
    expect(stop()).toBe('First. Second.')
    vi.runAllTimers()
    expect(calls).toHaveLength(2)
    expect(warn).toHaveBeenCalledOnce()
    const again = recognize('en-US', update, warn, Speech)
    calls[2].onend()
    again()
    vi.runAllTimers()
    expect(calls).toHaveLength(3)
  } finally {
    vi.useRealTimers()
  }
})
test('upgrade v1 in place and restore V2 or V3 backups with skip/update policies and no blobs', async () => {
  const old = new Dexie('folio-listening')
  old.version(1).stores({
    lessons: 'id',
    audio: '[lessonId+name],lessonId',
    progress: 'lessonId',
    history: '++key,lessonId',
    settings: 'id',
    marks: 'lessonId',
  })
  const l = seeds[0]
  const session = practice(newSession(l), l.sentences[0], 'input', 'draft')
  await old.progress.put(session)
  old.close()
  const { words } = await loadCatalog()
  await db.settings.put({ id: 'preferences', value: defaults })
  await db.entries.put({ id: words[0].id, note: 'keep' })
  expect(await listeningDB.progress.get(l.id)).toEqual(session)
  const manual = { id: 'm', module: 'speaking', day: '2026-12-29', source: 'BBC', duration: 60000 }
  await listeningDB.manual.put(manual)
  await listeningDB.recordings.put({ id: 'a', blob: new Blob(['a']) })
  const oldPartial = { ...session, lessonId: l.id + ':easy' }
  const oldQuiz = { id: 'quiz', lessonId: l.id, at: 1, wrong: [], answers: {} }
  const oldSpeech = {
    id: 'a',
    item: 'a',
    lessonId: l.id,
    questionId: 'q',
    sessionId: 's',
    type: 'quick',
    topic: 'test',
    at: 1,
    duration: 10,
    transcript: 'Hello.',
  }
  await listeningDB.partial.put(oldPartial)
  await listeningDB.comprehension.put(oldQuiz)
  await listeningDB.speaking.put(oldSpeech)
  const draft = { id: 'current', rev: 'r', sessionId: 'f', startedAt: 1, since: 1, spans: [] }
  await listeningDB.focus.put(draft)
  const data = JSON.parse(JSON.stringify(await backup()))
  const legacy = structuredClone(data)
  delete legacy.extensions.focus
  await restore(legacy, 'replace')
  expect(await listeningDB.focus.get('current')).toEqual(draft)
  await listeningDB.focus.clear()
  await restore(data, 'replace')
  expect(await listeningDB.focus.get('current')).toEqual(draft)
  expect(await listeningDB.partial.get(oldPartial.lessonId)).toEqual(oldPartial)
  expect(await listeningDB.comprehension.get('quiz')).toEqual(oldQuiz)
  expect(await listeningDB.speaking.get('a')).toEqual(oldSpeech)
  expect(data.extensions.recordings).toBeUndefined()
  await listeningDB.manual.put({ ...manual, duration: 120000 })
  await restore(data, 'skip')
  expect((await listeningDB.manual.get('m')).duration).toBe(120000)
  await restore(data, 'update')
  expect(await listeningDB.manual.get('m')).toEqual(manual)
  const invalid = structuredClone(data)
  invalid.extensions.manual[0].duration = -1
  await expect(inspectBackup(invalid)).rejects.toThrow()
  await expect(restore({ ...data, schemaVersion: 3 })).rejects.toThrow()
  await restore({ format: data.format, version: 1, tables: data.tables })
  expect(await listeningDB.manual.get('m')).toEqual(manual)
  expect((await db.entries.get(words[0].id)).note).toBe('keep')
  await restore(data)
  expect((await listeningDB.recordings.get('a')).blob.size).toBe(1)
  expect(await listeningDB.progress.get(l.id)).toEqual(session)
})

test('import rejects missing answers, duplicate answers and invalid evidence before writing', () => {
  for (const patch of [
    { correctOptionId: 'none' },
    { evidenceSentenceIds: ['missing'] },
    {
      correctOptionId: 'a',
      options: [
        { id: 'a', text: 'One' },
        { id: 'b', text: 'one' },
      ],
    },
  ]) {
    const l = structuredClone(seeds[0])
    Object.assign(l.comprehensionQuestions[0], patch)
    expect(() => validateBook({ schemaVersion: 2, lessons: [l] })).toThrow()
  }
})
test('recognition retains final text delivered by stop, never grades interim words', async () => {
  let instance
  class Speech {
    start() {
      instance = this
    }
    stop() {
      this.onresult({ results: [{ isFinal: true, 0: { transcript: 'The final words.' } }] })
      this.onend()
    }
  }
  const stop = recognize('en-US', vi.fn(), vi.fn(), Speech)
  instance.onresult({ results: [{ isFinal: false, 0: { transcript: 'unfinished' } }] })
  expect(await stop(true)).toBe('The final words.')
})
