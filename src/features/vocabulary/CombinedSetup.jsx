import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Layers, ChevronDown, X } from 'lucide-react'
import { Dialog, IconButton, Loading } from '../../components/UI'
import { useLibrary } from '../../hooks/useLibrary'
import { onFailure, useFolio, notify } from '../../stores/useFolio'
import { blankPrompt, filters, orders, scopes } from '../../services/combined'
import { beginCombined, switchCombined, writeSession } from '../../database/study'
import { db } from '../../database/db'
import { combinedModes, route } from './launch'

const sizes = [5, 10, 20, 30, 50, 100, 0]
const defaults = { filter: 'all', mode: 'flashcards', size: 10, order: 'balanced' }

export function ModeSelect({ mode, onChange, words, disabled }) {
  const blanks = words.length > 0 && words.every(blankPrompt)
  return (
    <select
      aria-label="Chế độ học"
      value={mode}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
    >
      {Object.entries(combinedModes).map(([key, label]) =>
        key !== 'blank' || blanks ? (
          <option key={key} value={key}>
            {label}
          </option>
        ) : null,
      )}
    </select>
  )
}

export function CombinedNotice({ session, onNew }) {
  const [confirm, setConfirm] = useState(false)
  async function discard() {
    try {
      await db.sessions.delete(session.id)
      notify('Đã hủy buổi học. Kết quả đã ghi vẫn được giữ.')
    } catch (e) {
      onFailure(e)
    }
  }
  return (
    <>
      <div className="paper notice between combined-notice">
        <div>
          <h3>Học kết hợp · {session.plan.topicIds.length} chủ đề</h3>
          <small>
            {combinedModes[session.mode]} ·{' '}
            {session.done
              ? 'Đã xong lượt'
              : session.mode === 'list'
                ? session.ids.length + ' từ'
                : session.mode === 'flashcards'
                  ? 'Thẻ ' + (session.index + 1) + '/' + session.ids.length
                  : 'Đã làm ' + session.answers.length + '/' + session.ids.length}
            {session.done && ' · Còn ' + session.plan.remaining.length + ' từ'}
          </small>
        </div>
        <div className="row">
          <Link className="btn" to={route(session)}>
            Tiếp tục học <ArrowRight />
          </Link>
          <button className="text-link" onClick={onNew}>
            Bắt đầu buổi học mới
          </button>
          <IconButton label="Hủy buổi học đang dở" onClick={() => setConfirm(true)}>
            <X />
          </IconButton>
        </div>
      </div>
      {confirm && (
        <Dialog title="Hủy buổi học đang dở?" onClose={() => setConfirm(false)}>
          <p>
            Vị trí và nhóm từ của buổi này sẽ bị xóa. Tiến độ, lịch ôn, lịch sử và Sổ tay vẫn được
            giữ.
          </p>
          <div className="row mt-4">
            <button className="btn secondary" onClick={() => setConfirm(false)}>
              Giữ buổi học
            </button>
            <button className="btn" onClick={discard}>
              Hủy buổi học
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

export function CombinedSetup({ topicIds, session, editTopics, onClose }) {
  const lib = useLibrary()
  const navigate = useNavigate()
  const preferences = useFolio((s) => s.preferences.combined) ?? defaults
  const configure = useFolio((s) => s.configure)
  const [selected, select] = useState(topicIds)
  const [filter, setFilter] = useState(session?.plan.filter ?? preferences.filter)
  const [order, setOrder] = useState(session?.plan.order ?? preferences.order)
  const [size, setSize] = useState(session?.size ?? preferences.size)
  const [custom, setCustom] = useState(!sizes.includes(size))
  const [choice, setMode] = useState(session?.mode ?? preferences.mode)
  const [busy, setBusy] = useState(false)
  const [expanded, expand] = useState(!!editTopics)
  if (!lib) return <Loading />
  const options = scopes(lib, selected)
  const eligible = options[filter]
  const count = size === 0 ? eligible.length : Math.min(Number(size), eligible.length)
  const mode =
    choice === 'blank' && (!eligible.length || !eligible.every(blankPrompt)) ? 'flashcards' : choice
  const switching =
    session &&
    mode !== session.mode &&
    Number(size) === session.size &&
    session.plan.order === order &&
    session.plan.filter === filter &&
    selected.length === topicIds.length &&
    topicIds.every((id) => selected.includes(id))
  const valid =
    switching ||
    (count > 0 && (!custom || (Number.isSafeInteger(Number(size)) && Number(size) > 0)))
  const existing = lib.sessions.some((s) => s.plan)
  async function start(e) {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    const settings = { size: Number(size), order, mode, filter }
    try {
      const next = switching
        ? switchCombined(lib, session, mode)
        : beginCombined(lib, eligible, { ...settings, topicIds: selected })
      await writeSession(next)
      configure({ combined: settings })
      onClose()
      navigate(route(next), { state: { run: next.run } })
      window.scrollTo(0, 0)
    } catch (e) {
      onFailure(e)
      setBusy(false)
    }
  }
  return (
    <Dialog title="Học kết hợp" onClose={onClose} className="combined-setup">
      <form onSubmit={start}>
        <div className="scope-box">
          <button
            type="button"
            className="scope-toggle"
            aria-expanded={expanded}
            onClick={() => expand(!expanded)}
          >
            <Layers size={18} />
            {selected.length} chủ đề · {options.all.length} từ
            <ChevronDown size={17} />
          </button>
          {expanded && (
            <>
              <div className="between">
                <button
                  type="button"
                  className="text-link"
                  onClick={() => select(lib.topics.map((t) => t.id))}
                >
                  Chọn tất cả
                </button>
                <button type="button" className="text-link" onClick={() => select([])}>
                  Bỏ chọn tất cả
                </button>
              </div>
              <div className="scope-list">
                {lib.topics.map((t) => (
                  <label key={t.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(t.id)}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...selected, t.id]
                            : selected.filter((id) => id !== t.id),
                        )
                      }
                    />
                    <span>
                      {t.level} · {t.title}
                    </span>
                    <small>{t.count}</small>
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="combined-fields">
          <label>
            Phạm vi từ vựng
            <select
              aria-label="Phạm vi từ vựng"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {Object.entries(filters).map(([k, label]) => (
                <option key={k} value={k}>
                  {label} ({options[k].length})
                </option>
              ))}
            </select>
          </label>
          <label>
            Chế độ học
            <ModeSelect mode={mode} onChange={setMode} words={eligible} />
          </label>
        </div>
        <fieldset>
          <legend>Số từ mỗi lượt</legend>
          <div className="size-choices">
            {sizes.map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={!custom && size === n}
                onClick={() => {
                  setSize(n)
                  setCustom(false)
                }}
              >
                {n ? n + ' từ' : 'Tất cả'}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={custom}
              onClick={() => {
                if (!custom) setSize(size || eligible.length || 1)
                setCustom(true)
              }}
            >
              Tùy chỉnh
            </button>
          </div>
          {custom && (
            <input
              className="w-full mt-2"
              type="number"
              required
              min="1"
              step="1"
              inputMode="numeric"
              aria-label="Số lượng tùy chỉnh"
              value={size}
              onChange={(e) => setSize(e.target.value)}
            />
          )}
        </fieldset>
        <label>
          Thứ tự học
          <select aria-label="Thứ tự học" value={order} onChange={(e) => setOrder(e.target.value)}>
            {Object.entries(orders).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {existing && !switching && (
          <small>Buổi mới sẽ thay thế buổi đang dở. Kết quả đã ghi vẫn được giữ.</small>
        )}
        <div className="between setup-end">
          <div role="status">
            {switching ? (
              'Giữ nguyên ' + session.ids.length + ' từ trong lượt này.'
            ) : valid ? (
              <>
                Lượt này <strong>{count}</strong> / {eligible.length} từ
              </>
            ) : !selected.length ? (
              'Hãy chọn chủ đề.'
            ) : !eligible.length ? (
              'Chưa có từ phù hợp với bộ lọc.'
            ) : (
              'Nhập số nguyên lớn hơn 0.'
            )}
          </div>
          <button className="btn" disabled={!valid || busy}>
            {switching ? 'Đổi chế độ' : 'Bắt đầu học'} <ArrowRight />
          </button>
        </div>
      </form>
    </Dialog>
  )
}
