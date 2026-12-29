import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { listeningDB as db } from '../../database/listening'
import { reviewActivity } from '../dashboard/tracking'
import { engine } from './playback'
import Dictation from './Dictation'
import Comprehension from './Comprehension'
export function Review({ data }) {
  const [filter, set] = useState(0),
    [ids, select] = useState([]),
    [queue, start] = useState(null)
  useEffect(() => {
    reviewActivity(!queue ? 'session' : queue.length ? 'comprehension' : 'dictation')
  }, [queue])
  const results = useLiveQuery(() => db.comprehension.toArray(), [], [])
  const partial = useLiveQuery(() => db.partial.toArray(), [], [])
  const lessons = data.lessons.filter((l) => l.type !== 'speaking')
  const incorrect = []
  const items = lessons
    .filter((l) => !ids.length || ids.includes(l.id))
    .flatMap((l) => {
      const wrong = results.filter((r) => r.lessonId === l.id).flatMap((r) => r.wrong)
      const questions = l.comprehensionQuestions?.filter((q) => wrong.includes(q.id)) ?? []
      if (questions.length) incorrect.push({ ...l, comprehensionQuestions: questions })
      const evidence = questions.flatMap((q) => q.evidenceSentenceIds)
      const sessions = [
        data.progress.get(l.id),
        ...partial.filter((p) => p.lessonId.startsWith(l.id + ':')),
      ]
      return l.sentences
        .filter((s) => {
          const mark = data.marks.get(l.id)?.sentences?.[s.id]
          return sessions.some((p) => {
            const r = p?.records[s.id]
            return [
              r?.firstAttemptAccuracy != null && r.firstAttemptAccuracy < 100,
              r?.listenCount > 1,
              r?.answerRevealed,
              r?.hintUsed,
              evidence?.includes(s.id),
              mark?.result === 'again' || r?.needsReview,
              mark?.favorite,
            ][filter]
          })
        })
        .map((s) => ({
          ...s,
          id: l.id + ':' + s.id,
          source: l,
          speakerId: l.id + ':' + s.speakerId,
        }))
    })
  if (queue?.length) {
    const [current, ...rest] = queue
    return (
      <div className="ear-stack">
        <div className="ear-split">
          <h2>{current.title}</h2>
          <button className="text-link" onClick={() => start(rest.length ? rest : null)}>
            {rest.length ? 'Bài nghe kế tiếp' : 'Về danh sách ôn'}
          </button>
        </div>
        <Comprehension key={current.id} lesson={current} />
      </div>
    )
  }
  if (queue) return <Dictation lesson={queue} />
  return (
    <div className="paper ear-panel ear-stack">
      <h2>Ôn tập Listening</h2>
      <select aria-label="Nhóm ôn" value={filter} onChange={(e) => set(+e.target.value)}>
        {[
          'Sai lần đầu',
          'Nghe nhiều lần',
          'Đã xem đáp án',
          'Dùng gợi ý',
          'Nghe hiểu sai',
          'Cần luyện thêm',
          'Câu yêu thích',
        ].map((v, i) => (
          <option key={v} value={i}>
            {v}
          </option>
        ))}
      </select>
      <details>
        <summary>Chọn bài · {ids.length || 'Tất cả'}</summary>
        {lessons.map((l) => (
          <label className="block py-2" key={l.id}>
            <input
              type="checkbox"
              checked={ids.includes(l.id)}
              onChange={(e) =>
                select(e.target.checked ? [...ids, l.id] : ids.filter((id) => id !== l.id))
              }
            />{' '}
            {l.title}
          </label>
        ))}
      </details>
      {filter === 4 && !!incorrect.length && (
        <button className="btn" onClick={() => start(incorrect)}>
          Làm lại {incorrect.reduce((sum, l) => sum + l.comprehensionQuestions.length, 0)} câu nghe
          hiểu
        </button>
      )}
      <button
        className="btn"
        disabled={!items.length}
        onClick={() =>
          start({
            id: 'review:' + crypto.randomUUID(),
            type: 'sentences',
            sentences: items,
            speakers: [],
            level: 'A1',
            reviewMode: true,
          })
        }
      >
        {filter === 4 ? 'Chép câu bằng chứng ·' : 'Ôn chung'} {items.length} câu
      </button>
    </div>
  )
}
export default function DictationLevels({ lesson, saved }) {
  const [params, setParams] = useSearchParams()
  const level = ['easy', 'normal'].includes(params.get('level')) ? params.get('level') : 'full'
  const id = lesson.id + ':' + level
  const row = useLiveQuery(async () => ({ id, value: await db.partial.get(id) }), [id])
  useEffect(() => () => engine.stop(), [level])
  return (
    <>
      <div className="v-row mb-3">
        <label>
          Mức chép{' '}
          <select
            value={level}
            onChange={(e) => setParams({ level: e.target.value }, { replace: true })}
          >
            <option value="full">Full · 100%</option>
            <option value="normal">Normal · 60%</option>
            <option value="easy">Easy · 30%</option>
          </select>
        </label>
        <Link className="text-link" to="/listening/review/session">
          Ôn lỗi
        </Link>
      </div>
      {(level === 'full' || row?.id === id) && (
        <Dictation
          key={level}
          lesson={
            level === 'full' ? lesson : { ...lesson, id, originalId: lesson.id, partial: level }
          }
          saved={level === 'full' ? saved : row.value}
        />
      )}
    </>
  )
}
