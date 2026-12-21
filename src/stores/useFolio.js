import { create } from 'zustand'
import { db } from '../database/db'
import { playSpeech, stopSpeech } from '../services/speech'
import { audioDefaults, playCue, silence } from '../services/feedback'
export const themes = [
  { id: 'pine', name: 'Pine Green', color: '#367866' },
  { id: 'iris', name: 'Iris', color: '#9191c5' },
  { id: 'clay', name: 'Clay', color: '#d98868' },
  { id: 'mist', name: 'Mist', color: '#aacaca' },
]
export const defaults = {
  theme: 'pine',
  scale: 100,
  reduce: false,
  size: 10,
  axis: 'x',
  speed: 420,
  reverse: false,
  autoSpeak: false,
  accent: 'us',
  rate: 0.9,
  sound: true,
  ...audioDefaults,
  view: 'grid',
}
let timer
export function notify(toast) {
  clearTimeout(timer)
  useFolio.setState({ toast })
  timer = setTimeout(() => useFolio.setState({ toast: '' }), 3300)
}
export const onFailure = (e) => notify('Không thể lưu. ' + e.message)
export function cue(name) {
  if (playCue(name, useFolio.getState().preferences)) stopSpeech()
}
export function speak(text) {
  playSpeech(text, useFolio.getState().preferences, notify, (speaking) =>
    useFolio.setState({ speaking }),
  )
}
export const useFolio = create((set, get) => ({
  preferences: defaults,
  toast: '',
  notify,
  speaking: null,
  configure(change) {
    const preferences = { ...get().preferences, ...change }
    if (!preferences.sound || !preferences.volume) silence()
    if (!preferences.speechVolume) stopSpeech()
    set({ preferences })
    db.settings.put({ id: 'preferences', value: preferences }).catch(onFailure)
  },
}))
export async function bootstrap(catalog) {
  const saved = await db.settings.get('preferences')
  const preferences = { ...defaults, ...saved?.value }
  // Legacy installations stored 35 even when the slider was never touched.
  // The presence of speechVolume marks the new scale, including a deliberate 35.
  if (saved?.value.speechVolume == null) {
    if (saved?.value.volume === 35) preferences.volume = audioDefaults.volume
    await db.settings.put({ id: 'preferences', value: preferences })
  }
  useFolio.setState({ catalog, preferences })
}
