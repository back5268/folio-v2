import { db, uid } from './db'
import { combinedId, combinedKey, planWords } from '../services/combined'
import { scopeOf, scopeSuffix } from '../services/library'
import { makeQuestions, makeMatches } from '../services/practice'

export function createSession(topicId, mode, words, catalog, opts = {}) {
  const run = uid()
  const ordered = [...words]
  if (mode === 'learn' && topicId !== 'combined') {
    const score = (w) =>
      Number(!!opts.status?.(w.id).weak) * 1000 + (opts.entries?.[w.id]?.wrong || 0)
    ordered.sort((a, b) => score(b) - score(a))
  }
  const ids = ordered.map((w) => w.id)
  if (topicId === 'notebook' || topicId === 'due') topicId += scopeSuffix(scopeOf(words))
  const session = {
    id: topicId === 'combined' ? combinedId : topicId + '/' + mode,
    mode,
    topicId,
    run,
    root: opts.root || run,
    ids,
    original: ids,
    index: 0,
    ratings: {},
    answers: [],
    done: false,
    updated: Date.now(),
    group: opts.group ?? null,
    size: opts.size ?? words.length,
  }
  if (mode === 'matching')
    session.matches = makeMatches(ordered, catalog.words, topicId === 'combined')
  else if (!['flashcards', 'list'].includes(mode))
    session.questions = makeQuestions(
      ordered,
      mode === 'blank' ? 'writing' : mode,
      words,
      catalog.words,
    )
  return session
}
// One replaceable session holds the remaining queue and the current batch.
// Switching modes parks the previous exercise, including its run ID and answers.
export function beginCombined(lib, words, { topicIds, size, order, filter, mode }) {
  const remaining = planWords(words, { size, order }, lib).map((w) => w.id)
  return nextCombined(lib, {
    mode,
    size,
    plan: { topicIds, order, filter, remaining, createdAt: Date.now() },
  })
}

export function nextCombined(catalog, { id, plan, mode, size }) {
  const n = size || plan.remaining.length
  const words = plan.remaining.slice(0, n).map((id) => catalog.byId[id])
  return {
    ...createSession('combined', mode, words, catalog, { size }),
    id: id ?? combinedKey(catalog.topics, plan.topicIds),
    plan: { ...plan, remaining: plan.remaining.slice(n) },
    views: {},
  }
}

export function repeatCombined(catalog, session, words, mode = session.mode) {
  return {
    ...createSession('combined', mode, words, catalog, { size: session.size, root: session.root }),
    id: session.id,
    plan: session.plan,
    views: {},
  }
}

export function switchCombined(catalog, session, mode) {
  const { plan, views, ...current } = session
  const saved = { ...views, [current.mode]: current }
  const next =
    saved[mode] ??
    createSession(
      'combined',
      mode,
      current.ids.map((id) => catalog.byId[id]),
      catalog,
      {
        size: current.size,
        root: current.root,
      },
    )
  delete saved[mode]
  return { ...next, id: session.id, plan, views: saved }
}

