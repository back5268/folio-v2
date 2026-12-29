import { tokens, equivalentTokens } from './normalize.js'

// Walk back through the edit matrix. Only expose the expected tokens to the hint/answer UI.
export function align(expected, actual) {
  const n = expected.length,
    m = actual.length
  const d = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1))
  for (let i = 0; i <= n; i++) d[i][0] = i
  for (let j = 1; j <= m; j++) d[0][j] = j
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + Number(expected[i - 1] !== actual[j - 1]),
      )
    }
  const diff = []
  let i = n,
    j = m
  while (i || j) {
    const equal = i && j && expected[i - 1] === actual[j - 1]
    if (i && j && d[i][j] === d[i - 1][j - 1] + (equal ? 0 : 1)) {
      diff.push({
        type: equal ? 'correct' : 'incorrect',
        expected: expected[--i],
        actual: actual[--j],
      })
    } else if (i && d[i][j] === d[i - 1][j] + 1)
      diff.push({ type: 'missing', expected: expected[--i] })
    else diff.push({ type: 'extra', actual: actual[--j] })
  }
  const distance = d[n][m]
  return {
    diff: diff.reverse(),
    distance,
    accuracy: n ? Math.max(0, 1 - distance / n) * 100 : 0,
    correct: n > 0 && distance === 0,
  }
}
export function score(sentence, input, equivalents) {
  const answers = [sentence?.text, ...(sentence?.acceptedAnswers ?? [])]
  let best
  for (const answer of answers) {
    // Keep "it has" contexts (e.g. "it's been") intact.
    const expand =
      sentence?.expandItIs ??
      /\bit(?:\s+is|['’]s\s+(?:a|an|the|my|your|his|her|our|their|cold|hot|warm|sunny|rainy|late|early|easy|hard|nice|time|near))\b/i.test(
        answer,
      )
    const expected = equivalentTokens(answer, expand, equivalents)
    if (!expected.length) continue
    const result = align(expected, equivalentTokens(input, expand, equivalents))
    if (!best || result.accuracy > best.accuracy) best = result
    if (result.correct) break
  }
  return best ?? align([], tokens(input))
}
// Each input has its own boundary. Moving both words into one box cannot pass.
export function gradeSlots(slots, answers = [], rules) {
  const diff = slots.map((expected, i) => {
    const actual = answers?.[i]?.trim()
    const correct = score({ text: expected }, actual, rules).correct
    return { expected, actual, type: correct ? 'correct' : actual ? 'incorrect' : 'missing' }
  })
  const distance = diff.filter((r) => r.type !== 'correct').length
  return { diff, distance, correct: distance === 0, accuracy: 100 * (1 - distance / slots.length) }
}
