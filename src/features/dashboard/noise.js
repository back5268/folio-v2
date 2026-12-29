import { create } from 'zustand'
export const defaults = { id: 'focusAudio', enabled: false, kind: 'brown', volume: 25, loop: true }
export const useNoise = create(() => ({ playing: false }))
const notify = (error) => useNoise.setState({ error })
const blockers = new Set()
let ctx, source, gain, channel
function bus() {
  if (!channel && globalThis.window?.BroadcastChannel) {
    channel = new BroadcastChannel('folio-focus-sound')
    channel.onmessage = ({ data }) => {
      silence()
      if (data === 'focus' && blockers.size) channel.postMessage('mute')
    }
  }
  return channel
}
export function silence() {
  if (source) {
    source.onended = null
    source.stop()
    source = null
  }
  gain = null
  if (ctx) {
    ctx.close().catch(() => {})
    ctx = null
  }
  useNoise.setState({ playing: false })
}
// Study audio takes priority. Resumption is explicit to avoid unexpected sound.
export function studySound(owner, active) {
  if (active) {
    blockers.add(owner)
    silence()
    bus()?.postMessage('mute')
  } else blockers.delete(owner)
}
export function tune(settings) {
  if (source) {
    source.loop = settings.loop
    gain.gain.setTargetAtTime(settings.volume / 500, ctx.currentTime, 0.02)
  }
}
export function playNoise(settings) {
  useNoise.setState({ error: null })
  silence()
  if (!settings.enabled) return
  if (blockers.size) return notify('Hãy dừng âm thanh bài học hoặc microphone trước.')
  try {
    bus()?.postMessage('focus')
    const context = (ctx = new AudioContext())
    const buffer = context.createBuffer(1, context.sampleRate * 30, context.sampleRate)
    const data = buffer.getChannelData(0)
    let y = 0
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1
      y = (y + 0.02 * white) / 1.02
      data[i] =
        (settings.kind === 'brown' ? 3 * y : white * 0.52) *
        Math.min(1, i / 800, (data.length - 1 - i) / 800)
    }
    source = context.createBufferSource()
    source.buffer = buffer
    gain = context.createGain()
    gain.gain.value = 0
    source.connect(gain).connect(context.destination)
    tune(settings)
    source.onended = silence
    source.start()
    useNoise.setState({ playing: true })
    context.resume().catch(() => {
      if (context === ctx) {
        silence()
        notify('Không phát được âm thanh tập trung.')
      }
    })
  } catch {
    silence()
    notify('Trình duyệt chưa phát được âm thanh tập trung.')
  }
}