export function writeSession(session) {
  return db.sessions.put({ ...session, updated: Date.now() })
}
// A log ID belongs to exactly one word in one run, even after shuffle or reload.
export async function rate(session, id, rating, at = Date.now()) {
  const { scheduleCard } = await import('../services/scheduler')
  const key = session.run + ':' + id
  return db.transaction('rw', db.cards, db.reviews, db.sessions, async () => {
    if (await db.reviews.get(key)) return false
    const before = await db.cards.get(id)
    const early = before?.due > at
    const { card, log } = early ? { card: before } : await scheduleCard(before, id, rating, at)
    const decline = !!before && !early && card.stability < before.stability
    await db.cards.put({
      ...card,
      rating,
      latest: key,
      again: (before?.again || 0) + Number(rating === 1),
      relapses: (before?.relapses || 0) + Number(!early && card.state === 3 && before?.state !== 3),
      declines: (before?.declines || 0) + Number(decline),
      recovered: rating >= 3 ? (before?.recovered || 0) + 1 : 0,
    })
    await db.reviews.add({ id: key, cardId: id, at, before: before ?? null, rating, early, log })
    await writeSession(session)
    return true
  })
}
export async function undo(session) {
  const id = session.lastRated
  const key = session.run + ':' + id
  return db.transaction('rw', db.cards, db.reviews, db.sessions, async () => {
    const row = await db.reviews.get(key)
    if (!row || (await db.cards.get(id))?.latest !== key)
      throw Error('Thẻ đã có lượt đánh giá mới hơn.')
    if (row.before) await db.cards.put(row.before)
    else await db.cards.delete(id)
    await db.reviews.delete(key)
    const ratings = { ...session.ratings }
    delete ratings[id]
    const next = {
      ...session,
      ratings,
      lastRated: null,
      index: session.ids.indexOf(id),
      done: false,
    }
    await writeSession(next)
    return next
  })
}
export function answer(session, result) {
  return db.transaction('rw', db.entries, db.attempts, db.sessions, async () => {
    const id = result.wordId
    const key = session.run + ':' + id
    if (await db.attempts.get(key)) return false
    const old = (await db.entries.get(id)) ?? { id }
    const row = {
      ...old,
      total: (old.total || 0) + 1,
      wrong: old.wrong || 0,
      mistakes: old.mistakes || 0,
      streak: result.correct ? (old.streak || 0) + 1 : 0,
      lastCorrect: result.correct,
    }
    const at = Date.now()
    if (!result.correct) {
      row.wrong++
      row.lastWrong = at
      row.fixed = false
      if (row.lastFailedRun !== session.root) row.mistakes++
      row.lastFailedRun = session.root
    }
    await db.entries.put(row)
    await db.attempts.add({ ...result, id: key, at, mode: session.mode, root: session.root })
    await writeSession(session)
    return true
  })
}

// Read old mixed runs without writing during startup. Removing a retired card
// shifts the cursor, so count only the surviving cards preceding that position.
export function activeSession(saved, catalog) {
  if (!saved || saved.mode === 'usage') return null
  const active = (id) => !!catalog.byId[id]
  const oldPlan = saved.plan
  if (saved.ids.every(active) && (!oldPlan || oldPlan.remaining.every(active))) return saved
  const plan = oldPlan && { ...oldPlan, remaining: oldPlan.remaining.filter(active) }
  if (!saved.ids.some(active)) {
    return plan?.remaining.length ? nextCombined(catalog, { ...saved, plan }) : null
  }
  function project(view) {
    const ids = view.ids.filter(active)
    const answers = view.answers.filter((a) => active(a.wordId))
    const result = {
      ...view,
      ids,
      answers,
      index: Math.min(view.ids.slice(0, view.index).filter(active).length, ids.length - 1),
      original: view.original.filter(active),
      ratings: Object.fromEntries(Object.entries(view.ratings).filter(([id]) => active(id))),
    }
    if (!active(view.lastRated)) delete result.lastRated
    if (!active(view.feedback?.wordId)) delete result.feedback
    if (view.questions) result.questions = view.questions.filter((q) => active(q.wordId))
    if (view.matches) {
      result.matches = view.matches
        .map((m) => ({ ids: m.ids.filter(active), right: m.right.filter(active) }))
        .filter((m) => m.ids.length)
      const solved = new Set(answers.map((a) => a.wordId))
      const next = result.matches.findIndex((m) => m.ids.some((id) => !solved.has(id)))
      result.index = next < 0 ? result.matches.length - 1 : next
      result.done = next < 0
    }
    return result
  }
  const session = project(saved)
  if (plan) {
    session.plan = plan
    session.views = Object.fromEntries(
      Object.entries(saved.views).map(([key, v]) => [key, project(v)]),
    )
  }
  return session
}
