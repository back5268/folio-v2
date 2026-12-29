import { snapshot, checkExtensions, restoreExtensions, writeTables } from './extensions'
import { oldLessons, oldPatterns } from '../services/legacy'
import { z } from 'zod'
import { blankPrompt, combinedId, combinedKey, filters, orders } from '../services/combined'
import { db, personal } from './db'
const id = z.string().min(1),
  num = z.number(),
  int = z.int().nonnegative(),
  bool = z.boolean(),
  grade = int.min(1).max(4)
const mode = z.enum([
  'flashcards',
  'learn',
  'quiz',
  'writing',
  'matching',
  'test',
  'list',
  'blank',
  'usage',
])
const card = z.looseObject({
  id,
  cardId: id,
  due: num,
  last_review: num,
  stability: num,
  difficulty: num,
  state: int.max(3),
  reps: int,
  lapses: int,
  scheduledDays: num,
  learningStep: int,
  rating: grade,
  latest: id,
  again: int,
  relapses: int,
  declines: int,
  recovered: int,
})
const activities = ['choice', 'gap', 'fix', 'order', 'translation']
const activity = z.enum(activities).optional()
const answer = z.object({ wordId: id, value: z.string(), correct: bool, activity })
const response = z.object({ id, value: id, correct: bool.nullable() })
const ids = z
  .array(id)
  .min(1)
  .refine((v) => new Set(v).size === v.length)
const filter = z.enum(Object.keys(filters))
const order = z.enum(Object.keys(orders))
const view = z.object({
  id,
  topicId: id,
  mode,
  run: id,
  root: id,
  ids,
  original: ids,
  group: int.nullable(),
  size: int.optional(),
  index: int,
  updated: num,
  done: bool,
  ratings: z.record(id, grade),
  lastRated: id.nullable().optional(),
  mixed: bool.optional(),
  answers: z.array(answer),
  feedback: answer.optional(),
  activity,
  pending: id.optional(),
  matches: z.array(z.object({ ids, right: ids })).optional(),
  questions: z
    .array(
      z.object({
        wordId: id,
        type: z.enum(['write', 'english', 'meaning']),
        options: z.array(id),
      }),
    )
    .optional(),
})
const schemas = {
  entries: z.object({
    id,
    note: z.string().optional(),
    saved: bool.optional(),
    forget: bool.optional(),
    extra: bool.optional(),
    fixed: bool.optional(),
    total: int.optional(),
    wrong: int.optional(),
    lastWrong: num.optional(),
    mistakes: int.optional(),
    streak: int.optional(),
    lastCorrect: bool.optional(),
    lastFailedRun: id.optional(),
  }),
  cards: card,
  reviews: z.looseObject({
    id,
    cardId: id,
    at: num,
    rating: grade,
    before: card.nullable(),
    early: bool,
  }),
  attempts: answer.extend({ id, at: num, mode, root: id }),
  grammar: z.object({
    id,
    step: int.max(6),
    checks: z.record(id, id).optional(),
    seen: z.array(int.max(4)),
    wrong: z.array(id),
    completed: bool,
    reviewing: bool.optional(),
    practice: z.array(response).max(5),
    test: z.array(response).max(2),
    history: z.array(
      z.object({ type: z.enum(['test', 'practice']), at: num, rows: z.array(response) }),
    ),
  }),
  sessions: view.extend({
    plan: z
      .object({
        topicIds: ids,
        remaining: z.array(id),
        createdAt: num,
        order,
        filter,
      })
      .optional(),
    views: z.record(id, view).optional(),
  }),
  settings: z.object({
    id: z.literal('preferences'),
    value: z.object({
      libraryLevel: z.enum(['A1', 'A2']).optional(),
      libraryType: z.enum(['all', 'word', 'phrase', 'pattern']).optional(),
      combined: z.object({ size: int, order, filter, mode }).optional(),
      theme: z.enum(['pine', 'iris', 'clay', 'mist']),
      view: z.enum(['grid', 'list']),
      size: int,
      axis: z.enum(['x', 'y']),
      scale: int.min(90).max(120),
      reduce: bool,
      speed: int.max(1000),
      reverse: bool,
      autoSpeak: bool,
      accent: z.enum(['us', 'uk']),
      rate: num.min(0.5).max(2),
      sound: bool,
      volume: int.max(100),
      speechVolume: int.max(100).optional(),
    }),
  }),
}
const original = () =>
  db.transaction('r', personal, async () => ({
    format: 'folio-v2',
    version: 1,
    exportedAt: Date.now(),
    tables: Object.fromEntries(
      await Promise.all(personal.map(async (name) => [name, await db[name].toArray()])),
    ),
  }))
