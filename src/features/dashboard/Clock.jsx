import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { listeningDB as db } from '../../database/listening'
import { useClock, configureClock } from './tracking'
import { names, totals, clock } from './time'
import './dashboard.css'
export function useToday() {
  const state = useClock(),
    { day, live, config } = state
  const data = useLiveQuery(
    async () => ({
      rows: await db.study.where('day').equals(day).toArray(),
      manual: await db.manual.where('day').equals(day).toArray(),
    }),
    [day],
  )
  const rows = new Map(data?.rows.map((r) => [r.id, r]))
  live.filter((r) => r.day === day).forEach((r) => rows.set(r.id, r))
  return { ...state, today: totals([...rows.values()], data?.manual, config) }
}
export function Pause() {
  const paused = useClock((s) => s.config.paused)
  return (
    <button className="text-link" onClick={() => configureClock({ paused: !paused })}>
      {paused ? 'Tiếp tục tính giờ' : 'Tạm dừng tính giờ'}
    </button>
  )
}
export default function Clock() {
  const { today, running, elapsed } = useToday()
  const [open, set] = useState(false)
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
        title={
          'Hôm nay ' +
          clock(today.active) +
          ' · Phiên ' +
          clock(elapsed) +
          ' · ' +
          (names[running] ?? 'Tạm dừng')
        }
        aria-expanded={open}
        onClick={() => set(!open)}
      >
        {running ? '● ' : ''}
        {clock(today.active)}
      </button>
      {open && (
        <div className="paper">
          <strong>{names[running] ?? 'Tạm dừng'}</strong>
          <p>Hôm nay · {clock(today.active)}</p>
          <p>Phiên này · {clock(elapsed)}</p>
          <Pause />
          <Link to="/" onClick={() => set(false)}>
            Xem Dashboard
          </Link>
        </div>
      )}
    </div>
  )
}
