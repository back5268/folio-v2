// Short sine notes with a soft attack. SpeechSynthesis has its own independent controls.
export const tones = {
  correct: [523, 659],
  incorrect: [330, 294],
  card: [440],
  lesson: [440, 554, 659],
  test: [523, 659, 784],
}
let context
let interacted = false
let playing = []
export function hasInteracted() {
  return interacted
}
export function armFeedback(e, prefs) {
  if (!e.isTrusted) return
  interacted = true
  if (!prefs.sound || !prefs.volume) return
  try {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    context ??= new Audio()
    if (context.state === 'suspended') context.resume().catch(() => {})
  } catch {
    /* The visual response works on its own. */
  }
}
export function silence() {
  for (const node of playing) node.disconnect()
  playing = []
}
export function playCue(name, { sound, volume }) {
  if (
    !context ||
    !interacted ||
    !sound ||
    !volume ||
    document.hidden ||
    context.state !== 'running'
  )
    return
  try {
    silence()
    const now = context.currentTime
    for (const [i, hz] of tones[name].entries()) {
      const node = context.createOscillator()
      const envelope = context.createGain()
      const start = now + i * 0.085
      node.type = 'sine'
      node.frequency.value = hz
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime((0.095 * volume) / 100, start + 0.012)
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.18)
      node.connect(envelope)
      envelope.connect(context.destination)
      node.start(start)
      node.stop(start + 0.19)
      playing.push(envelope)
    }
  } catch {
    /* Audio availability must never change grading or storage. */
  }
}
