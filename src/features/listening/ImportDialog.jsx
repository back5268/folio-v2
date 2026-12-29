import { useState } from 'react'
import { Dialog } from '../../components/UI'
import { notify } from '../../stores/useFolio'
import { levels, template, types } from '../../services/listening/model'
import {
  asJson,
  audioNames,
  download,
  promptFor,
  validateBook,
} from '../../services/listening/exchange'
import { planImport, commitImport, getAudio } from '../../services/listening/repository'
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    notify('Đã sao chép.')
  } catch {
    notify('Trình duyệt chưa cấp quyền sao chép.')
  }
}
function Generator() {
  const [params, set] = useState({
    topic: 'Daily Life',
    level: 'A1',
    type: 'dialogue',
    count: 12,
    people: 2,
    amount: 1,
    kind: 'Combined',
    comprehensionQuestions: 5,
    speakingQuestions: 5,
    sentencePractice: 5,
    speakingTopics: 1,
    interviewQuestions: 3,
  })
  function field(key) {
    return {
      value: params[key],
      onChange: (e) => {
        const next = { ...params, [key]: e.target.value }
        if (key === 'type') next.people = next.type === 'dialogue' ? 2 : 1
        set(next)
      },
    }
  }
  return (
    <details>
      <summary>Tạo prompt cho ChatGPT</summary>
      <form
        className="ear-stack"
        onSubmit={(e) => {
          e.preventDefault()
          try {
            copy(promptFor(params))
          } catch (err) {
            notify(err.message)
          }
        }}
      >
        <div className="ear-fields">
          <label>
            Gói bài
            <select {...field('kind')}>
              <option>Listening</option>
              <option>Speaking</option>
              <option>Combined</option>
            </select>
          </label>
          <label>
            Chủ đề
            <input required {...field('topic')} />
          </label>
          <label>
            Trình độ
            <select {...field('level')}>
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          {params.kind !== 'Speaking' && (
            <>
              <label>
                Loại bài
                <select {...field('type')}>
                  {types.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
              <label>
                Số câu
                <input
                  required
                  type="number"
                  min={params.type === 'dialogue' ? 2 : 1}
                  max="1000"
                  {...field('count')}
                />
              </label>
              <label>
                Số nhân vật
                <input
                  required
                  type="number"
                  min={params.type === 'dialogue' ? 2 : 1}
                  max={Math.min(+params.count, 20)}
                  {...field('people')}
                />
              </label>
            </>
          )}
          {Object.entries({
            ...(params.kind !== 'Speaking' ? { comprehensionQuestions: 'Câu nghe hiểu' } : {}),
            speakingQuestions: 'Câu phản xạ',
            ...(params.kind !== 'Listening'
              ? {
                  sentencePractice: 'Câu dịch Việt → Anh',
                  speakingTopics: 'Bài nói theo chủ đề',
                  interviewQuestions: 'Câu phỏng vấn',
                }
              : {}),
          }).map(([k, label]) => (
            <label key={k}>
              {label}
              <input type="number" required min="0" max="100" {...field(k)} />
            </label>
          ))}
          <label>
            Số bài
            <input required type="number" min="1" max="100" {...field('amount')} />
          </label>
        </div>
        <button className="btn secondary">Copy ChatGPT Prompt</button>
      </form>
    </details>
  )
}
export default function ImportDialog({ lessons, close, edit, create }) {
  const [text, setText] = useState(edit ? asJson([edit]) : create ? asJson(template.lessons) : '')
  const [files, setFiles] = useState([])
  const [preview, setPlan] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  function add(incoming) {
    setPlan(null)
    setError('')
    setFiles([...new Set([...files, ...incoming])])
  }
  async function previewFiles() {
    setBusy(true)
    setError('')
    try {
      const books = []
      const audio = new Map()
      const parse = (data, source) => {
        try {
          books.push(...validateBook(JSON.parse(data)))
        } catch (e) {
          throw Error(source + ' · ' + e.message, { cause: e })
        }
      }
      if (text.trim()) parse(text, 'JSON')
      for (const file of files) {
        if (/\.json$/i.test(file.name)) parse(await file.text(), file.name)
        else if (/\.(mp3|wav)$/i.test(file.name) && file.size) {
          if (audio.has(file.name)) throw Error('Hai tệp âm thanh trùng tên ' + file.name)
          audio.set(file.name, file)
        } else throw Error('Tệp không hợp lệ ' + file.name)
      }
      if (!books.length) throw Error('Hãy chọn tệp hoặc dán JSON.')
      if (edit && (books.length !== 1 || books[0].id !== edit.id))
        throw Error('Khi sửa, giữ nguyên ID bài. Để tạo bản sao hãy dùng Import.')
      const plan = planImport(books, lessons)
      const missing = []
      for (const item of plan) {
        if (edit) item.action = 'update'
        for (const name of audioNames(item.lesson)) {
          if (!audio.has(name) && !(await getAudio(item.lesson.id, name)))
            missing.push(item.lesson.title + ' · ' + name)
        }
      }
      setPlan({ plan, audio, missing })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  async function save() {
    if (
      preview.plan.some((p) => p.action === 'update') &&
      !window.confirm(
        'Cập nhật bài hiện tại? Câu thay đổi nội dung sẽ cần luyện lại. Kết quả cũ được lưu trong lịch sử.',
      )
    )
      return
    setBusy(true)
    try {
      const count = await commitImport(preview.plan, preview.audio)
      notify('Đã lưu ' + count + ' bài.')
      close()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={edit ? 'Chỉnh sửa bài' : create ? 'Thêm bài' : 'Import bài nghe'}
      onClose={close}
      className="ear-dialog ear-wide"
    >
      <div className="ear-stack">
        {!edit && (
          <>
            <div className="ear-row">
              <button
                className="text-link"
                onClick={() => download(template.lessons, 'listening-template')}
              >
                Tải JSON mẫu
              </button>
              <button className="text-link" onClick={() => copy(asJson(template.lessons))}>
                Copy JSON mẫu
              </button>
            </div>
            <Generator />
          </>
        )}
        <label
          className="ear-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            add(e.dataTransfer.files)
          }}
        >
          Chọn hoặc thả tệp JSON, MP3, WAV
          <input
            type="file"
            multiple
            accept=".json,.mp3,.wav"
            className="sr-only"
            onChange={(e) => {
              add(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
        {files.length > 0 && (
          <div>
            {files.map((f, i) => (
              <div key={i} className="ear-split">
                <small>{f.name}</small>
                <button
                  className="text-link"
                  onClick={() => {
                    setFiles(files.filter((item) => item !== f))
                    setPlan(null)
                  }}
                >
                  Bỏ tệp
                </button>
              </div>
            ))}
          </div>
        )}
        <textarea
          aria-label="JSON bài nghe"
          placeholder="Hoặc dán JSON tại đây…"
          rows={edit || create ? 10 : 5}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setPlan(null)
            setError('')
          }}
          spellCheck={false}
        />
        <small>
          Đặt tên tệp trong trường audio của câu hoặc bài. Với audio toàn bài, thêm startTime và
          endTime cho từng câu theo giây.
        </small>
        {error && (
          <div role="alert" className="error whitespace-pre-wrap">
            {error}
          </div>
        )}
        {preview ? (
          <>
            <h3>Xem trước · {preview.plan.length} bài</h3>
            {preview.plan.map(({ lesson, duplicate, action, canUpdate }, i) => (
              <div key={i} className="ear-line">
                <strong>{lesson.title}</strong>
                <p>
                  {lesson.level} · {lesson.type} · {lesson.sentences.length} câu ·{' '}
                  {lesson.comprehensionQuestions?.length ?? 0} nghe hiểu ·{' '}
                  {[
                    'speakingQuestions',
                    'sentencePractice',
                    'speakingTopics',
                    'interviewQuestions',
                  ].reduce((sum, key) => sum + (lesson[key]?.length ?? 0), 0)}{' '}
                  mục nói
                </p>
                <small>
                  {lesson.sentences[0]?.text ??
                    lesson.speakingTopics?.[0]?.title ??
                    lesson.sentencePractice?.[0]?.translation ??
                    lesson.interviewQuestions?.[0]?.question ??
                    lesson.speakingQuestions?.[0]?.question}{' '}
                  {lesson.sentences[0]?.translation}
                </small>
                {duplicate && !edit && (
                  <label>
                    Trùng ID · {lesson.id}
                    <select
                      value={action}
                      onChange={(e) =>
                        setPlan({
                          ...preview,
                          plan: preview.plan.map((item, j) =>
                            i === j ? { ...item, action: e.target.value } : item,
                          ),
                        })
                      }
                    >
                      <option value="skip">Bỏ qua</option>
                      <option value="copy">Tạo bản sao</option>
                      {canUpdate && <option value="update">Cập nhật bài hiện tại</option>}
                    </select>
                  </label>
                )}
              </div>
            ))}
            {!!preview.missing.length && (
              <p role="alert">
                Thiếu audio, sẽ dùng giọng đọc nếu có · {preview.missing.join(', ')}
              </p>
            )}
            <button
              className="btn"
              disabled={busy || preview.plan.every((p) => p.action === 'skip')}
              onClick={save}
            >
              Xác nhận lưu
            </button>
          </>
        ) : (
          <button className="btn" disabled={busy} onClick={previewFiles}>
            Xem trước
          </button>
        )}
      </div>
    </Dialog>
  )
}
