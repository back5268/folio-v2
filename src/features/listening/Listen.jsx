import { Link, useSearchParams } from 'react-router-dom'
import { usePosition } from './usePosition'
import Recorder from '../speaking/Recorder'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react'
import { IconButton } from '../../components/UI'
import { saveMark } from '../../services/listening/repository'
import { onFailure } from '../../stores/useFolio'
import { AudioControls } from './AudioControls'
import { engine, optionsFor, usePlayback } from './playback'

export default function Listen({ lesson, shadow, marks }) {
  const [params, setParams] = useSearchParams()
  const [busy, setBusy] = useState(false)
  const lines = lesson.sentences
  const key = shadow ? 'shadowing' : 'listen'
  const [current, selectLine] = usePosition(lesson.id, key, () => {
    const id = params.get('item') ?? marks?.[key]
    return lines.find((l) => l.id === id)?.id ?? lines[0].id
  })
  const index = Math.max(
    0,
    lines.findIndex((l) => l.id === current),
  )
  const [english, en] = useState(shadow),
    [vietnamese, vi] = useState(false)
  const [only, filter] = useState(false),
    [sessionId] = useState(() => crypto.randomUUID())
  const [options, set] = useState({
    loop: 'none',
    auto: !shadow,
    style: 'repeat',
    rest: '1',
    times: 1,
  })
  const [waiting, hold] = useState(false)
  const pending = useRef(null),
    selected = useRef(null)
  const phase = usePlayback((s) => s.phase)
  const line = lines[index]
  const character = (s) => lesson.speakers.find((v) => v.id === s.speakerId)
  const speaking = shadow && options.style === 'repeat'
  const save = (patch) => saveMark(lesson.id, patch).catch(onFailure)
  function select(i) {
    if (params.has('item')) setParams({}, { replace: true })
    selectLine(lines[i].id)
  }
  function stop() {
    engine.stop()
    hold(false)
    pending.current = null
  }
  function change(patch) {
    stop()
    set({ ...options, ...patch })
  }
  function play(i = index, n = 1) {
    stop()
    select(i)
    engine.play('lesson', lesson, lines[i], optionsFor(lesson), (duration) => {
      mark({ heard: true }, lines[i].id)
      const again = options.loop === 'sentence' || (shadow && n < options.times)
      const next = again ? i : i + 1 < lines.length ? i + 1 : options.loop === 'lesson' ? 0 : null
      const resume = () => {
        hold(false)
        pending.current = null
        if (next != null && (again || options.auto || options.loop === 'lesson'))
          play(next, again ? n + 1 : 1)
        else if (next != null && speaking && options.rest === 'manual') select(next)
      }
      if (speaking && options.rest === 'manual') {
        pending.current = resume
        hold(true)
        return
      }
      if (!speaking && ((!options.auto && !again && options.loop !== 'lesson') || next == null))
        return
      const gap =
        speaking && options.rest !== 'custom'
          ? duration * Number(options.rest)
          : optionsFor(lesson).gap * 1000
      engine.wait('lesson', gap, resume)
    })
  }
  function move(i) {
    const active = phase === 'playing' || phase === 'waiting'
    stop()
    if (active) play(i)
    else select(i)
  }
  useEffect(() => {
    if ((english || vietnamese) && selected.current) {
      const box = selected.current.getBoundingClientRect()
      const container = selected.current.parentElement
      const bounds = container.getBoundingClientRect()
      if (box.bottom > bounds.bottom || box.top < bounds.top)
        container.scrollTop += box.top - bounds.top - 10
    }
  }, [index, english, vietnamese])
  const flag = marks?.sentences?.[line.id] ?? {}
  const mark = (patch, id = line.id) =>
    save((previous) => ({
      sentences: {
        ...previous?.sentences,
        [id]: { ...previous?.sentences?.[id], ...patch },
      },
    }))
  return (
    <section className="paper ear-panel ear-stack">
      {shadow && (
        <select
          aria-label="Cách luyện nói"
          disabled={busy}
          value={options.style}
          onChange={(e) => change({ style: e.target.value })}
        >
          <option value="repeat">Listen and Repeat</option>
          <option value="compare">Listen, Record and Compare</option>
          <option value="shadow">Shadowing · Nói bám theo</option>
        </select>
      )}
      <div className="ear-split">
        <IconButton label="Câu trước" disabled={!index || busy} onClick={() => move(index - 1)}>
          <ChevronLeft />
        </IconButton>
        <strong>
          {lesson.type === 'dialogue' && character(line).name + ' · '}Câu {index + 1} /{' '}
          {lines.length}
        </strong>
        <IconButton
          label="Câu tiếp theo"
          disabled={busy || index === lines.length - 1}
          onClick={() => move(index + 1)}
        >
          <ChevronRight />
        </IconButton>
      </div>
      <AudioControls
        blocked={busy}
        play={() => play()}
        lesson={lesson}
        label={shadow ? 'Phát câu' : 'Phát toàn bài'}
        stop={stop}
      />
      {shadow && (
        <>
          {options.style === 'shadow' && (
            <small>
              Dùng tai nghe để tránh thu lẫn giọng mẫu. Khi thu đồng thời, Folio không tính độ khớp.
            </small>
          )}
          <Recorder
            onBusy={setBusy}
            onSaved={() => mark({ recorded: true })}
            key={line.id + options.style}
            simultaneous={options.style === 'shadow'}
            match={options.style !== 'shadow'}
            info={{
              sessionId,
              lessonId: lesson.id,
              questionId: line.id,
              type: 'shadowing',
              topic: lesson.topic,
              item: 'shadowing:' + lesson.id + ':' + line.id,
              reference: line.text,
            }}
            model={Array.from({ length: options.style === 'shadow' ? +options.times : 1 }, () => ({
              lesson,
              sentence: line,
            }))}
          />
        </>
      )}
      {waiting && !busy && (
        <button className="btn" onClick={() => pending.current?.()}>
          Tiếp tục
        </button>
      )}
      {speaking && (waiting || phase === 'waiting') && (
        <p className="ear-center" role="status">
          Đến lượt bạn nói lại
        </p>
      )}
      <div className="ear-row">
        {!shadow && index > 0 && (
          <button className="text-link" onClick={() => play(0)}>
            Nghe từ đầu
          </button>
        )}
        <select
          aria-label="Lặp"
          value={options.loop}
          onChange={(e) => change({ loop: e.target.value })}
        >
          <option value="none">Không lặp</option>
          <option value="sentence">Lặp câu</option>
          <option value="lesson">Lặp bài</option>
        </select>
        {shadow && (
          <>
            <label>
              Số lượt{' '}
              <select value={options.times} onChange={(e) => change({ times: +e.target.value })}>
                {[1, 2, 3, 4, 5, 10].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            {speaking && (
              <select
                aria-label="Thời gian nói lại"
                value={options.rest}
                onChange={(e) => change({ rest: e.target.value })}
              >
                {['1', '1.5', '2'].map((n) => (
                  <option key={n} value={n}>
                    Nghỉ {n}× thời lượng câu
                  </option>
                ))}
                <option value="custom">Theo cài đặt khoảng nghỉ</option>
                <option value="manual">Chờ bấm tiếp tục</option>
              </select>
            )}
          </>
        )}
        <label>
          <input
            type="checkbox"
            checked={options.auto}
            onChange={(e) => change({ auto: e.target.checked })}
          />{' '}
          Tự chuyển câu
        </label>
      </div>
      <div className="ear-row ear-line">
        <label>
          <input type="checkbox" checked={only} onChange={(e) => filter(e.target.checked)} /> Chỉ
          câu hiện tại
        </label>
        <label>
          <input type="checkbox" checked={english} onChange={(e) => en(e.target.checked)} />{' '}
          Transcript
        </label>
        <label>
          <input type="checkbox" checked={vietnamese} onChange={(e) => vi(e.target.checked)} /> Bản
          dịch
        </label>
      </div>
      {(english || vietnamese) && (
        <div className="ear-script">
          {lines.map((s, i) =>
            only && i !== index ? null : (
              <button
                key={s.id}
                ref={i === index ? selected : null}
                aria-current={i === index ? 'step' : undefined}
                disabled={busy}
                onClick={() => play(i)}
              >
                {lesson.type === 'dialogue' && <strong>{character(s).name}</strong>}
                <div>
                  {english && <span lang="en">{s.text}</span>}
                  {vietnamese && <p>{s.translation}</p>}
                </div>
              </button>
            ),
          )}
        </div>
      )}
      <div className="ear-row">
        {['dictation', ...(!shadow ? ['shadowing'] : [])].map((m) => (
          <Link
            key={m}
            className="text-link"
            to={'/listening/' + lesson.id + '/' + m + '?item=' + line.id}
          >
            {m === 'dictation' ? 'Dictation' : 'Shadowing'}
          </Link>
        ))}
      </div>
      {shadow && (
        <div className="ear-row">
          <button
            className="btn secondary"
            aria-pressed={flag.result === 'ok'}
            onClick={() => mark({ result: 'ok' })}
          >
            Đã nói được
          </button>
          <button
            className="btn secondary"
            aria-pressed={flag.result === 'again'}
            onClick={() => mark({ result: 'again' })}
          >
            Cần luyện thêm
          </button>
          <IconButton
            label="Câu yêu thích"
            aria-pressed={!!flag.favorite}
            onClick={() => mark({ favorite: !flag.favorite })}
          >
            <Heart fill={flag.favorite ? 'currentColor' : 'none'} />
          </IconButton>
        </div>
      )}
    </section>
  )
}
