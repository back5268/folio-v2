import { normalize, spelling } from './practice.js'
import { notes } from '../content/usage.js'

export const patternGroups = [
  'Cấu trúc động từ',
  'Giới từ đi kèm',
  'Cách kết hợp từ',
  'Cấu trúc tính từ',
  'Mẫu câu thông dụng',
  'Cụm giới từ',
]
const counts = { A1: [12, 10, 12, 9, 12, 10], A2: [18, 14, 17, 12, 14, 10] }
const header =
  'id group pattern meaning formula explanation example translation second secondTranslation error distractor links'
    .split(' ')
    .join('\t')
const key = (value) =>
  spelling(value)
    .replace(/[.,?!…]/g, '')
    .trim()

export function addPatterns(catalog, sources, check) {
  const { words, topics } = catalog
  const byId = new Map(words.map((w) => [w.id, w]))
  const seen = new Set(words.map((w) => key(w.en)))
  const references = []
  const connect = (a, b) => {
    check(a && b && a !== b, 'liên kết ' + a?.id + ' / ' + b?.id)
    for (const [from, to] of [
      [a, b],
      [b, a],
    ]) {
      const links = (from.relatedItemIds ??= [])
      if (!links.includes(to.id)) links.push(to.id)
    }
  }
  for (const [id, { links = [], ...fields }] of Object.entries(notes)) {
    const item = byId.get(id)
    check(item, id)
    Object.assign(item, structuredClone(fields))
    for (const link of links) connect(item, byId.get(link))
  }
  for (const level of ['A1', 'A2']) {
    const sourceDataset = 'patterns-' + level.toLowerCase()
    const deck = 'Folio · ' + level + ' đề xuất'
    const groups = patternGroups.map((title, i) => ({
      id: level.toLowerCase() + '-pattern-' + String(i + 1).padStart(2, '0'),
      number: String(i + 1).padStart(2, '0'),
      title,
      level,
      deck,
      sourceDataset,
      contentType: 'pattern',
      count: 0,
    }))
    const [columns, ...rows] = sources[level]
      .replace(/^\uFEFF/, '')
      .replace(/\r?\n$/, '')
      .split(/\r?\n/)
    check(columns === header, sourceDataset)
    rows.forEach((line, index) => {
      const location = sourceDataset + ' TSV ' + (index + 2)
      const fields = line.split('\t')
      check(
        fields.length === 13 &&
          fields.every((s) => s.trim() && !s.includes('\0') && !s.includes('�')),
        location,
      )
      const [
        slug,
        group,
        en,
        meaning,
        formula,
        usage,
        marked,
        translation,
        second,
        vi,
        error,
        distractor,
        refs,
      ] = fields
      const topic = groups[Number(group) - 1]
      const id = level + ':pattern:' + slug
      check(
        topic && /^[a-z]+(?:-[a-z]+)*$/.test(slug) && !byId.has(id) && !seen.has(key(en)),
        location + ' ' + en,
      )
      const match = /^([^[\]]*)\[([^[\]]+)\]([^[\]]*)$/.exec(marked)
      check(match, location)
      const [, before, choices, after] = match
      const [answer, ...alternatives] = choices.split('|')
      const forms = [answer, ...alternatives, error, distractor].map(normalize)
      check(forms.every(Boolean) && new Set(forms).size === forms.length, location)
      const example = before + answer + after
      check(example !== second && (before + after).trim(), location)
      const item = {
        id,
        sourceDataset,
        contentType: 'pattern',
        level,
        deck,
        index,
        topicId: topic.id,
        topic: topic.number + '. ' + topic.title,
        en,
        meaning,
        part: 'Cấu trúc',
        formula,
        usage,
        example,
        translation,
        examples: [
          [example, translation],
          [second, vi],
        ],
        practice: { before, answer, alternatives, after, error, distractor },
        commonMistakes: [before + error + after + ' → ' + example],
      }
      references.push({ item, refs, location })
      topic.count++
      words.push(item)
      byId.set(id, item)
      seen.add(key(en))
    })
    check(
      groups.every((t, i) => t.count === counts[level][i]),
      sourceDataset + ' số mục',
    )
    topics.push(...groups)
  }
  // Resolve references after both levels have loaded so file order never matters.
  for (const { item, refs, location } of references) {
    for (const link of refs.split('|')) {
      check(byId.has(link), location + ' ' + link)
      connect(item, byId.get(link))
    }
  }
}
