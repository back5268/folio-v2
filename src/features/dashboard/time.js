export const names = {
  vocabulary: 'Từ vựng',
  grammar: 'Ngữ pháp',
  listening: 'Listening',
  speaking: 'Speaking',
  notebook: 'Sổ tay',
  writing: 'Writing',
}
export const initial = {
  goals: [120, 360, 360, 360, 360, 360, 120],
  enabled: true,
  idle: 2,
  include: false,
  manual: true,
  paused: false,
}
export const dayOf = (at = Date.now()) => new Date(at + 7 * 3600000).toISOString().slice(0, 10)
export const start = (day) => Date.parse(day + 'T00:00:00+07:00')
export const shift = (day, n) => dayOf(start(day) + n * 86400000)
export const clock = (ms) =>
  [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
export function split(row) {
  const parts = []
  let t = row.startedAt
  while (t < row.endedAt) {
    const day = dayOf(t),
      end = Math.min(row.endedAt, start(day) + 86400000)
    parts.push({ ...row, id: row.id + '-' + day, day, startedAt: t, endedAt: end })
    t = end
  }
  return parts
}
// A sweep of the interval endpoints gives the union even across devices or tab races.
// Latest active interaction takes precedence, passive playback has its own union.
export function totals(rows, manual = [], config = initial) {
  const points = [],
    open = new Set()
  for (const r of rows) {
    points.push([r.startedAt, r, true], [r.endedAt, r, false])
  }
  const result = { active: 0, passive: 0, extra: 0, manual: 0, skills: {}, activities: {} }
  const add = (o, k, v) => (o[k] = (o[k] ?? 0) + v)
  let prev
  for (const [t, r, on] of points.sort((a, b) => a[0] - b[0])) {
    const dt = t - prev
    if (open.size && dt > 0) {
      const active = [...open].filter((r) => !r.passive)
      if (active.length !== open.size) result.passive += dt
      if (active.length) {
        const a = active.at(-1)
        result.active += dt
        add(result.skills, a.module, dt)
        add(result.activities, a.activity, dt)
      } else result.extra += dt
    }
    if (on) open.add(r)
    else open.delete(r)
    prev = t
  }
  for (const r of manual) {
    result.manual += r.duration
    if (config.manual) add(result.skills, r.module, r.duration)
  }
  result.total =
    result.active + (config.include ? result.extra : 0) + (config.manual ? result.manual : 0)
  return result
}
export function cutoff(last, now, deadline) {
  return now - last > 15000 || now < last ? last : Math.max(last, Math.min(now, deadline))
}
export function classify(path) {
  const [, module, id, mode] = path.split('/')
  if (module === 'grammar' || module === 'notebook')
    return { module, activity: 'read', lessonId: id }
  if (module === 'vocabulary' && id) return { module, activity: mode ?? 'list', lessonId: id }
  if (module === 'listening' && mode)
    return {
      module: ['shadowing', 'role-play'].includes(mode) ? 'speaking' : 'listening',
      activity: mode,
      lessonId: id,
    }
  if (module === 'speaking' && mode && id !== 'history')
    return { module, activity: id, lessonId: mode }
}
