import { cast, englishVoices, voiceKey } from './voices.js'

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
    function speech(waitForVoices = true) {
      if (task !== current) return
      const synth = globalThis.speechSynthesis
      const index = Math.max(
        0,
        lesson.speakers.findIndex((s) => s.id === sentence.speakerId),
      )
      const available = englishVoices(synth)
      if (!available.length && waitForVoices && synth?.addEventListener) {
        const retry = () => {
          if (task !== current) return
          task.dispose()
          speech(false)
        }
        const timeout = setTimeout(retry, 1800)
        task.dispose = () => {
          clearTimeout(timeout)
          synth.removeEventListener('voiceschanged', retry)
        }
        synth.addEventListener('voiceschanged', retry)
        return
      }
      // Voice lists can arrive in batches. Preserve the cast once a lesson starts.
      const key = JSON.stringify([lesson.id, lesson.speakers, options.voices])
      if (
        key !== assignment?.key ||
        assignment.cast.some(
          (c) => !c.voice || !available.some((v) => voiceKey(v) === voiceKey(c.voice)),
        )
      ) {
        assignment = { key, cast: cast(lesson.speakers, available, options.voices) }
      }
      const { voice, fallback } = assignment.cast[index] ?? {}
      if (!voice || !globalThis.SpeechSynthesisUtterance)
        return fail('Chưa có giọng tiếng Anh. Thử lại sau khi tải giọng hoặc chọn tệp MP3/WAV.')
      if (fallback)
        report('Máy thiếu giọng phù hợp, đang dùng ' + voice.name + ' (' + voice.lang + ').')
      let timer
      try {
        const msg = new SpeechSynthesisUtterance(sentence.text)
        msg.voice = voice
        msg.lang = voice.lang
        msg.volume = options.volume / 100
        msg.rate = options.speed
        msg.onstart = () => {
          clearTimeout(timer)
          begin()
        }
        msg.onend = finish
        msg.onerror = () => fail('Không đọc được câu. Hãy thử giọng khác hoặc nhấn phát lại.')
        task.dispose = () => {
          clearTimeout(timer)
          msg.onstart = msg.onend = msg.onerror = null
          try {
            synth.cancel()
          } catch {
            /* unsupported */
          }
        }
        task.pause = () => {
          synth.pause()
          pausedAt = performance.now()
        }
        task.resume = () => {
          synth.resume()
          pausedFor += performance.now() - pausedAt
        }
        timer = setTimeout(() => fail('Trình duyệt chưa phát giọng đọc. Hãy nhấn phát lại.'), 6000)
        if (synth.paused) synth.resume()
        synth.speak(msg)
      } catch {
        fail('Không khởi động được giọng đọc trên thiết bị này.')
      }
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
        if (!live() || !end || audio.paused) return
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
          audio.onloadedmetadata = () => {
            if (!live()) return
            try {
              if (end && (!Number.isFinite(audio.duration) || end > audio.duration + 0.05))
                return fallback()
              audio.currentTime = start
              audio.playbackRate = options.speed
              audio.play().catch(fallback)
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
