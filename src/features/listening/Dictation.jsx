import { Link } from 'react-router-dom'
import { classifyError, baseForms } from '../../services/listening/analysis'
import { optionsFor } from './playback'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, Keyboard, Lightbulb, Eye, SkipForward } from 'lucide-react'
import { IconButton, Progress } from '../../components/UI'
import { writingMeaning } from '../../services/practice'
import { useFolio } from '../../stores/useFolio'
import { score, gradeSlots } from '../../services/listening/scoring'
import { words } from '../../services/listening/normalize'
import { ended, status } from '../../services/listening/progress'
import { AudioControls } from './AudioControls'
import { engine } from './playback'
import { useDictation } from './useDictation'
import { Results } from './Results'
const labels = {
  new: ['', 'Chưa làm'],
  active: ['•', 'Đang làm'],
  first: ['✓', 'Đúng ngay lần đầu'],
  replayed: ['↺', 'Đúng sau khi nghe lại'],
  fixed: ['✓', 'Đúng sau khi sửa'],
  helped: ['?', 'Đúng với gợi ý'],
  wrong: ['×', 'Cần sửa'],
  revealed: ['◉', 'Đã xem đáp án'],
  skipped: ['–', 'Bỏ qua'],
}
function Shortcuts() {
  return (
    <details className="ear-keys">
      <summary>
        <Keyboard size={18} /> Phím tắt
      </summary>
      <p>
        Enter · Kiểm tra / tiếp theo
        <br />
        Ctrl + Space · Phát lại
        <br />
        Ctrl + Enter · Câu tiếp theo
        <br />
        Alt + ← / → · Đổi câu
        <br />
        Esc · Dừng
      </p>
    </details>
  )
}
function Numbers({ study }) {
  const { session, sentences, go, index } = study
  return (
    <details className="ear-numbers">
      <summary>Danh sách câu ({sentences.length})</summary>
      <div className="ear-row">
        {sentences.map(({ id }, i) => {
          const record = session.records[id]
          const kind = status(session.review ? record?.retry : record)
          const [symbol, text] = labels[kind]
          return (
            <button
              key={id}
              aria-current={index === i ? 'step' : undefined}
              data-kind={kind}
              title={text}
              aria-label={'Câu ' + (i + 1) + ' · ' + text}
              onClick={() => go(i)}
            >
              {i + 1} {symbol}
            </button>
          )
        })}
      </div>
    </details>
  )
}
function Feedback({ study }) {
  const { row, sentence, play } = study
  const [meaning, show] = useState('')
  const visible = row?.completed || row?.answerRevealed
  const corrected = row?.completed && row.attemptCount > 1
  const result = row?.attemptCount
    ? study.partial
      ? gradeSlots(
          study.partial.hidden.map((i) => study.partial.list[i]),
          corrected ? row.firstBlanks : row.checkedBlanks,
          study.equivalents,
        )
      : score(sentence, corrected ? row.firstAnswer : row.latestAnswer, study.equivalents)
    : null
  function lookup(token) {
    const key = words(token).join(' ')
    const catalog = useFolio.getState().catalog.words
    const gloss =
      writingMeaning(catalog, key) ||
      baseForms(key, catalog)
        .map((w) => w + ' · ' + writingMeaning(catalog, w))
        .join(' / ')
    show(key + ' · ' + (gloss || 'Chưa có trong Từ vựng'))
  }
  if (!visible && !result && !row?.skipped) return null
  return (
    <div className="ear-feedback ear-stack" aria-live="polite">
      <div className="ear-split">
        <strong>{labels[status(row)][1]}</strong>
        {result && (
          <small>
            Lần đầu {Math.round(row.firstAttemptAccuracy)}% · Hiện tại{' '}
            {Math.round(row.latestAccuracy)}%
          </small>
        )}
      </div>
      {corrected && <small>So với lần chép đầu</small>}
      {result && !result.correct && (
        <div className="ear-words" lang="en">
          {result.diff.map(({ type, actual, expected }, i) => (
            <span className={'ear-' + type} key={i}>
              {actual ? (
                <button onClick={() => lookup(actual)}>{actual}</button>
              ) : (
                !visible && <span aria-label="Thiếu từ">___</span>
              )}
              {visible && type !== 'correct' && expected && (
                <button className="success" onClick={() => lookup(expected)}>
                  {' '}
                  {expected}
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {visible && (
        <div>
          <div className="ear-answer" lang="en">
            {sentence.text.split(/(\s+)/).map((t, i) =>
              t.trim() ? (
                <button key={i} onClick={() => lookup(t)}>
                  {t}
                </button>
              ) : (
                t
              ),
            )}
          </div>
          <p>{sentence.translation}</p>
          {result && !result.correct && (
            <table className="v-errors">
              <thead>
                <tr>
                  <th>Bạn nhập</th>
                  <th>Đáp án</th>
                  <th>Loại lỗi</th>
                </tr>
              </thead>
              <tbody>
                {result.diff
                  .filter((r) => r.type !== 'correct')
                  .map((r, i) => (
                    <tr key={i}>
                      <td>{r.actual ?? '—'}</td>
                      <td>
                        {r.expected ? (
                          <button
                            onClick={() =>
                              engine.play(
                                'lesson',
                                { speakers: [{ id: 'a' }] },
                                { speakerId: 'a', text: r.expected },
                                optionsFor(study.lesson),
                              )
                            }
                          >
                            ▶ {r.expected}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>{classifyError(r, useFolio.getState().catalog.words)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
          <Link
            className="text-link mr-4"
            to={
              '/listening/' +
              (sentence.source?.id ?? study.lesson.originalId ?? study.lesson.id) +
              '/shadowing?item=' +
              sentence.id.split(':').at(-1)
            }
          >
            Luyện nói câu này
          </Link>
          {sentence.notes?.map((note) => (
            <small className="block" key={note}>
              {note}
            </small>
          ))}
          <button className="text-link" onClick={() => play()}>
            Nghe lại câu chuẩn
          </button>
        </div>
      )}
      {meaning && <p className="ear-gloss">{meaning}</p>}
    </div>
  )
}
function Hints({ study }) {
  const { sentence, row, change } = study
  const expected = study.partial
    ? { text: study.partial.hidden.map((i) => study.partial.list[i]).join(' ') }
    : sentence
  const diff = study.partial
    ? gradeSlots(
        study.partial.hidden.map((i) => study.partial.list[i]),
        row?.blanks,
        study.equivalents,
      ).diff
    : score(expected, row?.draft, study.equivalents).diff
  const misses = diff.filter((w) => w.type === 'incorrect' || w.type === 'missing')
  const [open, set] = useState(false)
  function hint(value) {
    change('hint', value)
    set(false)
  }
  return (
    <>
      <button className="text-link" onClick={() => set(!open)} aria-expanded={open}>
        <Lightbulb size={16} />
        Gợi ý
      </button>
      {open && (
        <div className="ear-row ear-hints">
          <button
            onClick={() => hint(diff.filter((d) => d.type === 'missing').length + ' từ còn thiếu')}
          >
            Số từ thiếu
          </button>
          <button onClick={() => hint(misses.map((m) => m.expected.length).join(', ') + ' ký tự')}>
            Số ký tự
          </button>
          <button onClick={() => hint(words(sentence.text).length + ' từ')}>Số từ</button>
          <button
            onClick={() =>
              hint(misses.map((w) => w.expected[0] + '…').join(' ') || 'Kiểm tra từ thừa')
            }
          >
            Chữ cái đầu
          </button>
          <button onClick={() => hint(misses[0]?.expected ?? 'Kiểm tra từ thừa')}>
            Hiện một từ
          </button>
        </div>
      )}
    </>
  )
}
export default function Dictation({ lesson, saved }) {
  const study = useDictation(lesson, saved)
  const {
    session,
    sentence,
    sentences,
    index,
    row,
    play,
    change,
    check,
    go,
    next,
    finish,
    repeat,
    setLoop,
  } = study
  if (session.summary) return <Results lesson={lesson} study={study} />
  const locked = ended(row)
  const isLast = index === sentences.length - 1
  const character = lesson.speakers.find((s) => s.id === sentence.speakerId)
  return (
    <section className="paper ear-panel ear-stack">
      <div className="ear-split">
        <strong>
          {session.review ? 'Ôn tập · ' : ''}Câu {index + 1} / {sentences.length}
        </strong>
        <Shortcuts />
      </div>
      <Progress
        value={
          sentences.filter((s) =>
            ended(session.review ? session.records[s.id]?.retry : session.records[s.id]),
          ).length
        }
        total={sentences.length}
        label="Tiến độ chép"
      />
      <div className="ear-center">
        {lesson.type === 'dialogue' && <h3>{character.name}</h3>}
        <AudioControls lesson={lesson} play={() => play()} />
        <small>{row?.listenCount ?? 0} lượt nghe</small>{' '}
        <label className="ear-check">
          <input type="checkbox" checked={repeat} onChange={(e) => setLoop(e.target.checked)} /> Lặp
          câu
        </label>
      </div>
      <div className="ear-stack" key={sentence.id}>
        {study.partial ? (
          <div className="v-blanks">
            {study.partial.list.map((word, i) => {
              const n = study.partial.hidden.indexOf(i)
              return (
                <span key={i}>
                  {i === 0 && study.partial.prefix}
                  {n < 0 ? (
                    (study.partial.display[i] ?? word)
                  ) : (
                    <input
                      ref={n === 0 ? study.input : null}
                      aria-invalid={row?.slotResults ? !row.slotResults[n] : undefined}
                      maxLength={64}
                      aria-label={'Ô ' + (n + 1)}
                      spellCheck={false}
                      autoComplete="off"
                      value={row?.blanks?.[n] ?? ''}
                      readOnly={locked || study.moving}
                      onChange={(e) => {
                        const values = study.partial.hidden.map((_, k) => row?.blanks?.[k] ?? '')
                        values[n] = e.target.value
                        change('blanks', values)
                      }}
                    />
                  )}
                  {study.partial.suffix[i]}
                </span>
              )
            })}
          </div>
        ) : (
          <textarea
            ref={study.input}
            aria-label="Nhập nội dung nghe được"
            placeholder="Nhập nội dung bạn nghe được…"
            rows="3"
            value={row?.draft ?? ''}
            readOnly={locked || study.moving}
            maxLength={1000}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            onChange={(e) => change('input', e.target.value)}
            onFocus={(e) => {
              if (matchMedia('(pointer:coarse)').matches)
                e.target.scrollIntoView({ block: 'center' })
            }}
          />
        )}
        {!locked && (
          <div className="ear-row ear-actions">
            <button className="btn" onClick={check} disabled={!row?.draft?.trim()}>
              Kiểm tra
            </button>
            <Hints study={study} />
            <button
              className="text-link"
              onClick={() => {
                engine.stop()
                change('reveal')
              }}
            >
              <Eye size={16} />
              Hiện đáp án
            </button>
            <button
              className="text-link"
              onClick={() => {
                change('skip')
                next()
              }}
            >
              <SkipForward size={16} />
              Bỏ qua
            </button>
          </div>
        )}
        {row?.hint && !locked && <p>Gợi ý · {row.hint}</p>}
        <Feedback study={study} />
      </div>
      <div className="ear-split ear-line">
        <IconButton label="Câu trước" disabled={!index} onClick={() => go(index - 1)}>
          <ChevronLeft />
        </IconButton>
        {!isLast && (
          <button className="text-link" onClick={finish}>
            Kết quả
          </button>
        )}
        <button
          disabled={study.moving}
          className={'btn ' + (locked ? '' : 'secondary')}
          onClick={next}
        >
          {isLast ? 'Xem kết quả' : 'Câu tiếp theo'}
          <ChevronRight />
        </button>
      </div>
      <Numbers study={study} />
    </section>
  )
}
