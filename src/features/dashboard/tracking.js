import { create } from 'zustand'
import { listeningDB as db } from '../../database/listening'
import { classify, cutoff, dayOf, split, initial } from './time'
import { onFailure } from '../../stores/useFolio'

export const useClock = create(() => ({
  config: initial,
  day: dayOf(),
  live: [],
  running: null,
  elapsed: 0,
}))
let config = initial,
  context,
  channel,
  allowed = true,
  hidden = true,
  blocked = false,
  audio = false,
  recording = false,
  playlist = false
let ready = false,
  revision = 0
let lastInput = 0,
  last = 0,
  active,
  background,
  savedAt = 0
const now = () => Date.now()
function row(t, passive = false) {
  return {
    id: crypto.randomUUID(),
    ...(passive ? { module: 'listening', activity: 'playlist' } : context),
    passive,
    startedAt: t,
    endedAt: t,
    route: location.hash.slice(1),
  }
}
function save(spans) {
  if (spans.length) db.study.bulkPut(spans).catch(onFailure)
}
function tick(t = now(), flush = false) {
  const deadline = audio || recording ? Infinity : lastInput + config.idle * 60000
  const discontinuity = t - last > 15000 || t < last
  const ended = []
  if (active) {
    active.endedAt = cutoff(last, t, deadline)
    if (
      discontinuity ||
      t >= deadline ||
      hidden ||
      blocked ||
      !allowed ||
      !context ||
      config.paused
    ) {
      ended.push(...split(active))
      active = null
    }
  }
  if (background) {
    background.endedAt = cutoff(last, t, Infinity)
    if (!playlist || discontinuity || config.paused) {
      ended.push(...split(background))
      background = null
    }
  }
  if (discontinuity) lastInput = 0
  if (ready && !config.paused) {
    if (
      !active &&
      context &&
      !hidden &&
      allowed &&
      !blocked &&
      (audio || recording || t < lastInput + config.idle * 60000)
    )
      active = row(t)
    if (!background && playlist) background = row(t, true)
  }
  last = t
  const live = [active, background].filter(Boolean).flatMap(split)
  if (flush || t - savedAt >= 10000) {
    ended.push(...live)
    savedAt = t
  }
  save(ended)
  useClock.setState({
    config,
    day: dayOf(t),
    live,
    running: active?.module,
    elapsed: active ? t - active.startedAt : 0,
  })
}
function interrupt() {
  tick()
  context = null
  lastInput = 0
  audio = recording = false
  tick(now(), true)
}
export function reviewActivity(activity) {
  if (context?.lessonId !== 'review' || context.module !== 'listening') return
  interrupt()
  context = { module: 'listening', lessonId: 'review', activity }
}
export function route(path) {
  interrupt()
  context = classify(path)
}
function apply(next) {
  tick()
  config = { ...initial, ...next }
  if (config.paused) lastInput = 0
  tick(now(), true)
}
export function configureClock(patch) {
  revision++
  ready = true
  const value = { ...config, ...patch }
  apply(value)
  if (patch.paused === false && context) touch()
  channel?.postMessage({ value })
  db.settings.put({ id: 'clock', value }).catch(onFailure)
}
function touch() {
  if (!context || hidden || blocked || config.paused) return
  const t = now()
  if (!allowed || !active || t - lastInput > 800) channel?.postMessage({ claim: true })
  tick(t)
  allowed = true
  lastInput = t
  tick(t)
}
export function media(kind, on) {
  tick()
  if (kind === 'playlist') playlist = on
  else if (kind === 'record') recording = on
  else audio = on
  if (kind !== 'playlist') {
    if (on && context && !hidden) {
      allowed = true
      channel?.postMessage({ claim: true })
    } else if (!recording && !audio) lastInput = 0
  }
  tick(now(), true)
}
export function logEvent(type, fields) {
  db.events
    .put({ id: crypto.randomUUID(), type, day: dayOf(), at: now(), ...fields })
    .catch(onFailure)
}
export function track() {
  hidden = document.hidden
  last = now()
  const request = ++revision
  ready = false
  db.settings
    .get('clock')
    .then((r) => {
      if (revision !== request) return
      ready = true
      apply(r?.value)
    })
    .catch(onFailure)
  if (window.BroadcastChannel) {
    channel = new BroadcastChannel('folio-study')
    channel.onmessage = ({ data }) => {
      if (data.value) {
        revision++
        ready = true
        apply(data.value)
      } else if (data.claim) {
        tick()
        allowed = false
        lastInput = 0
        tick(now(), true)
      }
    }
  }
  const controller = new AbortController()
  function listen(node, name, fn) {
    node.addEventListener(name, fn, { capture: true, signal: controller.signal })
  }
  let blurTimer
  const visibility = () => {
    tick()
    hidden = document.hidden
    lastInput = 0
    tick(now(), true)
  }
  listen(document, 'visibilitychange', visibility)
  listen(window, 'pagehide', () => {
    tick()
    lastInput = 0
    hidden = true
    playlist = false
    tick(now(), true)
  })
  listen(window, 'pageshow', visibility)
  listen(window, 'blur', (e) => {
    if (e.target === window)
      blurTimer = setTimeout(() => {
        if (!document.hasFocus()) {
          tick()
          lastInput = 0
          allowed = false
          tick(now(), true)
        }
      }, 5000)
  })
  listen(window, 'focus', (e) => {
    if (e.target === window) {
      clearTimeout(blurTimer)
      if (audio || recording) allowed = true
    }
  })
  const interact = (e) => {
    if (
      !context ||
      document.querySelector('dialog[open]') ||
      e.target.closest?.('header,.ear-mini,.time-menu')
    )
      return
    if (e.type === 'keydown' && (e.repeat || ['Shift', 'Control', 'Meta', 'Alt'].includes(e.key)))
      return
    if (context.activity === 'session' && context.lessonId === 'review') return
    if (
      !document.querySelector(
        'main h1,main .flash-face,main .exercise,main .study-page,main .ear-panel,main .practice-room',
      )
    )
      return
    if (e.type === 'scroll' && (!active || now() - lastInput < 350)) return
    touch()
  }
  for (const name of ['keydown', 'pointerdown', 'touchstart', 'input', 'wheel', 'scroll'])
    listen(document, name, interact)
  const observer = new MutationObserver(() => {
    const next = !!document.querySelector('dialog[open]')
    if (blocked !== next) {
      tick()
      blocked = next
      lastInput = 0
      tick(now(), true)
    }
  })
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['open'],
  })
  const timer = setInterval(() => tick(), 1000)
  return () => {
    controller.abort()
    observer.disconnect()
    clearTimeout(blurTimer)
    clearInterval(timer)
    channel?.close()
    interrupt()
  }
}
