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

function searchable(text) {
  return fold(text)
    .replace(/[’‘]/g, "'")
    .replace(/\s*([+/-])\s*/g, '$1')
}

function entry({ id, title, english, aliases = [] }, number) {
  const display = number ? number + '. ' + title : title
  return {
    id,
    title: display,
    english,
    number,
    lines: [],
    names: [title, display, english].filter(Boolean).map(searchable),
    aliases: aliases.map(searchable),
  }
}

function line(id, cells) {
  return { id, cells, search: cells.map(searchable) }
}

function indexSection(section, number) {
  const item = entry(section, number)
  for (const block of section.blocks) {
    const fields = [block.label, block.text, ...(block.columns ?? [])].filter(Boolean)
    item.lines.push(line(block.id, fields))
    for (const row of block.rows ?? []) item.lines.push(line(row.id, row.cells))
  }
  return { ...item, blocks: section.blocks }
}

export function indexReference(reference) {
  // Order controls display numbers only. Bookmarks always use the stored IDs.
  let number = 0
  const groups = reference.groups.map((source) => ({
    ...entry(source),
    sections: source.sections.map((s) => indexSection(s, ++number)),
  }))
  groups[0].lines.push(
    line(
      groups[0].id,
      Object.entries(reference.symbols).map(([term, value]) => term + ' = ' + value),
    ),
  )
  const verbs = {
    ...entry(reference.verbs),
    columns: reference.verbs.columns,
    sections: [],
    rows: reference.verbs.rows.map((cells) => line('verb-' + cells[0], cells)),
  }
  verbs.lines.push(line(verbs.id, verbs.columns))
  verbs.entries = verbs.rows.map((row) => ({
    ...entry({ id: row.id, title: row.cells.join(' · ') }),
    names: row.search,
  }))
  const rules = {
    ...entry(reference.rules),
    caption: reference.rules.caption,
    sections: reference.rules.sections.map((s) => indexSection(s)),
  }
  rules.lines.push(line(rules.id, [rules.caption]))
  return [...groups, verbs, rules]
}

function score(text, needle) {
  if (text === needle) return 0
  let partial = Infinity
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + 1)) {
    const left = at === 0 || !/[a-z0-9]/.test(text[at - 1])
    const end = at + needle.length
    const right = end === text.length || !/[a-z0-9]/.test(text[end])
    if (left && right) return 1
    partial = 2
  }
  return partial
}

function resultFor(item, needle) {
  // A complete phrase in a table should beat an incidental substring in a title.
  const name = Math.min(...item.names.map((t) => score(t, needle)))
  const alias = Math.min(...item.aliases.map((t) => score(t, needle)))
  let rank = Math.min(name * 4, alias * 4 + 1)
  let id = item.id
  let detail = ''
  if (rank > 2) {
    for (const line of item.lines) {
      for (const [i, cell] of line.search.entries()) {
        const value = score(cell, needle) * 4 + 2
        if (value < rank) {
          rank = value
          id = line.id
          detail = line.cells[i]
        }
      }
    }
  }
  if (rank !== Infinity) return { id, title: item.title, detail, rank }
}

export function lookup(groups, query) {
  const needle = searchable(query)
  if (!needle) return []
  const number = Number(/^(\d+)\.?$/.exec(needle)?.[1])
  const items = groups.flatMap((g) => [g, ...(g.entries ?? g.sections)])
  const topic = number && items.find((item) => item.number === number)
  if (topic) return [{ id: topic.id, title: topic.title, detail: '', rank: 0 }]
  return items
    .map((item) => resultFor(item, needle))
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank)
}

export function filterVerbs(rows, query) {
  const needle = searchable(query)
  return rows.filter((row) => row.search.some((cell) => cell.includes(needle)))
}
