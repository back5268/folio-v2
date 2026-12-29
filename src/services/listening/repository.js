import { listeningDB as db } from '../../database/listening.js'
import book from '../../content/listening.json' with { type: 'json' }
import { validateBook, audioNames } from './exchange.js'
import { reconcile } from './progress.js'
export const seeds = validateBook(book)
export const isSample = (id) => seeds.some((s) => s.id === id)
export async function readLibrary(id) {
  if (id) {
    const [lesson, progress, marks] = await Promise.all([
      seeds.find((l) => l.id === id) ?? db.lessons.get(id),
      db.progress.get(id),
      db.marks.get(id),
    ])
    return {
      lessons: lesson ? [lesson] : [],
      progress: new Map([[id, progress]]),
      marks: new Map([[id, marks]]),
    }
  }
  const [custom, progress, marks, word] = await Promise.all([
    db.lessons.toArray(),
    db.progress.toArray(),
    db.marks.toArray(),
    db.partial.filter((r) => r.lessonId.endsWith(':word')).toArray(),
  ])
  return {
    lessons: [...seeds, ...custom],
    word: new Map(word.map((r) => [r.lessonId, r])),
    progress: new Map(progress.map((r) => [r.lessonId, r])),
    marks: new Map(marks.map((r) => [r.lessonId, r])),
  }
}
export const getAudio = async (id, name) => (await db.audio.get([id, name]))?.blob
export async function saveMark(lessonId, change) {
  await db.transaction('rw', db.marks, async () => {
    const old = await db.marks.get(lessonId)
    await db.marks.put({
      lessonId,
      ...old,
      ...(typeof change === 'function' ? change(old) : change),
    })
  })
}
export async function archive(session) {
  // Dexie assigns the generated inline key to the argument of add().
  if (session?.startedAt) await db.history.add({ ...session, key: undefined })
}
export async function resetLesson(id, remove = false) {
  if (remove && isSample(id)) throw Error('Không thể xóa bài mẫu.')
  await db.transaction('rw', db.tables, async () => {
    await archive(await db.progress.get(id))
    await db.progress.delete(id)
    for (const level of ['easy', 'normal', 'word']) {
      const key = id + ':' + level
      await archive(await db.partial.get(key))
      await db.partial.delete(key)
    }
    const marks = await db.marks.get(id)
    if (remove) {
      await db.lessons.delete(id)
      await db.marks.delete(id)
      await db.audio.where('lessonId').equals(id).delete()
    } else await db.marks.put({ lessonId: id, favorite: marks?.favorite })
  })
}
export function planImport(lessons, existing) {
  const ids = new Set(['folio-speaking', ...existing.map((l) => l.id)])
  return lessons.map((lesson) => {
    const duplicate = ids.has(lesson.id)
    const canUpdate =
      lesson.id !== 'folio-speaking' &&
      !isSample(lesson.id) &&
      existing.some((l) => l.id === lesson.id)
    ids.add(lesson.id)
    return { lesson, duplicate, canUpdate, action: duplicate ? 'skip' : 'add' }
  })
}
export async function commitImport(plan, files = new Map()) {
  return db.transaction('rw', db.tables, async () => {
    let count = 0
    for (const { lesson, action } of plan) {
      if (action === 'skip') continue
      const id = action === 'copy' ? 'copy-' + crypto.randomUUID() : lesson.id
      const current = await db.lessons.get(id)
      if (
        id === 'folio-speaking' ||
        isSample(id) ||
        (current && action !== 'update') ||
        (!current && action === 'update')
      )
        throw Error('ID đã thay đổi. Vui lòng xem lại ' + id)
      if (current) {
        if (current.type !== 'speaking' && lesson.type === 'speaking')
          throw Error('Hãy tạo bản sao để giữ bài nghe hiện tại.')
        for (const level of ['easy', 'normal', 'word']) {
          const saved = await db.partial.get(id + ':' + level)
          if (saved) {
            await archive(saved)
            await db.partial.put(reconcile(saved, current, lesson))
          }
        }
        const session = await db.progress.get(id)
        if (session) {
          await archive(session)
          await db.progress.put(reconcile(session, current, lesson))
        }
      }
      for (const name of audioNames(lesson)) {
        const blob = files.get(name) ?? (action === 'copy' ? await getAudio(lesson.id, name) : null)
        if (blob) await db.audio.put({ lessonId: id, name, blob })
      }
      await db.lessons.put({ ...lesson, id })
      count++
    }
    return count
  })
}
