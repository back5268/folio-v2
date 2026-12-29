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
const small = new Set(
  'a an the this that it i you me he she we they my his her our your is are am was were do does have has at for in on and or of with to'.split(
    ' ',
  ),
)
export function mask(sentence, catalog = []) {
  const list = words(sentence.text)
  const specified = sentence.targetWords?.flatMap(words) ?? []
  const ranked = list
    .map((w, i) => {
      const type = catalog.find((row) => row.en === w)?.part ?? ''
      const weight = small.has(w)
        ? 0
        : /\bverb\b/.test(type) || /ing$|ed$/.test(w)
          ? 4
          : /\b(noun|adjective)\b/.test(type)
            ? 3
            : 2
      return {
        i,
        priority: specified.includes(w) && list.indexOf(w) === i ? 100 : weight + w.length / 100,
      }
    })
    .sort((a, b) => b.priority - a.priority)
  const count = Math.min(list.length < 6 ? 1 : 2, specified.length || 2)
  const hidden = ranked
    .slice(0, count)
    .map((r) => r.i)
    .sort((a, b) => a - b)
  // Keep punctuation and capitalization around each input.
  const pieces = [...sentence.text.matchAll(/[\p{L}\p{N}]+(?:['’‘ʼ][\p{L}\p{N}]+|[.:]\d+)*/gu)]
  if (pieces.length !== list.length) return { list, hidden, display: list, suffix: [], prefix: '' }
  const suffix = pieces.map((m, i) =>
    sentence.text.slice(m.index + m[0].length, pieces[i + 1]?.index).trim(),
  )
  return {
    list,
    hidden,
    display: pieces.map((m) => m[0]),
    suffix,
    prefix: sentence.text.slice(0, pieces[0]?.index),
  }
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
