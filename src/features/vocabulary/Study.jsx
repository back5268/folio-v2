import { useState, useRef, useEffect } from 'react'
import { useParams, useLocation, Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { BackLink, Loading, Empty, AudioButton } from '../../components/UI'
import { db } from '../../database/db'
import { useFolio, onFailure, cue, speak } from '../../stores/useFolio'
import { stopSpeech } from '../../services/speech'
import { silence } from '../../services/feedback'
import {
  activeSession,
  createSession,
  writeSession,
  undo,
  rate,
  answer,
} from '../../database/study'
import { activeTopicIds, scopeOf, unit } from '../../services/library'
import { groups } from '../../services/practice'
import { grades } from '../../services/scheduler'
import { CombinedHeading, CombinedResults, CombinedList } from './CombinedStudy'
import { CombinedSetup } from './CombinedSetup'
import { modes } from './launch'
import Flashcards from './Flashcards'
import Exercises, { PhraseCorrection } from './Exercises'
import { Phonetic, SaveButton } from './WordList'
import './study.css'

export default function Study() {
  const { topicId, mode } = useParams()
  const { state } = useLocation()
  const { catalog, preferences } = useFolio.getState()
  const topic = catalog.topics.find((t) => t.id === topicId)
  const back = topic
    ? '/vocabulary/' + topicId
    : topicId.startsWith('notebook')
      ? '/notebook'
      : '/vocabulary'
  const title = topic?.title ?? (topicId.startsWith('notebook') ? 'Sổ tay' : 'Ôn từ đến hạn')
  const saved = useLiveQuery(
    async () => activeSession(await db.sessions.get(topicId + '/' + mode), catalog),
    [topicId, mode, state?.run, catalog],
  )
  if (saved === undefined) return <Loading />
  if ((!saved?.plan && !Object.hasOwn(modes, mode)) || (!saved && (!topic || mode === 'blank')))
    return (
      <Empty title="Chưa có nhóm học">
        <Link to={back}>Chọn nhóm</Link>
      </Empty>
    )
  return (
    <Session
      key={saved?.plan ? saved.run : (state?.run ?? 'direct')}
      {...{ catalog, topic, mode, title, back, saved, size: preferences.size }}
    />
  )
}
function score(answers, total) {
  if (!answers.length) return 'Chưa trả lời câu nào'
  const correct = answers.filter((a) => a.correct).length
  const skipped = total - answers.length
  return `Đúng ${correct}/${answers.length} câu` + (skipped ? ` · Bỏ qua ${skipped} câu` : '')
}

function Session({ catalog, topic, mode: initialMode, title, back, saved, size }) {
  const [session, setSession] = useState(
    () =>
      saved ??
      createSession(
        topic.id,
        initialMode,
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
  const page = useRef(null)
  const [busy, setBusy] = useState(false)
  const [limit, show] = useState(40)
  const [setup, configure] = useState(null)
  const { ids, index, answers, ratings, done, mode, plan } = session
  const words = ids.map((id) => catalog.byId[id])
  const word = words[index]
  const cards = mode === 'flashcards'
  const wrong =
    !done || plan
      ? []
      : words.filter((w) =>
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
      if (mode === 'writing' && (next.index !== index || next.done || kind === 'new')) {
        stopSpeech()
        silence()
      }
      if (kind === 'undo') next = await undo(session)
      else if (kind === 'rate') {
        if (!(await rate(next, word.id, payload))) return
        cue('card')
      } else if (kind === 'answer') {
        if (!(await answer(next, payload))) return
        if (!page.current) return
        if (mode !== 'test') cue(payload.correct ? 'correct' : 'incorrect')
        else if (next.done) cue('test')
        // Only a newly committed answer can trigger speech. Restored feedback stays silent.
        if (mode === 'writing' && useFolio.getState().preferences.autoSpeak) speak(word.en)
      } else await writeSession(next)
      // A new combined run is mounted once by the live query above. Rendering it
      // here first would reset a just-flipped card or typed response on remount.
      if (!plan || next.run === session.run) setSession(next)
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
  function change(next) {
    update(next, 'new')
    window.scrollTo(0, 0)
  }
  const combined = { ...data, change, configure }
  return (
    <div className="study-page" ref={page}>
      {setup && (
        <CombinedSetup
          session={session}
          topicIds={activeTopicIds(plan)}
          editTopics={setup === 'topics'}
          onClose={() => configure(null)}
        />
      )}
      {plan ? (
        <CombinedHeading {...combined} undoButton={undoButton} />
      ) : (
        <div className="between study-heading">
          <BackLink to={back}>{title}</BackLink>
          <div className="row">
            {undoButton}
            <b>{modes[mode]}</b>
          </div>
        </div>
      )}
      {done ? (
        <section className="paper panel results">
          {plan ? (
            <CombinedResults {...combined} />
          ) : (
            <>
              <span className="eyebrow">Kết quả · {modes[mode]}</span>
              <h1>
                {cards
                  ? 'Đã đánh giá ' +
                    Object.keys(ratings).length +
                    '/' +
                    ids.length +
                    ' ' +
                    unit(scopeOf(words).contentType)
                  : score(answers, ids.length)}
              </h1>
              <div className="row">
                {!!wrong.length && (
                  <button className="btn" onClick={() => restart(wrong, { root: session.root })}>
                    {cards
                      ? 'Ôn ' + unit(scopeOf(wrong).contentType) + ' chưa nhớ'
                      : 'Làm lại câu sai'}{' '}
                    ({wrong.length})
                  </button>
                )}
                {nextGroup && (
                  <button
                    className="btn"
                    onClick={() =>
                      restart(nextGroup, { group: session.group + 1, size: session.size })
                    }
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
            </>
          )}
          {words.slice(0, limit).map((w, i) => {
            const a = answers.find((a) => a.wordId === w.id)
            return (
              <div className="result-row" key={w.id}>
                <div>
                  <strong>{w.en}</strong> · {w.meaning}
                  <Phonetic word={w} />
                  <p className={a && !a.correct ? 'error' : ''}>
                    {cards
                      ? (grades[ratings[w.id] - 1] ?? 'Chưa đánh giá')
                      : !a
                        ? 'Chưa trả lời'
                        : a.correct
                          ? 'Đúng'
                          : 'Bạn đã trả lời “' + a?.value + '”'}
                  </p>
                  {session.questions?.[i]?.type === 'write' && (
                    <PhraseCorrection word={w} answer={a} />
                  )}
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
      ) : mode === 'list' ? (
        <CombinedList {...data} />
      ) : cards ? (
        <Flashcards key={session.run} {...data} />
      ) : (
        <Exercises key={session.run} {...data} />
      )}
    </div>
  )
}
