import { readContent } from '../services/content'
import { seed } from './db'
import a1 from '../../Folio_Grammar_A1.json'
import a2 from '../../Folio_Grammar_A2.json'
const files = import.meta.glob('../../Oxford_A[12].tsv', {
  eager: true,
  query: '?raw',
  import: 'default',
})
const sources = Object.fromEntries(
  Object.entries(files).map(([path, value]) => [path.slice(-6, -4), value]),
)
export async function loadCatalog() {
  const data = readContent(sources, { A1: a1, A2: a2 })
  // Content identity only. No learner data or order-dependent word IDs.
  const bytes = new TextEncoder().encode(JSON.stringify(data))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const version = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join(
    '',
  )
  await seed(data, version)
  return { ...data, byId: Object.fromEntries(data.words.map((w) => [w.id, w])) }
}
