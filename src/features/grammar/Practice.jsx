import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useShortcuts } from '../../hooks/useShortcuts'
import { grade } from '../../services/practice'
import { cue } from '../../stores/useFolio'

export function Verdict({ q, result, assess, audio }) {
  return (
    <div className="verdict">
      {(q.type !== 'order' || q.lessonId) && <h3>{q.prompt}</h3>}
      <p className={result.correct == null ? '' : result.correct ? 'success' : 'error'}>
        Bạn trả lời · {result.value}
      </p>
      <p className={audio ? 'usage-example' : undefined}>
        <b>
          {q.type === 'translation' ? 'Câu tham khảo' : 'Đáp án'} · {q.answer}
        </b>
        {audio}
      </p>
      <p>{q.explanation}</p>
      {result.correct == null && (
        <div className="row mt-3">
          <button className="btn" onClick={() => assess(true)}>
            Đúng ý
          </button>
          <button className="btn secondary" onClick={() => assess(false)}>
            Cần luyện thêm
          </button>
        </div>
      )}
    </div>
  )
}
export function Question({ q, index, count, submit, test }) {
  const [value, set] = useState('')
  const [order, arrange] = useState([])
  const tokens = q.prompt.split(/\s*\/\s*/)
  const sentence = order.map((i) => tokens[i]).join(' ')
  const choice = q.type === 'choice'
  const sort = q.type === 'order'
  const valid = sort ? order.length === tokens.length : !!value.trim()
  function confirm() {
    if (valid) submit(sort ? sentence : value)
  }
  useShortcuts((key) => {
    if (choice && /^[1-9]$/.test(key) && q.options[+key - 1]) set(q.options[+key - 1])
    else if (key === 'Enter') confirm()
    else return false
    return true
  })
  return (
    <div>
      <p>
        {count && (
          <>
            Câu {index + 1}/{count} ·{' '}
          </>
        )}
        {q.instruction}
      </p>
      {!sort && <div className="prompt">{q.prompt}</div>}
      {choice ? (
        <div className="options">
          {q.options.map((o, i) => (
            <button key={o} aria-pressed={value === o} onClick={() => set(o)}>
              <kbd>{i + 1}</kbd>
              {o}
            </button>
          ))}
        </div>
      ) : sort ? (
        <>
          <div className="row sentence-order" aria-label="Câu của bạn">
            {order.map((i) => (
              <button key={i} onClick={() => arrange(order.filter((k) => k !== i))}>
                {tokens[i]}
              </button>
            ))}
          </div>
          <div className="row bank">
            {tokens.map((t, i) => (
              <button key={i} disabled={order.includes(i)} onClick={() => arrange([...order, i])}>
                {t}
              </button>
            ))}
          </div>
          <button className="text-link" disabled={!order.length} onClick={() => arrange([])}>
            Xếp lại
          </button>
        </>
      ) : (
        <form
          id="translation"
          onSubmit={(e) => {
            e.preventDefault()
            confirm()
          }}
        >
          <input
            className="w-full"
            aria-label={
              q.type === 'translation'
                ? 'Bản dịch tiếng Anh'
                : q.type === 'fix'
                  ? 'Câu đã sửa'
                  : 'Phần còn thiếu'
            }
            placeholder={q.type === 'gap' ? 'Nhập phần còn thiếu…' : 'Nhập câu tiếng Anh…'}
            autoComplete="off"
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        </form>
      )}
      <div className="lesson-actions">
        <button className="btn" disabled={!valid} onClick={confirm}>
          {test
            ? index === count - 1
              ? 'Nộp bài'
              : 'Câu tiếp theo'
            : q.type === 'translation'
              ? 'Đối chiếu'
              : 'Kiểm tra đáp án'}
        </button>
      </div>
    </div>
  )
}
export default function Practice({ l, progress, save, test, back }) {
  const key = test ? 'test' : 'practice'
  const questions = test ? l.final : l.questions
  const rows = progress[key]
  const pending = rows.findIndex((a) => a.correct == null)
  const submitted = rows.length === questions.length
  const reviewing = !test && progress.reviewing && rows.length > 0
  const completed = submitted && pending === -1
  function record(next, reviewing) {
    const wrong = [
      ...new Set([...progress.wrong, ...next.filter((a) => a.correct === false).map((a) => a.id)]),
    ]
    const finished = next.length === questions.length && next.every((a) => a.correct != null)
    const history = finished
      ? [...progress.history, { type: key, at: Date.now(), rows: next }]
      : progress.history
    save({ [key]: next, reviewing: test ? progress.reviewing : reviewing, wrong, history })
  }
  function submit(value) {
    const q = questions[rows.length]
    const correct = q.type === 'translation' ? null : grade(q, value)
    if (!test && correct != null) cue(correct ? 'correct' : 'incorrect')
    else if (test && rows.length + 1 === questions.length) cue('test')
    record([...rows, { id: q.id, value, correct }], !test)
  }
  const assess = (i, correct) => {
    cue(correct ? 'correct' : 'incorrect')
    record(
      rows.map((a, j) => (i === j ? { ...a, correct } : a)),
      !test,
    )
  }
  const retry = () => save({ [key]: [], reviewing: false })
  if (reviewing && (!submitted || pending !== -1)) {
    const i = rows.length - 1
    return (
      <>
        <Verdict q={questions[i]} result={rows[i]} assess={(ok) => assess(i, ok)} />
        {pending === -1 && (
          <button className="btn" onClick={() => save({ reviewing: false })}>
            Câu tiếp theo
          </button>
        )}
      </>
    )
  }
  if (!submitted)
    return (
      <>
        {test && <p>Hoàn thành cả hai câu để xem đáp án.</p>}
        <Question
          key={rows.length}
          q={questions[rows.length]}
          index={rows.length}
          count={questions.length}
          submit={submit}
          test={test}
        />
      </>
    )
  return (
    <>
      {completed && (
        <h3>
          Đúng {rows.filter((a) => a.correct).length}/{rows.length} câu
        </h3>
      )}
      {rows.map((a, i) => (
        <Verdict key={a.id} q={questions[i]} result={a} assess={(ok) => assess(i, ok)} />
      ))}
      {completed && (
        <div className="lesson-actions">
          <button className="text-link" onClick={retry}>
            Làm lại
          </button>
          {test ? (
            <Link className="btn" to={back}>
              {progress.completed ? 'Hoàn thành' : 'Về danh sách bài'}
            </Link>
          ) : (
            <button className="btn" onClick={() => save({ step: 6, reviewing: false })}>
              Đến phần kiểm tra
            </button>
          )}
        </div>
      )}
    </>
  )
}
