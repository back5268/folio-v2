import { readFileSync, existsSync } from 'node:fs'
import { readContent } from '../src/services/content.js'
const levels = ['A1', 'A2']
const read = (name) => new TextDecoder('utf8', { fatal: true }).decode(readFileSync(name))
const vocabulary = Object.fromEntries(
  levels
    .filter((l) => existsSync('Oxford_' + l + '.tsv'))
    .map((l) => [l, read('Oxford_' + l + '.tsv')]),
)
const grammar = Object.fromEntries(
  levels.map((l) => [l, JSON.parse(read('Folio_Grammar_' + l + '.json'))]),
)
const { words, topics, lessons, types } = readContent(vocabulary, grammar)
console.log({
  words: words.length,
  topics: topics.length,
  lessons: lessons.length,
  practice: lessons.flatMap((l) => l.questions).length,
  final: lessons.flatMap((l) => l.final).length,
  types,
})
