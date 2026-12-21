import { useState, useMemo, useEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  LayoutGrid,
  List,
  RotateCcw,
  Layers,
  ListChecks,
  Check,
  X,
} from 'lucide-react'
import { Loading, Empty, Search, IconButton, BackLink, Progress } from '../../components/UI'
import { useLibrary } from '../../hooks/useLibrary'
import { useFolio } from '../../stores/useFolio'
import { fold, groups, shuffle } from '../../services/practice'
import { CombinedSetup, CombinedNotice } from './CombinedSetup'
import './combined.css'
import { Artwork } from './Artwork'
import { WordList, PracticeBar } from './WordList'
import { useStart, route, modes } from './launch'

export function Resume({ session, lib }) {
  if (!session) return null
  const topic = lib.topics.find((t) => t.id === session.topicId)
  return (
    <Link className="resume" to={route(session)}>
      <b>
        Tiếp tục học <ArrowRight size={17} />
      </b>
      <span>
        {topic?.title ?? (session.topicId === 'notebook' ? 'Sổ tay' : 'Ôn từ đến hạn')} ·{' '}
        {modes[session.mode]}
      </span>
    </Link>
  )
}
export function Due({ words, lib, topic = 'due' }) {
  const start = useStart()
  const due = words.filter((w) => lib.status(w.id).due)
  return due.length ? (
    <button className="btn secondary" onClick={() => start(topic, due)}>
      <RotateCcw />
      Ôn {due.length} từ đến hạn
    </button>
  ) : null
}
function Cover({ topic, words, lib, onToggle, selected }) {
  const start = useStart()
  const done = words.filter((w) => lib.status(w.id).studied).length
  const session = lib.sessions.find((s) => s.topicId === topic.id)
  const size = useFolio((s) => s.preferences.size)
  const next = groups(words, size).find((g) => g.some((w) => !lib.status(w.id).studied))
  const href = '/vocabulary/' + topic.id
  const label = session
    ? 'Tiếp tục'
    : done === words.length
      ? 'Học lại'
      : done
        ? 'Tiếp tục'
        : 'Học ngay'
  const action = (
    <>
      {label}
      <ArrowRight size={16} />
    </>
  )
  return (
    <article
      className={'paper topic' + (onToggle ? ' selectable' : '') + (selected ? ' selected' : '')}
    >
      {onToggle && (
        <label className="topic-pick">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            aria-label={'Chọn ' + topic.title}
          />
          <span>
            <Check size={17} />
          </span>
        </label>
      )}
      <div className="cover-image">
        <Artwork number={topic.number} />
      </div>
      <div className="topic-body">
        <h3>{onToggle ? topic.title : <Link to={href}>{topic.title}</Link>}</h3>
        <div className="topic-info">
          <span>{words.length} từ</span>
          <span>{done === words.length ? 'Đã học hết' : done ? 'Đã học ' + done : 'Chưa học'}</span>
        </div>
        <Progress value={done} total={words.length} label={'Tiến độ ' + topic.title} />
        {onToggle ? (
          <div className="between pick-caption">{selected ? 'Đã chọn' : 'Chọn chủ đề'}</div>
        ) : (
          <div className="between">
            {session ? (
              <Link className="text-link" to={route(session)}>
                {action}
              </Link>
            ) : (
              <button
                className="text-link"
                onClick={() =>
                  start(topic.id, next ?? groups(words, size)[0], 'flashcards', {
                    size,
                    group: Math.floor(
                      words.indexOf(next?.[0] ?? words[0]) / (size || words.length),
                    ),
                  })
                }
              >
                {action}
              </button>
            )}
            <Link
              className="icon-btn"
              title="Danh sách từ và chế độ học"
              aria-label={'Danh sách từ và chế độ học · ' + topic.title}
              to={href}
            >
              <List />
            </Link>
          </div>
        )}
      </div>
    </article>
  )
}
function Library({ lib }) {
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('A1')
  const view = useFolio((s) => s.preferences.view)
  const configure = useFolio((s) => s.configure)
  const levels = [...new Set(lib.topics.map((t) => t.level))]
  const words = lib.words.filter((w) => w.level === level)
  const done = words.filter((w) => lib.status(w.id).studied).length
  const topics = lib.topics.filter((t) => t.level === level)
  const q = fold(query)
  const visible = topics.filter((t) => fold(t.title).includes(q) || t.number === q)
  const matches = q ? words.filter((w) => fold(w.en + ' ' + w.meaning).includes(q)) : []
  const [selection, select] = useState(null)
  const [setup, setSetup] = useState(null)
  const last = lib.sessions.find((s) => !s.plan)
  const combined = lib.sessions.find((s) => s.plan)
  const selecting = selection !== null
  const total = selecting
    ? lib.topics.reduce((n, t) => n + (selection.includes(t.id) ? t.count : 0), 0)
    : 0
  const allIds = lib.topics.map((t) => t.id)
  const cancel = () => select(null)
  useEffect(() => {
    if (!selecting || setup) return
    function escape(e) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) select(null)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [selecting, setup])
  return (
    <>
      <section className="surface deck">
        <div className="scenery" />
        <div className="deck-content">
          <h1>Từ vựng</h1>
          <div className="deck-name">
            <BookOpen size={18} />
            {levels.length === 1 ? (
              topics[0].deck
            ) : (
              <select aria-label="Bộ từ" value={level} onChange={(e) => setLevel(e.target.value)}>
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {lib.topics.find((t) => t.level === l).deck}
                  </option>
                ))}
              </select>
            )}
            <i className="dot" />
            {words.length} từ
          </div>
          <div className="deck-progress">
            <Progress value={done} total={words.length} label="Tiến độ bộ từ" />
            <span>
              Đã học {done}/{words.length} từ
            </span>
          </div>
        </div>
      </section>
      {combined && !selecting && (
        <CombinedNotice session={combined} onNew={() => setSetup(combined.plan.topicIds)} />
      )}
      {!selecting && (last || words.some((w) => lib.status(w.id).due)) && (
        <div className="paper notice between">
          <Resume session={last} lib={lib} />
          <Due words={words} lib={lib} />
        </div>
      )}
      <div className="toolbar library-tools">
        <h2>
          {q ? 'Kết quả tìm kiếm' : 'Chủ đề'} {!q && <span className="count">{topics.length}</span>}
        </h2>
        <div className="topic-actions">
          {selecting ? (
            <>
              <button
                className="text-link"
                disabled={selection.length === allIds.length}
                onClick={() => select(allIds)}
              >
                Chọn tất cả
              </button>
              <button className="text-link" disabled={!selection.length} onClick={() => select([])}>
                Bỏ chọn tất cả
              </button>
              <IconButton label="Thoát chế độ chọn" onClick={cancel}>
                <X />
              </IconButton>
            </>
          ) : (
            <>
              <button
                className="btn secondary"
                onClick={() => {
                  select([])
                  setQuery('')
                }}
              >
                <ListChecks />
                Chọn nhiều chủ đề
              </button>
              <button className="btn" onClick={() => setSetup(allIds)}>
                <Layers />
                Học tất cả
              </button>
            </>
          )}
        </div>
        <Search
          value={query}
          setValue={setQuery}
          placeholder={selecting ? 'Tìm chủ đề…' : 'Tìm chủ đề, từ hoặc nghĩa…'}
        />
        <div className="segments">
          {[
            ['grid', LayoutGrid, 'Dạng lưới'],
            ['list', List, 'Dạng danh sách'],
          ].map(([id, Icon, label]) => (
            <IconButton
              key={id}
              label={label}
              aria-pressed={view === id}
              onClick={() => configure({ view: id })}
            >
              <Icon />
            </IconButton>
          ))}
        </div>
      </div>
      {visible.length > 0 && (
        <section className={'covers ' + view} aria-label="Chủ đề">
          {visible.map((t) => (
            <Cover
              key={t.id}
              topic={t}
              words={words.filter((w) => w.topicId === t.id)}
              lib={lib}
              selected={!!selection?.includes(t.id)}
              onToggle={
                selecting
                  ? () =>
                      select((prev) =>
                        prev.includes(t.id) ? prev.filter((id) => id !== t.id) : [...prev, t.id],
                      )
                  : null
              }
            />
          ))}
        </section>
      )}
      {setup && <CombinedSetup topicIds={setup} onClose={() => setSetup(null)} />}
      <div
        className={'selection-bar paper' + (total ? ' active' : '')}
        inert={!total}
        aria-hidden={!total}
      >
        <div aria-live="polite">
          <strong>Đã chọn {selection?.length ?? 0} chủ đề</strong>
          <span> · </span>
          {total} từ
        </div>
        <div className="row">
          <button className="text-link" onClick={cancel}>
            Hủy
          </button>
          <button className="btn" onClick={() => setSetup(selection)}>
            Bắt đầu học <ArrowRight />
          </button>
        </div>
      </div>
      {!selecting && matches.length > 0 && (
        <>
          <h3 className="my-4">{matches.length} từ phù hợp</h3>
          <WordList words={matches} lib={lib} />
        </>
      )}
      {!visible.length && (selecting || !matches.length) && (
        <Empty title={selecting ? 'Không tìm thấy chủ đề' : 'Không tìm thấy chủ đề hoặc từ'}>
          <button className="text-link" onClick={() => setQuery('')}>
            Xóa tìm kiếm
          </button>
        </Empty>
      )}
    </>
  )
}

