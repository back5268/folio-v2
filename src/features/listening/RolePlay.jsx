import { usePosition } from './usePosition'
import Recorder, { Transport } from '../speaking/Recorder'
import { persist, queue, conversation, sound } from '../speaking/takes'
import { notify, onFailure } from '../../stores/useFolio'
import { listeningDB as db } from '../../database/listening'
import { useState } from 'react'
import { AudioControls } from './AudioControls'
import { engine, optionsFor } from './playback'
export default function RolePlay({ lesson, marks }) {
  const { sentences, speakers } = lesson
  const saved = marks?.rolePlay
  const [{ role, guided, current, sessionId, complete }, commit] = usePosition(
    lesson.id,
    'role-play',
    () => ({
      role: speakers.some((s) => s.id === saved?.role) ? saved.role : sentences[1].speakerId,
      guided: saved?.guided ?? true,
      current: sentences.find((s) => s.id === saved?.current)?.id ?? sentences[0].id,
      complete: saved?.complete ?? false,
      sessionId: saved?.sessionId ?? crypto.randomUUID(),
    }),
    'rolePlay',
  )
  const index = complete
    ? sentences.length
    : Math.max(
        0,
        sentences.findIndex((s) => s.id === current),
      )
  const [revealed, show] = useState(false),
    [busy, setBusy] = useState(false),
    [fill, setFill] = useState(false)
  async function replay(save) {
    const rows = await db.speaking.where({ sessionId }).sortBy('at')
    if (save) {
      for (const r of rows) await persist(r)
      return notify(rows.length ? 'Đã lưu phiên trong lịch sử bản thu.' : 'Chưa có bản thu.')
    }
    const clips = new Map()
    for (const row of rows) clips.set(row.questionId, await sound(row))
    queue(conversation(lesson, role, clips, fill))
  }
  const sentence = sentences[index]
  const turn = sentence?.speakerId === role
  const previous = sentences
    .slice(0, index)
    .reverse()
    .find((s) => s.speakerId !== role)
  function go(i, play = false, patch = {}) {
    engine.stop()
    show(false)
    const next = sentences[i]
    commit({ ...patch, current: next?.id, complete: !next })
    if (!next || next.speakerId === role || !play) return
    engine.play('lesson', lesson, next, optionsFor(lesson), () => {
      if (sentences[i + 1]?.speakerId === role || i + 1 === sentences.length) go(i + 1)
      else engine.wait('lesson', optionsFor(lesson).gap * 1000, () => go(i + 1, true))
    })
  }
  function sample(s) {
    engine.play('lesson', lesson, s, optionsFor(lesson))
  }
  return (
    <section className="paper ear-panel ear-stack">
      <div className="ear-row">
        <label>
          Vai của bạn{' '}
          <select
            disabled={busy}
            value={role}
            onChange={(e) => {
              go(0, false, { sessionId: crypto.randomUUID(), role: e.target.value })
            }}
          >
            {speakers
              .filter((s) => sentences.some((t) => t.speakerId === s.id))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>
        <select
          disabled={busy}
          aria-label="Mức luyện tập"
          value={guided ? 'guided' : 'independent'}
          onChange={(e) => {
            engine.stop()
            commit({ guided: e.target.value === 'guided' })
            show(false)
          }}
        >
          <option value="guided">Guided</option>
          <option value="independent">Independent</option>
        </select>
      </div>
      {!sentence ? (
        <>
          <h2>Đã hết hội thoại</h2>
          <label>
            <input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} />{' '}
            Phát mẫu thay cho lượt chưa thu
          </label>
          <button className="btn secondary" onClick={() => replay(false).catch(onFailure)}>
            Replay Conversation
          </button>
          <Transport />
          <button className="text-link" onClick={() => replay(true).catch(onFailure)}>
            Lưu phiên hội thoại
          </button>
          <button
            className="btn"
            onClick={() => {
              go(0, false, { sessionId: crypto.randomUUID() })
            }}
          >
            Đóng vai lại
          </button>
        </>
      ) : (
        <>
          <div className="ear-split ear-line">
            <strong>{speakers.find((s) => s.id === sentence.speakerId).name}</strong>
            <small>
              Lượt {index + 1} / {sentences.length}
            </small>
          </div>
          {turn && <h2>Your turn</h2>}
          {(!turn || guided || revealed) && (
            <div>
              <div lang="en" className="ear-answer">
                {sentence.text}
              </div>
              <p>{sentence.translation}</p>
            </div>
          )}
          {turn ? (
            <>
              <div className="ear-row">
                {previous && (
                  <button className="text-link" disabled={busy} onClick={() => sample(previous)}>
                    Nghe lại câu hỏi
                  </button>
                )}
                {!guided && !revealed && (
                  <button className="text-link" onClick={() => show(true)}>
                    Gợi ý trả lời
                  </button>
                )}
                <button disabled={busy} className="btn secondary" onClick={() => sample(sentence)}>
                  Nghe câu mẫu
                </button>
                <button className="text-link" onClick={engine.stop}>
                  Dừng
                </button>
              </div>
              <Recorder
                key={sentence.id + role}
                match={guided}
                onBusy={setBusy}
                model={[{ lesson, sentence }]}
                info={{
                  sessionId,
                  role,
                  lessonId: lesson.id,
                  type: 'role-play',
                  topic: lesson.topic,
                  item: 'role-play:' + lesson.id + ':' + sentence.id,
                  questionId: sentence.id,
                  prompt: previous?.text,
                  reference: sentence.text,
                  hints: revealed || guided,
                }}
              />
              <button className="btn" disabled={busy} onClick={() => go(index + 1, true)}>
                Tiếp tục
              </button>
            </>
          ) : (
            <AudioControls lesson={lesson} play={() => go(index, true)} label="Phát hội thoại" />
          )}
          <div className="ear-row">
            <button className="text-link" disabled={!index || busy} onClick={() => go(index - 1)}>
              Lượt trước
            </button>
            {!turn && (
              <button className="text-link" onClick={() => go(index + 1)}>
                Lượt tiếp theo
              </button>
            )}
          </div>
        </>
      )}
    </section>
  )
}
