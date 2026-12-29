import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Dialog, Loading } from '../../components/UI'
import { listeningDB as db } from '../../database/listening'
import { onFailure, notify } from '../../stores/useFolio'
import { buildQueue, playlistDefaults } from '../../services/listening/playlist'
import { startPlaylist } from './playlistController'
import { configure, useOptions } from './playback'
import { Speed } from './AudioControls'
export default function Playlist({ data, close }) {
  const config = useLiveQuery(
    async () => (await db.settings.get('playlist'))?.value ?? playlistDefaults,
    [],
  )
  return (
    <Dialog title="Playlist" onClose={close} className="ear-dialog">
      {config ? <Selection data={data} initial={config} close={close} /> : <Loading />}
    </Dialog>
  )
}
function Selection({ data, initial, close }) {
  const { marks, progress } = data
  const lessons = data.lessons.filter((l) => l.type !== 'speaking')
  const [config, set] = useState(initial)
  const gap = useOptions((s) => s.gap)
  const update = (change) => set({ ...config, ...change })
  const ids = config.ids.filter((id) => lessons.some((l) => l.id === id))
  const save = () => db.settings.put({ id: 'playlist', value: { ...config, ids } })
  function start() {
    const queue = buildQueue(lessons, progress, config)
    if (!queue.length) return notify('Không có câu phù hợp trong các bài đã chọn.')
    save().catch(onFailure)
    close()
    startPlaylist(queue, config)
  }
  return (
    <div className="ear-stack">
      <div className="ear-row">
        <button
          className="text-link"
          onClick={() =>
            update({ ids: ids.length === lessons.length ? [] : lessons.map((l) => l.id) })
          }
        >
          {ids.length === lessons.length ? 'Bỏ chọn' : 'Chọn tất cả'}
        </button>
        <button
          className="text-link"
          onClick={() =>
            update({ ids: lessons.filter((l) => marks.get(l.id)?.favorite).map((l) => l.id) })
          }
        >
          Bài yêu thích
        </button>
      </div>
      <div className="ear-select-list">
        {lessons.map((l) => (
          <label key={l.id}>
            <input
              type="checkbox"
              checked={ids.includes(l.id)}
              onChange={(e) =>
                update({ ids: e.target.checked ? [...ids, l.id] : ids.filter((id) => id !== l.id) })
              }
            />{' '}
            {l.title}
          </label>
        ))}
      </div>
      <label>
        <input
          type="checkbox"
          checked={config.wrong}
          onChange={(e) => update({ wrong: e.target.checked })}
        />{' '}
        Chỉ câu từng chép sai
      </label>
      <label>
        <input
          type="checkbox"
          checked={config.random}
          onChange={(e) => update({ random: e.target.checked })}
        />{' '}
        Phát ngẫu nhiên theo bài
      </label>
      <div className="ear-fields">
        <label>
          Chế độ lặp
          <select value={config.repeat} onChange={(e) => update({ repeat: e.target.value })}>
            <option value="off">Không lặp</option>
            <option value="sentence">Lặp câu</option>
            <option value="lesson">Lặp bài</option>
            <option value="all">Lặp playlist</option>
          </select>
        </label>
        <label>
          Hẹn dừng{' '}
          <select value={config.sleep ?? 0} onChange={(e) => update({ sleep: +e.target.value })}>
            {[0, 15, 30, 45, 60].map((n) => (
              <option key={n} value={n}>
                {n ? n + ' phút' : 'Không hẹn'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Lượt mỗi câu
          <select value={config.times} onChange={(e) => update({ times: +e.target.value })}>
            {[1, 2, 3, 4, 5, 10].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Tốc độ
          <Speed lesson={{}} />
        </label>
        <label>
          Nghỉ · {gap} giây
          <input
            type="range"
            min="0"
            max="15"
            step="0.5"
            value={gap}
            onChange={(e) => configure({ gap: +e.target.value })}
          />
        </label>
      </div>
      <small>
        Phát tiếp khi chuyển trang. Giọng đọc có thể dừng khi khóa màn hình hoặc chạy nền.
      </small>
      <div className="ear-row">
        <button className="btn" disabled={!ids.length} onClick={start}>
          Phát playlist ({ids.length})
        </button>
        <button
          className="text-link"
          onClick={() =>
            save()
              .then(() => {
                notify('Đã lưu playlist.')
                close()
              })
              .catch(onFailure)
          }
        >
          Lưu playlist
        </button>
      </div>
    </div>
  )
}
