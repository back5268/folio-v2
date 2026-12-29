import { score, gradeSlots } from './scoring.js'
export function newSession(lesson) {
  return {
    lessonId: lesson.id,
    sessionId: crypto.randomUUID(),
    startedAt: null,
    completedAt: null,
    elapsed: 0,
    cursor: lesson.sentences[0].id,
    records: {},
    review: null,
    summary: false,
  }
}
export function emptyRecord(session, id) {
  return {
    lessonId: session.lessonId,
    sessionId: session.sessionId,
    sentenceId: id,
    startedAt: Date.now(),
    completedAt: null,
    firstAnswer: null,
    firstAttemptAccuracy: null,
    firstAttemptListenCount: null,
    latestAnswer: null,
    latestAccuracy: null,
    attemptCount: 0,
    listenCount: 0,
    hintUsed: false,
    answerRevealed: false,
    skipped: false,
    completed: false,
    needsReview: false,
    lastPracticedAt: null,
    draft: '',
  }
}
export const ended = (r) => Boolean(r?.completed || r?.skipped || r?.answerRevealed)
export function status(r) {
  if (!r) return 'new'
  if (r.answerRevealed) return 'revealed'
  if (r.skipped) return 'skipped'
  if (r.completed) {
    if (r.hintUsed) return 'helped'
    if (r.attemptCount > 1) return 'fixed'
    return r.firstAttemptListenCount > 1 ? 'replayed' : 'first'
  }
  return r.attemptCount || r.needsReview ? 'wrong' : 'active'
}
export function updateRecord(r, sentence, action, value, equivalents) {
  const row = { ...r, lastPracticedAt: Date.now() }
  switch (action) {
    case 'listen':
      row.listenCount++
      break
    case 'blanks':
      row.blanks = value
      row.slotResults = null
      row.draft = value.join(' ')
      break
    case 'input':
      row.draft = value
      break
    case 'hint':
      row.hintUsed = true
      row.hint = value
      break
    case 'skip':
      row.skipped = true
      row.needsReview = true
      break
    case 'reveal':
      if (sentence.slots) row.reviewWords = sentence.slots
      row.answerRevealed = true
      row.needsReview = true
      break
    case 'check': {
      const result = sentence.slots
        ? gradeSlots(sentence.slots, row.blanks, equivalents)
        : score(sentence, row.draft, equivalents)
      if (sentence.slots) {
        row.slotResults = result.diff.map((r) => r.type === 'correct')
        row.checkedBlanks = row.blanks
        if (!row.attemptCount) row.firstBlanks = row.blanks
        row.reviewWords = [
          ...new Set([
            ...(row.reviewWords ?? []),
            ...result.diff.filter((r) => r.type !== 'correct').map((r) => r.expected),
          ]),
        ]
      }
      if (!row.attemptCount) {
        row.firstAnswer = row.draft
        row.firstAttemptAccuracy = result.accuracy
        row.firstAttemptListenCount = row.listenCount
      }
      row.attemptCount++
      row.latestAnswer = row.draft
      row.latestAccuracy = result.accuracy
      row.completed = result.correct
      row.needsReview = !result.correct || row.hintUsed || row.attemptCount > 1
      if (row.completed) row.completedAt = Date.now()
      break
    }
  }
  return row
}
export function practice(session, sentence, action, value, equivalents) {
  const id = sentence.id
  const review = session.review
  const previous = session.records[id]
  const current = review ? previous?.retry : previous
  const row = updateRecord(
    current ?? emptyRecord(session, id),
    sentence,
    action,
    value,
    equivalents,
  )
  const record = review
    ? {
        ...previous,
        retry: row,
        needsReview: !row.completed || row.hintUsed,
        lastPracticedAt: row.lastPracticedAt,
      }
    : row
  return {
    ...session,
    startedAt: session.startedAt ?? row.startedAt,
    records: { ...session.records, [id]: record },
  }
}
export function stats(lesson, session) {
  const rows = lesson.sentences.map((s) => session?.records[s.id])
  const count = (fn) => rows.filter((r) => r && fn(r)).length
  const mean = (fn) => rows.reduce((sum, r) => sum + (r ? (fn(r) ?? 0) : 0), 0) / rows.length
  const review = lesson.sentences.filter((_, i) => rows[i]?.needsReview)
  const first = count((r) => status(r) === 'first')
  const done = count(ended)
  const independent = count((r) => r.completed && !r.hintUsed && !r.answerRevealed)
  return {
    total: rows.length,
    done,
    first,
    independent,
    review,
    state:
      independent === rows.length ? 'Hoàn thành' : session?.startedAt ? 'Đang học' : 'Chưa học',
    firstAccuracy: mean((r) => r.firstAttemptAccuracy),
    latest: mean((r) => r.latestAccuracy),
    listens: mean((r) => r.listenCount),
    hints: count((r) => r.hintUsed),
    revealed: count((r) => r.answerRevealed),
    mistakes: lesson.sentences.filter(
      (_, i) => rows[i]?.firstAttemptAccuracy != null && rows[i].firstAttemptAccuracy < 100,
    ),
  }
}
export function beginReview(session, list) {
  const records = { ...session.records }
  for (const { id } of list) records[id] = { ...records[id], retry: null }
  return { ...session, summary: false, records, review: list.map((s) => s.id), cursor: list[0].id }
}
export function reconcile(session, before, after) {
  if (!session) return
  const previous = new Map(before.sentences.map((s) => [s.id, s]))
  const records = {}
  let changed = false
  for (const s of after.sentences) {
    const r = session.records[s.id]
    if (!r) continue
    const old = previous.get(s.id)
    if (
      old?.text !== s.text ||
      old.speakerId !== s.speakerId ||
      (session.lessonId.endsWith(':word') &&
        JSON.stringify(old.targetWords) !== JSON.stringify(s.targetWords))
    ) {
      records[s.id] = { ...emptyRecord(session, s.id), needsReview: true }
      changed = true
    } else records[s.id] = r
  }
  const cursor = after.sentences.find((s) => s.id === session.cursor)?.id ?? after.sentences[0].id
  const resume =
    changed ||
    before.sentences.length !== after.sentences.length ||
    after.sentences.some((s) => !previous.has(s.id))
  return {
    ...session,
    records,
    cursor,
    ...(resume ? { summary: false, review: null, completedAt: null } : {}),
  }
}
