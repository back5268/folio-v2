import { readFileSync } from 'node:fs'
import { indexReference } from '../src/services/reference.js'
import { readContent } from '../src/services/content.js'
const levels = ['A1', 'A2']
const read = (name) => new TextDecoder('utf8', { fatal: true }).decode(readFileSync(name))
const vocabulary = Object.fromEntries(levels.map((l) => [l, read('Oxford_' + l + '.tsv')]))
const phrases = Object.fromEntries(levels.map((l) => [l, read('Folio_Phrases_' + l + '.tsv')]))
const { words, topics } = readContent(vocabulary, phrases)
const reference = JSON.parse(read('Folio_Grammar_Reference.json'))
const groups = indexReference(reference)
const numbers = groups.slice(0, 12).flatMap((group) => group.topics.map((t) => t.id))
const verbs = groups[12].rows
const rules = reference.rules.sections.flatMap((g) => g.blocks)
if (
  groups.length !== 14 ||
  numbers.length !== 36 ||
  numbers.some((id, i) => id !== 'topic-' + (i + 1))
)
  throw Error('Thiếu chủ điểm ngữ pháp')
if (
  verbs.length !== 60 ||
  new Set(verbs.map((r) => r.id)).size !== 60 ||
  verbs.some((r) => r.cells.length !== 4 || r.cells.some((c) => !c))
)
  throw Error('Bảng động từ bất quy tắc không hợp lệ')
if (rules.length !== 20 || rules.some((rule, i) => !rule.startsWith(i + 1 + '. ')))
  throw Error('Thiếu quy tắc ôn nhanh')
console.log({
  words: words.length,
  datasets: Object.fromEntries(
    [...new Set(topics.map((t) => t.sourceDataset))].map((id) => [
      id,
      {
        items: words.filter((w) => w.sourceDataset === id).length,
        topics: topics.filter((t) => t.sourceDataset === id).length,
      },
    ]),
  ),
  topics: topics.length,
  grammar: {
    groups: groups.length,
    topics: numbers.length,
    verbs: verbs.length,
    rules: rules.length,
  },
})
