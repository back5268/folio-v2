// Each recognition run owns its result indices. A restarted recognizer starts at zero.
export function recognize(
  lang,
  update,
  warn,
  Speech = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition,
) {
  let current,
    timer,
    settle,
    done = false,
    retries = 0,
    finals = [],
    previous = []
  const text = () => [...previous, ...finals].join(' ').trim()
  function start() {
    if (done || settle) return
    try {
      const r = (current = new Speech())
      Object.assign(r, { lang, continuous: true, interimResults: true, maxAlternatives: 1 })
      r.onresult = (e) => {
        if (done || r !== current) return
        const interim = []
        for (let i = 0; i < e.results.length; i++) {
          const result = e.results[i]
          if (result.isFinal) finals[i] = result[0].transcript
          else interim.push(result[0].transcript)
        }
        update(text(), interim.join(' '))
      }
      r.onerror = (e) => {
        if (done || r !== current || e.error === 'no-speech') return
        if (settle) return settle()
        done = true
        warn('Nhận diện bị gián đoạn (' + e.error + '). Vẫn ghi âm.')
        try {
          r.abort()
        } catch {
          /* already stopped */
        }
      }
      r.onend = () => {
        if (done || r !== current) return
        if (settle) return settle()
        current = null
        previous.push(...finals)
        finals = []
        update(text(), '')
        if (++retries <= 4) timer = setTimeout(start, 600 * retries)
        else warn('Nhận diện đã dừng. Vẫn ghi âm.')
      }
      r.start()
    } catch {
      warn('Trình duyệt chưa hỗ trợ nhận diện. Vẫn ghi âm.')
    }
  }
  start()
  // Chrome may deliver its last final result after stop(). Never promote interim words.
  return (flush = false) => {
    clearTimeout(timer)
    if (done || !current || !flush) {
      done = true
      try {
        current?.abort()
      } catch {
        /* already ended */
      }
      return text()
    }
    return new Promise((resolve) => {
      settle = () => {
        clearTimeout(timer)
        done = true
        resolve(text())
      }
      timer = setTimeout(settle, 650)
      try {
        current.stop()
      } catch {
        settle()
      }
    })
  }
}
export function capture(options, { ready, update, level, warn, finish, error }) {
  let stream,
    recorder,
    context,
    frame,
    started,
    stopRecognition,
    stopped = false
  const release = () => {
    cancelAnimationFrame(frame)
    stream?.getTracks().forEach((t) => t.stop())
    context?.close().catch(() => {})
  }
  const chunks = []
  let duration,
    transcript = ''
  function stop(flush = false) {
    if (stopped) return
    stopped = true
    duration = performance.now() - started
    transcript = stopRecognition?.(flush === true) ?? ''
    if (recorder && recorder.state !== 'inactive') recorder.stop()
    release()
  }
  async function begin() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder)
        throw new Error('Cần Chrome hỗ trợ ghi âm và kết nối HTTPS.')
      stream = await navigator.mediaDevices.getUserMedia({
        audio: options.device ? { deviceId: { exact: options.device } } : true,
      })
      if (stopped) return release()
      const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((t) =>
        MediaRecorder.isTypeSupported?.(t),
      )
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      recorder.onerror = () => {
        warn('Thiết bị ngắt ghi âm.')
        stop()
      }
      recorder.onstop = async () => {
        stop()
        if (!chunks.length) return error('Không có dữ liệu âm thanh. Hãy thử lại.')
        finish({
          duration: Math.round(duration),
          transcript: await transcript,
          blob: new Blob(chunks, { type: chunks[0].type || recorder.mimeType }),
        })
      }
      stream.getAudioTracks()[0].onended = stop
      recorder.start(1000)
      started = performance.now()
      ready()
      if (options.recognition !== false)
        stopRecognition = recognize(options.lang || 'en-US', update, warn)
      try {
        context = new AudioContext()
        const analyzer = context.createAnalyser()
        analyzer.fftSize = 512
        context.createMediaStreamSource(stream).connect(analyzer)
        const samples = new Float32Array(analyzer.fftSize)
        function meter() {
          analyzer.getFloatTimeDomainData(samples)
          level(Math.sqrt(samples.reduce((s, x) => s + x * x, 0) / samples.length))
          frame = requestAnimationFrame(meter)
        }
        meter()
      } catch {
        /* metering is optional */
      }
    } catch (e) {
      stop()
      error(
        {
          NotAllowedError: 'Hãy cho phép dùng mic trong cài đặt trang của Chrome.',
          NotFoundError: 'Không tìm thấy microphone. Hãy kết nối thiết bị.',
          OverconstrainedError: 'Hãy chọn lại thiết bị mặc định.',
          NotReadableError: 'Microphone đang bận. Hãy đóng ứng dụng khác.',
        }[e.name] ?? e.message,
      )
    }
  }
  begin()
  return stop
}
