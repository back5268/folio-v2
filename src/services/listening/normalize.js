// Only unambiguous forms. Other readings belong in the sentence's acceptedAnswers.
const contractions = new Map(
  Object.entries({
    "i'm": 'i am',
    "you're": 'you are',
    "we're": 'we are',
    "they're": 'they are',
    "i've": 'i have',
    "you've": 'you have',
    "we've": 'we have',
    "they've": 'they have',
    "can't": 'cannot',
    "won't": 'will not',
    "shan't": 'shall not',
    "let's": 'let us',
  }),
)
export function words(text) {
  return typeof text === 'string'
    ? (text
        .normalize('NFKC')
        .toLowerCase()
        .replace(/[‘’ʼ]/g, "'")
        .match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+|[.:]\d+)*/gu) ?? [])
    : []
}
export function tokens(text, expandIt = false) {
  return words(text).flatMap((w) => {
    if (expandIt && w === "it's") return ['it', 'is']
    if (contractions.has(w)) return contractions.get(w).split(' ')
    if (/^(is|are|was|were|do|does|did|have|has|had|could|should|would|must|need)n't$/.test(w))
      return [w.slice(0, -3), 'not']
    if (/^(i|he|she|it|you|we|they)'ll$/.test(w)) return [w.slice(0, -3), 'will']
    return [w]
  })
}

// Replace only complete token sequences, never digits inside a different number.
export function equivalentTokens(text, expandIt, rules = []) {
  let result = tokens(text, expandIt)
  for (const { written, spoken } of rules) {
    const from = tokens(written, expandIt)
    const to = tokens(spoken, expandIt)
    if (!from.length || !to.length || result.length > 1000) continue
    const next = []
    for (let i = 0; i < result.length;) {
      if (from.every((w, j) => result[i + j] === w)) {
        next.push(...to)
        i += from.length
      } else next.push(result[i++])
    }
    if (next.length <= 1000) result = next
  }
  return result
}
