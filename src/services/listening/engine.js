import { createUtterance } from '../utterance.js'
import { cast, voiceKey } from './voices.js'

// Each source and delay owns its callbacks until replaced. No old end event can
// advance a new sentence, including while an IndexedDB read is pending.
export function createEngine({ getAudio, report, change, interrupt = () => {} }) {
  let current, assignment
  function stop() {
    const old = current
    current = null
    old?.dispose?.()
    change('idle')
  }
  function start(owner) {
    stop()
    interrupt()
    const task = { owner }
    current = task
    change('loading', owner)
    return task
  }
  function transport(task, controls, phase = 'playing') {
    if (task !== current) return
    Object.assign(task, controls)
    task.paused = false
    change(phase, task.owner)
  }
  function pause() {
    if (!current?.pause || current.paused) return
    try {
      current.pause()
      current.paused = true
      change('paused', current.owner)
    } catch {
      stop()
      report('Không thể tạm dừng trên thiết bị này.')
    }
  }
  function resume() {
    if (!current?.paused) return
    try {
      current.resume()
      current.paused = false
      change(current.phase ?? 'playing', current.owner)
    } catch {
      stop()
      report('Hãy nhấn phát lại để tiếp tục.')
    }
  }
  function wait(owner, ms, done) {
    const task = start(owner)
    let remaining = ms,
      timer,
      from
    const run = () => {
      from = performance.now()
      timer = setTimeout(() => {
        if (task === current) {
          stop()
          done()
        }
      }, remaining)
    }
    transport(
      task,
      {
        phase: 'waiting',
        dispose: () => clearTimeout(timer),
        pause: () => {
          clearTimeout(timer)
          remaining -= performance.now() - from
        },
        resume: run,
      },
      'waiting',
    )
    run()
  }
  function play(owner, lesson, sentence, options, done = () => {}, onStart = () => {}) {
    const task = start(owner)
    let began = false,
      started,
      pausedAt,
      pausedFor = 0
    const begin = () => {
      if (task !== current || began) return
      began = true
      started = performance.now()
      change('playing', owner)
      onStart()
    }
    const finish = () => {
      if (task !== current) return
      const duration = began ? performance.now() - started - pausedFor : 0
      stop()
      done(Math.max(0, duration))
    }
    function fail(message) {
      if (task !== current) return
      stop()
      report(message)
    }
    function speech() {
      if (task !== current) return
      const index = Math.max(
        0,
        lesson.speakers.findIndex((s) => s.id === sentence.speakerId),
      )
      const utterance = createUtterance({
        text: sentence.text,
        rate: options.speed,
        volume: options.volume / 100,
        select(voices) {
          // Keep a stable cast between sentences but refresh replaced voice objects.
          const key = JSON.stringify([
            lesson.id,
            lesson.speakers,
            options.voices,
            voices.map(voiceKey),
          ])
          if (assignment?.key !== key) {
            assignment = { key, cast: cast(lesson.speakers, voices, options.voices) }
          }
          const { voice, fallback } = assignment.cast[index] ?? {}
          if (!voice) return
          if (fallback)
            report('Máy thiếu giọng phù hợp, đang dùng ' + voice.name + ' (' + voice.lang + ').')
          return voices.find((v) => voiceKey(v) === voiceKey(voice))
        },
        onStart: begin,
        onEnd: finish,
        onError(reason) {
          if (reason === 'voices')
            fail('Chưa có giọng tiếng Anh. Thử lại sau khi tải giọng hoặc chọn tệp MP3/WAV.')
          else if (reason === 'timeout' || reason === 'busy')
            fail('Trình duyệt chưa phát giọng đọc. Hãy nhấn phát lại.')
          else fail('Không đọc được câu. Hãy thử giọng khác hoặc nhấn phát lại.')
        },
      })
      task.dispose = utterance.stop
      task.pause = () => {
        utterance.pause()
        pausedAt = performance.now()
      }
      task.resume = () => {
        utterance.resume()
        pausedFor += performance.now() - pausedAt
      }
      utterance.start()
    }
    const sources = sentence.blob ? [{ data: sentence.blob }] : []
    if (sentence.audio) sources.push({ name: sentence.audio })
    if (lesson.audio && sentence.startTime != null && sentence.endTime > sentence.startTime)
      sources.push({ name: lesson.audio, start: sentence.startTime, end: sentence.endTime })
    function nextSource() {
      if (task !== current) return
      if (!sources.length) return speech()
      const { data, name, start = 0, end } = sources.shift()
      let closed = false,
        timer,
        watchdog,
        url,
        audio
      const live = () => task === current && !closed
      const cleanup = () => {
        closed = true
        clearTimeout(timer)
        clearTimeout(watchdog)
        if (audio) {
          audio.onloadedmetadata =
            audio.onseeked =
            audio.oncanplay =
            audio.ontimeupdate =
            audio.onended =
            audio.onerror =
            audio.onplaying =
              null
          audio.pause()
          audio.removeAttribute('src')
        }
        if (url) URL.revokeObjectURL(url)
      }
      task.dispose = cleanup
      const fallback = () => {
        if (!live()) return
        cleanup()
        if (data) return fail('Không phát được bản thu này.')
        began = false
        pausedFor = 0
        report(
          'Không phát được ' +
            name +
            (sources.length ? ' · thử tệp toàn bài.' : ' · chuyển sang giọng đọc.'),
        )
        nextSource()
      }
      const check = () => {
        if (!live() || !began || !end || audio.paused || audio.seeking) return
        clearTimeout(timer)
        if (audio.currentTime >= end - 0.01) return finish()
        timer = setTimeout(
          check,
          Math.max(15, ((end - audio.currentTime) * 1000) / audio.playbackRate),
        )
      }
      const source = data ? Promise.resolve(data) : getAudio(lesson.id, name)
      source
        .then((blob) => {
          if (!live()) return
          if (!blob) return fallback()
          audio = new Audio()
          url = URL.createObjectURL(blob)
          audio.preload = 'auto'
          audio.volume = options.volume / 100
          audio.onerror = fallback
          audio.onended = () => {
            if (live()) finish()
          }
          audio.ontimeupdate = check
          audio.onplaying = () => {
            if (live()) {
              clearTimeout(watchdog)
              begin()
              check()
            }
          }
          // Metadata only tells us where to seek. Wait for decoded data at
          // that position, regardless of the order of seeked and canplay.
          let positioned = false,
            requested = false,
            retried = false
          const playWhenReady = () => {
            if (!live() || !positioned || requested || audio.seeking || audio.readyState < 3) return
            try {
              if (Math.abs(audio.currentTime - start) > 0.01) {
                if (retried) return fallback()
                retried = true
                audio.currentTime = start
                return
              }
              requested = true
              audio.playbackRate = options.speed
              audio.play().catch(fallback)
            } catch {
              fallback()
            }
          }
          audio.oncanplay = audio.onseeked = playWhenReady
          audio.onloadedmetadata = () => {
            if (!live() || positioned) return
            if (
              end != null &&
              (!Number.isFinite(audio.duration) ||
                start < 0 ||
                start >= audio.duration ||
                end <= start ||
                end > audio.duration + 0.05)
            )
              return fallback()
            try {
              if (audio.currentTime !== start) audio.currentTime = start
              positioned = true
              playWhenReady()
            } catch {
              fallback()
            }
          }
          task.pause = () => {
            audio.pause()
            pausedAt = performance.now()
            clearTimeout(timer)
          }
          task.resume = () => {
            pausedFor += performance.now() - pausedAt
            audio.play().catch(fallback)
          }
          watchdog = setTimeout(fallback, 8000)
          audio.src = url
        })
        .catch(fallback)
    }
    nextSource()
  }
  return { stop, pause, resume, play, wait, owner: () => current?.owner }
}
