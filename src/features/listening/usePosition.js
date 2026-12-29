import { useState, useEffect, useRef } from 'react'
import { saveMark } from '../../services/listening/repository'
import { onFailure } from '../../stores/useFolio'

// Keep the current item, order and session together. A refresh as soon as
// the next item is visible must see the committed position in IndexedDB.
export function usePosition(lessonId, mode, initial, key = mode) {
  const [state, set] = useState(initial)
  const pending = useRef(state)
  useEffect(() => {
    saveMark(lessonId, { lastMode: mode, [key]: pending.current }).catch(onFailure)
  }, [lessonId, mode, key])
  async function commit(patch) {
    const next = typeof patch === 'string' ? patch : { ...pending.current, ...patch }
    pending.current = next
    try {
      await saveMark(lessonId, { [key]: next, lastMode: mode })
    } catch (error) {
      onFailure(error)
    }
    if (pending.current === next) set(next)
  }
  return [state, commit]
}
