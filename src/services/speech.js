import { studySound } from '../features/dashboard/noise'
import { feedbackDelay } from './feedback'
import { createUtterance } from './utterance'

let cancel
export function stopSpeech() {
  cancel?.()
}

export function playSpeech(text, preferences, notify, setSpeaking) {
  stopSpeech()
  if (!preferences.speechVolume) return
  window.dispatchEvent?.(new Event('folio:pronounce'))
  let timer
  function finish() {
    if (cancel !== stop) return
    clearTimeout(timer)
    cancel = null
    studySound('vocab', false)
    setSpeaking(null)
  }
  function stop() {
    finish()
    voice.stop()
  }
  const voice = createUtterance({
    text,
    volume: preferences.speechVolume / 100,
    rate: preferences.rate,
    select(voices) {
      const lang = preferences.accent === 'uk' ? 'en-gb' : 'en-us'
      const local = voices.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang)
      const selected = local.find((v) => v.localService) ?? local[0] ?? voices[0]
      if (!local.length) notify('Máy chưa có giọng đã chọn. Đang dùng giọng ' + selected.lang + '.')
      return selected
    },
    onEnd: finish,
    onError(reason) {
      finish()
      if (reason === 'voices')
        notify(
          'Chưa có giọng đọc tiếng Anh. Hãy bật giọng tiếng Anh trên thiết bị hoặc thử trình duyệt khác.',
        )
      else if (!['interrupted', 'canceled'].includes(reason))
        notify('Không đọc được từ. Hãy thử lại hoặc chọn giọng khác.')
    },
  })
  studySound('vocab', true)
  cancel = stop
  setSpeaking(text)
  const start = () => {
    if (cancel !== stop) return
    if (document.hidden) return stop()
    voice.start()
  }
  const delay = feedbackDelay()
  if (delay > 0) timer = setTimeout(start, delay)
  else queueMicrotask(start)
}
