import { useLayoutEffect } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { BackLink, Empty, Loading } from '../../components/UI'
import { readLibrary } from '../../services/listening/repository'
import { engine, initOptions } from './playback'
import { stopPlaylist } from './playlistController'
import { AudioSettings } from './AudioControls'
import Library, { Details } from './Library'
import Dictation, { Review } from './Review'
import Practice from '../speaking/Practice'
import History from '../speaking/History'
import { validateBook } from '../../services/listening/exchange'
import Listen from './Listen'
import RolePlay from './RolePlay'
import './listening.css'
const modes = [
  ['listen', 'Nghe toàn bài', 'Nghe liên tục, tùy chọn phụ đề'],
  ['dictation', 'Dictation', 'Chép từ hoặc chép cả câu'],
  ['shadowing', 'Shadowing', 'Nói theo từng câu hoặc nói bám theo'],
  ['role-play', 'Role Play', 'Đóng vai một nhân vật trong hội thoại'],
  ['quick', 'Q&A', 'Nghe câu hỏi và tự trả lời'],
]
async function load(id) {
  try {
    await initOptions()
    const data = await readLibrary(id)
    if (id?.startsWith('text-') && !data.lessons.length) {
      const text = sessionStorage.getItem('folio:' + id)
      if (text) data.lessons = validateBook({ schemaVersion: 2, lessons: [JSON.parse(text)] })
    }
    return data
  } catch (e) {
    return { error: e.message }
  }
}
export default function Listening() {
  const { lessonId, mode } = useParams()
  const data = useLiveQuery(
    async () => load(['session', 'history'].includes(mode) ? undefined : lessonId),
    [lessonId, mode],
  )
  useLayoutEffect(() => {
    if (mode) stopPlaylist()
    // A lazy route can keep Listening mounted after HashRouter updates the URL.
    // Cancel before a late audio callback can start another sentence.
    const route = () => window.location.hash.split('?')[0]
    const initial = route()
    const stopLesson = () => {
      if (engine.owner() !== 'playlist') engine.stop()
    }
    const checkRoute = () => {
      if (route() !== initial) stopLesson()
    }
    window.navigation?.addEventListener('currententrychange', checkRoute)
    window.addEventListener('popstate', checkRoute)
    return () => {
      window.navigation?.removeEventListener('currententrychange', checkRoute)
      window.removeEventListener('popstate', checkRoute)
      stopLesson()
    }
  }, [mode, lessonId])
  if (!data) return <Loading />
  if (data.error) return <Empty title="Không mở được kho bài nghe">{data.error}</Empty>
  if (mode === 'comprehension') return <Navigate replace to={'/listening/' + lessonId} />
  if (lessonId === 'recordings' && mode === 'history')
    return (
      <div className="ear ear-stack ear-study">
        <BackLink to="/listening">Listening</BackLink>
        <History lessons={data.lessons} />
      </div>
    )
  if (lessonId === 'review' && mode === 'session')
    return (
      <div className="ear ear-study">
        <BackLink to="/listening">Listening</BackLink>
        <Review data={data} />
      </div>
    )
  if (!lessonId)
    return (
      <div className="ear">
        <Library data={data} />
      </div>
    )
  const lesson = data.lessons.find((l) => l.id === lessonId)
  const marks = data.marks.get(lessonId)
  const available = modes.filter(([key]) =>
    key === 'quick'
      ? lesson?.speakingQuestions?.length
      : key !== 'role-play' || lesson?.type === 'dialogue',
  )
  if (lesson?.id.startsWith('text-'))
    available.unshift(['read', 'Đọc thành tiếng', 'Đọc từng câu hoặc cả đoạn'])
  const active = available.find(([key]) => key === mode)
  if (!lesson || lesson.type === 'speaking' || (mode && !active))
    return (
      <Empty title="Không tìm thấy bài hoặc chế độ nghe">
        <Link to="/listening">Về Listening</Link>
      </Empty>
    )
  const path = '/listening/' + lessonId
  const saved = data.progress.get(lessonId)
  return (
    <div className="ear ear-study" key={path + mode}>
      <div className="ear-split">
        <BackLink to={mode ? path : '/listening'}>{mode ? 'Chọn chế độ' : 'Listening'}</BackLink>
        <AudioSettings lesson={lesson} />
      </div>
      <div className="ear-heading">
        {active && <span className="eyebrow">{active[1]}</span>}
        <h1>{lesson.title}</h1>
        {!mode && (
          <>
            <Details lesson={lesson} />
            <p>{lesson.titleVi}</p>
            {lesson.description && <p>{lesson.description}</p>}
          </>
        )}
      </div>
      {!mode ? (
        <div className="paper ear-modes">
          {available.map(([key, title, description]) => (
            <Link key={key} to={path + '/' + key}>
              <div>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
              <ChevronRight />
            </Link>
          ))}
        </div>
      ) : mode === 'quick' || mode === 'read' ? (
        <Practice lesson={lesson} marks={marks} kind={mode} />
      ) : mode === 'dictation' ? (
        <Dictation lesson={lesson} saved={saved} />
      ) : mode === 'role-play' ? (
        <RolePlay lesson={lesson} marks={marks} />
      ) : (
        <Listen lesson={lesson} shadow={mode === 'shadowing'} marks={data.marks.get(lessonId)} />
      )}
    </div>
  )
}
