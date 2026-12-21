export const normalize = (value) =>
  String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
export const fold = (value) =>
  normalize(value).normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
export function shuffle(items) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[k]] = [copy[k], copy[i]]
  }
  return copy
}
export function gradeText(value) {
  return normalize(value)
    .replace(/[‘’]/g, "'")
    .replace(/[.,?!;:]+/g, ' ')
    .replace(/\b(can't|cannot)\b/g, 'can not')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/n't\b/g, ' not')
    .replace(/'re\b/g, ' are')
    .replace(/'ve\b/g, ' have')
    .replace(/'ll\b/g, ' will')
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\s+/g, ' ')
    .trim()
}
export const spelling = (value) => normalize(value).replace(/[‘’]/g, "'")
export function grade(q, v) {
  if (q.options) return normalize(q.answer) === normalize(v)
  const canonical =
    q.wordId && !q.lessonId && ['write', 'blank'].includes(q.type) ? spelling : gradeText
  return (
    !!normalize(v) &&
    [q.answer, ...(q.alternatives || [])].some((a) => canonical(a) === canonical(v))
  )
}

export function stats(entry = {}, card, now = Date.now()) {
  const due = !!card && card.due <= now
  const incorrect = !!entry.extra || (!entry.fixed && entry.mistakes >= 2 && entry.streak < 3)
  const forgotten =
    !!entry.forget ||
    !!(card && card.recovered < 3 && (card.again >= 2 || card.relapses >= 2 || card.declines >= 2))
  const studied = !!card || !!entry.total
  const weak = incorrect || forgotten || !!(card && card.rating < 3) || entry.lastCorrect === false
  const label = !studied
    ? 'Chưa học'
    : due
      ? 'Đến hạn'
      : card?.state === 3
        ? 'Học lại'
        : weak
          ? 'Cần ôn'
          : card?.state === 2
            ? 'Đã nhớ'
            : 'Đang học'
  return { due, weak, incorrect, forgotten, studied, label }
}
export function groups(words, size) {
  const n = size || words.length || 1
  return Array.from({ length: Math.ceil(words.length / n) }, (_, i) =>
    words.slice(i * n, (i + 1) * n),
  )
}
export function meanings(w) {
  return w.meaning
    .split(';')
    .map((m) => normalize(m.replace(/\([^)]*\)/g, '')))
    .filter(Boolean)
}
export function distinct(a, b) {
  return (
    spelling(a.en) !== spelling(b.en) &&
    !meanings(a).some((x) =>
      meanings(b).some((y) => x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ')),
    )
  )
}
export function makeQuestions(words, mode, pool = words) {
  const choices = shuffle(pool)
  return words.map((w, i) => {
    let type =
      mode === 'writing'
        ? 'write'
        : mode === 'test' || mode === 'learn'
          ? ['meaning', 'english', 'write'][i % 3]
          : ['meaning', 'english'][i % 2]
    const options = [w]
    if (type !== 'write') {
      for (let j = 0; j < choices.length && options.length < 4; j++) {
        const v = choices[(i + j) % choices.length]
        if (options.every((x) => distinct(x, v))) options.push(v)
      }
      if (options.length < 2) type = 'write'
    }
    return {
      wordId: w.id,
      type,
      options: type === 'write' ? [] : shuffle(options.map((v) => v.id)),
    }
  })
}
export function checkWord(w, value, pool) {
  const v = spelling(value)
  return (
    spelling(w.en) === v ||
    pool.some(
      (other) =>
        spelling(other.en) === v &&
        normalize(other.part) === normalize(w.part) &&
        normalize(other.meaning) === normalize(w.meaning),
    )
  )
}
export function makeMatches(words, pool, keepOrder = false) {
  const remaining = new Set(keepOrder ? words : shuffle(words))
  const batches = []
  while (remaining.size) {
    const group = []
    for (const word of remaining) {
      if (group.every((w) => distinct(w, word))) {
        group.push(word)
        remaining.delete(word)
      }
      if (group.length === 5) break
    }
    const ids = group.map((w) => w.id)
    const helper = ids.length === 1 && pool.find((x) => distinct(x, group[0]))
    const right = shuffle(helper ? [...ids, helper.id] : ids)
    batches.push({ ids, right })
  }
  return batches
}
