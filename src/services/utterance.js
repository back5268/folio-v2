import { englishVoices } from './listening/voices.js'

// Both vocabulary and listening share the browser's speech queue. Only the
// owner of an unfinished utterance may cancel it. A normal end just detaches.
export function createUtterance({ text, volume, rate, select, onStart, onEnd, onError }) {
  const synth = globalThis.speechSynthesis
  let message,
    timer,
    closed = false
  function close(interrupt) {
    if (closed) return
    closed = true
    clearTimeout(timer)
    synth?.removeEventListener?.('voiceschanged', ready)
    if (!message) return
    message.onstart = message.onend = message.onerror = null
    if (interrupt) {
      try {
        synth.cancel()
      } catch {
        // Some devices lose the voice service during playback.
      }
    }
  }
  function fail(reason, interrupt = false) {
    if (closed) return
    close(interrupt)
    onError(reason)
  }
  function speak(voice, deadline) {
    if (closed) return
    try {
      // An interrupted platform voice can still own the output queue. Don't
      // submit a replacement until the browser has released it.
      if (synth.speaking || synth.pending) {
        if (performance.now() >= deadline) return fail('busy')
        timer = setTimeout(() => speak(voice, deadline), 16)
        return
      }
      if (synth.paused) synth.resume()
      const next = new SpeechSynthesisUtterance(text)
      next.voice = voice
      next.lang = voice.lang
      next.rate = rate
      next.volume = volume
      next.onstart = () => {
        if (closed) return
        clearTimeout(timer)
        onStart?.()
      }
      next.onend = () => {
        if (closed) return
        close(false)
        onEnd()
      }
      next.onerror = (event) => fail(event?.error ?? 'speech')
      timer = setTimeout(() => fail('timeout', true), 6000)
      message = next
      synth.speak(next)
    } catch {
      fail('speech')
    }
  }
  let selected = false
  function ready() {
    if (closed || selected) return
    const voices = englishVoices(synth)
    if (!voices.length) return
    selected = true
    clearTimeout(timer)
    synth.removeEventListener?.('voiceschanged', ready)
    const voice = select(voices)
    if (!voice) return fail('voices')
    speak(voice, performance.now() + 600)
  }
  function start() {
    if (closed || selected) return
    if (!synth || !globalThis.SpeechSynthesisUtterance) return fail('voices')
    // Some engines publish an empty list or other languages first.
    synth.addEventListener?.('voiceschanged', ready)
    timer = setTimeout(() => {
      ready()
      if (!selected) fail('voices')
    }, 1800)
    ready()
  }
  return {
    start,
    stop: () => close(true),
    pause: () => synth.pause(),
    resume: () => synth.resume(),
  }
}
