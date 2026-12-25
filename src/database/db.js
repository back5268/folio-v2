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
// Grammar is now a static reference. Keep legacy lessons and retired records intact.
const contentTables = ['words', 'topics']

// Hash only a source's own records, outside the IndexedDB transaction.
async function releases(data) {
  const sets = new Map()
  for (const name of contentTables) {
    for (const row of data[name]) {
      const source = row.sourceDataset
      if (!sets.has(source)) sets.set(source, {})
      const tables = sets.get(source)
      ;(tables[name] ??= []).push(row)
    }
  }
  return Promise.all(
    [...sets].map(async ([source, tables]) => {
      const bytes = new TextEncoder().encode(JSON.stringify(tables))
      const digest = await crypto.subtle.digest('SHA-256', bytes)
      const version = Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, '0'),
      ).join('')
      return { id: 'dataset:' + source, version, tables }
    }),
  )
}

export async function seed(data) {
  const datasets = await releases(data)
  // V2's key paths and indexes are unchanged. An old snapshot may have only
  // the legacy "dataset" metadata row. Personal tables never enter this transaction.
  return db.transaction('rw', db.meta, db.words, db.topics, async () => {
    const changes = []
    const keys = {}
    for (const name of contentTables) {
      keys[name] = new Set(await db[name].toCollection().primaryKeys())
    }
    for (const { id, version, tables } of datasets) {
      const stored = await db.meta.get(id)
      const counts = {}
      let changed = stored?.version !== version
      for (const [name, rows] of Object.entries(tables)) {
        counts[name] = rows.length
        const missing = rows.some((row) => !keys[name].has(row.id))
        if (!missing && stored?.version === version && stored.counts?.[name] === rows.length)
          continue
        const table = db[name]
        const previous = keys[name].size ? await table.bulkGet(rows.map((row) => row.id)) : []
        const updates = []
        rows.forEach((row, i) => {
          const old = previous[i]
          if (
            old &&
            Object.keys(row).every((key) => JSON.stringify(old[key]) === JSON.stringify(row[key]))
          )
            return
          updates.push({ ...old, ...row })
        })
        if (updates.length) await table.bulkPut(updates)
        changed = true
      }
      if (changed) changes.push({ id, version, counts, updated: Date.now() })
    }
    for (const name of contentTables) {
      // An upgraded library may also contain retired rows outside the active catalog.
      const stored = new Set(await db[name].toCollection().primaryKeys())
      if (data[name].some((row) => !stored.has(row.id)))
        throw Error('Không khớp số bản ghi trong ' + name + '.')
    }
    if (changes.length) await db.meta.bulkPut(changes)
    return changes.length > 0
  })
}
export async function editEntry(id, patch) {
  return db.transaction('rw', db.entries, async () => {
    const old = (await db.entries.get(id)) ?? { id }
    await db.entries.put({ ...old, ...(typeof patch === 'function' ? patch(old) : patch) })
  })
}
