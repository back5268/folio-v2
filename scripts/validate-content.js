import { readFileSync } from 'node:fs'
import { indexReference } from '../src/services/reference.js'
import { readContent } from '../src/services/content.js'
const levels = ['A1', 'A2']
const read = (name) => new TextDecoder('utf8', { fatal: true }).decode(readFileSync(name))
const vocabulary = Object.fromEntries(levels.map((l) => [l, read('Oxford_' + l + '.tsv')]))
const phrases = Object.fromEntries(levels.map((l) => [l, read('Folio_Phrases_' + l + '.tsv')]))
const { words, topics } = readContent(vocabulary, phrases)
for (const word of words) {
  for (const accent of ['us', 'uk']) {
    const ipa = word.ipa[accent]
    if (!ipa || !/^\/[abdefhijklmnoprstuvwzæðŋɑɒɔəɚɜɝɡɪʃʊʌʒˈˌːθ…, ]+\/$/.test(ipa))
      throw Error('Phiên âm không hợp lệ ' + word.id + ' (' + accent + ')')
  }
}
const reference = JSON.parse(read('Folio_Grammar_Reference.json'))
const groups = indexReference(reference)
const sections = groups.flatMap((g) => g.sections).filter((s) => s.number)
const verbs = groups.find((g) => g.rows).rows
const rules = reference.rules.sections.flatMap((g) => g.blocks.map((b) => b.text))
const anchors = new Set()
function checkId(id) {
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || anchors.has(id))
    throw Error('ID ngữ pháp trùng hoặc không hợp lệ ' + id)
  anchors.add(id)
}
for (const group of groups) {
  checkId(group.id)
  checkId(group.id + '-title')
  for (const section of group.sections) {
    checkId(section.id)
    checkId(section.id + '-title')
    if (!section.blocks.length || !section.title || (section.number && !section.english))
      throw Error('Thiếu nội dung ' + section.id)
    for (const block of section.blocks) {
      checkId(block.id)
      if (['table', 'forms'].includes(block.type)) {
        if (!block.rows.length || !block.columns.length) throw Error(block.id)
        for (const row of block.rows) {
          checkId(row.id)
          if (row.cells.length !== block.columns.length || row.cells.some((c) => !c.trim()))
            throw Error(row.id)
        }
      } else if (!['note', 'formula', 'text'].includes(block.type) || !block.text.trim())
        throw Error(block.id)
    }
  }
}
for (const verb of verbs) checkId(verb.id)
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
    topics: sections.length,
    verbs: verbs.length,
    rules: rules.length,
  },
})
