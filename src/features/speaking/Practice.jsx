import { useState } from 'react'
import { Link } from 'react-router-dom'
import { usePosition } from '../listening/usePosition'
import { shuffle } from '../../services/practice'
import { engine } from '../listening/playback'
import { Speed } from '../listening/AudioControls'
import { queue } from './takes'
import Recorder from './Recorder'

function Prompt({ lesson, kind, q, sessionId, busy, setBusy, complete }) {
  const [hints, hint] = useState(false),
    [end, spoken] = useState(null),
    [show, toggle] = useState(true)
  const read = kind === 'read'
  const model = read
    ? (q.all ? lesson.sentences : [q]).map((sentence) => ({ lesson, sentence }))
    : [q.sampleAnswers[0]]
  const reference = model.map((e) => (e.sentence ?? e).text).join(' ')
  function play() {
    spoken(null)
    if (read) queue(model)
    else queue([{ text: q.question }], () => spoken(Date.now()))
  }
  return (
    <>
      <div className="ear-row">
        <button disabled={busy} className="btn secondary" onClick={play}>
          {read ? 'Nghe mẫu' : end ? 'Nghe lại câu hỏi' : 'Nghe câu hỏi'}
        </button>
        <Speed lesson={lesson} />
        {read ? (
          <label>
            <input type="checkbox" checked={show} onChange={(e) => toggle(e.target.checked)} />{' '}
            Transcript
          </label>
        ) : (
          end && <strong>Đến lượt bạn</strong>
        )}
      </div>
      <Recorder
        info={{
          type: kind,
          sessionId,
          item: [kind, lesson.id, q.id].join(':'),
          questionId: q.id,
          lessonId: lesson.id,
          topic: lesson.topic,
          prompt: read ? reference : q.question,
          reference,
          hints,
        }}
        model={model}
        match={read}
        questionEnd={end}
        onBusy={setBusy}
        onSaved={complete}
      />
      {read ? (
        show && (
          <div className="ear-answer" lang="en">
            {model.map(({ sentence }) => (
              <button
                key={sentence.id}
                disabled={busy}
                onClick={() => queue([{ lesson, sentence }])}
              >
                {sentence.text}{' '}
              </button>
            ))}
          </div>
        )
      ) : (
        <>
          <details>
            <summary>Câu hỏi và nghĩa tiếng Việt</summary>
            <p lang="en">{q.question}</p>
            <p>{q.questionVi}</p>
          </details>
          <details
            onToggle={(e) => {
              if (e.currentTarget.open) hint(true)
            }}
          >
            <summary>Gợi ý và câu trả lời tham khảo</summary>
            <p>{q.keywordHints.join(' · ')}</p>
            <p>{q.structureHint}</p>
            {q.sampleAnswers.map((a, i) => (
              <div key={i} className="pt-3">
                <p lang="en">{a.text}</p>
                <p>{a.translation}</p>
                <button className="text-link" disabled={busy} onClick={() => queue([a])}>
                  Nghe mẫu {i + 1}
                </button>
              </div>
            ))}
          </details>
        </>
      )}
    </>
  )
}
export default function Practice({ lesson, kind, marks }) {
  const read = kind === 'read',
    saved = marks?.[kind]
  const list = read ? [{ id: '@all', all: true }, ...lesson.sentences] : lesson.speakingQuestions
  const ids = list.map((q) => q.id)
  const [state, commit] = usePosition(lesson.id, kind, () => ({
    sessionId: saved?.sessionId ?? crypto.randomUUID(),
    order:
      saved?.order?.length === ids.length && ids.every((id) => saved.order.includes(id))
        ? saved.order
        : ids,
    current: ids.includes(saved?.current) ? saved.current : ids[0],
    done: saved?.done?.filter((id) => ids.includes(id)) ?? [],
  }))
  const [busy, setBusy] = useState(false)
  const { order, current, sessionId, done } = state
  const i = order.indexOf(current)
  function go(id) {
    engine.stop()
    commit({ current: id })
  }
  return (
    <section className="paper ear-panel ear-stack practice-room">
      <div className="ear-split">
        {read ? (
          <select
            aria-label="Phần đọc"
            disabled={busy}
            value={current}
            onChange={(e) => go(e.target.value)}
          >
            {ids.map((id, n) => (
              <option key={id} value={id}>
                {n ? 'Câu ' + n : 'Đọc cả đoạn'}
              </option>
            ))}
          </select>
        ) : (
          <>
            <strong>
              Câu {i + 1} / {order.length}
            </strong>
            <button
              disabled={busy}
              className="text-link"
              onClick={() => {
                engine.stop()
                const next = shuffle(ids)
                commit({ order: next, current: next[0] })
              }}
            >
              Trộn câu
            </button>
          </>
        )}
        <small>
          Đã thu {done.length}/{ids.length}
        </small>
      </div>
      <Prompt
        key={current}
        lesson={lesson}
        kind={kind}
        q={list.find((q) => q.id === current)}
        sessionId={sessionId}
        busy={busy}
        setBusy={setBusy}
        complete={() => commit({ done: [...new Set([...done, current])] })}
      />
      <div className="ear-split">
        <button className="text-link" disabled={!i || busy} onClick={() => go(order[i - 1])}>
          Câu trước
        </button>
        {i + 1 < order.length ? (
          <button className="btn secondary" disabled={busy} onClick={() => go(order[i + 1])}>
            Câu tiếp theo
          </button>
        ) : (
          <button className="btn secondary" disabled={busy} onClick={() => go(order[0])}>
            Về đầu bài
          </button>
        )}
      </div>
      {read && (
        <div className="ear-row">
          {['listen', 'shadowing', 'dictation'].map((m, j) => (
            <Link
              key={m}
              className="text-link"
              to={'/listening/' + lesson.id + '/' + m + (i ? '?item=' + current : '')}
            >
              {['Nghe toàn bài', 'Shadowing', 'Dictation'][j]}
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}
