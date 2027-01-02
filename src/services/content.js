import { notes } from '../content/usage.js'
import pronunciations from '../content/ipa.json' with { type: 'json' }
import { normalize } from './practice.js'

// Import guards for the supplied releases. The UI counts the actual records.
const counts = {
  'oxford-a1': [135, 37, 107, 32, 53, 30, 57, 25, 85, 24, 45, 24, 26, 82, 95, 43],
  'oxford-a2': [69, 63, 34, 28, 22, 40, 52, 30, 65, 75, 48, 35, 10, 121, 118, 57],
  'phrases-a1': [24, 18, 25, 30, 22, 16, 25, 15, 24, 15, 16, 20],
  'phrases-a2': [25, 30, 24, 19, 25, 30, 24, 32, 19, 23, 35],
}
const required = 'word meaning partOfSpeech topic level deck'.split(' ')
function check(ok, location) {
  if (!ok) throw Error('Dữ liệu không hợp lệ tại ' + location)
}
const valid = (value) =>
  typeof value === 'string' &&
  value.trim() &&
  !value.includes('\0') &&
  !/\uFFFD|Ã[\x80-\xbf]|áº|á»/.test(value)
export function readContent(sources, phrases = {}) {
  const words = [],
    topics = [],
    seen = new Set()
  function unique(id) {
    check(valid(id) && !seen.has(id), id)
    seen.add(id)
  }
  function readDeck(level, source, contentType) {
    const phrase = contentType === 'phrase'
    const sourceDataset = (phrase ? 'phrases-' : 'oxford-') + level.toLowerCase()
    const expectedDeck = phrase ? level + ' - Cụm từ thực hành' : 'Oxford 3000 - ' + level
    const columns = [
      ...required,
      ...(phrase ? ['example', 'notes'] : level === 'A2' ? ['notes'] : []),
    ]
    check(['A1', 'A2'].includes(level), level)
    const [header, ...rows] = source
      .replace(/^\uFEFF/, '')
      .replace(/\r?\n$/, '')
      .split(/\r?\n/)
    const fields = header.split('\t')
    check(
      columns.every((f) => fields.includes(f)) &&
        fields.every(valid) &&
        new Set(fields).size === fields.length,
      header,
    )
    const groups = new Map()
    rows.forEach((line, i) => {
      const values = line.split('\t')
      const row = Object.fromEntries(fields.map((f, j) => [f, values[j]]))
      check(
        values.length === fields.length &&
          columns.every((f) => valid(row[f])) &&
          values.every((v) => !v || valid(v)) &&
          (!phrase || row.partOfSpeech === 'phrase') &&
          row.level === level &&
          row.deck === expectedDeck,
        sourceDataset + ' TSV ' + (i + 2),
      )
      // The Oxford key is also the original V2 card ID, including multi-word entries.
      const id = level + (phrase ? ':phrase:' : ':') + normalize(row.word)
      unique(id)
      const match = /^(\d+)\.\s+(.+)/.exec(row.topic)
      check(match, row.topic)
      const topicId = level.toLowerCase() + (phrase ? '-phrase-' : '-') + match[1]
      if (!groups.has(topicId)) {
        unique(topicId)
        groups.set(topicId, {
          sourceDataset,
          contentType,
          id: topicId,
          number: match[1],
          title: match[2],
          level,
          deck: row.deck,
          count: 0,
        })
      }
      const group = groups.get(topicId)
      check(group.title === match[2], row.topic)
      group.count++
      // The same spelling can have different readings in different decks (use, close).
      const ipa = {
        us: row.ipaUS || row.ipa || pronunciations[id]?.us,
        uk: row.ipaUK || row.ipa || pronunciations[id]?.uk,
      }
      words.push({
        ...row,
        sourceDataset,
        contentType,
        id,
        topicId,
        en: row.word,
        part: row.partOfSpeech,
        ipa,
        collocation: row.collocations || row.collocation,
        index: i,
      })
    })
    topics.push(...groups.values())
    const expected = counts[sourceDataset]
    check(
      groups.size === expected.length &&
        [...groups.values()].every((t, i) => t.count === expected[i] && Number(t.number) === i + 1),
      'Số lượng hoặc chủ đề ' + sourceDataset,
    )
  }
  for (const [level, source] of Object.entries(sources)) readDeck(level, source, 'word')
  for (const [level, source] of Object.entries(phrases)) readDeck(level, source, 'phrase')
  check(sources.A1, 'Oxford A1')
  const byId = new Map(words.map((w) => [w.id, w]))
  for (const [id, { links = [], ...fields }] of Object.entries(notes)) {
    const word = byId.get(id)
    if (!word) continue
    Object.assign(word, structuredClone(fields))
    for (const link of links) {
      const other = byId.get(link)
      if (!other) continue
      for (const [a, b] of [
        [word, other],
        [other, word],
      ]) {
        const ids = (a.relatedItemIds ??= [])
        if (!ids.includes(b.id)) ids.push(b.id)
      }
    }
  }
  return { words, topics }
}
