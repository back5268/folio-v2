// Only labels and foreign keys, never learning material or active decks.
import legacy from '../content/legacy.json'

export const oldLessons = Object.entries(legacy.lessons).map(([id, { title, checks = {} }]) => ({
  id,
  title,
  level: title.slice(0, 2),
  checks,
  questions: Array.from({ length: 7 }, (_, i) => id + '-q' + (i + 1)),
}))
export const oldPatterns = Object.entries(legacy.patterns).map(([id, [group, title, meaning]]) => {
  const level = id.slice(0, 2)
  return { id, title, meaning, level, topicId: level.toLowerCase() + '-pattern-0' + group }
})
