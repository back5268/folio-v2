import { readContent } from '../services/content'
import { seed } from './db'
import wordsA1 from '../../Oxford_A1.tsv?raw'
import wordsA2 from '../../Oxford_A2.tsv?raw'
import phrasesA1 from '../../Folio_Phrases_A1.tsv?raw'
import phrasesA2 from '../../Folio_Phrases_A2.tsv?raw'

export function readCatalog() {
  const data = readContent({ A1: wordsA1, A2: wordsA2 }, { A1: phrasesA1, A2: phrasesA2 })
  return { ...data, byId: Object.fromEntries(data.words.map((w) => [w.id, w])) }
}

export async function loadCatalog() {
  try {
    const catalog = readCatalog()
    await seed(catalog)
    return catalog
  } catch (error) {
    throw Error('Không thể cập nhật thư viện. Dữ liệu trước đó được giữ nguyên. ' + error.message, {
      cause: error,
    })
  }
}