function Topic({ lib, topic }) {
  const start = useStart()
  const [size, setSize] = useState(useFolio((s) => s.preferences.size))
  const [custom, setCustom] = useState(![0, 5, 10, 15, 20].includes(size))
  const [filter, setFilter] = useState('all')
  const [index, setIndex] = useState(0)
  const [query, setQuery] = useState('')
  const [selected, select] = useState([])
  const words = useMemo(() => lib.words.filter((w) => w.topicId === topic.id), [lib.words, topic])
  const random = useMemo(() => (filter === 'random' ? shuffle(words) : words), [words, filter])
  const eligible = random.filter((w) =>
    filter === 'new'
      ? !lib.status(w.id).studied
      : filter === 'weak'
        ? lib.status(w.id).weak
        : filter === 'due'
          ? lib.status(w.id).due
          : true,
  )
  const sets = groups(eligible, Number(size))
  const session = lib.sessions.find((s) => s.topicId === topic.id)
  const picked = words.filter((w) => selected.includes(w.id))
  const group = picked.length ? picked : sets[index] || []
  const list = words.filter((w) => fold(w.en + ' ' + w.meaning).includes(fold(query)))
  const done = words.filter((w) => lib.status(w.id).studied).length
  return (
    <>
      <BackLink to="/vocabulary">Từ vựng</BackLink>
      <div className="topic-title">
        <Artwork number={topic.number} />
        <div>
          <span className="eyebrow">{topic.deck}</span>
          <h1>{topic.title}</h1>
          <p>
            Đã học {done}/{words.length} từ
          </p>
        </div>
      </div>
      <section className="paper panel">
        <div className="between mb-4">
          <h2 className="flex items-center gap-2">
            <Layers />
            Nhóm học
          </h2>
          <Due words={words} lib={lib} topic={topic.id} />
        </div>
        {session && (
          <div className="tip mb-4">
            <Resume session={session} lib={lib} />
          </div>
        )}
        <div className="row mb-4 set-controls">
          <select
            aria-label="Chọn cách học"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
              setIndex(0)
              select([])
            }}
          >
            <option value="all">Theo thứ tự</option>
            <option value="random">Ngẫu nhiên</option>
            <option value="new">Từ chưa học</option>
            <option value="weak">Từ chưa nhớ</option>
            <option value="due">Từ đến hạn</option>
          </select>
          <select
            aria-label="Số từ mỗi nhóm"
            value={custom ? 'custom' : size}
            onChange={(e) => {
              const c = e.target.value === 'custom'
              setCustom(c)
              setSize(c ? Math.min(words.length, 12) : Number(e.target.value))
              setIndex(0)
              select([])
            }}
          >
            {[5, 10, 15, 20, 0].map((n) => (
              <option key={n} value={n}>
                {n ? n + ' từ' : 'Tất cả'}
              </option>
            ))}
            <option value="custom">Tùy chỉnh</option>
          </select>
          {custom && (
            <input
              className="w-24"
              type="number"
              min="1"
              max={words.length}
              aria-label="Số lượng tùy chỉnh"
              value={size}
              onChange={(e) => {
                setSize(
                  e.target.value === ''
                    ? ''
                    : Math.max(1, Math.min(words.length, Math.floor(+e.target.value))),
                )
                setIndex(0)
              }}
            />
          )}
          {!!sets.length && (
            <select
              aria-label="Chọn nhóm"
              value={index}
              onChange={(e) => {
                setIndex(+e.target.value)
                select([])
              }}
            >
              {sets.map((g, i) => (
                <option key={i} value={i}>
                  Nhóm {i + 1}/{sets.length} · {g.length} từ
                </option>
              ))}
            </select>
          )}
          <button className="text-link" onClick={() => start(topic.id, words)}>
            Học lại toàn bộ
          </button>
        </div>
        {group.length && size !== '' ? (
          <>
            <p className="mb-4">
              {picked.length
                ? 'Đã chọn ' + picked.length + ' từ'
                : group
                    .slice(0, 6)
                    .map((w) => w.en)
                    .join(' · ') + (group.length > 6 ? ' …' : '')}
            </p>
            <PracticeBar
              words={group}
              lib={lib}
              topic={topic.id}
              size={Number(size)}
              group={!picked.length && filter === 'all' ? index : null}
            />
          </>
        ) : (
          <p>{size === '' ? 'Nhập số từ mỗi nhóm.' : 'Chưa có từ phù hợp với bộ lọc.'}</p>
        )}
      </section>
      <div className="toolbar">
        <h2>Danh sách từ</h2>
        {picked.length > 0 && (
          <button className="text-link" onClick={() => select([])}>
            Bỏ chọn ({picked.length})
          </button>
        )}
        <Search value={query} setValue={setQuery} placeholder="Tìm từ hoặc nghĩa…" />
      </div>
      <WordList {...{ lib, selected, select }} words={list} />
    </>
  )
}
export default function Vocabulary() {
  const lib = useLibrary()
  const { topicId } = useParams()
  if (!lib) return <Loading />
  if (!topicId) return <Library lib={lib} />
  const topic = lib.topics.find((t) => t.id === topicId)
  return topic ? (
    <Topic topic={topic} lib={lib} />
  ) : (
    <Empty title="Không tìm thấy chủ đề">
      <Link to="/vocabulary">Về Từ vựng</Link>
    </Empty>
  )
}
