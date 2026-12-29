import { shuffle } from '../practice.js'
export const playlistDefaults = { ids: [], random: false, repeat: 'off', times: 1, wrong: false }
export function buildQueue(lessons, progress, config) {
  const order = config.random ? shuffle(config.ids) : config.ids
  const queue = []
  for (const id of order) {
    const lesson = lessons.find((l) => l.id === id)
    if (!lesson || !lesson.sentences.length) continue
    const sentences = lesson.sentences.filter((s) => {
      const r = progress.get(id)?.records[s.id]
      return !config.wrong || (r?.firstAttemptAccuracy < 100 && r?.firstAttemptAccuracy != null)
    })
    if (sentences.length) queue.push({ lesson, sentences })
  }
  return queue
}
