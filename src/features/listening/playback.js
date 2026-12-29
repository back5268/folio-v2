import { studySound } from '../dashboard/noise'
import { create } from 'zustand'
import { createEngine } from '../../services/listening/engine'
import { getAudio } from '../../services/listening/repository'
import { defaults } from '../../services/listening/model'
import { listeningDB as db } from '../../database/listening'
import { notify, onFailure } from '../../stores/useFolio'
import { stopSpeech } from '../../services/speech'
export const usePlayback = create(() => ({ phase: 'idle', owner: null }))
export const engine = createEngine({
  getAudio,
  report: notify,
  interrupt: stopSpeech,
  change: (phase, owner) => {
    studySound('lesson', !!owner && phase !== 'idle')
    usePlayback.setState({ phase, owner })
  },
})
export const useOptions = create(() => ({ ...defaults, ready: false }))
export function configure(change) {
  useOptions.setState(change)
  db.settings.put({ id: 'options', value: useOptions.getState() }).catch(onFailure)
}
export function optionsFor(lesson) {
  const o = useOptions.getState()
  return { ...o, speed: o.speed ?? lesson.defaultSpeed ?? (lesson.level === 'B1' ? 1 : 0.8) }
}
export async function initOptions() {
  if (!useOptions.getState().ready) {
    const row = await db.settings.get('options')
    useOptions.setState({ ...row?.value, ready: true })
  }
}
