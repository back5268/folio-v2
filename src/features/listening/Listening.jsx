import { useLayoutEffect } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { BackLink, Empty, Loading } from '../../components/UI'
import { readLibrary } from '../../services/listening/repository'
import { engine, initOptions } from './playback'
import { stopPlaylist } from './playlistController'
import { AudioSettings } from './AudioControls'
import Library, { Details } from './Library'
import Dictation, { Review } from './Review'
import Comprehension from './Comprehension'
import Listen from './Listen'
import RolePlay from './RolePlay'
import './listening.css'
const modes = [
  ['comprehension', 'Nghe hiểu', 'Nghe và trả lời câu hỏi'],
  ['quick', 'Quick Response', 'Nghe câu hỏi và trả lời bằng lời'],
  ['dictation', 'Dictation', 'Nghe và chép chính tả'],
  ['listen', 'Nghe toàn bài', 'Nghe liên tục, tùy chọn phụ đề'],
  ['shadowing', 'Shadowing', 'Nói theo từng câu hoặc nói bám theo'],
  ['role-play', 'Role Play', 'Đóng vai một nhân vật trong hội thoại'],
]
async function load(id) {
  try {
    await initOptions()
    return await readLibrary(id)
  } catch (e) {
    return { error: e.message }
  }
}
export default function Listening() {
  const { lessonId, mode } = useParams()
  const data = useLiveQuery(
    async () => load(lessonId === 'review' && mode === 'session' ? undefined : lessonId),
    [lessonId, mode],
  )
  useLayoutEffect(() => {
    if (mode) stopPlaylist()
    return () => {
      if (engine.owner() !== 'playlist') engine.stop()
    }
  }, [mode, lessonId])
  if (!data) return <Loading />
  if (data.error) return <Empty title="Không mở được kho bài nghe">{data.error}</Empty>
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
  const available = modes.filter(([key]) =>
    key === 'comprehension'
      ? lesson?.comprehensionQuestions?.length
      : key === 'quick'
        ? lesson?.speakingQuestions?.length
        : key !== 'role-play' || (lesson?.type === 'dialogue' && lesson.speakers.length >= 2),
  )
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
    <div className="ear ear-study">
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
            <Link key={key} to={key === 'quick' ? '/speaking/quick/' + lessonId : path + '/' + key}>
              <div>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
              <ChevronRight />
            </Link>
          ))}
        </div>
      ) : mode === 'comprehension' ? (
        <Comprehension lesson={lesson} />
      ) : mode === 'dictation' ? (
        <Dictation lesson={lesson} saved={saved} />
      ) : mode === 'role-play' ? (
        <RolePlay lesson={lesson} />
      ) : (
        <Listen lesson={lesson} shadow={mode === 'shadowing'} marks={data.marks.get(lessonId)} />
      )}
    </div>
  )
}
