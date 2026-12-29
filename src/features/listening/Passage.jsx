import { useLiveQuery } from 'dexie-react-hooks'
import { listeningDB as db } from '../../database/listening'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '../../components/UI'
import { validateBook } from '../../services/listening/exchange'
import { commitImport } from '../../services/listening/repository'
export function passage(text, title) {
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' })
  const speakers = new Map()
  const sentences = []
  for (const line of text.trim().split(/\r?\n/)) {
    const label = line.match(/^\s*([\p{L} .'-]{1,32}):\s+/u)
    const name = label?.[1].trim() || 'Reader'
    const body = line.slice(label?.[0].length ?? 0)
    for (const part of segmenter.segment(body)) {
      const sentence = part.segment.trim()
      if (!/[a-z0-9]/i.test(sentence)) continue
      if (!speakers.has(name)) speakers.set(name, { name, id: 'p' + speakers.size })
      sentences.push({
        id: 's' + (sentences.length + 1),
        text: sentence,
        speakerId: speakers.get(name).id,
      })
    }
  }
  if (!sentences.length) throw Error('Hãy nhập một câu tiếng Anh.')
  if (sentences.some((s) => s.text.length > 500))
    throw Error('Hãy tách câu dài hơn 500 ký tự bằng dấu câu hoặc xuống dòng.')
  return validateBook({
    schemaVersion: 2,
    lessons: [
      {
        id: 'text-' + crypto.randomUUID(),
        title: title.trim() || sentences[0].text.slice(0, 65),
        level: 'A2',
        topic: 'Tự nhập',
        type: speakers.size > 1 ? 'dialogue' : 'monologue',
        speakers: [...speakers.values()],
        sentences,
      },
    ],
  })[0]
}
export default function Passage({ close }) {
  const nav = useNavigate()
  const previous = useLiveQuery(
    async () => (await db.settings.get('selfRead'))?.lesson.sentences.map((s) => s.text).join(' '),
    [],
  )
  const [error, set] = useState(''),
    [busy, lock] = useState(false)
  async function open(e) {
    e.preventDefault()
    const fields = new FormData(e.target)
    lock(true)
    try {
      const lesson = passage(fields.get('text'), fields.get('title'))
      if (e.nativeEvent.submitter?.value === 'save') await commitImport([{ lesson, action: 'add' }])
      else sessionStorage.setItem('folio:' + lesson.id, JSON.stringify(lesson))
      nav('/listening/' + lesson.id + '/read')
    } catch (err) {
      set(err.message)
      lock(false)
    }
  }
  return (
    <Dialog title="Đọc đoạn tự nhập" onClose={close}>
      <form className="v-form" onSubmit={open}>
        <label>
          Tên bài (tùy chọn)
          <input name="title" maxLength={160} />
        </label>
        <label>
          Nội dung tiếng Anh
          <textarea
            className="w-full"
            rows={7}
            name="text"
            required
            placeholder={'Paste a paragraph or dialogue…\nAnna: Good morning!\nBen: Hi, Anna.'}
          />
        </label>
        {previous && (
          <button
            className="text-link"
            type="button"
            onClick={(e) => {
              e.currentTarget.form.elements.text.value = previous
            }}
          >
            Dùng đoạn đã nhập trong Speaking cũ
          </button>
        )}
        <small>
          Luyện nhanh giữ đoạn đọc trong tab này. Để đọc hội thoại, xuống dòng sau mỗi lượt và ghi
          tên người nói như mẫu.
        </small>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="ear-row">
          <button disabled={busy} className="btn" value="quick">
            Luyện ngay
          </button>
          <button disabled={busy} className="btn secondary" value="save">
            Lưu vào thư viện
          </button>
        </div>
      </form>
    </Dialog>
  )
}
