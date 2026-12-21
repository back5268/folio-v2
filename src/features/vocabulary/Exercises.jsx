import { useState } from 'react'
import { AudioButton, Progress } from '../../components/UI'
import { useShortcuts } from '../../hooks/useShortcuts'
import { blankPrompt } from '../../services/combined'
import { checkWord } from '../../services/practice'
import { SaveButton } from './WordList'

function Matching({ session, catalog, update, busy }) {
  const [left, pick] = useState('')
  const { index, matches, answers, ids } = session
  const batch = matches[index]
  const paired = (id) => answers.some((a) => a.wordId === id)
  function pair(id) {
    if (!left || busy || paired(left)) return
    const result = { wordId: left, value: catalog.byId[id].meaning, correct: left === id }
    const next = [...answers, result]
    const finished = batch.ids.every((w) => w === left || paired(w))
    pick('')
    update(
      {
        answers: next,
        feedback: result,
        index: finished && index + 1 < matches.length ? index + 1 : index,
        done: next.length === ids.length,
      },
      'answer',
      result,
    )
  }
  const feedback = session.feedback
  return (
    <>
      <h2>Ghép từ với nghĩa tương ứng</h2>
      <p className="mt-2">Chọn từ bên trái, sau đó chọn nghĩa bên phải.</p>
      <div className="pairs">
        <div>
          {batch.ids.map((id) => (
            <button
              key={id}
              disabled={paired(id) || busy}
              aria-pressed={id === left}
              onClick={() => pick(id)}
            >
              {catalog.byId[id].en}
            </button>
          ))}
        </div>
        <div>
          {batch.right.map((id) => (
            <button key={id} disabled={!left || busy || paired(id)} onClick={() => pair(id)}>
              {catalog.byId[id].meaning}
            </button>
          ))}
        </div>
      </div>
      {feedback && (
        <p role="status" className={feedback.correct ? 'success' : 'error'}>
          {feedback.correct ? 'Đúng' : 'Chưa đúng'} · {catalog.byId[feedback.wordId].en} —{' '}
          {catalog.byId[feedback.wordId].meaning}
        </p>
      )}
    </>
  )
}
function Question({ session, word, catalog, update, busy }) {
  const { index, questions, answers, mode } = session
  const q = questions[index]
  const [value, set] = useState(answers[index]?.value ?? '')
  const writing = q.type === 'write'
  const english = q.type === 'meaning'
  const test = mode === 'test'
  const result = answers[index]
  const last = index === questions.length - 1
  const advance = { done: last, index: last ? index : index + 1 }
  function submit(v) {
    if (result || !v.trim() || busy) return
    const correct = writing ? checkWord(word, v, catalog.words) : v === word.id
    const value = writing ? v : catalog.byId[v][english ? 'meaning' : 'en']
    const row = { wordId: word.id, value, correct }
    update({ answers: [...answers, row], ...(test ? advance : {}) }, 'answer', row)
  }
  useShortcuts((key) => {
    if (result && key === 'Enter') update(advance)
    else if (!result && /^[1-4]$/.test(key) && q.options[Number(key) - 1])
      submit(q.options[Number(key) - 1])
    else return false
    return true
  })
  return (
    <>
      <div className="between">
        <h3>
          {mode === 'blank'
            ? 'Điền từ còn thiếu'
            : writing
              ? 'Viết từ tiếng Anh'
              : english
                ? 'Chọn nghĩa tiếng Việt đúng'
                : 'Chọn từ tiếng Anh đúng'}
        </h3>
        {!test && (
          <div className="flex">
            {(english || result) && <AudioButton text={word.en} />}
            <SaveButton word={word} />
          </div>
        )}
      </div>
      <div className="prompt">
        {mode === 'blank' ? blankPrompt(word) : english ? word.en : word.meaning}
      </div>
      {writing && mode !== 'learn' && <p className="text-center mb-4">{word.part}</p>}
      {mode === 'learn' && !result && (
        <p className="tip mb-4">
          Gợi ý · {word.part}
          {!english && ' · Bắt đầu bằng “' + word.en[0] + '”'}
        </p>
      )}
      {writing ? (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            submit(value)
          }}
        >
          <input
            aria-label="Từ tiếng Anh"
            placeholder="Nhập từ tiếng Anh…"
            className="response grow"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            value={value}
            disabled={!!result}
            onChange={(e) => set(e.target.value)}
          />
          {!result && (
            <button className="btn" disabled={busy || !value.trim()}>
              {test ? (last ? 'Nộp bài' : 'Tiếp theo') : 'Kiểm tra'}
            </button>
          )}
        </form>
      ) : (
        <div className="options">
          {q.options.map((id, i) => {
            const text = catalog.byId[id][english ? 'meaning' : 'en']
            return (
              <button
                key={id}
                className={
                  !result
                    ? ''
                    : id === word.id
                      ? 'correct'
                      : result.value === text
                        ? 'incorrect'
                        : ''
                }
                disabled={!!result || busy}
                onClick={() => submit(id)}
              >
                <kbd>{i + 1}</kbd>
                {text}
              </button>
            )
          })}
        </div>
      )}
      {result && (
        <div className="feedback" role="status">
          <p className={result.correct ? 'success' : 'error'}>
            {result.correct ? 'Chính xác' : 'Chưa đúng'} · {word.en} — {word.meaning}
          </p>
          <button className="btn" onClick={() => update(advance)}>
            {last ? 'Xem kết quả' : 'Tiếp theo'}
          </button>
        </div>
      )}
    </>
  )
}
export default function Exercises(props) {
  const { ids, index, mode, answers } = props.session
  const matching = mode === 'matching'
  return (
    <div className="paper panel exercise">
      <span className="eyebrow">
        {matching ? 'Đã ghép ' + answers.length : 'Câu ' + (index + 1)} / {ids.length}
      </span>
      <Progress value={answers.length} total={ids.length} label="Tiến độ bài luyện" />
      {matching ? <Matching {...props} /> : <Question key={index} {...props} />}
    </div>
  )
}
