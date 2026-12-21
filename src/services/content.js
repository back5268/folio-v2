import { normalize, gradeText } from './practice.js'

const counts = [135, 37, 107, 32, 53, 30, 57, 25, 85, 24, 45, 24, 26, 82, 95, 43]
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
export function readContent(sources, grammar) {
  const words = [],
    topics = [],
    lessons = [],
    seen = new Set()
  const types = { choice: 0, order: 0, translation: 0 }
  function unique(id) {
    check(valid(id) && !seen.has(id), id)
    seen.add(id)
  }
  for (const [level, source] of Object.entries(sources)) {
    check(['A1', 'A2'].includes(level), level)
    const [header, ...rows] = source
      .replace(/^\uFEFF/, '')
      .trimEnd()
      .split(/\r?\n/)
    const fields = header.split('\t')
    check(
      required.every((f) => fields.includes(f)) && new Set(fields).size === fields.length,
      header,
    )
    const groups = new Map()
    rows.forEach((line, i) => {
      const values = line.split('\t')
      const row = Object.fromEntries(fields.map((f, j) => [f, values[j]]))
      check(
        values.length === fields.length &&
          required.every((f) => valid(row[f])) &&
          row.level === level &&
          row.deck === 'Oxford 3000 - ' + level,
        level + ' TSV ' + (i + 2),
      )
      const id = level + ':' + normalize(row.word)
      unique(id)
      const match = /^(\d+)\.\s+(.+)/.exec(row.topic)
      check(match, row.topic)
      const topicId = level.toLowerCase() + '-' + match[1]
      if (!groups.has(topicId)) {
        groups.set(topicId, {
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
        id,
        topicId,
        en: row.word,
        part: row.partOfSpeech,
        ipa,
        collocation: row.collocations || row.collocation,
        index: words.length,
      })
    })
    topics.push(...groups.values())
    if (level === 'A1')
      check(
        rows.length === 900 &&
          groups.size === 16 &&
          [...groups.values()].every((t, i) => t.count === counts[i] && Number(t.number) === i + 1),
        '900 từ A1 / 16 chủ đề',
      )
  }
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
      lessons.push(l)
    }
  }
  check(types.choice === 128 && types.order === 32 && types.translation === 64, '224 câu hỏi')
  return { words, topics, lessons, types }
}
