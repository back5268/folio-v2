import { useEffect, useState, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDownUp,
  ArrowLeft,
  ArrowRight,
  Check,
  FlipVertical2,
  Info,
  Shuffle,
  SlidersHorizontal,
} from 'lucide-react'
import { useFolio, speak } from '../../stores/useFolio'
import { db } from '../../database/db'
import { useShortcuts } from '../../hooks/useShortcuts'
import { useNow } from '../../hooks/useLibrary'
import { hasInteracted } from '../../services/feedback'
import { stopSpeech } from '../../services/speech'
import { mixRemaining } from '../../services/combined'
import { shuffle } from '../../services/practice'
import { grades, preview } from '../../services/scheduler'
import { AudioButton, Dialog, IconButton, Progress } from '../../components/UI'
import { CardSettings } from '../settings/Settings'
import { WordDetails, SaveButton, toggleSave } from './WordList'

function Ratings({ id, busy, onRate }) {
  const now = useNow()
  const result = useLiveQuery(async () => {
    const card = await db.cards.get(id)
    return { id, options: card?.due > now ? null : await preview(card, id) }
  }, [id, now])
  return (
    <div>
      <div className="grades">
        {grades.map((name, i) => (
          <button key={name} disabled={busy || result?.id !== id} onClick={() => onRate(i + 1)}>
            <kbd>{i + 1}</kbd>
            <span>
              {name}
              <small>{result?.id !== id ? '…' : (result.options?.[i].label ?? 'Luyện thêm')}</small>
            </span>
          </button>
        ))}
      </div>
      {result && !result.options && <small>Ôn sớm giữ nguyên lịch ôn.</small>}
    </div>
  )
}
function FlashFace({ word, back, flipped, reverse, accent, flip, details, note, topicName }) {
  const showEnglish = reverse === back
  const phrase = word.contentType === 'phrase'
  const pattern = word.contentType === 'pattern'
  const style =
    phrase || pattern
      ? 'word phrase' + (word.en.length > 18 ? ' extended' : '')
      : word.en.length > 9
        ? 'word long'
        : 'word'
  return (
    <div
      className={'paper card-face flash-face ' + (back ? 'back' : '')}
      inert={flipped !== back}
      aria-hidden={flipped !== back}
    >
      <div className="flash-top">
        <span className="eyebrow">{showEnglish ? 'Tiếng Anh' : 'Tiếng Việt'}</span>
        {word.part && (
          <span className="kind">
            <i className="dot" />
            {phrase ? 'Cụm từ' : word.part}
          </span>
        )}
        <div className="ml-auto flex">
          {(showEnglish || back) && <AudioButton text={word.en} />}
          <SaveButton word={word} conceal={!showEnglish && !back} />
        </div>
      </div>
      <div className={'flash-body ' + (back ? 'answer-face' : '')}>
        <h1 lang={showEnglish ? 'en' : 'vi'} className={showEnglish ? style : 'meaning'}>
          {showEnglish ? word.en : word.meaning}
        </h1>
        {topicName && (
          <small className="word-topic">
            {word.level} · {topicName}
          </small>
        )}
        {showEnglish && word.ipa?.[accent] && <p className="ipa">{word.ipa[accent]}</p>}
        {back && (
          <>
            {word.formula && <div className="card-formula">{word.formula}</div>}
            {word.example && (
              <div className="example-line">
                <span lang="en">{word.example}</span>
                <AudioButton text={word.example} sentence />
              </div>
            )}
            {word.translation && <p>{word.translation}</p>}
            {note && <p className="flash-note">{note}</p>}
            {word.collocation && (
              <span className="collocation" lang="en">
                {word.collocation.split(/[;·\n]/)[0]}
              </span>
            )}
          </>
        )}
      </div>
      <div className={'flash-bottom ' + (back ? 'has-info' : '')}>
        <button className="flip-hit" onClick={flip}>
          <FlipVertical2 size={17} />
          {back ? 'Lật lại' : 'Lật thẻ'}
          <kbd>Space</kbd>
        </button>
        {back && (
          <button className="details-btn" onClick={details}>
            <Info size={16} />
            Chi tiết
          </button>
        )}
      </div>
    </div>
  )
}
export default function Flashcards({ session, word, busy, update, catalog, words }) {
  const { axis, reverse, accent, autoSpeak } = useFolio((s) => s.preferences)
  const configure = useFolio((s) => s.configure)
  const { ids, index, ratings } = session
  const entry = useLiveQuery(() => db.entries.get(word.id), [word.id])
  const [side, reveal] = useState(null)
  const [modal, setModal] = useState('')
  const start = useRef(null),
    skip = useRef(0)
  const flipped = side === word.id + reverse
  const last = index === ids.length - 1
  const rated = ratings[word.id]
  useEffect(() => {
    if (!busy && autoSpeak && hasInteracted() && reverse === flipped) speak(word.en)
    return stopSpeech
  }, [word.en, autoSpeak, reverse, flipped, busy])
  function move(step, grade) {
    if (busy || index + step < 0 || (grade && (!flipped || rated))) return
    const done = index + step >= ids.length
    const patch = { index: done ? index : index + step, done }
    if (grade) {
      patch.ratings = { ...ratings, [word.id]: grade }
      patch.lastRated = word.id
    }
    reveal(null)
    update(patch, grade ? 'rate' : null, grade)
  }
  function flip() {
    if (Date.now() > skip.current) reveal(flipped ? null : word.id + reverse)
  }
  function mix(event) {
    // Pointer clicks should leave Space available to flip the new card.
    if (event.detail) event.currentTarget.blur()
    reveal(null)
    if (session.plan) {
      update({ ids: mixRemaining(session, words), mixed: !session.mixed })
      return
    }
    const order = session.mixed ? session.original : shuffle(ids)
    if (!session.mixed && order[0] === word.id) order.push(order.shift())
    update({ ids: order, index: 0, mixed: !session.mixed })
  }
  useShortcuts((key) => {
    if (key === ' ' || key === 'Enter') flip()
    else if (key === 'ArrowRight') move(1)
    else if (key === 'ArrowLeft') move(-1)
    else if (key.toLowerCase() === 's') toggleSave(word.id)
    else if (flipped && /^[1-4]$/.test(key)) move(1, Number(key))
    else return false
    return true
  })
  function pointerUp(event) {
    const pos = start.current
    start.current = null
    if (!pos || pos.id !== event.pointerId) return
    const dx = event.clientX - pos.x,
      dy = event.clientY - pos.y
    if (Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      skip.current = Date.now() + 300
      move(dx < 0 ? 1 : -1)
    }
  }
  return (
    <div className="surface study">
      <section className="flash-area">
        <div
          className="paper-stack flash-stack"
          onPointerDown={(e) => {
            if (e.target.closest('.flip-hit'))
              start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
          }}
          onPointerCancel={() => (start.current = null)}
          onPointerUp={pointerUp}
        >
          <div className="perspective" data-axis={axis} key={word.id + reverse}>
            <div className={'flipper ' + (flipped ? 'flipped' : '')}>
              {[false, true].map((back) => (
                <FlashFace
                  key={String(back)}
                  {...{ word, back, flipped, reverse, accent, flip }}
                  topicName={
                    session.plan && catalog.topics.find((t) => t.id === word.topicId)?.title
                  }
                  note={entry?.id === word.id ? entry.note : null}
                  details={() => setModal('detail')}
                />
              ))}
            </div>
          </div>
        </div>
        <div className="flash-controls">
          <button
            className="flash-tool"
            onClick={mix}
            aria-label="Trộn thẻ"
            disabled={ids.length < 2 || (session.plan && last)}
            aria-pressed={!!session.mixed}
          >
            <Shuffle size={18} />
            <span>Trộn thẻ</span>
          </button>
          <div className="pager">
            <IconButton label="Thẻ trước" disabled={index === 0} onClick={() => move(-1)}>
              <ArrowLeft />
            </IconButton>
            <span aria-live="polite">
              <b>{index + 1}</b> / {ids.length}
              <span className="sr-only"> · {reverse !== flipped ? word.meaning : word.en}</span>
            </span>
            <IconButton
              label={last ? 'Xem kết quả' : 'Thẻ tiếp theo'}
              className="next"
              onClick={() => move(1)}
            >
              {last ? <Check /> : <ArrowRight />}
            </IconButton>
          </div>
          <div className="flex items-center justify-end">
            <button
              className="flash-tool swap"
              aria-label="Đảo chiều Anh – Việt"
              title="Đảo chiều Anh – Việt"
              aria-pressed={reverse}
              onClick={() => {
                reveal(null)
                configure({ reverse: !reverse })
              }}
            >
              <ArrowDownUp size={19} />
            </button>
            <button
              className="flash-tool"
              aria-label="Tùy chọn thẻ"
              onClick={() => setModal('options')}
            >
              <SlidersHorizontal size={18} />
              <span>Tùy chọn</span>
            </button>
          </div>
        </div>
        <Progress value={index + 1} total={ids.length} label="Thứ tự thẻ" />
        <div className="assessment">
          {rated ? (
            <p>Bạn đã chọn “{grades[rated - 1]}”.</p>
          ) : flipped ? (
            <Ratings id={word.id} busy={busy} onRate={(grade) => move(1, grade)} />
          ) : (
            <p>Lật thẻ để tự đánh giá mức độ ghi nhớ.</p>
          )}
        </div>
        {modal === 'detail' && <WordDetails word={word} onClose={() => setModal('')} />}
        {modal === 'options' && (
          <Dialog title="Tùy chọn thẻ" onClose={() => setModal('')}>
            <CardSettings />
            <p className="tip mt-4">
              Phím cách để lật, ← → để đổi thẻ, 1–4 để tự đánh giá và S để lưu. Trên điện thoại,
              vuốt ngang để đổi thẻ.
            </p>
          </Dialog>
        )}
      </section>
    </div>
  )
}
