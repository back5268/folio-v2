import Passage from './Passage'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Heart, Plus, Upload, ListMusic, Ellipsis, Download } from 'lucide-react'
import { Dialog, Empty, IconButton, Progress, Search } from '../../components/UI'
import { fold } from '../../services/practice'
import { levels, types } from '../../services/listening/model'
import { stats } from '../../services/listening/progress'
import { download } from '../../services/listening/exchange'
import { isSample, resetLesson, saveMark } from '../../services/listening/repository'
import { onFailure, notify } from '../../stores/useFolio'
import { AudioSettings } from './AudioControls'
import ImportDialog from './ImportDialog'
import Playlist from './Playlist'
import { stopPlaylist } from './playlistController'

export function Details({ lesson }) {
  return (
    <small>
      {lesson.level} · {lesson.topic} · <span className="capitalize">{lesson.type}</span> ·{' '}
      {lesson.sentences.length} câu
      {lesson.type === 'dialogue' ? ' · ' + lesson.speakers.length + ' nhân vật' : ''}
    </small>
  )
}
export default function Library({ data }) {
  const { lessons, progress, marks } = data
  const sessionFor = (id) =>
    marks.get(id)?.dictationMode === 'word' ? data.word.get(id + ':word') : progress.get(id)
  const [filter, update] = useState({})
  const [dialog, set] = useState(null)
  const close = () => set(null)
  const custom = lessons.filter((l) => l.type !== 'speaking' && !isSample(l.id))
  const choices = [
    ['level', 'Trình độ', levels],
    [
      'topic',
      'Chủ đề',
      [...new Set(lessons.filter((l) => l.type !== 'speaking').map((l) => l.topic))],
    ],
    ['type', 'Loại bài', types],
    ['state', 'Trạng thái', ['Chưa học', 'Đang học', 'Hoàn thành', 'Cần ôn lại']],
  ]
  const list = lessons
    .filter((l) => l.type !== 'speaking')
    .map((lesson) => ({
      lesson,
      summary: stats(lesson, sessionFor(lesson.id)),
      listening: marks.get(lesson.id)?.lastMode,
      favorite: marks.get(lesson.id)?.favorite,
    }))
    .filter(
      ({ lesson, favorite, summary, listening }) =>
        (!filter.favorite || favorite) &&
        fold(lesson.title + ' ' + (lesson.titleVi ?? '')).includes(fold(filter.search)) &&
        choices.every(
          ([key]) =>
            !filter[key] ||
            (key === 'state'
              ? filter.state === 'Cần ôn lại'
                ? summary.review.length
                : (listening && summary.state === 'Chưa học' ? 'Đang học' : summary.state) ===
                  filter.state
              : lesson[key] === filter[key]),
        ),
    )
  const current = dialog?.lesson
  async function reset(remove) {
    if (
      !window.confirm(
        (remove ? 'Xóa bài tự tạo và tệp âm thanh' : 'Đặt lại tiến độ bài') +
          ' “' +
          current.title +
          '”?',
      )
    )
      return
    try {
      stopPlaylist()
      await resetLesson(current.id, remove)
      close()
      notify(remove ? 'Đã xóa bài.' : 'Đã đặt lại tiến độ.')
    } catch (e) {
      onFailure(e)
    }
  }
  return (
    <>
      <div className="page-heading">
        <h1>Listening</h1>
        <div className="ear-row">
          <button className="btn secondary" onClick={() => set({ passage: true })}>
            Đọc đoạn tự nhập
          </button>
          <button className="btn secondary" onClick={() => set({ playlist: true })}>
            <ListMusic />
            Playlist
          </button>
          <button className="btn" onClick={() => set({ import: true })}>
            <Upload />
            Import
          </button>
          <AudioSettings />
        </div>
      </div>
      <div className="ear-filter">
        <Search
          placeholder="Tìm bài nghe…"
          value={filter.search ?? ''}
          setValue={(search) => update({ ...filter, search })}
        />
        {choices.map(([key, label, values]) => (
          <select
            key={key}
            aria-label={label}
            value={filter[key] ?? ''}
            onChange={(e) => update({ ...filter, [key]: e.target.value })}
          >
            <option value="">{filter[key] ? 'Tất cả' : label}</option>

            {values.map((v) => (
              <option key={v} value={v}>
                {v[0].toUpperCase() + v.slice(1)}
              </option>
            ))}
          </select>
        ))}
        <IconButton
          label="Bài yêu thích"
          aria-pressed={!!filter.favorite}
          onClick={() => update({ ...filter, favorite: !filter.favorite })}
        >
          <Heart fill={filter.favorite ? 'currentColor' : 'none'} />
        </IconButton>
      </div>
      <div className="ear-split ear-count">
        <small>{list.length} bài nghe</small>
        <Link className="text-link" to="/listening/recordings/history">
          Lịch sử và bản thu
        </Link>
        <Link className="text-link" to="/listening/review/session">
          Ôn lỗi
        </Link>
        <div className="ear-row">
          {custom.length > 0 && (
            <button className="text-link" onClick={() => download(custom)}>
              <Download size={16} />
              Xuất bài tự tạo
            </button>
          )}
          <button className="text-link" onClick={() => set({ create: true })}>
            <Plus size={17} />
            Thêm bài
          </button>
        </div>
      </div>
      {!list.length ? (
        <Empty title="Không có bài phù hợp">
          <button className="text-link" onClick={() => update({})}>
            Xóa bộ lọc
          </button>
        </Empty>
      ) : (
        <div className="paper ear-library">
          {list.map(({ lesson, summary, favorite }) => {
            const path = '/listening/' + lesson.id
            const session = sessionFor(lesson.id)
            const position = marks.get(lesson.id)
            const resume = [
              'dictation',
              'listen',
              'read',
              'role-play',
              'quick',
              'shadowing',
            ].includes(position?.lastMode)
              ? position.lastMode
              : session?.startedAt
                ? 'dictation'
                : null
            return (
              <div key={lesson.id} className="ear-item">
                <IconButton
                  label={'Yêu thích · ' + lesson.title}
                  aria-pressed={!!favorite}
                  onClick={() => saveMark(lesson.id, { favorite: !favorite }).catch(onFailure)}
                >
                  <Heart fill={favorite ? 'currentColor' : 'none'} />
                </IconButton>
                <Link to={path}>
                  <h3>{lesson.title}</h3>
                  <Details lesson={lesson} />
                </Link>
                <div className="ear-fraction">
                  <small>
                    {summary.done}/{summary.total} ·{' '}
                    {session?.startedAt
                      ? Math.round(summary.latest) + '%'
                      : resume
                        ? 'Đang nghe'
                        : 'Chưa học'}
                  </small>
                  <Progress
                    value={summary.done}
                    total={summary.total}
                    label={'Tiến độ · ' + lesson.title}
                  />
                </div>
                <Link
                  className="btn secondary"
                  to={
                    resume
                      ? path +
                        '/' +
                        resume +
                        (resume === 'dictation' && position?.dictationMode
                          ? '?level=' + position.dictationMode
                          : '')
                      : path
                  }
                >
                  {resume === 'dictation' && session?.summary
                    ? 'Kết quả'
                    : resume
                      ? 'Tiếp tục'
                      : 'Bắt đầu'}
                </Link>
                <IconButton label={'Quản lý · ' + lesson.title} onClick={() => set({ lesson })}>
                  <Ellipsis />
                </IconButton>
              </div>
            )
          })}
        </div>
      )}
      {dialog?.passage && <Passage close={close} />}
      {dialog?.playlist && <Playlist data={data} close={close} />}
      {(dialog?.import || dialog?.create || dialog?.edit) && (
        <ImportDialog lessons={lessons} create={dialog.create} edit={dialog.edit} close={close} />
      )}
      {current && (
        <Dialog title={current.title} onClose={close}>
          <div className="ear-stack">
            <Link className="btn" to={'/listening/' + current.id}>
              Chọn chế độ
            </Link>
            <button className="btn secondary" onClick={() => download([current], current.id)}>
              Export JSON
            </button>
            {!isSample(current.id) && (
              <button className="btn secondary" onClick={() => set({ edit: current })}>
                Chỉnh sửa bài
              </button>
            )}
            <button className="text-link" onClick={() => reset(false)}>
              Đặt lại tiến độ
            </button>
            {!isSample(current.id) && (
              <button className="text-link error" onClick={() => reset(true)}>
                Xóa bài
              </button>
            )}
          </div>
        </Dialog>
      )}
    </>
  )
}
