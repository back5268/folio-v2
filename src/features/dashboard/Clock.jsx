import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { listeningDB as db } from '../../database/listening'
import { onFailure } from '../../stores/useFolio'
import { clock, dayOf } from './time'
import { command, elapsed } from './focus'
import { defaults, playNoise, silence } from './noise'
import './dashboard.css'
export function useFocus() {
  const state = useLiveQuery(
    async () => ({
      draft: await db.focus.get('current'),
      audio: (await db.settings.get('focusAudio')) ?? defaults,
    }),
    [],
  )
  const [, refresh] = useState(0)
  useEffect(() => {
    const tick = () => refresh((n) => n + 1)
    const timer = setInterval(tick, state?.draft?.since != null ? 500 : 15000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [state?.draft?.since])
  const { draft, audio } = state ?? {}
  const running = draft?.since != null
  async function act(action, values) {
    try {
      const result = await command(action, draft, values)
      if (result && ['start', 'resume'].includes(action))
        playNoise((await db.settings.get('focusAudio')) ?? defaults)
      else if (result) silence()
      return result
    } catch (error) {
      onFailure(error)
    }
  }
  return { day: dayOf(), ready: !!state, draft, audio, running, act, time: clock(elapsed(draft)) }
}
export default function Clock() {
  const { draft, running, act, time, audio } = useFocus()
  const [open, set] = useState(false)
  useEffect(() => {
    if (!running || !audio?.enabled) silence()
  }, [running, audio?.enabled])
  useEffect(() => {
    const close = (e) => {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !e.target?.closest?.('.time-menu')))
        set(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [])
  return (
    <div className="time-menu">
      <button
        aria-label="Đồng hồ học tập"
        title="Focus Mode"
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {draft ? (running ? '● ' : 'Ⅱ ') + time : 'Focus'}
      </button>
      {open && (
        <div className="paper">
          <strong>{running ? 'Đang tập trung' : draft ? 'Tạm dừng' : 'Chưa bắt đầu'}</strong>
          {draft && (
            <button className="text-link" onClick={() => act(running ? 'pause' : 'resume')}>
              {running ? 'Tạm dừng' : 'Tiếp tục'}
            </button>
          )}
          <Link to="/" onClick={() => set(false)}>
            Về Focus
          </Link>
        </div>
      )}
    </div>
  )
}
