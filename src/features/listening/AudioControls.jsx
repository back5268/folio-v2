import { useEffect, useState } from 'react'
import { Play, Pause, RotateCcw, Square, Settings2, Volume2 } from 'lucide-react'
import { Dialog, IconButton } from '../../components/UI'
import { cast, englishVoices, voiceKey } from '../../services/listening/voices'
import { speeds } from '../../services/listening/model'
import { engine, useOptions, usePlayback, configure, optionsFor } from './playback'
export function Speed({ lesson }) {
  useOptions((s) => s.speed)
  return (
    <select
      aria-label="Tốc độ"
      value={optionsFor(lesson).speed}
      onChange={(e) => configure({ speed: Number(e.target.value) })}
    >
      {speeds.map((v) => (
        <option value={v} key={v}>
          {v}×
        </option>
      ))}
    </select>
  )
}
export function AudioControls({
  lesson,
  play,
  owner = 'lesson',
  blocked = false,
  label = 'Phát câu',
  stop = engine.stop,
}) {
  const { phase, owner: source } = usePlayback()
  const active = source === owner
  const paused = active && phase === 'paused'
  const waiting = active && phase === 'waiting'
  return (
    <div className="ear-controls">
      <IconButton label="Phát lại" disabled={blocked} onClick={play}>
        <RotateCcw />
      </IconButton>
      <IconButton
        className="ear-play"
        label={!active ? label : paused ? 'Tiếp tục phát' : 'Tạm dừng'}
        disabled={(!active && blocked) || (active && phase === 'loading')}
        onClick={!active ? play : paused ? engine.resume : engine.pause}
      >
        {active && !paused ? <Pause /> : <Play fill="currentColor" />}
      </IconButton>
      <IconButton label="Dừng" onClick={stop}>
        <Square />
      </IconButton>
      <Speed lesson={lesson} />
      {waiting && <small>Đang nghỉ…</small>}
    </div>
  )
}
export function AudioSettings({ lesson }) {
  const [open, set] = useState(false)
  return (
    <>
      <IconButton label="Cài đặt âm thanh" onClick={() => set(true)}>
        <Settings2 />
      </IconButton>
      {open && <VoicePanel lesson={lesson} close={() => set(false)} />}
    </>
  )
}
function VoicePanel({ lesson, close }) {
  const o = useOptions()
  const [voices, set] = useState(() => englishVoices())
  const speakers =
    lesson?.speakers ?? ['A', 'B', 'C'].map((name) => ({ name: 'Speaker ' + name, id: name }))
  const selected = cast(speakers, voices, o.voices)
  useEffect(() => {
    const synth = window.speechSynthesis
    const refresh = () => set(englishVoices())
    synth?.addEventListener?.('voiceschanged', refresh)
    refresh()
    return () => {
      synth?.removeEventListener?.('voiceschanged', refresh)
      if (engine.owner() === 'preview') engine.stop()
    }
  }, [])
  return (
    <Dialog title="Cài đặt âm thanh" onClose={close} className="ear-dialog">
      <div className="ear-stack">
        <label>
          Âm lượng · {o.volume}%
          <input
            type="range"
            min="0"
            max="100"
            value={o.volume}
            onChange={(e) => configure({ volume: +e.target.value })}
          />
        </label>
        <label>
          Khoảng nghỉ · {o.gap} giây
          <input
            type="range"
            min="0"
            max="15"
            step="0.5"
            value={o.gap}
            onChange={(e) => configure({ gap: +e.target.value })}
          />
        </label>
        <label className="ear-split">
          Tốc độ
          <Speed lesson={lesson ?? {}} />
        </label>
        <label>
          <input
            type="checkbox"
            checked={o.auto}
            onChange={(e) => configure({ auto: e.target.checked })}
          />{' '}
          Tự chuyển khi chép đúng
        </label>
        <label>
          <input
            type="checkbox"
            checked={o.autoPlay}
            onChange={(e) => configure({ autoPlay: e.target.checked })}
          />{' '}
          Đọc câu mới khi chuyển câu Dictation
        </label>
        <h3>Giọng theo thứ tự nhân vật</h3>
        {!voices.length && (
          <p role="status">
            Chưa có giọng tiếng Anh trên trình duyệt này. Bạn vẫn có thể dùng MP3 hoặc WAV.
          </p>
        )}
        {speakers.map((s, i) => {
          const { voice, fallback } = selected[i]
          return (
            <div key={s.id}>
              <label htmlFor={'speaker' + i}>{s.name}</label>
              <div className="ear-row">
                <select
                  id={'speaker' + i}
                  value={voices.some((v) => voiceKey(v) === o.voices[i]?.id) ? o.voices[i].id : ''}
                  onChange={(e) => {
                    const v = voices.find((v) => voiceKey(v) === e.target.value)
                    const next = o.voices.slice()
                    next[i] = v ? { id: voiceKey(v), lang: v.lang } : null
                    configure({ voices: next })
                  }}
                >
                  <option value="">
                    Tự động {voice && '· ' + voice.name + ' (' + voice.lang + ')'}
                  </option>
                  {voices.map((v) => (
                    <option value={voiceKey(v)} key={voiceKey(v)}>
                      {v.name} · {v.lang}
                    </option>
                  ))}
                </select>
                <IconButton
                  label={'Nghe thử ' + s.name}
                  disabled={!voice}
                  onClick={() =>
                    engine.play(
                      'preview',
                      { speakers },
                      { speakerId: s.id, text: 'Hello! Are you ready to listen?' },
                      optionsFor(lesson ?? {}),
                    )
                  }
                >
                  <Volume2 />
                </IconButton>
              </div>
              {fallback && <small>Dùng giọng thay thế · {voice.name}</small>}
            </div>
          )
        })}
        <button className="btn" onClick={close}>
          Xong
        </button>
      </div>
    </Dialog>
  )
}
