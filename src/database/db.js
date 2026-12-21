import Dexie from 'dexie'
export const db = new Dexie('folio-v2-db')
const userSchema = {
  entries: 'id',
  cards: 'id,due',
  reviews: 'id,cardId,at',
  attempts: 'id,wordId,at',
  grammar: 'id',
  sessions: 'id,updated',
  settings: 'id',
}
export const personal = Object.keys(userSchema)
db.version(1).stores({
  words: 'id,topicId',
  topics: 'id',
  lessons: 'id,level',
  meta: 'id',
  ...userSchema,
})
export const uid = () => crypto.randomUUID()
export async function seed(data, version) {
  const { words, topics, lessons } = data
  return db.transaction('rw', db.meta, db.words, db.topics, db.lessons, async () => {
    const stored = await db.meta.get('dataset')
    const sizes = async () =>
      (await db.words.count()) === words.length &&
      (await db.topics.count()) === topics.length &&
      (await db.lessons.count()) === lessons.length
    if (stored?.version === version && (await sizes())) return false
    // Content is an immutable snapshot. A failed refresh rolls back the entire snapshot.
    for (const name of ['words', 'topics', 'lessons']) {
      await db[name].clear()
      await db[name].bulkAdd(data[name])
    }
    if (!(await sizes())) throw Error('Không khớp số lượng dữ liệu.')
    await db.meta.put({ id: 'dataset', version, updated: Date.now() })
    return true
  })
}
export async function editEntry(id, patch) {
  return db.transaction('rw', db.entries, async () => {
    const old = (await db.entries.get(id)) ?? { id }
    await db.entries.put({ ...old, ...(typeof patch === 'function' ? patch(old) : patch) })
  })
}
