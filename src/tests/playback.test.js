import { afterEach, expect, test, vi } from 'vitest'
import { createEngine } from '../services/listening/engine'
import { playSpeech, stopSpeech } from '../services/speech'
const lesson = {
  id: 'lesson',
  speakers: [
    { id: 'a', gender: 'female' },
    { id: 'b', gender: 'male' },
  ],
}
const voices = ['Zira', 'David'].map((name) => ({ name, lang: 'en-US' }))
function setup() {
  vi.useFakeTimers()
  const spoken = []
  const synth = Object.assign(new EventTarget(), {
    getVoices: () => voices,
    cancel: vi.fn(),
    resume: vi.fn(),
    pause: vi.fn(),
    speak(msg) {
      spoken.push(msg)
      msg.onstart()
    },
  })
  vi.stubGlobal('speechSynthesis', synth)
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(text) {
        this.text = text
      }
    },
  )
  const report = vi.fn(),
    done = vi.fn()
  const engine = createEngine({ report, change: vi.fn(), getAudio: async () => new Blob(['mock']) })
  const play = (text, speakerId = 'a', speed = 1) =>
    engine.play('lesson', lesson, { text, speakerId }, { speed, volume: 100 }, done)
  return { synth, spoken, play, engine, report, done }
}
afterEach(() => {
  stopSpeech()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('first English voice can arrive in batches, natural ends do not cancel the next sentence', () => {
  const { synth, play, spoken, report, done } = setup()
  const line = "I usually get up at six o'clock."
  let list = []
  synth.getVoices = () => list
  play(line)
  list = [{ lang: 'vi-VN' }]
  synth.dispatchEvent(new Event('voiceschanged'))
  expect(spoken).toHaveLength(0)
  list = voices
  synth.dispatchEvent(new Event('voiceschanged'))
  synth.dispatchEvent(new Event('voiceschanged'))
  expect(spoken).toHaveLength(1)
  expect(spoken[0].text).toBe(line)
  spoken[0].onend()
  for (const rate of [0.75, 0.8, 1, 1.25]) {
    for (const speaker of ['a', 'b']) {
      vi.advanceTimersByTime(45000)
      play('Hi!', speaker, rate)
      const msg = spoken.at(-1)
      expect(msg).toMatchObject({ text: 'Hi!', rate, voice: voices[speaker === 'a' ? 0 : 1] })
      msg.onend()
    }
  }
  expect(done).toHaveBeenCalledTimes(9)
  expect(report).not.toHaveBeenCalled()
  expect(synth.cancel).not.toHaveBeenCalled()
})

test('replacement waits for cancellation, only the final request starts, late events are ignored', () => {
  const { synth, play, spoken, report, done, engine } = setup()
  play('First.')
  const stale = { ...spoken[0] }
  engine.pause()
  synth.paused = true
  synth.speaking = true
  play('Superseded.')
  vi.advanceTimersByTime(32)
  play('Last.')
  expect(spoken).toHaveLength(1)
  synth.speaking = false
  synth.pending = true
  vi.advanceTimersByTime(32)
  expect(spoken).toHaveLength(1)
  synth.pending = false
  vi.advanceTimersByTime(16)
  expect(synth.resume).toHaveBeenCalledTimes(1)
  expect(spoken.map((m) => m.text)).toEqual(['First.', 'Last.'])
  stale.onend()
  stale.onstart()
  stale.onerror({ error: 'canceled' })
  vi.advanceTimersByTime(6500)
  expect(report).not.toHaveBeenCalled()
  expect(done).not.toHaveBeenCalled()
  expect(engine.owner()).toBe('lesson')
  spoken[1].onend()
  expect(done).toHaveBeenCalledTimes(1)
  expect(synth.cancel).toHaveBeenCalledTimes(1)
})

test('vocabulary waits for voices, releases stopped requests and keeps the latest text', async () => {
  const { synth, spoken, report } = setup()
  vi.stubGlobal('window', { speechSynthesis: synth })
  vi.stubGlobal('document', { hidden: false })
  const speak = (text) => playSpeech(text, { speechVolume: 80, rate: 1 }, report, vi.fn())
  synth.getVoices = () => []
  speak('one')
  await Promise.resolve()
  speak('two')
  await Promise.resolve()
  synth.getVoices = () => voices
  synth.dispatchEvent(new Event('voiceschanged'))
  expect(spoken.map((m) => m.text)).toEqual(['two'])
  expect(spoken[0].volume).toBe(0.8)
  spoken[0].onend()
  vi.runAllTimers()
  expect(synth.cancel).not.toHaveBeenCalled()
  expect(report).not.toHaveBeenCalled()
})

test('file playback needs both the requested seek position and buffered data', async () => {
  const { engine, report } = setup()
  const media = []
  vi.stubGlobal(
    'Audio',
    class {
      constructor() {
        media.push(this)
      }
      duration = 3
      currentTime = 0
      readyState = 1
      pause = vi.fn()
      play = vi.fn(async () => {})
      removeAttribute() {}
    },
  )
  const run = async () => {
    engine.play(
      'lesson',
      { ...lesson, audio: 'lesson.wav' },
      { startTime: 1.2, endTime: 2.1 },
      { speed: 0.8, volume: 100 },
    )
    await Promise.resolve()
    const a = media.at(-1)
    a.onloadedmetadata()
    expect(a.currentTime).toBe(1.2)
    expect(a.play).not.toHaveBeenCalled()
    return a
  }
  const first = await run()
  first.seeking = true
  first.readyState = 4
  first.oncanplay()
  expect(first.play).not.toHaveBeenCalled()
  const late = first.onseeked
  const second = await run()
  first.seeking = false
  late()
  expect(first.play).not.toHaveBeenCalled()
  second.onseeked()
  expect(second.play).not.toHaveBeenCalled()
  second.readyState = 3
  second.oncanplay()
  second.onseeked()
  expect(second.play).toHaveBeenCalledTimes(1)
  expect(second.playbackRate).toBe(0.8)
  engine.stop()
  vi.advanceTimersByTime(10000)
  expect(report).not.toHaveBeenCalled()
})
