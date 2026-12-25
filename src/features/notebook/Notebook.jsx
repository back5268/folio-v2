import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Bookmark } from 'lucide-react'
import { useLibrary } from '../../hooks/useLibrary'
import { inScope, matchesQuery, scopeOf, sessionFits, unit } from '../../services/library'
import { ScopeFilters } from '../vocabulary/ScopeFilters'
import { fold } from '../../services/practice'
import { Dialog, Search, Loading, Empty } from '../../components/UI'
import { oldLessons, oldPatterns } from '../../services/legacy'
import { NoteEditor, WordList, PracticeBar } from '../vocabulary/WordList'
import { Due, Resume } from '../vocabulary/Vocabulary'

const legacyItems = [...oldLessons, ...oldPatterns]
const tabs = ['Tất cả', 'Đã lưu', 'Hay sai', 'Hay quên', 'Có ghi chú']
export default function Notebook() {
  const lib = useLibrary()
  const [editing, edit] = useState(null)
  const [tab, setTab] = useState(0)
  const [query, setQuery] = useState('')
  const [selected, select] = useState([])
  const [scope, filter] = useState({ level: 'all', contentType: 'all' })
  const q = fold(query)
  if (!lib) return <Loading />
  const words = lib.words.filter((w) => {
    if (!inScope(w, scope)) return false
    const e = lib.entries[w.id] || {}
    const { forgotten, incorrect } = lib.status(w.id)
    const flags = [e.saved, incorrect, forgotten, e.note]
    return (tab ? flags[tab - 1] : flags.some(Boolean)) && matchesQuery(w, q, e.note)
  })
  const archived = legacyItems.filter((item) => {
    const entry = lib.entries[item.id]
    if (
      !entry ||
      scope.contentType !== 'all' ||
      (scope.level !== 'all' && scope.level !== item.level)
    )
      return false
    const visible =
      tab === 0 ? entry.note || entry.saved : tab === 1 ? entry.saved : tab === 4 && entry.note
    return visible && fold([item.title, item.meaning, entry.note].join(' ')).includes(q)
  })
  const list = selected.length ? words.filter((w) => selected.includes(w.id)) : words
  const session = lib.sessions.find(
    (s) => s.topicId.startsWith('notebook') && sessionFits(s, lib, scope),
  )
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Sổ tay</h1>
          <p>Từ vựng, cụm từ cần ôn và ghi chú cá nhân.</p>
        </div>
        <Search
          value={query}
          setValue={(q) => {
            setQuery(q)
            select([])
          }}
          placeholder="Tìm từ hoặc ghi chú…"
        />
      </div>
      <div className="tabs mb-5">
        {tabs.map((t, i) => (
          <button
            key={t}
            aria-pressed={tab === i}
            onClick={() => {
              setTab(i)
              select([])
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <ScopeFilters
        value={scope}
        onChange={(next) => {
          select([])
          filter(next)
        }}
      />
      {session && (
        <div className="paper notice mb-4">
          <Resume session={session} lib={lib} />
        </div>
      )}
      {words.length > 0 && (
        <>
          <div className="paper panel mb-5">
            <div className="between mb-4">
              <h2>
                {selected.length ? 'Đã chọn' : 'Luyện'} {list.length}{' '}
                {unit(scopeOf(list).contentType)}
              </h2>
              {selected.length > 0 && (
                <button className="text-link" onClick={() => select([])}>
                  Bỏ chọn
                </button>
              )}
              <Due words={list} lib={lib} topic="notebook" />
            </div>
            <PracticeBar words={list} lib={lib} />
          </div>
          <WordList {...{ lib, words, selected, select }} />
        </>
      )}
      {archived.length > 0 && (
        <div className="paper lessons mt-4">
          {archived.map((item) => (
            <button
              type="button"
              className="lesson-note w-full text-left"
              key={item.id}
              onClick={() => edit(item)}
            >
              <BookOpen />
              <div>
                <h3>{item.title}</h3>
                {item.meaning && <small>{item.meaning}</small>}
                <p>{lib.entries[item.id].note}</p>
              </div>
            </button>
          ))}
        </div>
      )}
      {editing && (
        <Dialog title={editing.title} onClose={() => edit(null)}>
          {editing.meaning && <p>{editing.meaning}</p>}
          <NoteEditor
            id={editing.id}
            initial={lib.entries[editing.id]?.note}
            onClose={() => edit(null)}
          />
        </Dialog>
      )}
      {!words.length && !archived.length && (
        <Empty
          title={
            tab || query || scope.level !== 'all' || scope.contentType !== 'all'
              ? 'Chưa có mục phù hợp'
              : 'Sổ tay của bạn đang trống'
          }
        >
          <Bookmark size={35} />
          <p>
            {query
              ? 'Thử tìm từ hoặc ghi chú khác.'
              : [
                  'Chọn biểu tượng dấu trang bên cạnh từ để lưu vào đây.',
                  'Lưu từ khi học thẻ hoặc làm bài tập.',
                  'Từ trả lời sai trong ít nhất hai lượt độc lập sẽ xuất hiện ở đây.',
                  'Từ nhiều lần chọn “Chưa nhớ” hoặc được đánh dấu hay quên sẽ xuất hiện ở đây.',
                  'Bạn có thể ghi chú trong chi tiết từ hoặc cụm từ.',
                ][tab]}
          </p>
          <Link className="btn" to="/vocabulary">
            Mở thư viện từ vựng
          </Link>
        </Empty>
      )}
    </>
  )
}
