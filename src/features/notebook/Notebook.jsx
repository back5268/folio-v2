import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Bookmark } from 'lucide-react'
import { useLibrary } from '../../hooks/useLibrary'
import { fold } from '../../services/practice'
import { Search, Loading, Empty } from '../../components/UI'
import { WordList, PracticeBar } from '../vocabulary/WordList'
import { Due, Resume } from '../vocabulary/Vocabulary'

const tabs = ['Tất cả', 'Đã lưu', 'Hay sai', 'Hay quên', 'Có ghi chú']
export default function Notebook() {
  const lib = useLibrary()
  const [tab, setTab] = useState(0)
  const [query, setQuery] = useState('')
  const [selected, select] = useState([])
  if (!lib) return <Loading />
  const words = lib.words.filter((w) => {
    const e = lib.entries[w.id] || {}
    const { forgotten, incorrect } = lib.status(w.id)
    const flags = [e.saved, incorrect, forgotten, e.note]
    return (
      (tab ? flags[tab - 1] : flags.some(Boolean)) &&
      fold([w.en, w.meaning, e.note].join(' ')).includes(fold(query))
    )
  })
  const lessons = lib.lessons.filter(
    (l) =>
      [0, 4].includes(tab) &&
      lib.entries[l.id]?.note &&
      fold(l.title + ' ' + lib.entries[l.id].note).includes(fold(query)),
  )
  const list = selected.length ? words.filter((w) => selected.includes(w.id)) : words
  const session = lib.sessions.find((s) => s.topicId === 'notebook')
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Sổ tay</h1>
          <p>Từ đã lưu, từ cần ôn và ghi chú cá nhân.</p>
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
                {selected.length ? 'Đã chọn' : 'Luyện'} {list.length} từ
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
      {lessons.length > 0 && (
        <div className="paper lessons mt-4">
          {lessons.map((l) => (
            <Link className="lesson-note" key={l.id} to={'/grammar/' + l.level + '/' + l.id}>
              <BookOpen />
              <div>
                <h3>{l.title}</h3>
                <p>{lib.entries[l.id].note}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
      {!words.length && !lessons.length && (
        <Empty title={tab || query ? 'Chưa có mục phù hợp' : 'Sổ tay của bạn đang trống'}>
          <Bookmark size={35} />
          <p>
            {query
              ? 'Thử tìm từ hoặc ghi chú khác.'
              : [
                  'Chọn biểu tượng dấu trang bên cạnh từ để lưu vào đây.',
                  'Lưu từ khi học thẻ hoặc làm bài tập.',
                  'Từ trả lời sai trong ít nhất hai lượt độc lập sẽ xuất hiện ở đây.',
                  'Từ nhiều lần chọn “Chưa nhớ” hoặc được đánh dấu hay quên sẽ xuất hiện ở đây.',
                  'Bạn có thể ghi chú trong chi tiết từ hoặc bài ngữ pháp.',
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
