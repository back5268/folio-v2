import { shuffle } from './practice.js'

export const activities = {
  choice: 'Chọn cách dùng',
  gap: 'Hoàn thành câu',
  fix: 'Tìm và sửa lỗi',
  order: 'Sắp xếp câu',
  translation: 'Dịch câu',
}
const sequence = Object.keys(activities)
export function activityFor({ mode, activity, index }) {
  return mode === 'learn' ? 'choice' : activity || sequence[index % sequence.length]
}

export function applicationTask(word, type) {
  const { before, answer, after, alternatives, error, distractor } = word.practice
  const gap = before + '_____' + after
  const [second, vi] = word.examples[1]
  const base = { type, explanation: word.usage }
  switch (type) {
    case 'choice':
      return {
        ...base,
        instruction: 'Chọn cách dùng phù hợp.',
        prompt: gap,
        answer,
        options: shuffle([answer, error, distractor]),
      }
    case 'gap':
      return {
        ...base,
        instruction: 'Điền phần còn thiếu theo nghĩa gợi ý.',
        prompt: gap,
        answer,
        alternatives,
      }
    case 'fix':
      return {
        ...base,
        instruction: 'Tìm lỗi và viết lại cả câu cho đúng.',
        prompt: before + error + after,
        answer: word.example,
        alternatives: alternatives.map((value) => before + value + after),
      }
    case 'order': {
      const pieces = shuffle(second.split(' '))
      if (pieces.join(' ') === second) pieces.push(pieces.shift())
      return {
        ...base,
        instruction: 'Chọn các từ để tạo thành câu.',
        prompt: pieces.join(' / '),
        answer: second,
      }
    }
    case 'translation':
      return {
        ...base,
        instruction: 'Dịch sang tiếng Anh rồi tự đối chiếu.',
        prompt: vi,
        answer: second,
      }
  }
}
