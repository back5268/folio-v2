import { useFolio } from '../stores/useFolio'

const synth = window.speechSynthesis
let utterance, watchdog
export function stopSpeech() {
  if (!utterance) return
  clearTimeout(watchdog)
  utterance = null
  synth.cancel()
  useFolio.setState({ speaking: null })
}
export function voices() {
  return synth?.getVoices().filter((v) => /^en[-_]/i.test(v.lang)) ?? []
}

export function speak(text) {
  const { preferences, notify } = useFolio.getState()
  const fail = () =>
    notify(
      'Chưa có giọng đọc tiếng Anh. Hãy bật giọng tiếng Anh trên thiết bị hoặc thử trình duyệt khác.',
    )
  if (!synth || !window.SpeechSynthesisUtterance) return fail()
  stopSpeech()
  try {
    const lang = preferences.accent === 'uk' ? 'en-GB' : 'en-US'
    const english = voices()
    const local = english.filter(
      (v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase(),
    )
    if (!english.length) return fail()
    const voice = local.find((v) => v.localService) ?? local[0] ?? english[0]
    if (voice && !local.length)
      notify('Máy chưa có giọng đã chọn. Đang dùng giọng ' + voice.lang + '.')
    const msg = new SpeechSynthesisUtterance(text)
    msg.lang = voice?.lang ?? lang
    if (voice) msg.voice = voice
    msg.rate = preferences.rate
    utterance = msg
    const finish = () => {
      if (utterance !== msg) return
      clearTimeout(watchdog)
      utterance = null
      useFolio.setState({ speaking: null })
    }
    msg.onstart = () => {
      if (utterance === msg) clearTimeout(watchdog)
    }
    msg.onend = finish
    msg.onerror = (event) => {
      if (utterance !== msg) return
      finish()
      if (!['interrupted', 'canceled'].includes(event.error)) fail()
    }
    useFolio.setState({ speaking: text })
    // Some browsers expose SpeechSynthesis but never dispatch an error or start event.
    watchdog = setTimeout(() => {
      if (utterance === msg) {
        stopSpeech()
        fail()
      }
    }, 4000)
    synth.speak(msg)
  } catch {
    stopSpeech()
    fail()
  }
}