export async function backup() {
  const [base, extensions] = await Promise.all([original(), snapshot()])
  return { ...base, schemaVersion: 2, extensions }
}
function requireValid(ok) {
  if (!ok) throw Error('Tệp không hợp lệ hoặc không tương thích với thư viện này.')
}
export async function inspectBackup(payload) {
  requireValid(payload?.format === 'folio-v2' && payload.version === 1 && payload.tables)
  requireValid(
    payload.schemaVersion === 2 ||
      (payload.schemaVersion === undefined && payload.extensions === undefined),
  )
  const tables = {}
  if (payload.schemaVersion === 2) tables.extensions = checkExtensions(payload.extensions)
  for (const name of personal) {
    const parsed = schemas[name].array().safeParse(payload.tables[name])
    requireValid(
      parsed.success && new Set(parsed.data.map((r) => r.id)).size === parsed.data.length,
    )
    tables[name] = parsed.data
  }
  requireValid(tables.settings.length === 1)
  const words = new Map((await db.words.toArray()).map((w) => [w.id, w]))
  const topics = await db.topics.toArray()
  // A fresh installation must accept backups from before the reference redesign.
  const topicIds = new Set(topics.map((t) => t.id))
  const retired = new Set()
  for (const item of oldPatterns) {
    const { id, level, topicId } = item
    words.set(id, item)
    retired.add(id)
    if (!topicIds.has(topicId)) {
      topics.push({ id: topicId, level, contentType: 'pattern' })
      topicIds.add(topicId)
    }
  }
  const lessons = new Map(oldLessons.map((l) => [l.id, l]))
  const known = (id) => words.has(id)
  for (const e of tables.entries) requireValid(known(e.id) || lessons.has(e.id))
  const reviews = new Map(tables.reviews.map((r) => [r.id, r]))
  for (const c of tables.cards)
    requireValid(known(c.id) && c.id === c.cardId && reviews.get(c.latest)?.cardId === c.id)
  for (const r of tables.reviews)
    requireValid(known(r.cardId) && (!r.before || r.before.id === r.cardId))
  for (const a of tables.attempts) requireValid(known(a.wordId))
  for (const p of tables.grammar) {
    const l = lessons.get(p.id)
    requireValid(l)
    const fits = (rows, test) => rows.every((a, i) => a.id === l.questions[i + (test ? 5 : 0)])
    requireValid(
      Object.entries(p.checks ?? {}).every(
        ([id, value]) => Object.hasOwn(l.checks, id) && l.checks[id].includes(value),
      ) &&
        fits(p.practice, false) &&
        fits(p.test, true) &&
        p.history.every(
          ({ type, rows }) =>
            rows.length === (type === 'test' ? 2 : 5) &&
            fits(rows, type === 'test') &&
            rows.every((a) => a.correct != null),
        ) &&
        p.wrong.every((id) => l.questions.includes(id)),
    )
  }
  const cloze = (id) => retired.has(id) || blankPrompt(words.get(id))
  function checkView(s) {
    requireValid(
      s.ids.every(known) &&
        s.original.length === s.ids.length &&
        s.original.every((id) => s.ids.includes(id)) &&
        s.answers.every((a) => s.ids.includes(a.wordId)) &&
        new Set(s.answers.map((a) => a.wordId)).size === s.answers.length &&
        Object.keys(s.ratings).every((id) => s.ids.includes(id)) &&
        (!s.lastRated || s.ratings[s.lastRated]) &&
        (!s.feedback || s.ids.includes(s.feedback.wordId)),
    )
    if (s.mode === 'usage') requireValid(s.ids.every((id) => retired.has(id)))
    if (s.pending)
      requireValid(
        s.mode === 'usage' &&
          (s.activity ?? activities[s.index % activities.length]) === 'translation' &&
          !s.done &&
          !s.answers[s.index],
      )
    if (s.mode === 'blank') requireValid(s.ids.every(cloze))
    if (s.mode === 'matching')
      requireValid(
        s.matches?.[s.index] &&
          s.matches.every(
            (m) =>
              m.ids.every((id) => s.ids.includes(id) && m.right.includes(id)) &&
              m.right.every(known),
          ) &&
          new Set(s.matches.flatMap((m) => m.ids)).size === s.ids.length,
      )
    else {
      requireValid(s.ids[s.index])
      if (!['flashcards', 'list'].includes(s.mode))
        requireValid(
          s.questions?.length === s.ids.length &&
            s.questions.every(
              (q, i) =>
                q.wordId === s.ids[i] &&
                q.options.every(known) &&
                (q.type === 'write'
                  ? q.options.length === 0
                  : q.options.includes(q.wordId) &&
                    q.options.length > 1 &&
                    new Set(q.options).size === q.options.length),
            ),
        )
    }
  }
  for (const s of tables.sessions) {
    checkView(s)
    if (s.topicId !== 'combined') {
      requireValid(
        !s.plan &&
          !s.views &&
          (topicIds.has(s.topicId) ||
            /^(due|notebook)(-(A1|A2|all)-(word|phrase|pattern|all))?$/.test(s.topicId)) &&
          s.id === s.topicId + '/' + s.mode &&
          s.mode !== 'list',
      )
      continue
    }
    requireValid(
      s.plan &&
        s.views &&
        s.size != null &&
        (s.id === combinedId || s.id === combinedKey(topics, s.plan.topicIds)),
    )
    const selected = new Set(s.plan.topicIds)
    const all = [...s.ids, ...s.plan.remaining]
    const batch = new Set(s.ids)
    requireValid(
      s.plan.topicIds.every((t) => topicIds.has(t)) &&
        new Set(all).size === all.length &&
        all.every((id) => selected.has(words.get(id)?.topicId)) &&
        (s.mode !== 'blank' || all.every(cloze)) &&
        (s.mode !== 'usage' || all.every((id) => retired.has(id))),
    )
    for (const [key, v] of Object.entries(s.views)) {
      requireValid(
        key === v.mode &&
          key !== s.mode &&
          v.id === s.id &&
          v.topicId === s.topicId &&
          v.root === s.root &&
          v.size === s.size &&
          v.ids.length === batch.size &&
          v.ids.every((id) => batch.has(id)),
      )
      checkView(v)
    }
  }
  return tables
}
export async function restore(payload, policy = 'replace') {
  requireValid(['skip', 'update', 'replace'].includes(policy))
  const tables = await inspectBackup(payload)
  // IndexedDB transactions cannot span databases. Roll back the extension store if V2 fails.
  const previous = tables.extensions && (await snapshot())
  if (previous) await restoreExtensions(tables.extensions, policy)
  try {
    await writeTables(db, personal, tables, policy)
  } catch (error) {
    if (previous) await restoreExtensions(previous, 'replace')
    throw error
  }
}
