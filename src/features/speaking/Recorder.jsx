import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { listeningDB as db } from '../../database/listening'
import { notify, onFailure } from '../../stores/useFolio'
import { capture } from '../../services/speaking/capture'
import { words } from '../../services/listening/normalize'
import { media } from '../dashboard/tracking'
import { engine, usePlayback } from '../listening/playback'
import { stopPlaylist } from '../listening/playlistController'
import {
  copy,
  exportAudio,
  matchText,
  mentor,
  persist,
  queue,
  remember,
  removeAudio,
} from './takes'
import './speaking.css'

export function Transport() {
  const { phase, owner } = usePlayback()
  if (owner !== 'speaking') return null
  return (
    <div className="ear-row">
      {phase !== 'loading' && (
        <button className="text-link" onClick={phase === 'paused' ? engine.resume : engine.pause}>
          {phase === 'paused' ? 'Phát tiếp' : 'Tạm dừng'}
        </button>
      )}
      <button className="text-link" onClick={engine.stop}>
        Dừng phát
      </button>
    </div>
  )
}
const assessments = ['Tự nói được', 'Nói được nhưng cần suy nghĩ', 'Cần gợi ý', 'Chưa nói được']
export default function Recorder({
  info = {},
  model,
  match = false,
  test = false,
  simultaneous = false,
  goal = 0,
  onBusy,
  onSaved,
  questionEnd,
}) {
  const options = useLiveQuery(async () => (await db.settings.get('mic')) ?? {}, [])
  const [clip, setClip] = useState(null),
    [state, set] = useState(''),
    [warn, message] = useState(''),
    [elapsed, time] = useState(0),
    [live, show] = useState([]),
    [reverse, flip] = useState(false)
  const meter = useRef(null),
    control = useRef(null),
    attempts = useRef(0)
  const busy = !!state
  useEffect(() => {
    function cleanup() {
      control.current?.cancel()
      if (engine.owner() === 'speaking' || engine.owner() === 'simultaneous') engine.stop()
    }
    window.addEventListener('pagehide', cleanup)
    window.addEventListener('folio:record', cleanup)
    window.addEventListener('folio:pronounce', cleanup)
    return () => {
      window.removeEventListener('pagehide', cleanup)
      window.removeEventListener('folio:record', cleanup)
      window.removeEventListener('folio:pronounce', cleanup)
      cleanup()
    }
  }, [])
  function start() {
    if (control.current) return
    window.dispatchEvent(new Event('folio:record'))
    stopPlaylist()
    engine.stop()
    onBusy?.(true)
    set('pending')
    message('')
    time(0)
    show([])
    const run = (control.current = {})
    let interval,
      failed = false,
      startedAt
    function release() {
      clearInterval(interval)
      if (!test && startedAt) media('record', false)
      if (engine.owner() === 'simultaneous') engine.stop()
      run.unsubscribe?.()
      control.current = null
      set('')
      onBusy?.(false)
    }
    const active = () => control.current === run
    const stop = capture(options ?? {}, {
      ready() {
        if (!active()) return
        startedAt = Date.now()
        set('recording')
        if (!test) media('record', true)
        interval = setInterval(() => time(Date.now() - startedAt), 200)
        if (simultaneous) queue(model, undefined, 'simultaneous')
      },
      level(x) {
        if (meter.current) meter.current.value = x
      },
      update: (a, b) => {
        if (active()) show([a, b])
      },
      warn: (text) => {
        failed = true
        if (active()) message(text)
      },
      error: (text) => {
        if (active()) {
          release()
          message(text)
        }
      },
      finish({ duration, transcript, blob }) {
        if (!active()) return
        release()
        const diff = match && !failed ? matchText(info.reference, transcript) : null
        const row = {
          ...info,
          id: crypto.randomUUID(),
          at: startedAt,
          duration,
          transcript,
          accuracy: diff?.accuracy,
          retakes: attempts.current++,
          delay: questionEnd && startedAt >= questionEnd ? startedAt - questionEnd : undefined,
        }
        setClip({ row, blob, diff })
        if (test) return
        remember(row, blob)
        db.speaking.put(row).catch(onFailure)
        if (
          options?.policy === 'all' ||
          options?.policy === 'last' ||
          (options?.policy === 'favorite' && row.favorite)
        )
          persist(row, options.policy === 'last').catch(onFailure)
        onSaved?.(row, blob)
      },
    })
    if (!active()) return
    run.unsubscribe = usePlayback.subscribe(({ owner }) => {
      if (owner && owner !== 'simultaneous' && active()) run.stop()
    })
    run.cancel = () => {
      release()
      stop()
    }
    run.stop = () => {
      if (run.ending) return
      run.ending = true
      if (engine.owner() === 'simultaneous') engine.stop()
      if (!startedAt) return run.cancel()
      clearInterval(interval)
      set('ending')
      if (!test) media('record', false)
      stop(true)
    }
  }
  function patch(changes) {
    const row = { ...clip.row, ...changes }
    setClip({ ...clip, row })
    db.speaking.update(row.id, changes).catch(onFailure)
    if (changes.favorite && options?.policy === 'favorite') persist(row).catch(onFailure)
  }
  const { row, blob, diff } = clip ?? {}
  const count = words(row?.transcript).length
  return (
    <div className="mic ear-stack">
      <div className="ear-row">
        {busy ? (
          <button
            className="btn"
            disabled={state === 'ending'}
            onClick={() => control.current?.stop()}
          >
            {state === 'pending' ? 'Hủy yêu cầu' : 'Dừng thu'}
          </button>
        ) : (
          <button className="btn" disabled={!options} onClick={start}>
            {clip ? 'Thu lại' : test ? 'Kiểm tra microphone' : 'Bắt đầu thu âm'}
          </button>
        )}
        {state === 'recording' && (
          <>
            <strong>Đang thu · {(elapsed / 1000).toFixed(1)} s</strong>
            <meter ref={meter} aria-label="Tín hiệu microphone" min="0" max="1" />
            {goal > 0 && elapsed >= goal * 1000 && (
              <span role="status">Đã đạt thời lượng mục tiêu</span>
            )}
          </>
        )}
      </div>
      {warn && <small role="status">{warn}</small>}
      {busy ? (
        <p lang="en">
          {live[0]} <em>{live[1]}</em>
        </p>
      ) : (
        clip && (
          <>
            <small>
              {(row.duration / 1000).toFixed(1)} giây
              {row.delay != null &&
                ' · Từ cuối câu hỏi tới lúc ghi âm ' + (row.delay / 1000).toFixed(1) + ' s'}
              {count > 0 && ' · ' + count + ' từ nhận diện'}
              {count >= 5 &&
                row.duration >= 15000 &&
                ' · ' + Math.round((count * 60000) / row.duration) + ' từ nhận diện/phút'}
            </small>
            <p>{row.transcript || 'Chưa có văn bản nhận diện.'}</p>
            {diff && (
              <div>
                <strong>Độ khớp văn bản · {Math.round(diff.accuracy)}%</strong>
                <p>
                  {diff.diff.map(({ type, actual, expected }, i) => (
                    <span key={i}>
                      {type === 'correct' ? (
                        actual
                      ) : (
                        <>
                          <del>{actual}</del> <mark>{expected}</mark>
                        </>
                      )}{' '}
                    </span>
                  ))}
                </p>
                <small>
                  Gạch ngang là từ khác hoặc thừa, tô nền là từ mẫu khác hoặc có thể thiếu.
                </small>
              </div>
            )}
            <div className="ear-row">
              <button className="btn secondary" onClick={() => queue([{ blob }])}>
                Nghe bản thu
              </button>
              {model?.length > 0 && (
                <>
                  <button
                    className="btn secondary"
                    onClick={() =>
                      queue(
                        reverse
                          ? [{ blob }, { delay: 700 }, model]
                          : [model, { delay: 700 }, { blob }],
                      )
                    }
                  >
                    Compare
                  </button>
                  <label>
                    <input
                      type="checkbox"
                      checked={reverse}
                      onChange={(e) => flip(e.target.checked)}
                    />{' '}
                    Bản thu trước
                  </label>
                </>
              )}
            </div>
            <div className="ear-row">
              {!test && (
                <button
                  className="text-link"
                  onClick={() =>
                    persist(row)
                      .then((ok) => notify(ok ? 'Đã lưu bản thu.' : 'Không tìm thấy bản thu.'))
                      .catch(onFailure)
                  }
                >
                  Lưu bản thu
                </button>
              )}
              <button className="text-link" onClick={() => exportAudio(blob, row.id)}>
                Tải âm thanh
              </button>
              {row.transcript && (
                <button className="text-link" onClick={() => copy(row.transcript)}>
                  Copy transcript
                </button>
              )}
              {!test && (
                <button className="text-link" onClick={() => copy(mentor(row))}>
                  Copy for ChatGPT
                </button>
              )}
              <button
                className="text-link"
                onClick={() => {
                  if (confirm('Xóa âm thanh của lượt này?')) {
                    engine.stop()
                    removeAudio(row.id)
                      .then(() => setClip(null))
                      .catch(onFailure)
                  }
                }}
              >
                Xóa bản thu
              </button>
            </div>
            {!test && (
              <div className="ear-row">
                <select
                  aria-label="Tự đánh giá"
                  value={row.assessment ?? ''}
                  onChange={(e) =>
                    patch({ assessment: e.target.value, review: e.target.selectedIndex >= 3 })
                  }
                >
                  <option value="">Tự đánh giá</option>
                  {assessments.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
                <label>
                  <input
                    type="checkbox"
                    checked={!!row.review}
                    onChange={(e) => patch({ review: e.target.checked })}
                  />{' '}
                  Cần ôn lại
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!row.favorite}
                    onChange={(e) => patch({ favorite: e.target.checked })}
                  />{' '}
                  Yêu thích
                </label>
              </div>
            )}
          </>
        )
      )}
      <Transport />
    </div>
  )
}
