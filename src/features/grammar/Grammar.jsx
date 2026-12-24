import { useState, useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowRight, ChevronRight, Clock, NotebookPen, Check, Eye, EyeOff } from 'lucide-react'
import {
  Loading,
  Search,
  Empty,
  BackLink,
  AudioButton,
  Dialog,
  Progress,
} from '../../components/UI'
import { fold, spelling } from '../../services/practice'
import { db } from '../../database/db'
import { cue, onFailure, useFolio } from '../../stores/useFolio'
import { NoteEditor, toggleSave } from '../vocabulary/WordList'
import Practice from './Practice'
import './grammar.css'

const steps = [
  'Tổng quan',
  'Lý thuyết',
  'Ví dụ',
  'Phân tích câu',
  'Lỗi thường gặp',
  'Luyện tập',
  'Kiểm tra',
]
const title = (l) => l.title.split(' — ').at(-1)
function Library({ level, lessons }) {
  const [query, setQuery] = useState('')
  const progress = useLiveQuery(
    async () => Object.fromEntries((await db.grammar.toArray()).map((p) => [p.id, p])),
    [],
  )
  const list = lessons
    .filter((l) => l.level === level)
    .map((l, i) => ({ ...l, n: String(i + 1).padStart(2, '0') }))
    .filter((l) =>
      fold(
        [
          l.title,
          l.subtitle,
          l.goal,
          l.theory,
          l.formula,
          l.use,
          l.cue,
          l.comparison,
          l.examples.flat().join(' '),
          l.mistake.join(' '),
          l.summary,
          ...(l.extension?.comparisonRows.flat() ?? []),
          ...[...l.questions, ...l.final].flatMap((q) => [q.prompt, q.answer, q.explanation]),
        ].join(' '),
      ).includes(fold(query)),
    )
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Ngữ pháp</h1>
          <p>
            {lessons.filter((l) => l.level === level).length} bài học ·{' '}
            {lessons.find((l) => l.level === level).group}
          </p>
        </div>
      </div>
      <div className="toolbar">
        <div className="tabs">
          {['A1', 'A2'].map((l) => (
            <Link key={l} className={level === l ? 'active' : ''} to={'/grammar/' + l}>
              {l}
            </Link>
          ))}
        </div>
        <Search value={query} setValue={setQuery} placeholder="Tìm bài học hoặc từ khóa…" />
      </div>
      {!list.length ? (
        <Empty title="Không tìm thấy bài học" />
      ) : (
        <div className="paper lessons">
          {list.map((l) => {
            const p = progress?.[l.id]
            return (
              <Link key={l.id} to={'/grammar/' + level + '/' + l.id} className="lesson-link">
                <span className="num">{p?.completed ? <Check /> : l.n}</span>
                <div>
                  <h3>{title(l)}</h3>
                  <p>{l.formula}</p>
                </div>
                <span className="row-time">
                  <Clock size={16} />
                  {l.minutes} phút
                </span>
                <div className="lesson-status">
                  {p?.completed
                    ? 'Đã hoàn thành'
                    : p
                      ? (p.practice.length || p.test.length ? 'Đang luyện' : 'Đã xem') +
                        ' · ' +
                        (p.step + 1) +
                        '/7'
                      : 'Chưa học'}
                  {p && !p.completed && (
                    <Progress
                      value={
                        p.seen.length +
                        p.practice.length +
                        p.test.filter((a) => a.correct != null).length
                      }
                      total={12}
                      label="Tiến độ bài"
                    />
                  )}
                </div>
                <ChevronRight size={18} />
              </Link>
            )
          })}
        </div>
      )}
    </>
  )
}
function Sentence({ text, entries }) {
  const words = useFolio((s) => s.catalog.words)
  const tokens = text.match(/[\p{L}’'-]+|[^\p{L}’'-]+/gu) ?? []
  const nodes = []
  for (let i = 0; i < tokens.length; i++) {
    const phrase = tokens.slice(i, i + 3).join('')
    let word = words.find((w) => w.en.includes(' ') && spelling(w.en) === spelling(phrase))
    if (word) i += 2
    else word = words.find((w) => spelling(w.en) === spelling(tokens[i]))
    if (!word) {
      nodes.push(tokens[i])
      continue
    }
    const saved = !!entries[word.id]?.saved
    const name = (saved ? 'Bỏ lưu' : 'Lưu vào Sổ tay') + ' · ' + word.en
    nodes.push(
      <button
        key={i}
        title={name}
        aria-label={name}
        aria-pressed={saved}
        onClick={() => toggleSave(word.id)}
      >
        {word.en.includes(' ') ? phrase : tokens[i]}
      </button>,
    )
  }
  return (
    <div className="sentence" lang="en">
      {nodes}
    </div>
  )
}
function Example({ pair, entries }) {
  const [show, toggle] = useState(true)
  return (
    <div className="example">
      <div className="between">
        <Sentence text={pair[0]} entries={entries} />
        <AudioButton sentence text={pair[0]} />
      </div>
      <div className="between">
        {show && <p>{pair[1]}</p>}
        <button className="text-link" onClick={() => toggle(!show)}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
          {show ? 'Ẩn dịch' : 'Hiện dịch'}
        </button>
      </div>
    </div>
  )
}
function Analysis({ l }) {
  const [active, set] = useState(0)
  const part = l.parts[active]
  return (
    <>
      <div className="row parts">
        {l.parts.map(([text, symbol], i) => (
          <button key={i} data-role={symbol} aria-pressed={active === i} onClick={() => set(i)}>
            {text}
            <span>{symbol}</span>
          </button>
        ))}
        <AudioButton sentence text={l.example} />
      </div>
      <p>{l.translation}</p>
      <div className="tip mt-5">
        <h3>
          {part[1]} · {part[2]}
        </h3>
        {part[3] && <p>{part[3]}</p>}
        <p className="mt-2">
          {part[0]} — {part[4]}
        </p>
      </div>
    </>
  )
}
function Comparison({ extension, progress, save }) {
  const { comparisonRows, checks } = extension
  const solved = progress.checks ?? {}
  const current = checks.find((q) => !solved[q.id])
  const last = checks.filter((q) => solved[q.id]).at(-1)
  function choose(value) {
    cue(value === current.answer ? 'correct' : 'incorrect')
    save({ checks: { ...solved, [current.id]: value } })
  }
  return (
    <>
      <h3>So sánh cách dùng</h3>
      <table className="usage-table">
        <thead>
          <tr>
            <th>Mẫu</th>
            <th>Khi nào dùng?</th>
            <th>Ví dụ</th>
          </tr>
        </thead>
        <tbody>
          {comparisonRows.map(([label, rule, examples]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{rule}</td>
              <td lang="en">
                {examples.split(' / ').map((line) => (
                  <div key={line}>{line}</div>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="tip quick-check">
        <div className="between">
          <h3>Thử phân biệt</h3>
          <small>
            {checks.filter((q) => solved[q.id]).length}/{checks.length} câu
          </small>
        </div>
        {last && (
          <div role="status" key={last.id}>
            <p className={solved[last.id] === last.answer ? 'success' : 'error'}>
              {solved[last.id] === last.answer ? 'Chính xác' : 'Bạn chọn “' + solved[last.id] + '”'}{' '}
              · {last.prompt.replace('___', last.answer)}
            </p>
            <p>{last.explanation}</p>
          </div>
        )}
        {current ? (
          <div key={current.id}>
            <p lang="en">{current.prompt}</p>
            <div className="row">
              {current.options.map((option) => (
                <button className="btn secondary" key={option} onClick={() => choose(option)}>
                  {option}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="between">
            <strong>
              Đúng {checks.filter((q) => q.answer === solved[q.id]).length}/{checks.length} câu
            </strong>
            <button className="text-link" onClick={() => save({ checks: {} })}>
              Thử lại
            </button>
          </div>
        )}
      </div>
    </>
  )
}
function Reading({ step, l, entries, progress, save }) {
  if (step === 0)
    return (
      <>
        <span className="row-time">
          <Clock size={17} />
          {l.minutes} phút
        </span>
        <div className="formula">{l.subtitle}</div>
        <h3>Mục tiêu</h3>
        <p>{l.goal}</p>
      </>
    )
  if (step === 1)
    return (
      <>
        <p>{l.theory}</p>
        <div className="formula">{l.formula}</div>
        {[...new Set([l.use, l.cue, l.comparison, l.summary])]
          .filter((v) => v && ![l.theory, l.formula, l.subtitle].includes(v))
          .map((v) => (
            <p key={v}>{v}</p>
          ))}
        {l.extension && <Comparison extension={l.extension} progress={progress} save={save} />}
      </>
    )
  if (step === 2)
    return (
      <>
        <small>Chạm vào từ có gạch chân để lưu hoặc bỏ lưu trong Sổ tay.</small>
        {l.examples.map((pair) => (
          <Example key={pair[0]} pair={pair} entries={entries} />
        ))}
      </>
    )
  if (step === 3) return <Analysis l={l} />
  return (
    <>
      <p className="mistake error">
        <b>Sai</b> {l.mistake[0]}
      </p>
      <p className="mistake success">
        <b>Đúng</b> {l.mistake[1]}
      </p>
      <p>{l.mistake[2]}</p>
      {l.extension?.pitfalls.map(([wrong, right]) => (
        <div className="mistake" key={wrong}>
          <s className="error">{wrong}</s> → <span className="success">{right}</span>
        </div>
      ))}
    </>
  )
}
function Lesson({ l, stored }) {
  const [progress, set] = useState(
    () =>
      stored ?? {
        id: l.id,
        step: 0,
        seen: [0],
        practice: [],
        test: [],
        wrong: [],
        history: [],
        completed: false,
      },
  )
  const [note, open] = useState(false)
  const { step } = progress
  const entries = useLiveQuery(
    async () => Object.fromEntries((await db.entries.toArray()).map((e) => [e.id, e])),
    [],
    {},
  )
  const initial = useRef(stored ? null : progress)
  useEffect(() => {
    if (initial.current) db.grammar.put(initial.current).catch(onFailure)
    initial.current = null
  }, [])
  const writing = useRef(false)
  async function save(patch) {
    if (writing.current) return
    writing.current = true
    const next = { ...progress, ...patch }
    if (next.step < 5) next.seen = [...new Set([...next.seen, next.step])]
    const finished =
      next.practice.length === l.questions.length &&
      next.practice.every((a) => a.correct != null) &&
      next.test.length === l.final.length &&
      next.test.every((a) => a.correct != null)
    if (finished && next.seen.length === 5) next.completed = true
    try {
      await db.grammar.put(next)
      set(next)
      if (next.step !== progress.step) window.scrollTo(0, 0)
    } catch (e) {
      onFailure(e)
    } finally {
      writing.current = false
    }
  }
  const go = (step) => {
    save({ step })
  }
  const back = '/grammar/' + l.level
  return (
    <>
      <div className="between">
        <BackLink to={back}>Ngữ pháp {l.level}</BackLink>
        <button className="text-link" onClick={() => open(true)}>
          <NotebookPen size={17} />
          {entries[l.id]?.note ? 'Xem ghi chú' : 'Ghi chú'}
        </button>
      </div>
      <h1 className="mb-6">{l.title}</h1>
      <div className="lesson-layout">
        <div className="step-list">
          {steps.map((s, i) => (
            <button key={s} aria-current={step === i ? 'step' : undefined} onClick={() => go(i)}>
              <span>{i + 1}</span>
              {s}
            </button>
          ))}
        </div>
        <section className="paper panel lesson" key={step}>
          <span className="eyebrow">Bước {step + 1} / 7</span>
          <h2>{steps[step]}</h2>
          {step < 5 ? (
            <Reading {...{ step, l, entries, progress, save }} />
          ) : (
            <Practice {...{ l, progress, save, back }} test={step === 6} />
          )}
          {step < 5 && (
            <div className="lesson-actions">
              {step > 0 && (
                <button className="text-link" onClick={() => go(step - 1)}>
                  Quay lại
                </button>
              )}
              <button className="btn" onClick={() => go(step + 1)}>
                Tiếp theo <ArrowRight />
              </button>
            </div>
          )}
        </section>
      </div>
      {note && (
        <Dialog title="Ghi chú bài học" onClose={() => open(false)}>
          <NoteEditor id={l.id} initial={entries[l.id]?.note} onClose={() => open(false)} />
        </Dialog>
      )}
    </>
  )
}
export default function Grammar() {
  const { level = 'A1', lessonId } = useParams()
  const lessons = useFolio((s) => s.catalog.lessons)
  const stored = useLiveQuery(
    async () => (lessonId ? ((await db.grammar.get(lessonId)) ?? null) : null),
    [lessonId],
  )
  const lesson = lessons.find((l) => l.id === lessonId && l.level === level.toUpperCase())
  if (!lessonId)
    return <Library lessons={lessons} level={level.toUpperCase() === 'A2' ? 'A2' : 'A1'} />
  if (!lesson)
    return (
      <Empty title="Không tìm thấy bài học">
        <Link to="/grammar">Về Ngữ pháp</Link>
      </Empty>
    )
  return stored === undefined ? <Loading /> : <Lesson l={lesson} stored={stored} />
}
