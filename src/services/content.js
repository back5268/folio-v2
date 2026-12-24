import { addPatterns } from './patterns.js'
import { normalize, gradeText } from './practice.js'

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
const tokens = (s) => gradeText(s).split(' ').sort().join(' ')
export function readContent(sources, grammar, phrases = {}, patterns) {
  const words = [],
    topics = [],
    lessons = [],
    seen = new Set()
  const types = { choice: 0, order: 0, translation: 0 }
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
      const ipa =
        row.ipa || row.ipaUS || row.ipaUK
          ? { us: row.ipaUS || row.ipa, uk: row.ipaUK || row.ipa }
          : undefined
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
  for (const level of ['A1', 'A2']) {
    const group = grammar[level].lessons
    check(group.length === 16, level)
    for (const l of group) {
      unique(l.id)
      check(
        l.level === level &&
          l.minutes > 0 &&
          l.questions.length === 5 &&
          l.final.length === 2 &&
          'title subtitle group goal theory formula use cue comparison example translation summary'
            .split(' ')
            .every((k) => valid(l[k])),
        l.id,
      )
      check(
        l.examples.length &&
          l.examples.every((p) => p.length === 2 && p.every(valid)) &&
          l.mistake.length === 3 &&
          l.mistake.every(valid),
        l.id,
      )
      check(
        l.parts.map((p) => p[0]).join(' ') === l.example &&
          l.parts.every(
            (p) =>
              p.length === 5 &&
              [p[0], p[1], p[2], p[4]].every(valid) &&
              (p[3] == null || valid(p[3])),
          ),
        l.id + ' parts',
      )
      for (const q of [...l.questions, ...l.final]) {
        unique(q.id)
        check(
          q.lessonId === l.id &&
            q.level === level &&
            Object.hasOwn(types, q.type) &&
            [q.instruction, q.prompt, q.answer, q.explanation].every(valid),
          q.id,
        )
        if (q.type === 'choice')
          check(
            q.options.length >= 2 &&
              q.options.every(valid) &&
              new Set(q.options).size === q.options.length &&
              q.options.includes(q.answer),
            q.id,
          )
        if (q.type === 'order')
          check(tokens(q.prompt.split('/').join(' ')) === tokens(q.answer), q.id)
        types[q.type]++
      }
      if (l.extension) {
        const { comparisonRows, pitfalls, checks } = l.extension
        check(
          comparisonRows.length &&
            comparisonRows.every((row) => row.length === 3 && row.every(valid)) &&
            pitfalls.length &&
            pitfalls.every((row) => row.length === 2 && row.every(valid)) &&
            checks.length,
          l.id,
        )
        for (const q of checks) {
          unique(q.id)
          check(
            q.prompt.includes('___') &&
              q.options.every(valid) &&
              q.options.length >= 2 &&
              new Set(q.options).size === q.options.length &&
              q.options.includes(q.answer) &&
              valid(q.explanation),
            q.id,
          )
        }
      }
      lessons.push(l)
    }
  }
  check(types.choice === 128 && types.order === 32 && types.translation === 64, '224 câu hỏi')
  const catalog = { words, topics, lessons, types }
  if (patterns) addPatterns(catalog, patterns, check)
  return catalog
}
