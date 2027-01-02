import { Fragment, useState } from 'react'
import { AudioButton, Progress } from '../../components/UI'
import { useShortcuts } from '../../hooks/useShortcuts'
import { speak } from '../../stores/useFolio'
import { blankPrompt } from '../../services/combined'
import { checkWord, phraseDiff, wordDiff, writingMeaning } from '../../services/practice'
import { Phonetic, SaveButton } from './WordList'

export function PhraseCorrection({ word, answer }) {
  if (word.contentType !== 'phrase' || !answer || answer.correct) return null
  return <Correction rows={phraseDiff(word.en, answer.value)} />
}

function Correction({ rows, meanings, word }) {
  const labels = meanings ? ['Đáp án đúng', 'Từ bạn nhập'] : ['Đáp án', 'Bạn viết']
  return (
    <div className="correction">
      {rows.map(([before, change, after], i) => (
        <Fragment key={i}>
          <div>
            {labels[i]} ·{' '}
            <span lang="en">
              {before && before + ' '}
              {(change || !meanings) && <mark>{change || '…'}</mark>}
              {after && ' ' + after}
            </span>
            {meanings && ' — ' + meanings[i]}
          </div>
          {i === 0 && word && <Phonetic word={word} />}
        </Fragment>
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
          batch.ids.some((id) => catalog.byId[id].contentType === 'phrase')
            ? 'pairs phrase-pairs'
            : 'pairs'
        }
      >
        <div>
          {batch.ids.map((id) => (
            <button
              key={id}
              aria-label={catalog.byId[id].en}
              disabled={paired(id) || busy}
              aria-pressed={id === left}
              onClick={() => pick(id)}
            >
              <span>
                {catalog.byId[id].en}
                <Phonetic word={catalog.byId[id]} />
              </span>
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
function Question({ session, word, catalog, update, busy, result }) {
  const { index, questions, answers, mode } = session
  const q = questions[index]
  const [value, set] = useState(result?.value ?? '')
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
  const english = q.type === 'meaning'
  const test = mode === 'test'
  const enteredMeaning =
    mode === 'writing' && result && !result.correct && writingMeaning(catalog.words, result.value)
  const last = index === questions.length - 1
  const advance = { done: last, index: last ? index : index + 1 }
  function submit(v) {
    if (result || !v.trim() || busy) return
    const correct = writing ? checkWord(word, v, catalog.words) : v === word.id
    const value = writing ? v : catalog.byId[v][english ? 'meaning' : 'en']
    const row = { wordId: word.id, value, correct }
    update({ answers: [...answers, row], ...(test ? advance : {}) }, 'answer', row)
  }
  function writingShortcut(event) {
    if (mode !== 'writing' || ![' ', 'Enter'].includes(event.key)) return
    if (event.target !== document.body && !event.target.closest('.exercise')) return
    event.preventDefault()
    if (busy || event.repeat) return
    if (event.key === ' ') speak(word.en)
    else update(advance)
  }
  useShortcuts((key) => {
    if (result && key === 'Enter') update(advance)
    else if (!result && /^[1-4]$/.test(key) && q.options[Number(key) - 1])
      submit(q.options[Number(key) - 1])
    else return false
    return true
  }, writingShortcut)
  return (
    <>
      <div className="between">
        <h3>
          {mode === 'blank'
            ? 'Điền từ còn thiếu'
            : writing
              ? phrase
                ? 'Viết cụm từ tiếng Anh'
                : 'Viết từ tiếng Anh'
              : english
                ? 'Chọn nghĩa tiếng Việt đúng'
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
        {mode === 'blank' ? blankPrompt(word) : english ? word.en : word.meaning}
      </div>
      {english && !test && <Phonetic word={word} />}
      {mode !== 'learn' && (
        <p className="text-center mb-4">
          {word.level} · {part}
          {mode === 'blank' && ' · ' + word.meaning}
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
            aria-label={phrase ? 'Cụm từ tiếng Anh' : 'Từ tiếng Anh'}
            placeholder={phrase ? 'Nhập cả cụm từ…' : 'Nhập từ tiếng Anh…'}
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
                <span>
                  {text}
                  {!english && !test && <Phonetic word={catalog.byId[id]} />}
                </span>
              </button>
            )
          })}
        </div>
      )}
      {result && (
        <div className="feedback" role="status">
          {enteredMeaning ? (
            <div className="writing-comparison">
              <p className="error">Chưa đúng</p>
              <Correction
                word={word}
                rows={wordDiff(word.en, result.value)}
                meanings={[word.meaning, enteredMeaning]}
              />
            </div>
          ) : (
            <div className="answer-text">
              <p className={result.correct ? 'success' : 'error'}>
                {result.correct ? 'Chính xác' : 'Chưa đúng'} · {word.en} — {word.meaning}
              </p>
              {writing && <Phonetic word={word} />}
              {writing && <PhraseCorrection word={word} answer={result} />}
            </div>
          )}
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
  // Skips advance the cursor without adding a row to the graded answers.
  const result = answers.find((a) => a.wordId === ids[index])
  const progress = mode === 'writing' ? index + Number(!!result) : answers.length
  return (
    <div className="paper panel exercise">
      <span className="eyebrow">
        {matching ? 'Đã ghép ' + answers.length : 'Câu ' + (index + 1)} / {ids.length}
      </span>
      <Progress value={progress} total={ids.length} label="Tiến độ bài luyện" />
      {matching ? <Matching {...props} /> : <Question key={index} {...props} result={result} />}
    </div>
  )
}
