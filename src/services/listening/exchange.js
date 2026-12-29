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
    return { ...lesson, speakers, sentences }
  })
}
export function audioNames(lesson) {
  return [...new Set([lesson.audio, ...lesson.sentences.map((s) => s.audio)].filter(Boolean))]
}
export const asJson = (lessons) => JSON.stringify({ schemaVersion: 1, lessons }, null, 2)
export function download(lessons, name = 'folio-listening') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([asJson(lessons)], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
export function promptFor({ topic, level, type, count, people, amount }) {
  return `Hãy viết ${amount} bài nghe tiếng Anh nguyên bản về ${topic}, đúng CEFR ${level}, type=${type}. Mỗi bài có đúng ${count} câu/lượt lời ngắn tự nhiên, ${people} nhân vật đều có lời thoại. Dùng ID chữ và số duy nhất, ổn định cho từng bài, nhân vật và câu. speakerId phải trỏ tới nhân vật có trong speakers. Mỗi câu có text chỉ chứa lời nói tiếng Anh và translation tiếng Việt tự nhiên, đầy đủ. Không dùng nội dung có bản quyền. Không gắn audio hay timestamp. Chỉ trả JSON hợp lệ theo schema dưới đây, không Markdown, không giải thích bên ngoài JSON.\n${JSON.stringify(jsonSchema())}`
}
