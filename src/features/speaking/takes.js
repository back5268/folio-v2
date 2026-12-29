import { listeningDB as db } from '../../database/listening'
import { notify } from '../../stores/useFolio'
import { engine, optionsFor } from '../listening/playback'
import { score } from '../../services/listening/scoring'
import { words } from '../../services/listening/normalize'
const temp = new Map()
export function remember(row, blob) {
  temp.set(row.id, blob)
  if (temp.size > 300) temp.delete(temp.keys().next().value)
}
export async function sound(row) {
  return row && (temp.get(row.id) ?? (await db.recordings.get(row.id))?.blob)
}
export async function persist(row, replace = false) {
  const blob = await sound(row)
  if (!blob) return false
  const { id, item } = row
  await db.transaction('rw', db.recordings, async () => {
    if (replace)
      await db.recordings
        .where({ item })
        .filter((r) => r.automatic)
        .delete()
    await db.recordings.put({ id, item, blob, automatic: replace })
  })
  return true
}
export async function removeAudio(id) {
  await db.recordings.delete(id)
  temp.delete(id)
}
export function matchText(reference, transcript) {
  const n = words(reference).length,
    m = words(transcript).length
  if (!n || !m || n * m > 3000000) return null
  return score({ text: reference }, transcript)
}
export function queue(list, end = () => {}, owner = 'speaking') {
  const todo = list.flat().filter(Boolean)
  function next() {
    const entry = todo.shift()
    if (!entry) return end()
    if (entry.delay) return engine.wait(owner, entry.delay, next)
    const lesson = entry.lesson ?? { speakers: [{ id: 'a', name: 'Reader' }] }
    engine.play(
      owner,
      lesson,
      entry.sentence ?? entry,
      { ...optionsFor(lesson), ...(entry.blob ? { speed: 1 } : {}) },
      next,
    )
  }
  next()
}
export function conversation(lesson, role, clips, fill) {
  return lesson.sentences.flatMap((sentence) => {
    if (sentence.speakerId !== role) return [{ lesson, sentence }]
    const blob = clips.get(sentence.id)
    return blob ? [{ blob }] : fill ? [{ lesson, sentence }] : []
  })
}
export function saveFile(blob, name) {
  const a = document.createElement('a')
  a.download = name
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export function exportAudio(blob, id) {
  const ext =
    { webm: 'webm', mp4: 'm4a', ogg: 'ogg', wav: 'wav', mpeg: 'mp3' }[blob.type.split(/[;/]/)[1]] ??
    'bin'
  saveFile(blob, 'folio-' + id + '.' + ext)
}
export function mentor(r) {
  return [
    'Practice Type: ' + r.type,
    'Question: ' + (r.prompt || r.topic),
    'Recognized answer: ' + (r.transcript || '(chưa nhận diện)'),
    'Reference answer: ' + (r.reference || '—'),
    'Recording duration: ' + (r.duration / 1000).toFixed(1) + ' s',
    'Hints used: ' + (r.hints ? 'Có' : 'Không'),
    'Self-assessment: ' + (r.assessment || '—'),
    'Hãy nhận xét câu trả lời tiếng Anh của tôi. Phân tích lỗi ngữ pháp, từ vựng, cách diễn đạt, độ tự nhiên và đưa ra phiên bản cải thiện phù hợp A2–B1. Không đánh giá phát âm nếu chỉ có transcript.',
  ].join('\n')
}
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    notify('Đã sao chép.')
  } catch {
    notify('Hãy cho phép truy cập bảng nhớ tạm.')
  }
}
