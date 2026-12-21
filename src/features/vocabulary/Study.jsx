import { useState, useRef, useEffect } from 'react'
import { useParams, useLocation, Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, Loading, Empty, AudioButton } from '../../components/UI'
import { db } from '../../database/db'
import { useFolio, onFailure, cue } from '../../stores/useFolio'
import { createSession, writeSession, undo, rate, answer } from '../../database/study'
import { groups } from '../../services/practice'
import { grades } from '../../services/scheduler'
import { modes } from './launch'
import Flashcards from './Flashcards'
import Exercises from './Exercises'
import { SaveButton } from './WordList'
import './study.css'

export default function Study() {
  const { topicId, mode } = useParams()
  const { state } = useLocation()
  const { catalog, preferences } = useFolio.getState()
  const topic = catalog.topics.find((t) => t.id === topicId)
  const back = topic
    ? '/vocabulary/' + topicId
    : topicId === 'notebook'
      ? '/notebook'
      : '/vocabulary'
  const title = topic?.title ?? (topicId === 'notebook' ? 'Sổ tay' : 'Ôn từ đến hạn')
  const saved = useLiveQuery(
    async () => (await db.sessions.get(topicId + '/' + mode)) ?? null,
    [topicId, mode, state?.run],
  )
  if (saved === undefined) return <Loading />
  if (!Object.hasOwn(modes, mode) || (!saved && !topic))
    return (
      <Empty title="Chưa có nhóm học">
        <Link to={back}>Chọn nhóm</Link>
      </Empty>
    )
  return (
    <Session
      key={state?.run ?? 'direct'}
      {...{ catalog, topic, mode, title, back, saved, size: preferences.size }}
    />
  )
}
function Session({ catalog, topic, mode, title, back, saved, size }) {
  const [session, setSession] = useState(
    () =>
      saved ??
      createSession(
        topic.id,
        mode,
        groups(
          catalog.words.filter((w) => w.topicId === topic.id),
          size,
        )[0],
        catalog,
        { group: 0, size },
      ),
  )
  const initial = useRef(saved ? null : session)
  useEffect(() => {
    if (initial.current) writeSession(initial.current).catch(onFailure)
    initial.current = null
  }, [])
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [limit, show] = useState(40)
  const { ids, index, answers, ratings, done } = session
  const words = ids.map((id) => catalog.byId[id])
  const word = words[index]
  const cards = mode === 'flashcards'
  const wrong = words.filter((w) =>
    cards ? ratings[w.id] < 3 : answers.some((a) => a.wordId === w.id && !a.correct),
  )
  const nextGroup =
    topic && session.group != null
      ? groups(
          catalog.words.filter((w) => w.topicId === topic.id),
          session.size ?? size,
        )[session.group + 1]
      : null
  async function update(patch, kind, payload) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    try {
      let next = kind === 'new' ? patch : { ...session, ...patch }
      if (kind === 'undo') next = await undo(session)
      else if (kind === 'rate') {
        if (!(await rate(next, word.id, payload))) return
        cue('card')
      } else if (kind === 'answer') {
        if (!(await answer(next, payload))) return
        if (mode !== 'test') cue(payload.correct ? 'correct' : 'incorrect')
      } else await writeSession(next)
      setSession(next)
    } catch (e) {
      onFailure(e)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function restart(list, opts = {}) {
    show(40)
    update(createSession(session.topicId, mode, list, catalog, opts), 'new')
  }
  const undoButton = session.lastRated && (
    <button className="text-link" disabled={busy} onClick={() => update({}, 'undo')}>
      Hoàn tác đánh giá
    </button>
  )
  const data = { session, words, word, catalog, update, busy }
  return (
    <div className="study-page">
      <div className="between study-heading">
        <BackLink to={back}>{title}</BackLink>
        <div className="row">
          {undoButton}
          <b>{modes[mode]}</b>
        </div>
      </div>
      {done ? (
        <section className="paper panel results">
          <span className="eyebrow">Kết quả · {modes[mode]}</span>
          <h1>
            {cards
              ? 'Đã đánh giá ' + Object.keys(ratings).length + '/' + ids.length + ' từ'
              : 'Đúng ' + answers.filter((a) => a.correct).length + '/' + ids.length + ' câu'}
          </h1>
          <div className="row">
            {!!wrong.length && (
              <button className="btn" onClick={() => restart(wrong, { root: session.root })}>
                {cards ? 'Ôn từ chưa nhớ' : 'Làm lại câu sai'} ({wrong.length})
              </button>
            )}
            {nextGroup && (
              <button
                className="btn"
                onClick={() => restart(nextGroup, { group: session.group + 1, size: session.size })}
              >
                Nhóm tiếp theo
              </button>
            )}
            <button
              className="btn secondary"
              onClick={() => restart(words, { group: session.group, size: session.size })}
            >
              Học lại
            </button>
            <Link className="text-link" to={back}>
              Quay lại
            </Link>
          </div>
          {words.slice(0, limit).map((w) => {
            const a = answers.find((a) => a.wordId === w.id)
            return (
              <div className="result-row" key={w.id}>
                <div>
                  <strong>{w.en}</strong> · {w.meaning}
                  <p className={a && !a.correct ? 'error' : ''}>
                    {cards
                      ? (grades[ratings[w.id] - 1] ?? 'Chưa đánh giá')
                      : a?.correct
                        ? 'Đúng'
                        : 'Bạn đã trả lời “' + a?.value + '”'}
                  </p>
                </div>
                <div className="flex">
                  <AudioButton text={w.en} />
                  <SaveButton word={w} />
                </div>
              </div>
            )
          })}
          {words.length > limit && (
            <button className="text-link" onClick={() => show(limit + 40)}>
              Xem thêm ({words.length - limit})
            </button>
          )}
        </section>
      ) : cards ? (
        <Flashcards key={session.run} {...data} />
      ) : (
        <Exercises key={session.run} {...data} />
      )}
    </div>
  )
}
