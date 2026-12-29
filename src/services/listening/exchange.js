import { bookModel, jsonSchema } from './model.js'
export function validateBook(value) {
  const parsed = bookModel.safeParse(value)
  if (!parsed.success) {
    throw Error(
      parsed.error.issues
        .slice(0, 8)
        .map(
          ({ path, message }) =>
            path
              .map((p) =>
                typeof p === 'number'
                  ? p + 1
                  : p === 'lessons'
                    ? 'Bài'
                    : p === 'sentences'
                      ? 'câu'
                      : p,
              )
              .join(' ') +
            ' · ' +
            message,
        )
        .join('\n'),
    )
  }
  return parsed.data.lessons.map((lesson, i) => {
    function fail(msg, index) {
      throw Error(
        'Bài ' +
          (i + 1) +
          ' (' +
          lesson.title +
          ')' +
          (index == null ? '' : ' · câu ' + (index + 1)) +
          ' · ' +
          msg,
      )
    }
    const speakers = lesson.speakers ?? [{ id: 'a', name: 'A' }]
    const speakerIds = new Set(speakers.map((s) => s.id))
    if (!speakerIds.size || speakerIds.size !== speakers.length)
      fail('Danh sách nhân vật trống hoặc trùng ID.')
    const ids = new Set(),
      used = new Set()
    const sentences = lesson.sentences.map((s, j) => {
      if (Object.hasOwn(Object.prototype, s.id)) fail('ID câu dành riêng cho hệ thống.', j)
      if (ids.has(s.id)) fail('Trùng ID ' + s.id, j)
      ids.add(s.id)
      const speakerId = s.speakerId ?? (speakers.length === 1 ? speakers[0].id : null)
      if (!speakerIds.has(speakerId)) fail('speakerId không tồn tại.', j)
      used.add(speakerId)
      if (
        (s.startTime != null || s.endTime != null) &&
        (!lesson.audio || s.startTime == null || !(s.endTime > s.startTime))
      )
        fail('Cần audio toàn bài và 0 ≤ startTime < endTime.', j)
      return { ...s, speakerId }
    })
    if (lesson.type === 'dialogue' && used.size < 2)
      fail('Hội thoại cần ít nhất hai người có lượt nói.')
    if (lesson.type !== 'speaking' && !sentences.length) fail('Thiếu câu nghe.')
    if (
      lesson.type === 'speaking' &&
      !['sentencePractice', 'speakingTopics', 'interviewQuestions', 'speakingQuestions'].some(
        (k) => lesson[k]?.length,
      )
    )
      fail('Thiếu bài nói.')
    for (const field of [
      'comprehensionQuestions',
      'speakingQuestions',
      'sentencePractice',
      'speakingTopics',
      'interviewQuestions',
    ]) {
      const seen = new Set()
      for (const q of lesson[field] ?? []) {
        if (seen.has(q.id) || Object.hasOwn(Object.prototype, q.id))
          fail(field + ' · ID không hợp lệ hoặc trùng ' + q.id)
        seen.add(q.id)
        if (q.evidenceSentenceIds?.some((key) => !ids.has(key)))
          fail(q.id + ' · Câu bằng chứng không tồn tại.')
        if (
          q.type === 'multiple-choice' &&
          (!q.options?.some((o) => o.id === q.correctOptionId) ||
            new Set(q.options.map((o) => o.id)).size !== q.options.length ||
            new Set(q.options.map((o) => o.text.toLowerCase().replace(/\s+/g, ' '))).size !==
              q.options.length)
        )
          fail(q.id + ' · Kiểm tra lựa chọn và đáp án.')
        if (
          q.evidenceSentenceIds &&
          new Set(q.evidenceSentenceIds).size !== q.evidenceSentenceIds.length
        )
          fail(q.id + ' · Trùng ID câu bằng chứng.')
      }
    }
    return { ...lesson, speakers, sentences }
  })
}
export function audioNames(lesson) {
  return [...new Set([lesson.audio, ...lesson.sentences.map((s) => s.audio)].filter(Boolean))]
}
export const asJson = (lessons) => JSON.stringify({ schemaVersion: 2, lessons }, null, 2)
export function download(lessons, name = 'folio-listening') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([asJson(lessons)], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function promptFor({
  topic,
  level,
  type,
  count,
  people,
  amount,
  kind,
  comprehensionQuestions,
  speakingQuestions,
  sentencePractice,
  speakingTopics,
  interviewQuestions,
}) {
  const listening = kind !== 'Speaking',
    speaking = kind !== 'Listening'
  const counts = {
    comprehensionQuestions: listening ? +comprehensionQuestions : 0,
    speakingQuestions: +speakingQuestions,
    sentencePractice: speaking ? +sentencePractice : 0,
    speakingTopics: speaking ? +speakingTopics : 0,
    interviewQuestions: speaking ? +interviewQuestions : 0,
  }
  if (!listening && !Object.values(counts).some(Boolean))
    throw Error('Chọn ít nhất một nội dung Speaking.')
  return `Viết ${amount} bài ${kind} tiếng Anh nguyên bản về ${topic}, đúng CEFR ${level}, type=${listening ? type : 'speaking'}. schemaVersion=2. ${listening ? `Mỗi bài có đúng ${count} câu/lượt lời ngắn tự nhiên, ${people} nhân vật đều có lời thoại. speakerId trỏ tới speakers. Mỗi câu có lời nói tiếng Anh và translation tiếng Việt. Không gắn audio hay timestamp. Câu nghe hiểu phải có evidenceSentenceIds tồn tại, giải thích tiếng Việt, multiple-choice có options và correctOptionId, true-false có correct boolean, short-answer có acceptedAnswers. ` : 'Để sentences rỗng, bỏ speakers và evidenceSentenceIds.'}
 Số lượng mỗi mảng trong mỗi bài ${JSON.stringify(counts)}. ID duy nhất, không trùng. Dịch đầy đủ sang tiếng Việt, có từ khóa, gợi ý cấu trúc. Q&A và phỏng vấn có hai sampleAnswers song ngữ ngắn và mở rộng. Bài nói có 4-6 câu gợi ý, dàn ý, bài mẫu song ngữ 50-100 từ. Chỉ trả JSON hợp lệ theo schema, không Markdown, không giải thích ngoài JSON.
${JSON.stringify(jsonSchema())}`
}
