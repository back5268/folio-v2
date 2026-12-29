import { test, expect } from 'vitest'
import { classify, dayOf, split, initial, totals, cutoff } from '../features/dashboard/time'
test('ten active minutes, idle cutoff, sleep, reload and a closed browser', () => {
  let t = 0
  for (let i = 0; i < 60; i++) t = cutoff(t, t + 10000, Infinity)
  expect(t).toBe(600000)
  expect(cutoff(t, t + 9000, t + 4000)).toBe(t + 4000)
  expect(cutoff(t, t + 3600000, Infinity)).toBe(t)
  expect(
    totals([
      { startedAt: 0, endedAt: t },
      { startedAt: t + 999999, endedAt: t + 1000000 },
    ]).active,
  ).toBe(t + 1)
})
test('a minute either side of midnight in Vietnam', () => {
  const startedAt = Date.parse('2026-12-28T16:59:00Z')
  expect(dayOf(startedAt)).toBe('2026-12-28')
  const parts = split({ id: 'x', startedAt, endedAt: startedAt + 120000 })
  expect(parts.map((p) => [p.day, p.endedAt - p.startedAt])).toEqual([
    ['2026-12-28', 60000],
    ['2026-12-29', 60000],
  ])
})
test('overlapping windows, passive audio, module changes and goals', () => {
  const rows = [
    { startedAt: 0, endedAt: 10, module: 'grammar' },
    { startedAt: 5, endedAt: 20, module: 'speaking' },
    { startedAt: 3, endedAt: 23, passive: true },
  ]
  expect(totals(rows)).toMatchObject({
    total: 20,
    passive: 20,
    skills: { grammar: 5, speaking: 15 },
  })
  expect(totals(rows, [], { ...initial, include: true, goals: [] })).toMatchObject({
    total: 23,
    active: 20,
  })
  expect(classify('/listening/t/shadowing').module).toBe('speaking')
  expect(classify('/listening/t/dictation').module).toBe('listening')
  expect(classify('/listening/t')).toBeUndefined()
  expect(classify('/')).toBeUndefined()
})
