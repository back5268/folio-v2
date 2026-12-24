import { readFileSync } from 'node:fs'
import { readContent } from '../src/services/content.js'
const levels = ['A1', 'A2']
const read = (name) => new TextDecoder('utf8', { fatal: true }).decode(readFileSync(name))
const vocabulary = Object.fromEntries(levels.map((l) => [l, read('Oxford_' + l + '.tsv')]))
const phrases = Object.fromEntries(levels.map((l) => [l, read('Folio_Phrases_' + l + '.tsv')]))
const patterns = Object.fromEntries(levels.map((l) => [l, read('Folio_Patterns_' + l + '.tsv')]))
const grammar = Object.fromEntries(
  levels.map((l) => [l, JSON.parse(read('Folio_Grammar_' + l + '.json'))]),
)
const { words, topics, lessons, types } = readContent(vocabulary, grammar, phrases, patterns)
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
  lessons: lessons.length,
  practice: lessons.flatMap((l) => l.questions).length,
  final: lessons.flatMap((l) => l.final).length,
  checks: lessons.flatMap((l) => l.extension?.checks ?? []).length,
  types,
})
