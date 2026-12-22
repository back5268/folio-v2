import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Bookmark,
  TextCursorInput,
  NotebookPen,
  Layers,
  SpellCheck,
  CheckCheck,
  Grid2x2,
  GraduationCap,
  ClipboardCheck,
} from 'lucide-react'
import { IconButton, AudioButton, Dialog, Empty } from '../../components/UI'
import { db, editEntry } from '../../database/db'
import { useFolio, onFailure, notify } from '../../stores/useFolio'
import { kinds } from '../../services/library'
import { blankPrompt } from '../../services/combined'
import { stats } from '../../services/practice'
import { modes, useStart } from './launch'

const icons = {
  flashcards: Layers,
  learn: GraduationCap,
  quiz: CheckCheck,
  writing: SpellCheck,
  matching: Grid2x2,
  test: ClipboardCheck,
  blank: TextCursorInput,
}
export function PracticeBar({ words, lib, topic = 'notebook', group = null, size }) {
  const start = useStart()
  const blanks = words.filter(blankPrompt)
  return (
    <div className="row modes">
      {Object.entries(modes).map(([id, title]) => {
        const Icon = icons[id]
        const blank = id === 'blank'
        if (blank && !blanks.length) return null
        return (
          <button
            className={'btn ' + (id === 'flashcards' ? '' : 'secondary')}
            key={id}
            onClick={() =>
              start(topic, blank ? blanks : words, id, {
                group: blank ? null : group,
                size,
                status: lib.status,
                entries: lib.entries,
              })
            }
          >
            <Icon />
            {title}
            {blank && ' (' + blanks.length + ')'}
          </button>
        )
      })}
    </div>
  )
}
export const toggleSave = (id) => editEntry(id, (row) => ({ saved: !row.saved })).catch(onFailure)
export function SaveButton({ word, active }) {
  const saved = useLiveQuery(
    () => (active == null ? db.entries.get(word.id).then((row) => !!row?.saved) : active),
    [word.id, active],
  )
  const pressed = !!(active ?? saved)
  return (
    <IconButton
      label={(pressed ? 'Bỏ lưu' : 'Lưu vào Sổ tay') + ' · ' + word.en}
      className="save"
      aria-pressed={pressed}
      onClick={() => toggleSave(word.id)}
    >
      <Bookmark fill={pressed ? 'currentColor' : 'none'} />
    </IconButton>
  )
}
export function NoteEditor({ id, initial = '', onClose }) {
  const [value, set] = useState(initial)
  async function save(note) {
    try {
      await editEntry(id, { note })
      notify(note ? 'Đã lưu ghi chú' : 'Đã xóa ghi chú')
      onClose?.()
    } catch (e) {
      onFailure(e)
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save(value.trim())
      }}
      className="note-form"
    >
      <label>
        Ghi chú cá nhân
        <textarea
          rows={3}
          value={value}
          placeholder="Viết ghi chú…"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <div className="between">
        <button className="btn" disabled={!value.trim() || value.trim() === initial}>
          Lưu ghi chú
        </button>
        {initial && (
          <button type="button" className="text-link error" onClick={() => save('')}>
            Xóa ghi chú
          </button>
        )}
      </div>
    </form>
  )
}
function ItemInfo({ word }) {
  return (
    <small className="item-info">
      {word.level} · {kinds[word.contentType]}
      {word.contentType === 'word' ? ' · ' + word.part : ''} · {word.topic.replace(/^\d+\.\s*/, '')}
    </small>
  )
}
export function WordDetails({ word, onClose }) {
  const id = word.id
  const data = useLiveQuery(
    async () => ({
      entry: (await db.entries.get(id)) ?? {},
      card: await db.cards.get(id),
      attempts: (await db.attempts.where('wordId').equals(id).toArray()).sort(
        (a, b) => b.at - a.at,
      ),
    }),
    [id],
  )
  const accent = useFolio((s) => s.preferences.accent)
  if (!data) return null
  const { entry, card, attempts } = data
  const status = stats(entry, card)
  const change = (patch) => editEntry(id, patch).catch(onFailure)
  return (
    <Dialog title={word.en} onClose={onClose}>
      <div className="between">
        <span>
          <ItemInfo word={word} /> {word.ipa?.[accent] || ''}
        </span>
        <div className="flex">
          <AudioButton text={word.en} />
          <SaveButton word={word} active={!!entry.saved} />
        </div>
      </div>
      <h3 className="my-2">{word.meaning}</h3>
      {word.example && <p>{word.example}</p>}
      {word.translation && <p>{word.translation}</p>}
      {word.notes && <small className="block my-2">{word.notes}</small>}
      <small>
        {status.label}
        {card && ' · Ôn lúc ' + new Date(card.due).toLocaleString('vi-VN')}
      </small>
      <NoteEditor id={id} initial={entry.note} onClose={onClose} />
      <label className="setting">
        Hay quên (đánh dấu thủ công)
        <input
          type="checkbox"
          className="switch"
          checked={!!entry.forget}
          onChange={(e) => change({ forget: e.target.checked })}
        />
      </label>
      <label className="setting">
        Cần ôn thêm
        <input
          type="checkbox"
          className="switch"
          checked={!!entry.extra}
          onChange={(e) => change({ extra: e.target.checked, fixed: false })}
        />
      </label>
      {status.incorrect && (
        <button
          className="text-link"
          onClick={() => change({ fixed: true, extra: false, mistakes: 0 })}
        >
          Đánh dấu đã khắc phục
        </button>
      )}
      {!!entry.total && (
        <details className="history">
          <summary>
            Lịch sử · Sai {entry.wrong}/{entry.total} · Đúng{' '}
            {Math.round(100 * (1 - entry.wrong / entry.total))}%
          </summary>
          {attempts.map((a) => (
            <p key={a.id}>
              <small>
                {new Date(a.at).toLocaleString('vi-VN')} · {modes[a.mode]}
              </small>
              <br />
              <span className={a.correct ? 'success' : 'error'}>
                {a.correct ? 'Đúng' : 'Sai'} · {a.value}
              </span>
            </p>
          ))}
        </details>
      )}
    </Dialog>
  )
}
export function WordList({ words, lib, selected, select, offset = 0, onMore }) {
  const [detail, set] = useState(null)
  const [limit, more] = useState(offset + 40)
  if (!words.length) return <Empty title="Chưa có từ phù hợp" />
  return (
    <div className="paper word-list">
      {words.slice(0, limit).map((w) => {
        const e = lib.entries[w.id] || {}
        return (
          <div key={w.id} className="word-row">
            {select && (
              <input
                type="checkbox"
                aria-label={'Chọn ' + w.en}
                checked={selected.includes(w.id)}
                onChange={(event) =>
                  select(
                    event.target.checked
                      ? [...selected, w.id]
                      : selected.filter((id) => id !== w.id),
                  )
                }
              />
            )}
            <button className="word-info" onClick={() => set(w)}>
              <span>
                <strong lang="en">{w.en}</strong>
                <ItemInfo word={w} />
              </span>
              <span>
                {w.meaning}
                {e.note && <small className="note-line">{e.note}</small>}
              </span>
              <small>{lib.status(w.id).label}</small>
            </button>
            <div className="flex">
              <AudioButton text={w.en} />
              <IconButton label={'Ghi chú · ' + w.en} onClick={() => set(w)}>
                <NotebookPen />
              </IconButton>
              <SaveButton word={w} active={!!e.saved} />
            </div>
          </div>
        )
      })}
      {limit < words.length && (
        <button
          className="text-link my-2"
          onClick={() => {
            more(limit + 40)
            onMore?.(limit)
          }}
        >
          Xem thêm ({words.length - limit})
        </button>
      )}
      {detail && <WordDetails word={detail} onClose={() => set(null)} />}
    </div>
  )
}
