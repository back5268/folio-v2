import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { activeSession } from '../database/study'
import { db } from '../database/db'
import { useFolio } from '../stores/useFolio'
import { stats } from '../services/practice'

export function useNow() {
  const [now, set] = useState(Date.now)
  useEffect(() => {
    const tick = () => set(Date.now())
    const timer = setInterval(tick, 10000)
    window.addEventListener('focus', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [])
  return now
}
export function useLibrary() {
  const catalog = useFolio((s) => s.catalog)
  const now = useNow()
  const snapshot = useLiveQuery(async () => {
    const [entries, cards, sessions] = await Promise.all([
      db.entries.toArray(),
      db.cards.toArray(),
      db.sessions.orderBy('updated').reverse().toArray(),
    ])
    return {
      entries: Object.fromEntries(entries.map((e) => [e.id, e])),
      cards: Object.fromEntries(cards.map((c) => [c.id, c])),
      sessions: sessions
        .map((s) => activeSession(s, catalog))
        .filter((s) => s && (!s.done || s.plan?.remaining.length)),
    }
  }, [catalog])
  if (!snapshot) return null
  const { entries, cards } = snapshot
  return { ...catalog, ...snapshot, status: (id) => stats(entries[id], cards[id], now) }
}
