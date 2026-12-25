import { fold } from './practice.js'

// The old links still open the closest entry in the continuous reference.
const destinations = {
  A1: [
    '1-2',
    '3-1',
    '3-1',
    '2-2',
    '2-1',
    '1-3',
    '1-5',
    '4-1',
    '4-1',
    '5-1',
    '4-2',
    '3-3',
    '2-4',
    '5-3',
    '3-4',
    '4-3',
  ],
  A2: [
    '13-1',
    '6-1',
    '6-2',
    '6-2',
    '6-3',
    '9-1',
    '9-2',
    '7-1',
    '7-2',
    '8-1',
    '8-3',
    '10-1',
    '11-1',
    '12-1',
    '12-5',
    '12-6',
  ],
}

export function oldTarget(level, lessonId) {
  const match = /^folio-vn-(a[12])-(\d{2})$/.exec(lessonId)
  if (match && match[1].toUpperCase() === level) {
    const target = destinations[level][Number(match[2]) - 1]
    if (target) return 'topic-' + target
  }
}

function searchable(text) {
  return fold(text)
    .replace(/[’‘]/g, "'")
    .replace(/\s*([+/-])\s*/g, '$1')
}

export function indexReference(reference) {
  return reference.parts.flatMap((part) =>
    part.groups.map((group) => ({
      ...group,
      level: part.level,
      id: 'group-' + group.number,
      topics: group.topics.map((topic, index) => ({
        ...topic,
        id: 'topic-' + group.number + '-' + (index + 1),
        search: searchable([topic.title, topic.formula, topic.usage, topic.example].join(' ')),
      })),
    })),
  )
}
export function lookup(groups, level, query) {
  const needle = searchable(query)
  return groups
    .filter((g) => g.level === level || g.level === 'appendix')
    .map((g) => {
      if (!needle || searchable(g.title).includes(needle)) return g
      return { ...g, topics: g.topics.filter((t) => t.search.includes(needle)) }
    })
    .filter((g) => g.topics.length)
}
