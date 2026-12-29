import { listeningDB as db } from '../../database/listening'
import { dayOf, start, shift } from './time'
export const elapsed = (row, now = Date.now()) =>
  !row
    ? 0
    : row.spans.reduce((n, [a, b]) => n + b - a, 0) +
      (row.since == null ? 0 : Math.max(0, now - row.since))

// Serialize changes in IndexedDB, including read/check/write. Reject stale commands
// (e.g. a second Save, or an old dialog left open while another tab resumed).
export function command(action, expected, values = {}, now = Date.now()) {
  return db.transaction('rw', db.focus, async () => {
    const row = await db.focus.get('current')
    if (row?.rev !== expected?.rev) return null
    const rev = crypto.randomUUID()
    if (action === 'start' && !row) {
      const draft = {
        id: 'current',
        sessionId: crypto.randomUUID(),
        rev,
        startedAt: now,
        since: now,
        spans: [],
      }
      await db.focus.add(draft)
      return draft
    }
    if (!row) return null
    if (action === 'cancel') {
      await db.focus.delete('current')
      return true
    }
    if (action === 'save' && row.since == null && values.module && values.duration > 0) {
      await db.focus.add({ ...row, ...values, id: row.sessionId })
      await db.focus.delete('current')
      return true
    }
    if (action === 'pause' && row.since != null) {
      const end = Math.max(now, row.since)
      row.spans.push([row.since, end])
      row.endedAt = end
      row.since = null
    } else if (action === 'resume' && row.since == null) row.since = Math.max(now, row.endedAt)
    else return null
    row.rev = rev
    await db.focus.put(row)
    return row
  })
}
// Corrections trim the end first. Extra time entered manually belongs to the closing day.
export function portions(row) {
  const days = new Map()
  let remaining = row.duration
  const add = (day, n) => days.set(day, (days.get(day) ?? 0) + n)
  for (const [a, b] of row.spans) {
    let t = a
    while (t < b && remaining > 0) {
      const day = dayOf(t)
      const dt = Math.min(remaining, b - t, start(shift(day, 1)) - t)
      add(day, dt)
      remaining -= dt
      t += dt
    }
  }
  if (remaining > 0) add(dayOf(row.endedAt), remaining)
  return [...days].map(([day, duration]) => ({ day, duration, module: row.module }))
}
