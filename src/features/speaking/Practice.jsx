import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { onFailure } from '../../stores/useFolio'
import { listeningDB as db } from '../../database/listening'
import { engine } from '../listening/playback'
import { queue } from './takes'
import Recorder from './Recorder'
import History from './History'
function Prompt({ entry, sessionId, mock, busy, goal, recall, measure }) {
  const { kind, lesson, q, key, topic } = entry
  const [hints, hint] = useState(false),
    [end, spoken] = useState(null)
  const read = kind === 'read',
    sentence = kind === 'sentence',
    free = kind === 'topic',
    asking = !!q.question
  const model = read
    ? (q.all ? lesson.sentences : [q]).map((sentence) => ({ lesson, sentence }))
    : [q.sample ?? q.sampleAnswers?.[0] ?? q]
  const prompt = q.question || q.title || (sentence ? q.translation : q.text)
  const reference = model.map((e) => (e.sentence ?? e).text).join(' ')
  function toggle(e) {
    if (e.currentTarget.open) hint(true)
  }
  function ask() {
    spoken(null)
    queue([{ text: q.question }], () => spoken(Date.now()))
  }
  return (
    <>
      {asking && (
        <>
          <div className="ear-row">
            <button className="btn secondary" onClick={ask}>
              {end ? 'Nghe lại câu hỏi' : 'Nghe câu hỏi'}
            </button>
            {end && <strong>Your turn</strong>}
          </div>
          <details open={kind === 'interview'}>
            <summary>Câu hỏi tiếng Anh</summary>
            <p>{prompt}</p>
          </details>
        </>
      )}
      {read && (
        <>
          {recall ? (
            <details onToggle={toggle}>
              <summary>Hiện bài đọc</summary>
              <p className="ear-answer">{prompt}</p>
            </details>
          ) : (
            <p lang="en" className="ear-answer">
              {prompt}
            </p>
          )}
          <button className="text-link" onClick={() => queue(model)}>
            Nghe mẫu
          </button>
        </>
      )}
      {sentence && <h2>{q.translation}</h2>}
      {free && <h2>{q.title}</h2>}
      {!mock && (
        <>
          {!sentence && (q.translation || q.questionVi || q.titleVi) && (
            <details onToggle={toggle}>
              <summary>Nghĩa tiếng Việt</summary>
              {q.translation || q.questionVi || q.titleVi}
            </details>
          )}
          {free && (
            <details onToggle={toggle}>
              <summary>Câu hỏi gợi ý</summary>
              {q.questions.map((x) => (
                <p key={x}>{x}</p>
              ))}
            </details>
          )}
          {q.keywordHints && (
            <details onToggle={toggle}>
              <summary>Từ khóa</summary>
              {q.keywordHints.join(' · ')}
            </details>
          )}
          {q.structureHint && (
            <details onToggle={toggle}>
              <summary>Cấu trúc</summary>
              {q.structureHint}
            </details>
          )}
          {sentence && (
            <details onToggle={toggle}>
              <summary>Một phần câu</summary>
              {q.text.split(' ').slice(0, 3).join(' ')} …
            </details>
          )}
          {free && (
            <details onToggle={toggle}>
              <summary>Dàn ý</summary>
              {q.outline}
            </details>
          )}
          {!read && (
            <details onToggle={toggle}>
              <summary>Ví dụ tham khảo</summary>
              {(
                q.sampleAnswers ?? [
                  q.sample ?? q,
                  ...(q.alternatives ?? []).map((text) => ({ text })),
                ]
              ).map((a, i) => (
                <div className="pt-3" key={i}>
                  <p lang="en">{a.text}</p>
                  {a.translation && <p>{a.translation}</p>}
                  <button className="text-link" onClick={() => queue([a])}>
                    Nghe mẫu {i + 1}
                  </button>
                </div>
              ))}
            </details>
          )}
        </>
      )}
      <Recorder
        info={{
          type: kind,
          sessionId,
          item: key,
          questionId: q.id,
          lessonId: lesson.id,
          topic,
          prompt,
          reference: mock ? undefined : reference,
          hints,
        }}
        model={mock ? null : model}
        match={read}
        goal={goal}
        questionEnd={measure ? end : null}
        onBusy={busy}
      />
    </>
  )
}
export default function Practice({ entries, lessons, kind }) {
  const [params] = useSearchParams()
  const [list] = useState(() => entries)
  const [i, go] = useState(() =>
    Math.max(
      0,
      list.findIndex((e) => e.q.id === params.get('item')),
    ),
  )
  const [busy, setBusy] = useState(false),
    [sessionId] = useState(() => crypto.randomUUID())
  const [mock, mode] = useState(false),
    [count, limit] = useState(Math.min(list.length, 5)),
    [started, start] = useState(kind !== 'interview')
  const [goal, setGoal] = useState(60),
    [recall, hide] = useState(false),
    [measure, watch] = useState(false)
  const entry = list[i],
    total = mock ? count : list.length
  useEffect(() => {
    if (entry && i < total && started)
      db.settings
        .put({
          id: 'lastSpeaking',
          route: '/speaking/' + kind + '/' + entry.lesson.id + '?item=' + entry.q.id,
        })
        .catch(onFailure)
    return () => engine.stop()
  }, [i, entry, kind, total, started])
  if (!list.length) return <p>Không tìm thấy bài luyện nói.</p>
  if (!started)
    return (
      <div className="paper ear-panel ear-stack">
        <h1>Interview Practice</h1>
        <select aria-label="Chế độ phỏng vấn" onChange={(e) => mode(e.target.value === 'mock')}>
          <option>Practice</option>
          <option value="mock">Mock Interview</option>
        </select>
        {mock && (
          <label>
            Số câu{' '}
            <input
              type="number"
              min={1}
              max={list.length}
              value={count}
              onChange={(e) =>
                limit(Math.min(list.length, Math.max(1, Math.floor(+e.target.value))))
              }
            />
          </label>
        )}
        <button
          className="btn"
          onClick={() => {
            if (mock) go(0)
            start(true)
          }}
        >
          Bắt đầu phỏng vấn
        </button>
      </div>
    )
  if (i >= total)
    return <History lessons={lessons} sessionId={sessionId} interview={kind === 'interview'} />
  return (
    <div className="paper ear-panel ear-stack practice-room">
      <div className="ear-split">
        <span>
          {entry.topic} · {i + 1}/{total}
        </span>
        {kind === 'topic' && (
          <select aria-label="Mục tiêu nói" value={goal} onChange={(e) => setGoal(+e.target.value)}>
            {[15, 30, 60, 90, 120, 0].map((n) => (
              <option key={n} value={n}>
                {n ? n + ' giây' : 'Không giới hạn'}
              </option>
            ))}
          </select>
        )}
        {kind === 'read' && (
          <label>
            <input type="checkbox" checked={recall} onChange={(e) => hide(e.target.checked)} />{' '}
            Recall · Ẩn bài đọc
          </label>
        )}
        {kind === 'quick' && (
          <label>
            <input type="checkbox" checked={measure} onChange={(e) => watch(e.target.checked)} /> Đo
            thời gian tới khi bắt đầu thu
          </label>
        )}
      </div>
      {!mock && (
        <select
          aria-label="Chọn câu"
          disabled={busy}
          value={i}
          onChange={(e) => go(+e.target.value)}
        >
          {list.map(({ q }, j) => (
            <option key={j} value={j}>
              {q.all ? 'Đọc cả đoạn' : (q.title ?? 'Câu ' + (j + 1))}
            </option>
          ))}
        </select>
      )}
      <Prompt
        key={entry.key}
        entry={entry}
        sessionId={sessionId}
        mock={mock}
        goal={kind === 'topic' ? goal : 0}
        recall={recall}
        measure={measure}
        busy={setBusy}
      />
      <div className="ear-split">
        {!mock && (
          <button className="text-link" disabled={!i || busy} onClick={() => go(i - 1)}>
            Câu trước
          </button>
        )}
        <button className="btn secondary" disabled={busy} onClick={() => go(i + 1)}>
          {i + 1 === total ? 'Kết thúc' : 'Câu tiếp theo'}
        </button>
      </div>
    </div>
  )
}
