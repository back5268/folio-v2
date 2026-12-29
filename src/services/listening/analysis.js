import { words } from './normalize.js'
const articles = ['a', 'an', 'the']
const prep = 'in on at of for from with to by about over under after before into through'.split(' ')
export function classifyError({ type, actual: a, expected: b }, dictionary = []) {
  if (type !== 'incorrect') return { missing: 'Thiếu từ', extra: 'Thừa từ', correct: 'Khớp' }[type]
  if (articles.includes(a) && articles.includes(b)) return 'Khác mạo từ'
  if (prep.includes(a) && prep.includes(b)) return 'Khác giới từ'
  const [short, long] = [a, b].sort((x, y) => x.length - y.length)
  const parts = dictionary
    .filter((w) => w.en === short)
    .map((w) => w.part)
    .join(' ')
  const noun = /\bnoun\b/.test(parts),
    verb = /\bverb\b/.test(parts)
  if ([short + 's', short + 'es', short.replace(/y$/, 'ies')].includes(long)) {
    if (noun && !verb) return 'Khác số ít/số nhiều'
    if (verb && !noun) return 'Khác dạng động từ'
  }
  if (
    [
      'am is are was were be been',
      'do did done does',
      'go goes went gone',
      'have has had',
      'take took taken',
      'make made',
      'get got gotten',
      'write wrote written',
      'see saw seen',
    ].some((group) => group.split(' ').includes(a) && group.split(' ').includes(b)) ||
    (verb &&
      [short + 'ed', short + 'd', short + 'ing', short.replace(/e$/, '') + 'ing'].includes(long))
  )
    return 'Khác dạng động từ'
  if (
    long === b &&
    long.length >= 6 &&
    !dictionary.some((w) => w.en === a) &&
    long.replace(/(.)\1/, '$1') === a
  )
    return 'Chính tả'
  if (
    long.length >= 5 &&
    long.length === short.length + 1 &&
    [...long].some((_, i) => long.slice(0, i) + long.slice(i + 1) === short) &&
    !dictionary.some((w) => w.en === a) &&
    dictionary.some((w) => w.en === b)
  )
    return 'Có thể sai chính tả'
  return 'Khác từ trong audio'
}
export function mask(sentence, level) {
  const list = words(sentence.text)
  const count = Math.max(1, Math.round(list.length * (level === 'easy' ? 0.3 : 0.6)))
  const hidden = Array.from({ length: count }, (_, i) =>
    Math.floor(((i + 0.5) * list.length) / count),
  )
  return { list, hidden }
}
export function gradeQuestion(q, value) {
  if (q.type === 'multiple-choice') return value === q.correctOptionId
  if (q.type === 'true-false') return value === String(q.correct)
  return q.acceptedAnswers.some((a) => words(a).join(' ') === words(value).join(' '))
}
// Only suggest a stem that exists with a suitable part of speech in Folio.
export function baseForms(word, catalog) {
  const stems = new Set()
  const irregular = {
    went: 'go',
    gone: 'go',
    saw: 'see',
    seen: 'see',
    did: 'do',
    done: 'do',
    took: 'take',
    taken: 'take',
    had: 'have',
    made: 'make',
    got: 'get',
    bought: 'buy',
    wrote: 'write',
    written: 'write',
  }
  if (irregular[word]) stems.add(irregular[word])
  if (/(ies|ied)$/.test(word)) stems.add(word.slice(0, -3) + 'y')
  for (const suffix of ['s', 'es', 'ing', 'ed'])
    if (word.endsWith(suffix)) {
      const root = word.slice(0, -suffix.length)
      stems.add(root)
      if (suffix === 'ing' || suffix === 'ed') {
        stems.add(root + 'e')
        if (/(.)\1$/.test(root)) stems.add(root.slice(0, -1))
      }
    }
  return [...stems].filter((stem) =>
    catalog.some(
      (w) =>
        (w.en === stem && /\bverb\b/.test(w.part)) ||
        (w.en === stem && word.endsWith('s') && /\bnoun\b/.test(w.part)),
    ),
  )
}
