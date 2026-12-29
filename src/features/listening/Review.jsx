import { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { listeningDB as db } from '../../database/listening'
import { onFailure } from '../../stores/useFolio'
import { saveMark } from '../../services/listening/repository'
import { engine } from './playback'
import Dictation from './Dictation'

export function Review({ data }) {
  const [filter, set] = useState(0),
    [ids, select] = useState([]),
    [queue, start] = useState(null)
  const partial = useLiveQuery(() => db.partial.toArray(), [], [])
  const lessons = data.lessons.filter((l) => l.type !== 'speaking')

  const items = lessons
    .filter((l) => !ids.length || ids.includes(l.id))
    .flatMap((l) => {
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
        Ôn chung {items.length} câu
      </button>
    </div>
  )
}
export default function DictationLevels({ lesson, saved }) {
  const [params, setParams] = useSearchParams()
  const pref = useLiveQuery(
    async () => (await db.settings.get('dictationMode'))?.value ?? 'full',
    [],
  )
  const choice = params.get('level')
  const level = ['word', 'full'].includes(choice) ? choice : pref
  const id = lesson.id + ':word'
  const row = useLiveQuery(async () => ({ id, value: await db.partial.get(id) }), [id])
  useEffect(() => () => engine.stop(), [level])
  useEffect(() => {
    if (level) saveMark(lesson.id, { lastMode: 'dictation', dictationMode: level }).catch(onFailure)
  }, [lesson.id, level])
  async function choose(value) {
    if (value === level) return
    // Start an untouched mode on the same line. Existing attempts keep their own cursor.
    const next = { level: value }
    try {
      if (!(value === 'word' ? row.value : saved)) {
        const other = level === 'word' ? await db.partial.get(id) : await db.progress.get(lesson.id)
        if (other?.cursor) next.item = other.cursor
      }
    } catch (error) {
      onFailure(error)
      return
    }
    setParams(next, { replace: true })
    db.settings.put({ id: 'dictationMode', value }).catch(onFailure)
  }
  if (!level || row?.id !== id) return null
  return (
    <>
      <div className="v-row mb-3">
        <div role="group" aria-label="Chế độ chép" className="ear-switch">
          {['word', 'full'].map((m) => (
            <button key={m} aria-pressed={level === m} onClick={() => choose(m)}>
              {m === 'word' ? 'Chép từ' : 'Chép cả câu'}
            </button>
          ))}
        </div>
        <Link className="text-link" to="/listening/review/session">
          Ôn lỗi
        </Link>
      </div>
      <Dictation
        key={level}
        lesson={
          level === 'full' ? lesson : { ...lesson, id, originalId: lesson.id, partial: level }
        }
        saved={level === 'full' ? saved : row.value}
      />
    </>
  )
}
