import { scopeOf, scopeSuffix, selectedTopics } from './library'
import { groups, shuffle } from './practice'

export const combinedId = 'combined/study'
export function combinedKey(topics, ids) {
  return combinedId + scopeSuffix(scopeOf(selectedTopics(topics, ids)))
}
export const filters = {
  all: 'Tất cả từ',
  new: 'Chưa học',
  learning: 'Đang học',
  weak: 'Chưa nhớ',
  due: 'Đến hạn ôn tập',
  saved: 'Đã lưu vào Sổ tay',
  incorrect: 'Hay sai',
}
export const orders = {
  balanced: 'Phân bổ đều và trộn ngẫu nhiên',
  shuffle: 'Ngẫu nhiên',
  topic: 'Theo thứ tự chủ đề',
  weak: 'Ưu tiên từ yếu và hay sai',
}

export function scopes(lib, topicIds) {
  const selected = new Set(topicIds)
  const result = Object.fromEntries(Object.keys(filters).map((key) => [key, []]))
  for (const w of lib.words) {
    if (!selected.has(w.topicId)) continue
    const status = lib.status(w.id)
    result.all.push(w)
    if (!status.studied) result.new.push(w)
    if (status.studied && (status.weak || lib.cards[w.id]?.state !== 2)) result.learning.push(w)
    if (lib.entries[w.id]?.saved) result.saved.push(w)
    for (const flag of ['weak', 'due', 'incorrect']) {
      if (status[flag]) result[flag].push(w)
    }
  }
  return result
}

function buckets(words) {
  const byTopic = new Map()
  for (const w of shuffle(words)) {
    if (!byTopic.has(w.topicId)) byTopic.set(w.topicId, [])
    byTopic.get(w.topicId).push(w)
  }
  return shuffle([...byTopic.values()])
}

// If one topic owns more than half the remaining cards, it must be drawn now
// to leave a chance of separating all its cards. Otherwise pick a random topic.
export function interleave(words, previous) {
  const pool = buckets(words)
  const result = []
  while (pool.length) {
    const available = pool.filter((b) => b[0].topicId !== previous)
    const choices = available.length ? available : pool
    const dominant = choices.find((b) => 2 * b.length > words.length - result.length)
    const bucket = dominant ?? choices[Math.floor(Math.random() * choices.length)]
    const word = bucket.pop()
    result.push(word)
    previous = word.topicId
    if (!bucket.length) pool.splice(pool.indexOf(bucket), 1)
  }
  return result
}

export function mixRemaining({ ids, index, original, mixed }, words) {
  const prefix = ids.slice(0, index)
  if (mixed) {
    const passed = new Set(prefix)
    return prefix.concat(original.filter((id) => !passed.has(id)))
  }
  const tail = interleave(words.slice(index), words[index - 1]?.topicId)
  // Prefer another word of the same topic to preserve the interleaving.
  if (tail.length > 1 && tail[0].id === ids[index]) {
    const other = tail.findIndex((w, i) => i > 0 && w.topicId === tail[0].topicId)
    if (other < 0) tail.push(tail.shift())
    else [tail[0], tail[other]] = [tail[other], tail[0]]
  }
  return prefix.concat(tail.map((w) => w.id))
}

export function planWords(words, { size, order }, lib) {
  if (order === 'topic') return [...words]
  if (order === 'weak') {
    const score = (w) => {
      const { weak, incorrect } = lib.status(w.id)
      return [Number(incorrect), Number(weak), lib.entries[w.id]?.wrong || 0]
    }
    const scores = new Map(words.map((w) => [w.id, score(w)]))
    return shuffle(words).sort((a, b) => {
      const x = scores.get(a.id),
        y = scores.get(b.id)
      return y[0] - x[0] || y[1] - x[1] || y[2] - x[2]
    })
  }
  let ordered
  if (order === 'balanced') {
    // Keep the rotation across round boundaries, even for rounds smaller than
    // the number of topics. Empty topics drop out without consuming a slot.
    const byType = new Map()
    for (const bucket of buckets(words)) {
      const type = bucket[0].contentType
      if (!byType.has(type)) byType.set(type, [])
      byType.get(type).push(bucket)
    }
    const types = shuffle([...byType.values()])
    ordered = []
    while (types.length) {
      const queue = types.shift()
      const bucket = queue.shift()
      ordered.push(bucket.pop())
      if (bucket.length) queue.push(bucket)
      if (queue.length) types.push(queue)
    }
  } else ordered = shuffle(words)
  const result = []
  for (const batch of groups(ordered, size)) {
    result.push(...interleave(batch, result.at(-1)?.topicId))
  }
  return result
}

export function blankPrompt(word) {
  if (word.practice) return word.practice.before + '_____' + word.practice.after
  if (!word.example) return ''
  const token = word.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const prompt = word.example.replace(
    new RegExp('(?<![\\p{L}\\p{N}])' + token + '(?![\\p{L}\\p{N}])', 'giu'),
    '_____',
  )
  return prompt === word.example || !/[a-z]/i.test(prompt) ? '' : prompt
}

export function roundStats(session, words) {
  const outcomes = new Map()
  const errors = new Set()
  for (const view of [...Object.values(session.views), session]) {
    for (const [id, rating] of Object.entries(view.ratings)) outcomes.set(id, rating >= 3)
    for (const { wordId, correct } of view.answers) {
      outcomes.set(wordId, correct)
      if (!correct) errors.add(wordId)
    }
  }
  const weak = words.filter((w) => outcomes.get(w.id) === false)
  return {
    studied: outcomes.size,
    remembered: outcomes.size - weak.length,
    weak,
    wrong: words.filter((w) => errors.has(w.id)),
  }
}
