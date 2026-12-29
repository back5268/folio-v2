import { useEffect, useRef, useState } from 'react'
import { beginReview, ended, newSession, practice, stats } from '../../services/listening/progress'
import { listeningDB as db } from '../../database/listening'
import { archive } from '../../services/listening/repository'
import { onFailure } from '../../stores/useFolio'
import { engine, optionsFor } from './playback'

export function useDictation(lesson, saved) {
  const [session, set] = useState(() => saved ?? newSession(lesson))
  const current = useRef(session)
  const input = useRef(null)
  const sentences = session.review
    ? lesson.sentences.filter((s) => session.review.includes(s.id))
    : lesson.sentences
  const index = Math.max(
    0,
    sentences.findIndex((s) => s.id === session.cursor),
  )
  const sentence = sentences[index]
  const record = session.records[sentence.id]
  const row = session.review ? record?.retry : record
  function commit(next, waitForSave = false) {
    current.current = next
    if (!waitForSave) set(next)
    // Never expose a result before the attempt is durable. A newer edit always wins.
    db.progress
      .put(next)
      .catch(onFailure)
      .then(() => {
        if (waitForSave && current.current === next) set(next)
      })
  }
  function change(action, value, target = sentence) {
    if (target.id !== current.current.cursor) return
    commit(
      practice(current.current, target, action, value, lesson.equivalents),
      action === 'check' || action === 'reveal',
    )
  }
  function play(target = sentence) {
    const repeat = () => {
      if (loop.current) engine.wait('lesson', optionsFor(lesson).gap * 1000, () => play(target))
    }
    engine.play('lesson', lesson, target, optionsFor(lesson), repeat, () =>
      change('listen', null, target),
    )
  }
  const loop = useRef(false)
  const [repeat, toggle] = useState(false)
  function setLoop(value) {
    loop.current = value
    toggle(value)
    if (!value) engine.stop()
  }
  function go(i) {
    engine.stop()
    const target = sentences[i]
    if (!target) return
    commit({ ...current.current, cursor: target.id })
    if (optionsFor(lesson).autoPlay) play(target)
  }
  function finish() {
    engine.stop()
    const s = current.current
    commit({
      ...s,
      summary: true,
      review: null,
      completedAt:
        stats(lesson, s).done === lesson.sentences.length ? (s.completedAt ?? Date.now()) : null,
    })
  }
  function next() {
    if (index < sentences.length - 1) go(index + 1)
    else finish()
  }
  function check() {
    if (ended(row)) return next()
    if (!row?.draft?.trim() || current.current !== session) return
    engine.stop()
    change('check')
    const r = current.current.records[sentence.id]
    if ((session.review ? r.retry : r).completed && optionsFor(lesson).auto)
      engine.wait('lesson', Math.max(900, optionsFor(lesson).gap * 1000), next)
  }
  function retry(list) {
    engine.stop()
    commit(beginReview(current.current, list))
  }
  async function restart() {
    if (!window.confirm('Làm lại toàn bộ bài với một lượt chép mới?')) return
    engine.stop()
    try {
      await archive(current.current)
      commit(newSession(lesson))
    } catch (e) {
      onFailure(e)
    }
  }
  useEffect(() => {
    if (session.summary) return
    let last = performance.now(),
      activity = last
    const interact = () => {
      activity = performance.now()
    }
    const visibility = () => {
      last = performance.now()
      interact()
    }
    const tick = () => {
      const now = performance.now(),
        delta = now - last
      last = now
      const s = current.current
      if (!s.startedAt || s.summary || document.hidden || now - activity > 60000 || delta > 5000)
        return
      commit({ ...s, elapsed: s.elapsed + delta })
    }
    const timer = setInterval(tick, 2000)
    window.addEventListener('keydown', interact)
    window.addEventListener('pointerdown', interact)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', interact)
      window.removeEventListener('pointerdown', interact)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [session.summary])
  useEffect(() => {
    if (!session.summary && matchMedia('(pointer:fine)').matches)
      input.current?.focus({ preventScroll: true })
  }, [sentence.id, session.summary])
  useEffect(() => {
    if (session.summary) return
    function shortcut(e) {
      if (
        e.isComposing ||
        e.keyCode === 229 ||
        e.repeat ||
        e.defaultPrevented ||
        e.metaKey ||
        e.shiftKey ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.key === 'Escape') engine.stop()
      else if (e.ctrlKey && !e.altKey && e.code === 'Space') play()
      else if (e.ctrlKey && !e.altKey && e.key === 'Enter') next()
      else if (e.altKey && !e.ctrlKey && e.key === 'ArrowLeft') go(index - 1)
      else if (e.altKey && !e.ctrlKey && e.key === 'ArrowRight') next()
      else if (
        !e.altKey &&
        !e.ctrlKey &&
        e.key === 'Enter' &&
        !e.target.closest('button,a,select,summary')
      )
        check()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  })
  return {
    equivalents: lesson.equivalents,
    session,
    sentences,
    index,
    sentence,
    row,
    input,
    repeat,
    setLoop,
    go,
    change,
    play,
    check,
    next,
    finish,
    restart,
    retry,
    back: () => commit({ ...session, summary: false }),
  }
}
