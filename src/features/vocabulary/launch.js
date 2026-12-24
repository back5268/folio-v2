import { useNavigate } from 'react-router-dom'
import { useFolio, onFailure } from '../../stores/useFolio'
import { createSession, writeSession } from '../../database/study'

export const modes = {
  flashcards: 'Flashcard',
  learn: 'Học có hướng dẫn',
  quiz: 'Trắc nghiệm',
  writing: 'Luyện viết',
  matching: 'Ghép thẻ',
  test: 'Kiểm tra',
  blank: 'Điền từ',
  usage: 'Vận dụng',
}
export const combinedModes = { ...modes, list: 'Danh sách từ vựng' }
export const route = (s) => '/vocabulary/' + s.id
export function useStart() {
  const navigate = useNavigate()
  const catalog = useFolio((s) => s.catalog)
  return async (topic, words, mode = 'flashcards', opts = {}) => {
    if (!words.length) return
    const s = createSession(topic, mode, words, catalog, opts)
    try {
      await writeSession(s)
      navigate(route(s), { state: { run: s.run } })
    } catch (e) {
      onFailure(e)
    }
  }
}
