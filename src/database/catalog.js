import { readContent } from '../services/content'
import { seed } from './db'
import a1 from '../../Folio_Grammar_A1.json'
import a2 from '../../Folio_Grammar_A2.json'
import wordsA1 from '../../Oxford_A1.tsv?raw'
import wordsA2 from '../../Oxford_A2.tsv?raw'
import phrasesA1 from '../../Folio_Phrases_A1.tsv?raw'
import phrasesA2 from '../../Folio_Phrases_A2.tsv?raw'

export async function readCatalog() {
  const data = readContent(
    { A1: wordsA1, A2: wordsA2 },
    { A1: a1, A2: a2 },
    { A1: phrasesA1, A2: phrasesA2 },
    (await import('../content/patterns')).default,
  )
  return { ...data, byId: Object.fromEntries(data.words.map((w) => [w.id, w])) }
}

export async function loadCatalog() {
  try {
    const catalog = await readCatalog()
    await seed(catalog)
    return catalog
  } catch (error) {
    throw Error('Không thể cập nhật thư viện. Dữ liệu trước đó được giữ nguyên. ' + error.message, {
      cause: error,
    })
  }
}
