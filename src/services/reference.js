import { fold } from './practice.js'

// Bookmarks from the former lessons still resolve without selecting a level.
const destinations = {
  A1: [2, 3, 3, 6, 5, 2, 8, 13, 13, 12, 11, 4, 7, 9, 20, 14],
  A2: [13, 3, 15, 15, 16, 22, 22, 18, 17, 19, 9, 20, 24, 26, 25, 27],
}

export function oldTarget(level, lessonId) {
  const match = /^folio-vn-(a[12])-(\d{2})$/.exec(lessonId)
  if (match && match[1].toUpperCase() === level) {
    const target = destinations[level][Number(match[2]) - 1]
    if (target) return 'topic-' + target
  }
}

// Previously shared tables also had links to individual examples and notes.
const formerAnchors = new Map([
  ['group-4-section-1', 'topic-13'],
  ['group-4-section-1-1', 'topic-13-1'],
  ['group-4-section-1-2', 'topic-14-1'],
  ['group-4-section-1-3', 'topic-14-2'],
  ['group-4-section-1-4', 'topic-15-1'],
  ['group-4-section-1-5', 'topic-16-2'],
  ['group-4-section-2', 'topic-17'],
  ['group-4-section-2-0-2', 'topic-14-3-0'],
  ['group-12-section-1', 'topic-29'],
  ['group-12-section-1-0-1', 'topic-29-0-1'],
  ['group-12-section-1-0-2', 'topic-29-0-2'],
  ['group-12-section-1-0-3', 'topic-29-0-3'],
  ['group-12-section-1-0-5', 'topic-30-0-1'],
  ['group-12-section-1-0-6', 'topic-30-0-2'],
  ['group-12-section-1-0-8', 'topic-31-0-1'],
  ['group-12-section-1-0-9', 'topic-31-0-2'],
  ['group-12-section-1-0-10', 'topic-31-0-3'],
])

export function resolveAnchor(id) {
  return formerAnchors.get(id) ?? id
}

// Search synonyms only. All displayed explanations and formulas come from Word.
const english = {
  1: 'sentence structure word order',
  2: 'pronouns possessives reflexive pronouns',
  3: 'verb to be',
  4: 'there is there are',
  5: 'countable and uncountable nouns plurals',
  6: 'articles definite and indefinite articles',
  7: 'quantifiers',
  8: 'demonstratives',
  9: 'prepositions of time',
  10: 'prepositions of place and direction',
  11: 'adverbs of frequency',
  12: 'questions question words',
  13: 'present simple simple present',
  14: 'present continuous present progressive',
  15: 'past simple simple past',
  16: 'past continuous past progressive',
  17: 'future simple simple future will',
  18: 'future be going to',
  19: 'present perfect',
  20: 'modal verbs',
  21: 'adjectives and adverbs',
  22: 'comparisons comparatives and superlatives',
  23: 'adverbs of degree too enough very so such',
  24: 'verb patterns gerunds and infinitives gerund and infinitive',
  25: 'conditionals zero conditional first conditional',
  26: 'conjunctions linking words',
  27: 'relative clauses relative pronouns',
  28: 'passive voice',
  29: 'spend time it takes',
  30: 'preparation prepare',
  31: 'experience',
  32: 'needs and wants',
  33: 'verbs and prepositions dependent prepositions',
  34: 'adjectives and prepositions',
  35: 'go + V-ing',
  36: 'imperatives permission requests suggestions',
}

function searchable(text) {
  return fold(text)
    .replace(/[’‘]/g, "'")
    .replace(/\s*([+/-])\s*/g, '$1')
}

function entry(id, title, alias) {
  return { id, title, name: searchable(title), alias: searchable(alias), lines: [] }
}

function line(id, cells) {
  return { id, cells, search: cells.map(searchable) }
}

function indexSection(section, id) {
  const { topic, title } = section
  const item = entry(id, title, english[topic])
  const blocks = section.blocks.map((block, k) => {
    const blockId = id + '-' + k
    if (typeof block === 'string') {
      item.lines.push(line(blockId, [block]))
      return { id: blockId, text: block }
    }
    const rows = block.rows.map((cells, r) => line(blockId + '-' + r, cells))
    item.lines.push(line(id, block.columns), ...rows)
    return { id: blockId, columns: block.columns, rows }
  })
  return { ...item, number: topic, blocks }
}

export function indexReference(reference) {
  const groups = reference.groups.map((source, i) => {
    const group = entry('group-' + (i + 1), source.title)
    if (i === 0) group.lines.push(line(group.id, reference.symbols))
    group.sections = source.sections.map((s) => indexSection(s, 'topic-' + s.topic))
    group.single =
      group.sections.length === 1 && group.sections[0].title.endsWith('. ' + group.title)
    return group
  })
  const verbs = {
    ...entry('group-13', 'Động từ bất quy tắc', 'irregular verbs'),
    columns: ['V1', 'V2', 'V3', 'Nghĩa tiếng Việt'],
    rows: reference.verbs.flatMap((page) =>
      page.rows.map((cells) => line('verb-' + cells[0], cells)),
    ),
    sections: [],
  }
  verbs.lines.push(line(verbs.id, verbs.columns))
  verbs.entries = verbs.rows.map((row) => entry(row.id, row.cells.join(' · ')))

  const rules = {
    ...entry('group-14', 'Quy tắc cần ghi nhớ', 'quick rules'),
    caption: reference.rules.heading,
    sections: reference.rules.sections.map((s, j) =>
      indexSection(s, 'group-14-section-' + (j + 1)),
    ),
  }
  rules.lines.push(line(rules.id, [rules.caption]))
  return [...groups, verbs, rules]
}

export function lookup(groups, query) {
  const needle = searchable(query)
  if (!needle) return []
  const number = Number(/^(\d+)\.?$/.exec(needle)?.[1])
  const byNumber = number >= 1 && number <= 36
  const results = []
  for (const group of groups) {
    const items = group.entries ?? group.sections
    for (const item of group.single ? items : [group, ...items]) {
      if (byNumber && item.number !== number) continue
      const title = byNumber || item.name.includes(needle) || item.alias.includes(needle)
      const match = item.lines.find((l) => l.search.some((cell) => cell.includes(needle)))
      if (!title && !match) continue
      const exact =
        item.name === needle ||
        item.name.replace(/^\d+\. /, '') === needle ||
        item.alias === needle ||
        byNumber
      results.push({
        id: title ? item.id : match.id,
        title: item.title,
        detail: title ? '' : match.cells[match.search.findIndex((cell) => cell.includes(needle))],
        rank: exact ? 0 : title ? 1 : 2,
      })
    }
  }
  return results.sort((a, b) => a.rank - b.rank)
}

export function filterVerbs(rows, query) {
  const needle = searchable(query)
  return rows.filter((row) => row.search.some((cell) => cell.includes(needle)))
}
