import 'fake-indexeddb/auto'
import { expect, test, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { score } from '../services/listening/scoring'
import { template, jsonSchema } from '../services/listening/model'
import { validateBook } from '../services/listening/exchange'
import {
  seeds,
  commitImport,
  planImport,
  readLibrary,
  resetLesson,
} from '../services/listening/repository'
import { practice, newSession, stats } from '../services/listening/progress'
import { listeningDB } from '../database/listening'
import { db } from '../database/db'
import { createEngine } from '../services/listening/engine'
import { cast, englishVoices } from '../services/listening/voices'

test.each([
  ['We work.', 'We work.', 0],
  ['We work.', '  WE   work!?', 0],
  ['She goes to work by bus every day.', 'She goes work by bus every day.', 1],
  ['I usually spend an hour learning English.', 'I usually spend a hour learning English.', 1],
  ['We work here', 'We all work here', 1],
  ['I saw a red bus', 'We saw big red buses', 3],
  ['a cat', 'a cats', 1],
  ['I worked', 'I work', 1],
  ['He works', 'He work', 1],
  ['I’m sure you don’t know', 'I am sure you do not know', 0],
  ["She doesn't go", 'She does not go', 0],
  ["I can't go", 'I cannot go', 0],
  ["I've got it", 'I have got it', 0],
  ["You're kind", 'You are kind', 0],
  ["It's cold", 'It is cold', 0],
  ['It is cold', "It's cold", 0],
  ["It's been fun", 'It is been fun', 2],
  ["I'd like", 'I would like', 2],
  ["He's gone", 'He has gone', 2],
  ["She'd go", 'She would go', 2],
  ['hello', '', 1],
])('alignment %s against %s', (text, input, distance) => {
  const r = score({ text }, input)
  expect(r.distance).toBe(distance)
  expect(r.correct).toBe(!distance)
})
test('classifies only the actual mistakes and handles alternatives', () => {
  const check = (text, value) => score({ text }, value).diff.filter((t) => t.type !== 'correct')
  expect(check('I spend an hour', 'I spend a hour')).toEqual([
    { type: 'incorrect', actual: 'a', expected: 'an' },
  ])
  expect(check('go to work', 'go work')).toEqual([{ type: 'missing', expected: 'to' }])
  expect(check('go home', 'go to home')).toEqual([{ type: 'extra', actual: 'to' }])
  expect(
    score({ text: 'I work at six', acceptedAnswers: ['I work at 6'] }, 'I work at 6').correct,
  ).toBe(true)
  expect(score({ text: '' }, '').correct).toBe(false)
  expect(score({ text: 'one two three four' }, 'one two four').accuracy).toBe(75)
})
test('published schema, template and the bilingual sample catalog agree', () => {
  expect(jsonSchema()).toEqual(JSON.parse(readFileSync('listening.schema.json', 'utf8')))
  expect(validateBook(template)).toHaveLength(1)
  expect(seeds.slice(0, 12).map((l) => l.sentences.length)).toEqual([
    10, 12, 12, 10, 12, 12, 14, 12, 14, 12, 16, 16,
  ])
  expect(new Set(seeds.map((l) => l.id)).size).toBe(30)
  expect(seeds.flatMap((l) => l.sentences).filter((s) => s.translation)).toHaveLength(332)
})
test('invalid references, identifiers, timing and versions fail with locations', () => {
  expect(() => validateBook({})).toThrow()
  for (const patch of [
    { speakerId: 'x' },
    { id: 's02' },
    { text: '' },
    { audio: 'blob:foo.mp3' },
    { startTime: 2, endTime: 1 },
  ]) {
    const value = structuredClone(template)
    Object.assign(value.lessons[0].sentences[0], patch)
    expect(() => validateBook(value)).toThrow(patch.id ? /câu 2/ : /câu 1/)
  }
})
test('first attempt survives correction and update, copies never replace personal data', async () => {
  const [lesson] = validateBook(template)
  await db.entries.put({ id: 'test', note: 'note' })
  await db.grammar.put({ id: 'test', step: 2 })
  await commitImport(planImport([lesson], []))
  const duplicate = planImport([lesson], [lesson])
  expect(duplicate[0].action).toBe('skip')
  expect(await commitImport(duplicate)).toBe(0)
  duplicate[0].action = 'copy'
  await commitImport(duplicate)
  let session = newSession(lesson)
  const [a, b] = lesson.sentences
  for (const [action, value] of [
    ['listen'],
    ['input', 'test'],
    ['check'],
    ['listen'],
    ['input', a.text],
    ['check'],
  ])
    session = practice(session, a, action, value)
  session = practice(session, b, 'reveal')
  expect(session.records[a.id]).toMatchObject({
    listenCount: 2,
    firstAttemptListenCount: 1,
    attemptCount: 2,
    firstAnswer: 'test',
    latestAccuracy: 100,
    firstAttemptAccuracy: 0,
  })
  expect(stats(lesson, session).independent).toBe(1)
  await listeningDB.progress.put(session)
  duplicate[0].action = 'update'
  b.text = 'A revised sentence.'
  await commitImport(duplicate)
  const { progress, lessons } = await readLibrary()
  expect(lessons).toHaveLength(32)
  expect(progress.get(lesson.id).records[a.id]).toEqual(session.records[a.id])
  expect(progress.get(lesson.id).records[b.id]).toMatchObject({
    needsReview: true,
    completed: false,
    answerRevealed: false,
  })
  expect(progress.get(lesson.id)).not.toHaveProperty('key')
  await commitImport(duplicate)
  await resetLesson(lesson.id)
  expect(await listeningDB.progress.get(lesson.id)).toBeUndefined()
  expect(await listeningDB.history.where('lessonId').equals(lesson.id).count()).toBe(3)
  expect(await db.entries.get('test')).toHaveProperty('note', 'note')
  expect(await db.grammar.get('test')).toHaveProperty('step', 2)
})
test('English voices, locale fallback, no voices, failed audio and superseded playback', async () => {
  const voices = ['Zira', 'David', 'Alex'].map((name) => ({ name, lang: 'en-US' }))
  expect(englishVoices({ getVoices: () => [{ lang: 'vi-VN' }] })).toEqual([])
  expect(cast([{}, {}, {}], voices).map((c) => c.voice)).toEqual(voices)
  expect(cast([{}], voices, [{ id: 'gone', lang: 'en-US' }])[0].fallback).toBe(true)
  const report = vi.fn(),
    done = vi.fn(),
    messages = []
  const player = createEngine({
    report,
    change: vi.fn(),
    getAudio: async () => {
      throw Error()
    },
  })
  const l = seeds[0]
  const play = (s = l.sentences[0]) => player.play('test', l, s, { volume: 100, speed: 1 }, done)
  play()
  expect(report).toHaveBeenCalled()
  vi.stubGlobal('speechSynthesis', {
    getVoices: () => voices,
    speak: (m) => messages.push(m),
    cancel: vi.fn(),
  })
  vi.stubGlobal('SpeechSynthesisUtterance', class {})
  try {
    play({ ...l.sentences[0], audio: 'lost.mp3' })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(messages).toHaveLength(1)
    const stale = messages[0].onend
    play()
    stale()
    expect(done).not.toHaveBeenCalled()
    messages[1].onend()
    expect(done).toHaveBeenCalledTimes(1)
  } finally {
    player.stop()
    vi.unstubAllGlobals()
  }
})
test('lesson time spellings use complete word boundaries', () => {
  const row = { text: 'I get home at half past five.' }
  const rules = [{ written: '5:30', spoken: 'half past five' }]
  expect(score(row, 'I get home at 5:30.', rules).correct).toBe(true)
  expect(score(row, 'I get home at 15:30.', rules).correct).toBe(false)
  expect(score(row, 'I get home at 5:30.').correct).toBe(false)
})
test('a new source interrupts waits and the previous unresolved Blob', async () => {
  const done = vi.fn(),
    report = vi.fn()
  let release
  const player = createEngine({
    getAudio: () =>
      new Promise((r) => {
        release = r
      }),
    change: vi.fn(),
    report,
  })
  player.play('test', seeds[0], { audio: 'test.wav' }, {}, done)
  player.wait('test', 0, done)
  player.stop()
  release(null)
  await new Promise((resolve) => setTimeout(resolve, 5))
  expect(done).not.toHaveBeenCalled()
  expect(report).not.toHaveBeenCalled()
})
test('shuffle changes only the lesson order, incorrect-only keeps mistakes corrected later', async () => {
  const { buildQueue } = await import('../services/listening/playlist')
  const lessons = seeds.slice(0, 3)
  const config = { ids: lessons.map((l) => l.id), random: true }
  const queue = buildQueue(lessons, new Map(), config)
  for (const entry of queue) expect(entry.sentences).toEqual(entry.lesson.sentences)
  const lesson = lessons[0],
    [sentence] = lesson.sentences
  const session = practice(
    practice(newSession(lesson), sentence, 'input', 'not right'),
    sentence,
    'check',
  )
  const corrected = practice(practice(session, sentence, 'input', sentence.text), sentence, 'check')
  const wrong = buildQueue(lessons, new Map([[lesson.id, corrected]]), { ...config, wrong: true })
  expect(wrong).toEqual([{ lesson, sentences: [sentence] }])
})
