import { studySound } from '../features/dashboard/noise'
import { feedbackDelay } from './feedback'

let cancel
export function stopSpeech() {
  cancel?.()
}

export function playSpeech(text, preferences, notify, setSpeaking) {
  stopSpeech()
  if (!preferences.speechVolume) return
  window.dispatchEvent?.(new Event('folio:pronounce'))
  const synth = window.speechSynthesis
  const fail = () =>
    notify(
      'Chưa có giọng đọc tiếng Anh. Hãy bật giọng tiếng Anh trên thiết bị hoặc thử trình duyệt khác.',
    )
  if (!synth || !window.SpeechSynthesisUtterance) return fail()
  try {
    const lang = preferences.accent === 'uk' ? 'en-GB' : 'en-US'
    const english = synth.getVoices().filter((v) => /^en[-_]/i.test(v.lang))
    const local = english.filter(
      (v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase(),
    )
    if (!english.length) return fail()
    const voice = local.find((v) => v.localService) ?? local[0] ?? english[0]
    if (!local.length) notify('Máy chưa có giọng đã chọn. Đang dùng giọng ' + voice.lang + '.')
    const msg = new SpeechSynthesisUtterance(text)
    msg.lang = voice.lang
    msg.voice = voice
    msg.rate = preferences.rate
    msg.volume = preferences.speechVolume / 100
    let timer,
      started = false
    const finish = () => {
      if (cancel !== stop) return
      clearTimeout(timer)
      studySound('vocab', false)
      cancel = null
      setSpeaking(null)
    }
    const stop = () => {
      finish()
      if (started) {
        try {
          synth.cancel()
        } catch {
          /* A missing speech service must not block feedback. */
        }
      }
    }
    msg.onstart = () => {
      if (cancel === stop) clearTimeout(timer)
    }
    msg.onend = finish
    msg.onerror = (event) => {
      if (cancel !== stop) return
      finish()
      if (!['interrupted', 'canceled'].includes(event.error)) fail()
    }
    studySound('vocab', true)
    cancel = stop
    setSpeaking(text)
    const start = () => {
      if (cancel !== stop) return
      if (document.hidden) return finish()
      // Some engines expose voices but dispatch neither start nor error.
      timer = setTimeout(() => {
        if (cancel !== stop) return
        stop()
        fail()
      }, 4000)
      try {
        started = true
        synth.speak(msg)
      } catch {
        stop()
        fail()
      }
    }
    // A newly revealed flashcard may request speech just as its rating chime begins.
    const delay = feedbackDelay()
    if (delay > 0) timer = setTimeout(start, delay)
    // Let a card replaced in the same render cancel its pending request first.
    else queueMicrotask(start)
  } catch {
    stopSpeech()
    fail()
  }
}
