import { z } from 'zod'
import { listeningDB as db } from './listening'
import { validateBook } from '../services/listening/exchange'
import { dayOf, names } from '../features/dashboard/time'
const id = z.string().min(1),
  num = z.number().nonnegative(),
  day = z.iso.date(),
  skill = z.enum(Object.keys(names))
const session = z.looseObject({
  lessonId: id,
  sessionId: id,
  cursor: id,
  elapsed: num,
  records: z.record(id, z.looseObject({ draft: z.string(), attemptCount: num, listenCount: num })),
  review: z.array(id).nullable(),
})
const setting = z.discriminatedUnion('id', [
  z.looseObject({
    id: z.literal('clock'),
    value: z.looseObject({
      idle: num.min(1).max(10),
      goals: z.array(num.max(1440)).length(7),
      paused: z.boolean(),
    }),
  }),
  z.looseObject({
    id: z.literal('mic'),
    lang: z.enum(['en-GB', 'en-US']).optional(),
    policy: z.enum(['off', 'last', 'favorite', 'all']).optional(),
  }),
  z.looseObject({
    id: z.literal('options'),
    value: z.looseObject({ voices: z.array(z.unknown()), volume: num.max(100), gap: num }),
  }),
  z.looseObject({
    id: z.literal('playlist'),
    value: z.looseObject({ ids: z.array(id), times: num, repeat: id }),
  }),
  z.object({ id: z.literal('lastGrammar'), topic: id }),
  z.object({ id: z.literal('lastSpeaking'), route: id.startsWith('/speaking/') }),
  z.object({
    id: z.literal('selfRead'),
    lesson: z.looseObject({
      id,
      title: id,
      topic: id,
      sentences: z.array(z.looseObject({ text: id, id })),
      speakers: z.array(z.looseObject({ id })),
    }),
  }),
])
const schemas = {
  lessons: z.looseObject({ id }),
  progress: session,
  partial: session,
  history: session.extend({ key: num }),
  settings: setting,
  marks: z.looseObject({ lessonId: id }),
  study: z
    .looseObject({
      id,
      day,
      module: skill,
      activity: id,
      passive: z.boolean(),
      startedAt: num,
      endedAt: num,
      route: z
        .string()
        .regex(/^\/(?!\/)/)
        .optional(),
    })
    .refine(
      (r) =>
        r.endedAt > r.startedAt && r.day === dayOf(r.startedAt) && r.day === dayOf(r.endedAt - 1),
    ),
  manual: z.looseObject({
    id,
    day,
    module: skill,
    duration: num.positive().max(86400000),
    source: id,
    note: z.string().optional(),
  }),
  speaking: z.looseObject({
    id,
    item: id,
    lessonId: id,
    questionId: id,
    type: id,
    topic: id,
    at: num,
    duration: num,
    sessionId: id,
    transcript: z.string(),
    prompt: z.string().optional(),
    reference: z.string().optional(),
    assessment: z.string().optional(),
  }),
  comprehension: z.looseObject({
    id,
    lessonId: id,
    at: num,
    wrong: z.array(id),
    answers: z.record(id, z.string()),
  }),
  events: z.looseObject({ id, day, type: id, at: num }),
}
const keys = Object.keys(schemas)
export function snapshot() {
  return db.transaction('r', keys, async () =>
    Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await db[k].toArray()]))),
  )
}
export function checkExtensions(value) {
  const tables = z.object(Object.fromEntries(keys.map((k) => [k, schemas[k].array()]))).parse(value)
  for (const k of keys) {
    const key = db[k].schema.primKey.keyPath
    if (new Set(tables[k].map((r) => r[key])).size !== tables[k].length)
      throw Error('Trùng ID trong ' + k)
  }
  if (tables.lessons.length)
    tables.lessons = validateBook({ schemaVersion: 2, lessons: tables.lessons })
  return tables
}
export async function writeTables(db, names, tables, policy) {
  await db.transaction('rw', names, async () => {
    for (const name of names) {
      const table = db[name]
      let rows = tables[name]
      if (policy === 'replace') await table.clear()
      else if (policy === 'skip') {
        const ids = new Set(await table.toCollection().primaryKeys())
        rows = rows.filter((r) => !ids.has(r[table.schema.primKey.keyPath]))
      }
      if (policy === 'update') await table.bulkPut(rows)
      else await table.bulkAdd(rows)
    }
  })
}
export const restoreExtensions = (tables, policy) => writeTables(db, keys, tables, policy)
