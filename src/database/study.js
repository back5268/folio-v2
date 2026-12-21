import { db, uid } from './db'
import { makeQuestions, makeMatches } from '../services/practice'

export function createSession(topicId, mode, words, catalog, opts = {}) {
  const run = uid()
  const ordered = [...words]
  if (mode === 'learn') {
    const score = (w) =>
      Number(!!opts.status?.(w.id).weak) * 1000 + (opts.entries?.[w.id]?.wrong || 0)
    ordered.sort((a, b) => score(b) - score(a))
  }
  const ids = ordered.map((w) => w.id)
  const pool = words.length < 4 ? catalog.words : words
  const session = {
    id: topicId + '/' + mode,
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
  if (mode === 'matching') session.matches = makeMatches(ordered, catalog.words)
  else if (mode !== 'flashcards') session.questions = makeQuestions(ordered, mode, pool)
  return session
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
