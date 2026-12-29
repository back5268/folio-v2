export const voiceKey = (v) => v.voiceURI || v.name + '|' + v.lang
export function englishVoices(synth = globalThis.speechSynthesis) {
  try {
    return (synth?.getVoices() ?? []).filter((v) => /^en([-_]|$)/i.test(v.lang))
  } catch {
    return []
  }
}
const names = {
  female: /\b(samantha|susan|zira|aria|karen|jenny|salli|victoria|ava|female)\b/i,
  male: /\b(david|alex|daniel|guy|mark|fred|ryan|male)\b/i,
}
const locale = (s) => s?.toLowerCase().replace('_', '-')
export function cast(speakers, voices, choices = []) {
  const used = new Set()
  return speakers.map((speaker, i) => {
    const chosen = choices[i]
    const requested = voices.find((v) => voiceKey(v) === chosen?.id)
    const lang = locale(chosen?.lang || speaker.locale || 'en-US')
    const gender = speaker.gender ?? ['female', 'male'][i]
    function weight(v) {
      return (
        (locale(v.lang) === lang ? 10 : 0) +
        (names[gender]?.test(v.name) ? 3 : 0) +
        (v.localService ? 1 : 0)
      )
    }
    const free = voices.filter(
      (v) =>
        !used.has(voiceKey(v)) &&
        !choices.slice(0, speakers.length).some((c) => c?.id === voiceKey(v)),
    )
    const pool =
      chosen && !requested && voices.some((v) => locale(v.lang) === lang)
        ? voices.filter((v) => locale(v.lang) === lang)
        : free.length
          ? free
          : voices
    const voice = requested ?? [...pool].sort((a, b) => weight(b) - weight(a))[0]
    const shared = voice && used.has(voiceKey(voice))
    if (voice) used.add(voiceKey(voice))
    return {
      voice,
      fallback:
        !!voice &&
        ((!!chosen && !requested) || (!requested && (shared || locale(voice.lang) !== lang))),
    }
  })
}
