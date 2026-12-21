// Both controls are percentages. Incorrect answers use 80/85 of the SFX setting.
export const audioDefaults = { speechVolume: 100, volume: 85 }
export const tones = {
  correct: [523, 659],
  incorrect: [330, 294],
  card: [440],
  lesson: [440, 554, 659],
  test: [523, 659, 784],
}
const balance = { correct: 1, incorrect: 80 / 85, card: 0.9, lesson: 0.78, test: 0.78 }
let context
let interacted = false
let playing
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

export function feedbackDelay() {
  return playing ? Math.max(0, (playing.end - context.currentTime) * 1000) : 0
}

export function silence() {
  if (!playing) return
  const { bus, nodes, start } = playing
  playing = null
  // Fade before stopping even the notes that have not yet started.
  const now = context.currentTime
  if (now <= start) {
    bus.disconnect()
    for (const node of nodes) node.stop(now)
    return
  }
  bus.gain.setValueAtTime(bus.gain.value, now)
  bus.gain.linearRampToValueAtTime(0, now + 0.006)
  for (const node of nodes) node.stop(now + 0.007)
}

export function playCue(name, { sound, volume }) {
  if (
    !context ||
    !interacted ||
    !sound ||
    !volume ||
    document.hidden ||
    context.state !== 'running' ||
    !Object.hasOwn(tones, name)
  )
    return false
  try {
    silence()
    const now = context.currentTime
    const bus = context.createGain()
    bus.gain.value = 0.29 * (volume / 100) * balance[name]
    bus.connect(context.destination)
    const cue = { bus, nodes: [], start: now, end: now }
    playing = cue
    for (const [i, hz] of tones[name].entries()) {
      const node = context.createOscillator()
      const envelope = context.createGain()
      const start = now + i * 0.085
      node.type = 'sine'
      node.frequency.value = hz
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(1, start + 0.012)
      envelope.gain.exponentialRampToValueAtTime(0.75, start + 0.04)
      envelope.gain.exponentialRampToValueAtTime(0.23, start + 0.08)
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + 0.18)
      node.connect(envelope)
      envelope.connect(bus)
      node.start(start)
      cue.end = start + 0.19
      node.stop(cue.end)
      cue.nodes.push(node)
    }
    cue.nodes.at(-1).onended = () => {
      bus.disconnect()
      if (playing === cue) playing = null
    }
    return true
  } catch {
    /* Audio availability must never change grading or storage. */
    return false
  }
}
