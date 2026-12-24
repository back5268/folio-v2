import { useState } from 'react'
import { AudioButton, Progress } from '../../components/UI'
import { useShortcuts } from '../../hooks/useShortcuts'
import { blankPrompt } from '../../services/combined'
import Application from './Application'
import { checkWord, grade, phraseDiff } from '../../services/practice'
import { SaveButton } from './WordList'

export function PhraseCorrection({ word, answer }) {
  if (word.contentType !== 'phrase' || !answer || answer.correct) return null
  return (
    <div className="correction">
      {phraseDiff(word.en, answer.value).map(([before, change, after], i) => (
        <div key={i}>
          {i ? 'Bạn viết' : 'Đáp án'} ·{' '}
          <span lang="en">
            {before} <mark>{change || '…'}</mark> {after}
          </span>
        </div>
      ))}
    </div>
  )
}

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
      <h2>Ghép thẻ với nghĩa tương ứng</h2>
      <p className="mt-2">Chọn thẻ bên trái, sau đó chọn nghĩa bên phải.</p>
      <div
        className={
          batch.ids.some((id) => catalog.byId[id].contentType !== 'word')
            ? 'pairs phrase-pairs'
            : 'pairs'
        }
      >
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
          {catalog.byId[feedback.wordId].practice && (
            <span className="block result-usage">{catalog.byId[feedback.wordId].usage}</span>
          )}
        </p>
      )}
    </>
  )
}
function Question({ session, word, catalog, update, busy }) {
  const { index, questions, answers, mode } = session
  const q = questions[index]
  const [value, set] = useState(answers[index]?.value ?? '')
  const phrase = word.contentType === 'phrase'
  const part = phrase ? 'Cụm từ' : word.part
  const writing = q.type === 'write'
  const length = word.en.split(' ').length
  const ambiguous =
    phrase &&
    writing &&
    mode !== 'blank' &&
    catalog.words.some(
      (w) =>
        w.id !== word.id &&
        w.sourceDataset === word.sourceDataset &&
        w.meaning === word.meaning &&
        w.en.split(' ').length === length,
    )
  const complete = word.practice && writing
  const english = q.type === 'meaning'
  const test = mode === 'test'
  const result = answers[index]
  const last = index === questions.length - 1
  const advance = { done: last, index: last ? index : index + 1 }
  function submit(v) {
    if (result || !v.trim() || busy) return
    const correct = complete
      ? grade(word.practice, v)
      : writing
        ? checkWord(word, v, catalog.words)
        : v === word.id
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
          {mode === 'blank' || complete
            ? 'Điền từ còn thiếu'
            : writing
              ? phrase
                ? 'Viết cụm từ tiếng Anh'
                : 'Viết từ tiếng Anh'
              : english
                ? 'Chọn nghĩa tiếng Việt đúng'
                : word.practice
                  ? 'Chọn cấu trúc tiếng Anh đúng'
                  : phrase
                    ? 'Chọn cụm từ tiếng Anh đúng'
                    : 'Chọn từ tiếng Anh đúng'}
        </h3>
        {!test && (
          <div className="flex">
            {(english || result) && <AudioButton text={word.en} />}
            <SaveButton word={word} conceal={!result && !english} />
          </div>
        )}
      </div>
      <div className="prompt">
        {mode === 'blank' || complete ? blankPrompt(word) : english ? word.en : word.meaning}
      </div>
      {mode !== 'learn' && (
        <p className="text-center mb-4">
          {word.level} · {part}
          {complete ? ' · ' + word.translation : mode === 'blank' && ' · ' + word.meaning}
          {phrase && writing && mode !== 'blank' && ' · ' + length + ' từ'}
          {ambiguous && ' · Bắt đầu bằng “' + word.en[0] + '”'}
        </p>
      )}
      {mode === 'learn' && !result && (
        <p className="tip mb-4">
          Gợi ý · {part}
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
            aria-label={complete ? 'Phần còn thiếu' : phrase ? 'Cụm từ tiếng Anh' : 'Từ tiếng Anh'}
            placeholder={
              complete ? 'Nhập phần còn thiếu…' : phrase ? 'Nhập cả cụm từ…' : 'Nhập từ tiếng Anh…'
            }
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
          {word.practice && (
            <div className="exercise-usage">
              <b>{word.formula}</b>
              <p>{word.example}</p>
              <p>{word.usage}</p>
            </div>
          )}
          {writing && <PhraseCorrection word={word} answer={result} />}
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
      {matching ? (
        <Matching {...props} />
      ) : mode === 'usage' || (mode === 'learn' && props.word.practice) ? (
        <Application {...props} />
      ) : (
        <Question key={index} {...props} />
      )}
    </div>
  )
}
