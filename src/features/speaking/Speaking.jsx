import { useState, useLayoutEffect } from 'react'
import { Link, useParams, useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, Loading } from '../../components/UI'
import { listeningDB as db } from '../../database/listening'
import { readLibrary, resetLesson } from '../../services/listening/repository'
import { download, validateBook } from '../../services/listening/exchange'
import { onFailure } from '../../stores/useFolio'
import book from '../../content/speaking.json'
import { engine, initOptions } from '../listening/playback'
import { stopPlaylist } from '../listening/playlistController'
import ImportDialog from '../listening/ImportDialog'
import History from './History'
import Practice from './Practice'
import '../listening/listening.css'
const defaults = validateBook(book)
const modes = {
  read: 'Read Aloud',
  sentence: 'Sentence Practice',
  quick: 'Quick Response',
  topic: 'Topic Speaking',
  interview: 'Interview Practice',
}
const fields = {
  read: 'sentences',
  quick: 'speakingQuestions',
  topic: 'speakingTopics',
  sentence: 'sentencePractice',
  interview: 'interviewQuestions',
}
function catalog(lessons, kind) {
  return lessons.flatMap((lesson) => {
    const entries = lesson[fields[kind]] ?? []
    const all =
      kind === 'read' && entries.length > 1
        ? [
            {
              id: '@all',
              all: true,
              text: entries.map((s) => s.text).join(' '),
              translation: entries.map((s) => s.translation).join(' '),
            },
          ]
        : []
    return [...entries, ...all].map((q) => ({
      q,
      lesson,
      kind,
      level: q.level || lesson.level,
      topic: q.topic || lesson.topic,
      key: [kind, lesson.id, q.id].join(':'),
    }))
  })
}
const filters = [
  'Tất cả',
  'Chưa học',
  'Đang học',
  'Đã luyện',
  'Cần ôn lại',
  'Yêu thích',
  'Từng cần gợi ý',
  'Chưa nói được',
]
function status(items) {
  const row = items?.at(-1)
  return [
    true,
    !row,
    !!row && !row.assessment,
    !!row,
    !!row?.review,
    items?.some((r) => r.favorite),
    items?.some((r) => r.hints),
    row?.assessment === 'Chưa nói được',
  ]
}
function Library({ lessons, rows }) {
  const [kind, mode] = useState('read'),
    [topic, pick] = useState(''),
    [level, set] = useState(''),
    [state, filter] = useState(0),
    [adding, show] = useState(false),
    [text, write] = useState('')
  const nav = useNavigate()
  const all = catalog(lessons, kind)
  const topics = [...new Set(all.map((e) => e.topic))]
  const list = all.filter(
    (e) =>
      (!level || level === e.level) &&
      (!topic || e.topic === topic) &&
      status(rows.get(e.key))[state],
  )
  const groups = new Map()
  for (const e of list) {
    const key = ['quick', 'read'].includes(kind) ? e.lesson.title : e.topic
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(e)
  }
  function open(entries, random) {
    const ids = entries.map((e) => e.key)
    if (random)
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[ids[i], ids[j]] = [ids[j], ids[i]]
      }
    nav('/speaking/' + kind + '/@set', { state: { ids } })
  }
  async function custom() {
    const id = 'self-' + crypto.randomUUID()
    await db.settings.put({
      id: 'selfRead',
      lesson: {
        id,
        title: 'Đoạn tự nhập',
        topic: 'Tự nhập',
        speakers: [{ id: 'a' }],
        sentences: [{ id: 'own', text: text.trim(), speakerId: 'a' }],
      },
    })
    nav('/speaking/read/' + id)
  }
  return (
    <>
      <div className="ear-split">
        <h1>Speaking</h1>
        <div className="ear-row">
          <Link className="text-link" to="/speaking/history">
            Lịch sử và bản thu
          </Link>
          <button className="btn secondary" onClick={() => show(true)}>
            Nhập bài
          </button>
        </div>
      </div>
      <div className="ear-row">
        {Object.entries(modes).map(([k, v]) => (
          <button
            className="btn secondary"
            key={k}
            aria-pressed={k === kind}
            onClick={() => {
              mode(k)
              pick('')
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="ear-row">
        <select aria-label="Trình độ" value={level} onChange={(e) => set(e.target.value)}>
          <option value="">Mọi trình độ</option>
          {['A1', 'A2', 'B1'].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <select aria-label="Chủ đề" value={topic} onChange={(e) => pick(e.target.value)}>
          <option value="">Mọi chủ đề</option>
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Trạng thái" value={state} onChange={(e) => filter(+e.target.value)}>
          {filters.map((s, i) => (
            <option key={i} value={i}>
              {s}
            </option>
          ))}
        </select>
        <button className="text-link" disabled={!list.length} onClick={() => open(list, true)}>
          Ngẫu nhiên · {list.length} mục
        </button>
      </div>
      {kind === 'read' && (
        <details>
          <summary>Đọc đoạn tự nhập</summary>
          <textarea
            className="w-full"
            aria-label="Đoạn tiếng Anh"
            maxLength={4000}
            value={text}
            onChange={(e) => write(e.target.value)}
          />
          <button disabled={!text.trim()} className="btn" onClick={() => custom().catch(onFailure)}>
            Luyện đọc
          </button>
        </details>
      )}
      <section className="paper ear-library">
        {[...groups].map(([title, entries]) => (
          <div className="ear-split py-4 ear-line" key={title}>
            <button className="text-link" onClick={() => open(entries)}>
              {title}
            </button>
            <small>
              {entries.filter((e) => rows.has(e.key)).length}/{entries.length} mục đã luyện
            </small>
          </div>
        ))}
      </section>
      {!list.length && <p>Chưa có nội dung phù hợp.</p>}
      <details>
        <summary>Quản lý bộ bài nói</summary>
        {lessons
          .filter((l) => l.type === 'speaking')
          .map((l) => (
            <div key={l.id} className="ear-row py-2">
              {l.title}
              <button className="text-link" onClick={() => download([l], l.id)}>
                Xuất JSON
              </button>
              {!defaults.includes(l) && (
                <button
                  className="text-link"
                  onClick={() => {
                    if (confirm('Xóa bộ bài và giữ lịch sử luyện nói?'))
                      resetLesson(l.id, true).catch(onFailure)
                  }}
                >
                  Xóa bộ bài
                </button>
              )}
            </div>
          ))}
      </details>
      {adding && <ImportDialog lessons={lessons} close={() => show(false)} />}
    </>
  )
}
export default function Speaking() {
  const { kind, id } = useParams()
  const { state } = useLocation()
  const [params] = useSearchParams()
  const data = useLiveQuery(async () => {
    await initOptions()
    const { lessons } = await readLibrary()
    const own = await db.settings.get('selfRead')
    const rows = new Map()
    if (!kind)
      await db.speaking.orderBy('at').each((r) => {
        if (!rows.has(r.item)) rows.set(r.item, [])
        rows.get(r.item).push(r)
      })
    return {
      lessons: [...lessons, ...defaults, ...(id && own?.lesson?.id === id ? [own.lesson] : [])],
      rows,
    }
  }, [kind, id])
  useLayoutEffect(() => {
    if (kind) stopPlaylist()
    return () => {
      if (engine.owner() !== 'playlist') engine.stop()
    }
  }, [kind])
  if (!data) return <Loading />
  if (!kind)
    return (
      <div className="ear ear-stack">
        <Library {...data} />
      </div>
    )
  const { lessons } = data
  if (kind !== 'history' && !Object.hasOwn(modes, kind))
    return <BackLink to="/speaking">Speaking</BackLink>
  const all = catalog(lessons, kind)
  let entries = all.filter((e) => e.lesson.id === id)
  if (id === '@set') {
    const byId = new Map(all.map((e) => [e.key, e]))
    entries = (state?.ids ?? []).map((key) => byId.get(key)).filter(Boolean)
  }
  return (
    <div className="ear ear-stack ear-study">
      <BackLink to="/speaking">Speaking</BackLink>
      {kind === 'history' ? (
        <History lessons={lessons} />
      ) : (
        <>
          <h1>{modes[kind]}</h1>
          <Practice key={params.toString()} entries={entries} lessons={lessons} kind={kind} />
        </>
      )}
    </div>
  )
}
