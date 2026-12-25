import { readFileSync } from 'node:fs'
import { readContent } from '../src/services/content.js'
const levels = ['A1', 'A2']
const read = (name) => new TextDecoder('utf8', { fatal: true }).decode(readFileSync(name))
const vocabulary = Object.fromEntries(levels.map((l) => [l, read('Oxford_' + l + '.tsv')]))
const phrases = Object.fromEntries(levels.map((l) => [l, read('Folio_Phrases_' + l + '.tsv')]))
const { words, topics } = readContent(vocabulary, phrases)
const reference = JSON.parse(read('Folio_Grammar_Reference.json'))
const sizes = [
  [5, 8, 5, 4, 7],
  [5, 4, 5, 7, 6, 10, 8],
  [6, 12, 4],
]
let number = 0
const sections = reference.parts.map((part, i) => {
  const groups = part.groups
  if (part.level !== ['A1', 'A2', 'appendix'][i] || groups.length !== sizes[i].length)
    throw Error(part.heading)
  for (const [j, group] of groups.entries()) {
    if (group.number !== ++number || !group.title || group.topics.length !== sizes[i][j])
      throw Error(group.title)
    for (const { title, formula, usage, example } of group.topics) {
      if (!title || !formula || (number <= 13 && (!usage || !example)))
        throw Error('Thiếu nội dung nhóm ' + number)
    }
  }
  return {
    level: part.level,
    groups: groups.length,
    topics: groups.flatMap((g) => g.topics).length,
  }
})
if (number !== 15) throw Error('Thiếu nhóm ngữ pháp')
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
  grammar: sections,
})
