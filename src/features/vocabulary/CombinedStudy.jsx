import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown, Settings2 } from 'lucide-react'
import { BackLink, IconButton, Loading } from '../../components/UI'
import { useFolio } from '../../stores/useFolio'
import { useLibrary } from '../../hooks/useLibrary'
import { nextCombined, repeatCombined, switchCombined } from '../../database/study'
import { scopeOf, unit, sessionScope } from '../../services/library'
import { blankPrompt, roundStats } from '../../services/combined'
import { WordList } from './WordList'
import { ModeSelect } from './CombinedSetup'
import { combinedModes } from './launch'

export function CombinedHeading({ session, words, catalog, change, configure, busy, undoButton }) {
  const { topicIds, remaining, order, filter } = session.plan
  const remember = useFolio((s) => s.configure)
  function switchMode(mode) {
    change(switchCombined(catalog, session, mode))
    remember({ combined: { mode, order, filter, size: session.size } })
  }
  // A cloze round needs a usable example on every card, including later batches.
  const allowBlank =
    words.every(blankPrompt) && remaining.every((id) => blankPrompt(catalog.byId[id]))
  return (
    <div className="study-heading combined-heading">
      <div className="combined-title">
        <BackLink to="/vocabulary">Học kết hợp</BackLink>
        <button className="text-link" onClick={() => configure('topics')}>
          {topicIds.length} chủ đề <ChevronDown size={16} />
        </button>
      </div>
      <div className="combined-tools">
        <ModeSelect
          allowBlank={allowBlank}
          allowUsage={
            words.every((w) => w.practice) && remaining.every((id) => catalog.byId[id].practice)
          }
          mode={session.mode}
          disabled={busy}
          onChange={switchMode}
        />
        <IconButton label="Thiết lập buổi học" onClick={() => configure('setup')} disabled={busy}>
          <Settings2 />
        </IconButton>
      </div>
      {undoButton}
    </div>
  )
}

export function CombinedList({ words, update, busy, session }) {
  const lib = useLibrary()
  if (!lib) return <Loading />
  return (
    <>
      <div className="between mb-4">
        <h2>
          Danh sách từ vựng · {words.length} {unit(scopeOf(words).contentType)}
        </h2>
        <button className="btn" disabled={busy} onClick={() => update({ done: true })}>
          Kết thúc lượt
        </button>
      </div>
      <WordList
        words={words}
        lib={lib}
        offset={session.index}
        onMore={(index) => update({ index })}
      />
    </>
  )
}

export function CombinedResults({ session, words, catalog, change, configure, busy }) {
  const { studied, remembered, weak, wrong } = roundStats(session, words)
  const noun = unit(sessionScope(session, catalog).contentType)
  const left = session.plan.remaining.length
  const again = (group, mode) => change(repeatCombined(catalog, session, group, mode))
  const retryMode = ['flashcards', 'list'].includes(session.mode)
    ? (Object.values(session.views).find((v) => v.answers.some((a) => !a.correct))?.mode ?? 'quiz')
    : session.mode
  return (
    <>
      <span className="eyebrow">Kết quả · {combinedModes[session.mode]}</span>
      <h1>
        Hoàn thành lượt {words.length} {noun}
      </h1>
      <div className="round-totals">
        <div>
          <b>{studied}</b>Đã học
        </div>
        <div>
          <b>{remembered}</b>Đã nhớ
        </div>
        <div>
          <b>{weak.length}</b>Chưa nhớ
        </div>
        <div>
          <b>{wrong.length}</b>Trả lời sai
        </div>
      </div>
      <p className="mb-4">
        {left
          ? 'Còn ' + left + ' ' + noun + ' trong phạm vi đã chọn.'
          : 'Đã hết ' + noun + ' trong phạm vi đã chọn.'}
        {studied < words.length &&
          ' Có ' + (words.length - studied) + ' ' + noun + ' chưa đánh giá hoặc trả lời.'}
      </p>
      <div className="row round-actions">
        {left > 0 && (
          <button
            className="btn"
            disabled={busy}
            onClick={() => change(nextCombined(catalog, session))}
          >
            {noun === 'mục' ? 'Học tiếp nhóm mới' : 'Học tiếp nhóm ' + noun + ' mới'} <ArrowRight />
          </button>
        )}
        {!!weak.length && (
          <button
            className="btn secondary"
            disabled={busy}
            onClick={() => again(weak, 'flashcards')}
          >
            Ôn lại {unit(scopeOf(weak).contentType)} chưa nhớ ({weak.length})
          </button>
        )}
        {!!wrong.length && (
          <button className="btn secondary" disabled={busy} onClick={() => again(wrong, retryMode)}>
            Luyện lại {unit(scopeOf(wrong).contentType)} sai ({wrong.length})
          </button>
        )}
        <button className="btn secondary" disabled={busy} onClick={() => again(words)}>
          Học lại lượt vừa rồi
        </button>
        <button className="text-link" disabled={busy} onClick={() => configure('topics')}>
          Thay đổi chủ đề
        </button>
        <Link className="text-link" to="/vocabulary">
          Quay về thư viện
        </Link>
      </div>
    </>
  )
}
