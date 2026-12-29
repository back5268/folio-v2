import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { listeningDB as db } from '../../database/listening'
import { notify, onFailure } from '../../stores/useFolio'
import { dayOf } from '../dashboard/time'
import { Storage } from './MicSettings'
import { Transport } from './Recorder'
import { engine } from '../listening/playback'
import {
  conversation,
  copy,
  exportAudio,
  mentor,
  persist,
  queue,
  removeAudio,
  saveFile,
  sound,
} from './takes'

export function SessionActions({ rows, lessons }) {
  const [fill, set] = useState(false)
  const first = rows[0]
  if (!first) return null
  async function replay() {
    const clips = new Map()
    for (const r of rows) clips.set(r.item, { ...r, blob: await sound(r) })
    const lesson = lessons.find((l) => l.id === first.lessonId)
    if (first.role && lesson)
      return queue(
        conversation(
          lesson,
          first.role,
          new Map([...clips.values()].map((r) => [r.questionId, r.blob])),
          fill,
        ),
      )
    const list = []
    for (const r of clips.values()) {
      if (['quick', 'interview'].includes(r.type)) list.push({ text: r.prompt })
      if (r.blob) list.push({ blob: r.blob })
      else if (fill && r.reference) list.push({ text: r.reference })
    }
    if (!list.length) notify('Không còn âm thanh trong phiên này.')
    else queue(list)
  }
  return (
    <div className="ear-row">
      <button className="text-link" onClick={() => replay().catch(onFailure)}>
        Phát lại phiên
      </button>
      <label>
        <input type="checkbox" checked={fill} onChange={(e) => set(e.target.checked)} /> Dùng mẫu
        nếu thiếu
      </label>
      <button
        className="text-link"
        onClick={() =>
          saveFile(
            new Blob([JSON.stringify({ schemaVersion: 1, rows }, null, 2)], {
              type: 'application/json',
            }),
            'session.json',
          )
        }
      >
        Xuất phiên JSON
      </button>
      <button
        className="text-link"
        onClick={() =>
          saveFile(
            new Blob([rows.map(mentor).join('\n\n')], { type: 'text/plain' }),
            'transcript.txt',
          )
        }
      >
        Xuất transcript
      </button>
      <button className="text-link" onClick={() => exportRows(rows).catch(onFailure)}>
        Tải âm thanh phiên
      </button>
      <button
        className="text-link"
        onClick={async () => {
          try {
            let n = 0
            for (const r of rows) if (await persist(r)) n++
            notify('Đã lưu ' + n + ' bản thu.')
          } catch (e) {
            onFailure(e)
          }
        }}
      >
        Lưu âm thanh phiên
      </button>
    </div>
  )
}
async function exportRows(rows) {
  let n = 0
  for (const row of rows) {
    const blob = await sound(row)
    if (blob) {
      exportAudio(blob, row.id)
      n++
    }
  }
  if (!n) notify('Không có âm thanh. Hãy lưu trước khi đóng trang.')
}
export default function History({ lessons, sessionId, interview }) {
  const items = useLiveQuery(
    async () =>
      await (sessionId
        ? db.speaking.where({ sessionId }).sortBy('at')
        : db.speaking.orderBy('at').reverse().toArray()),
    [sessionId],
    [],
  )
  const saved = useLiveQuery(
    async () => new Set(await db.recordings.toCollection().primaryKeys()),
    [],
    new Set(),
  )
  const [day, date] = useState(''),
    [topic, choose] = useState(''),
    [type, filter] = useState(''),
    [review, weak] = useState(false),
    [selection, set] = useState([]),
    [only, stored] = useState(false)
  const list = items.filter(
    (r) =>
      (!day || dayOf(r.at) === day) &&
      (!topic || r.topic === topic) &&
      (!type || r.type === type) &&
      (!review || r.review) &&
      (!only || saved.has(r.id)),
  )
  const sessions = new Map()
  if (!sessionId)
    for (const item of [...items].reverse()) {
      if (!sessions.has(item.sessionId)) sessions.set(item.sessionId, [])
      sessions.get(item.sessionId).push(item)
    }
  const selected = items.filter((r) => selection.includes(r.id))
  async function play(rows) {
    const clips = await Promise.all(rows.map(sound))
    if (clips.some((b) => !b)) return notify('Âm thanh tạm đã hết hoặc đã bị xóa.')
    queue(clips.flatMap((blob) => [{ blob }, { delay: 700 }]))
  }
  return (
    <section className="ear-stack">
      <h1>
        {sessionId
          ? interview
            ? 'Kết thúc phỏng vấn'
            : 'Kết thúc phiên nói'
          : 'Lịch sử và bản thu'}
      </h1>
      <Storage />
      {sessionId ? (
        <SessionActions rows={items} lessons={lessons} />
      ) : (
        <div className="ear-row">
          <input
            type="date"
            aria-label="Ngày luyện"
            value={day}
            onChange={(e) => date(e.target.value)}
          />
          {[
            [topic, choose, 'topic', 'Chủ đề'],
            [type, filter, 'type', 'Cách luyện'],
          ].map(([v, f, k, label]) => (
            <select key={k} aria-label={label} value={v} onChange={(e) => f(e.target.value)}>
              <option value="">{label}</option>
              {[...new Set(items.map((r) => r[k]))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ))}
          <label>
            <input type="checkbox" checked={review} onChange={(e) => weak(e.target.checked)} /> Cần
            ôn
          </label>
          <label>
            <input type="checkbox" checked={only} onChange={(e) => stored(e.target.checked)} /> Có
            bản thu đã lưu
          </label>
        </div>
      )}
      <small>
        Âm thanh tạm chỉ có trong phiên hiện tại. Hãy lưu hoặc tải về trước khi đóng trang.
      </small>
      <Transport />
      {!!selected.length && (
        <div className="ear-row">
          <button
            className="text-link"
            disabled={selected.length !== 2 || selected[0].item !== selected[1]?.item}
            onClick={() => play(selected).catch(onFailure)}
          >
            So sánh hai lần thu cùng câu
          </button>
          <button className="text-link" onClick={() => exportRows(selected).catch(onFailure)}>
            Tải {selected.length} bản thu
          </button>
          <button
            className="text-link"
            onClick={async () => {
              if (confirm('Xóa âm thanh đã chọn và giữ lại văn bản?')) {
                engine.stop()
                try {
                  for (const r of selected) await removeAudio(r.id)
                  set([])
                } catch (e) {
                  onFailure(e)
                }
              }
            }}
          >
            Xóa âm thanh đã chọn
          </button>
        </div>
      )}
      {!list.length && <p>Chưa có lượt luyện phù hợp.</p>}
      {list.map((r) => (
        <article key={r.id} className="paper ear-panel ear-stack">
          <label>
            <input
              type="checkbox"
              checked={selection.includes(r.id)}
              onChange={(e) =>
                set(e.target.checked ? [...selection, r.id] : selection.filter((x) => x !== r.id))
              }
            />{' '}
            {dayOf(r.at)} · {r.type} · {r.topic} {saved.has(r.id) && ' · Đã lưu âm thanh'}
          </label>
          <strong>{r.prompt || r.reference}</strong>
          <p>{r.transcript || 'Chưa có transcript'}</p>
          <small>
            {(r.duration / 1000).toFixed(1)} s · Thu lại {r.retakes} lần {r.hints && ' · Có gợi ý'}{' '}
            {r.assessment} {r.accuracy != null && ' · Khớp ' + Math.round(r.accuracy) + '%'}
          </small>
          <div className="ear-row">
            <button className="text-link" onClick={() => play([r]).catch(onFailure)}>
              Nghe lại
            </button>
            <button className="text-link" onClick={() => copy(mentor(r))}>
              Copy for ChatGPT
            </button>
            <button className="text-link" onClick={() => exportRows([r]).catch(onFailure)}>
              Tải bản thu
            </button>
          </div>
          {!sessionId && (
            <details>
              <summary>Phiên luyện nói và xuất dữ liệu</summary>
              <SessionActions rows={sessions.get(r.sessionId)} lessons={lessons} />
            </details>
          )}
        </article>
      ))}
    </section>
  )
}
