import { engine, optionsFor, usePlayback } from './playback'
import { useMini } from './miniStore'
let active
const mediaActions = ['play', 'pause', 'nexttrack', 'previoustrack', 'stop']
function media(handlers = {}) {
  const session = navigator.mediaSession
  if (!session) return
  for (const action of mediaActions) {
    try {
      session.setActionHandler(action, handlers[action] ?? null)
    } catch {
      /* optional on some browsers */
    }
  }
}
function clear() {
  clearTimeout(active?.timer)
  active = null
  media()
  useMini.setState({ track: null })
}
export function stopPlaylist() {
  if (!active) return
  clear()
  if (engine.owner() === 'playlist') engine.stop()
}
usePlayback.subscribe(({ phase, owner }) => {
  if (!active) return
  if (owner && owner !== 'playlist') return clear()
  if (phase === 'idle') {
    // A normal end immediately schedules the next clip or delay.
    const queue = active
    queueMicrotask(() => {
      if (active === queue && !engine.owner()) clear()
    })
  } else active.show()
})
window.addEventListener('folio:pronounce', () => {
  stopPlaylist()
  engine.stop()
})
export function startPlaylist(queue, config) {
  stopPlaylist()
  let item = 0,
    index = 0,
    times = 0
  function jump(delta) {
    item += delta
    index = times = 0
    if (item < 0) item = 0
    if (item >= queue.length) {
      if (config.repeat !== 'all') return stopPlaylist()
      item = 0
    }
    play()
  }
  function show() {
    const { lesson, sentences } = queue[item]
    const paused = usePlayback.getState().phase === 'paused'
    useMini.setState({
      track: {
        title: lesson.title,
        position:
          'Bài ' +
          (item + 1) +
          '/' +
          queue.length +
          ' · Câu ' +
          (index + 1) +
          '/' +
          sentences.length,
        paused,
        toggle: paused ? engine.resume : engine.pause,
        next: () => jump(1),
        stop: stopPlaylist,
      },
    })
  }
  function play() {
    if (active?.show !== show) return
    const { lesson, sentences } = queue[item]
    const sentence = sentences[index]
    const opts = optionsFor(lesson)
    if (sentence.audio || lesson.audio)
      media({
        play: engine.resume,
        pause: engine.pause,
        nexttrack: () => jump(1),
        previoustrack: () => jump(-1),
        stop: stopPlaylist,
      })
    else media()
    engine.play('playlist', lesson, sentence, opts, () => {
      engine.wait('playlist', optionsFor(lesson).gap * 1000, () => {
        if (config.repeat === 'sentence' || ++times < config.times) return play()
        times = 0
        if (++index < sentences.length) return play()
        jump(config.repeat === 'lesson' ? 0 : 1)
      })
    })
  }
  active = { show, timer: config.sleep ? setTimeout(stopPlaylist, config.sleep * 60000) : null }
  play()
}
