import { useState, useRef, useEffect } from 'react'
import { listeningDB as db } from '../../database/listening'
import { onFailure } from '../../stores/useFolio'
import { gradeQuestion } from '../../services/listening/analysis'
import { AudioControls } from './AudioControls'
import { engine, optionsFor } from './playback'
export default function Comprehension({ lesson }) {
  const [test, mode] = useState(false),
    [limit, setLimit] = useState(2),
    [count, listens] = useState(0),
    [support, assist] = useState(false),
    [open, show] = useState(false),
    [answers, set] = useState({}),
    [result, finish] = useState(null),
    [playing, at] = useState(null)
  const started = useRef(Date.now())
  const qs = lesson.comprehensionQuestions
  const blocked = test && count >= limit && !result
  function play(i = 0) {
    if (!i && blocked) return
    const s = lesson.sentences[i]
    engine.play(
      'lesson',
      lesson,
      s,
      optionsFor(lesson),
      () => {
        if (i + 1 < lesson.sentences.length)
          engine.wait('lesson', optionsFor(lesson).gap * 1000, () => play(i + 1))
        else at(null)
      },
      () => {
        at(i)
        if (!i) listens((c) => c + 1)
      },
    )
  }
  useEffect(() => () => engine.stop(), [])
  function submit() {
    engine.stop()
    if (result) return
    const right = qs.filter((q) => gradeQuestion(q, answers[q.id]))
    const row = {
      id: crypto.randomUUID(),
      lessonId: lesson.id,
      at: Date.now(),
      duration: Date.now() - started.current,
      count,
      test,
      support,
      answers,
      right: right.length,
      wrong: qs.filter((q) => !right.includes(q)).map((q) => q.id),
    }
    finish(row)
    at(null)
    db.comprehension.add(row).catch(onFailure)
  }
  return (
    <section className="paper ear-panel ear-stack">
      <div className="v-row">
        <select
          aria-label="Chế độ nghe hiểu"
          disabled={!!count || support || !!result}
          value={test ? 'test' : 'practice'}
          onChange={(e) => mode(e.target.value === 'test')}
        >
          <option value="practice">Practice</option>
          <option value="test">Test</option>
        </select>
        {test && (
          <label>
            Giới hạn{' '}
            <select
              disabled={!!count || !!result}
              value={limit}
              onChange={(e) => setLimit(+e.target.value)}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        <span>{count} lượt nghe</span>
      </div>
      {!result && (
        <AudioControls
          lesson={lesson}
          play={() => play()}
          label="Nghe bài"
          stop={() => {
            engine.stop()
            at(null)
          }}
          blocked={blocked}
        />
      )}
      {playing != null && !result && (
        <small>
          Câu {playing + 1}/{lesson.sentences.length}
        </small>
      )}
      {!test && !result && (
        <button
          className="text-link"
          onClick={() => {
            assist(true)
            show(!open)
          }}
        >
          {open ? 'Ẩn' : 'Xem'} transcript và nghĩa câu hỏi
        </button>
      )}
      {open &&
        !result &&
        lesson.sentences.map((s) => (
          <p key={s.id}>
            {s.text} · {s.translation}
          </p>
        ))}
      {result && (
        <>
          <h2>
            {result.right}/{qs.length} đúng · {Math.round((100 * result.right) / qs.length)}%
          </h2>
          <p>
            {Math.round(result.duration / 1000)} giây {support ? '· Có dùng hỗ trợ' : ''}
          </p>
        </>
      )}
      {qs.map((q, i) => {
        const options =
          q.type === 'multiple-choice'
            ? q.options
            : q.type === 'true-false'
              ? [
                  { id: 'true', text: 'True' },
                  { id: 'false', text: 'False' },
                ]
              : []
        return (
          <fieldset className="ear-stack ear-line" key={q.id}>
            <legend>
              <strong>
                {i + 1}. {q.question}
              </strong>
            </legend>
            {(open || result) && <p>{q.questionVi}</p>}
            {q.type === 'short-answer' ? (
              <input
                aria-label={q.question}
                disabled={!!result}
                value={answers[q.id] ?? ''}
                onChange={(e) => set({ ...answers, [q.id]: e.target.value })}
              />
            ) : (
              options.map((o) => (
                <label key={o.id}>
                  <input
                    type="radio"
                    name={q.id}
                    checked={answers[q.id] === o.id}
                    disabled={!!result}
                    onChange={() => set({ ...answers, [q.id]: o.id })}
                  />{' '}
                  {o.text}
                </label>
              ))
            )}
            {result && (
              <>
                <span>
                  Bạn trả lời{' '}
                  {options.find((o) => o.id === answers[q.id])?.text || answers[q.id] || '—'}
                </span>
                <strong className={result.wrong.includes(q.id) ? 'error' : 'success'}>
                  {result.wrong.includes(q.id) ? 'Chưa đúng' : 'Đúng'} · Đáp án{' '}
                  {q.acceptedAnswers?.join(' / ') ??
                    options.find((o) => o.id === (q.correctOptionId ?? String(q.correct)))?.text}
                </strong>
                <p>{q.explanationVi}</p>
                {q.evidenceSentenceIds.map((id) => {
                  const s = lesson.sentences.find((s) => s.id === id)
                  return (
                    <button
                      key={id}
                      className="text-link"
                      onClick={() => engine.play('lesson', lesson, s, optionsFor(lesson))}
                    >
                      ▶ {s.text}
                    </button>
                  )
                })}
              </>
            )}
          </fieldset>
        )
      })}
      {result ? (
        <button
          className="btn"
          onClick={() => {
            engine.stop()
            finish(null)
            set({})
            assist(false)
            show(false)
            listens(0)
            started.current = Date.now()
          }}
        >
          Làm lại
        </button>
      ) : (
        <button className="btn" onClick={submit}>
          Nộp bài
        </button>
      )}
    </section>
  )
}
