import { useState } from 'react'
import { activities, activityFor, applicationTask } from '../../services/application'
import { grade } from '../../services/practice'
import { AudioButton } from '../../components/UI'
import { SaveButton } from './WordList'
import { Question, Verdict } from '../grammar/Practice'
import '../grammar/grammar.css'

export default function Application(props) {
  const { session, word, busy, update } = props
  const { index, mode, activity, answers, pending } = session
  const type = activityFor(session)
  return (
    <div className="application">
      <div className="between mb-4">
        {mode === 'usage' && (
          <select
            aria-label="Dạng bài vận dụng"
            value={activity ?? ''}
            disabled={busy || !!answers[index] || !!pending}
            onChange={(e) => update({ activity: e.target.value || undefined })}
          >
            <option value="">Luân phiên dạng bài</option>
            {Object.entries(activities).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        )}
        <SaveButton word={word} conceal={!pending && !answers[index]} />
      </div>
      <Task key={index + '-' + type} {...props} type={type} />
    </div>
  )
}
function Task({ session, word, update, busy, type }) {
  const [q] = useState(() => applicationTask(word, type))
  const { answers, index, ids, pending } = session
  const result = answers[index]
  const last = index === ids.length - 1
  const second = type === 'translation' || type === 'order'
  const [example, translation] = word.examples[second ? 1 : 0]
  const fullSentence = second || type === 'fix'
  function record(value, correct) {
    const row = { wordId: word.id, value, correct, activity: type }
    update({ answers: [...answers, row], pending: undefined }, 'answer', row)
  }
  function submit(value) {
    if (busy) return
    if (type === 'translation') update({ pending: value })
    else record(value, grade(q, value))
  }
  return (
    <>
      {type !== 'translation' && <p className="application-hint">{translation}</p>}
      {!result && !pending ? (
        <Question q={q} submit={submit} />
      ) : (
        <div role="status">
          <Verdict
            q={q}
            audio={fullSentence && <AudioButton sentence text={example} />}
            result={result ?? { value: pending, correct: null }}
            assess={(ok) => record(pending, ok)}
          />
          <div className="usage-rule">{word.formula}</div>
          {!fullSentence && (
            <div className="usage-example">
              <span lang="en">{example}</span>
              <AudioButton sentence text={example} />
            </div>
          )}
          {result && (
            <div className="between mt-4">
              <b className={result.correct ? 'success' : 'error'}>
                {result.correct ? 'Chính xác' : 'Cần luyện thêm'}
              </b>
              <button
                className="btn"
                disabled={busy}
                onClick={() => update({ done: last, index: last ? index : index + 1 })}
              >
                {last ? 'Xem kết quả' : 'Tiếp theo'}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
