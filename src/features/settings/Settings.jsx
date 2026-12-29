import { lazy, Suspense } from 'react'
const MicSettings = lazy(() => import('../speaking/MicSettings'))
import { useState, useRef } from 'react'
import { Check, Download, Upload, Volume2, RotateCcw } from 'lucide-react'
import { Dialog } from '../../components/UI'
import { audioDefaults } from '../../services/feedback'
import { useFolio, themes, cue, speak, notify } from '../../stores/useFolio'
export function ThemePicker({ full = false }) {
  const theme = useFolio((s) => s.preferences.theme),
    configure = useFolio((s) => s.configure)
  return (
    <div
      role="group"
      aria-label="Màu giao diện"
      className={'themes ' + (full ? 'theme-grid' : 'swatches')}
    >
      {themes.map((t) => (
        <button
          type="button"
          key={t.id}
          aria-pressed={theme === t.id}
          title={t.name}
          aria-label={t.name}
          onClick={() => configure({ theme: t.id })}
        >
          <span style={{ backgroundColor: t.color }}>
            {full && t.id === theme && <Check size={16} />}
          </span>
          {full && t.name}
        </button>
      ))}
    </div>
  )
}
export function Setting({ name, label, options }) {
  const value = useFolio((s) => s.preferences[name]),
    configure = useFolio((s) => s.configure)
  return (
    <label className="setting">
      {label}
      {options ? (
        <select
          value={value}
          onChange={(e) =>
            configure({
              [name]: typeof value === 'number' ? Number(e.target.value) : e.target.value,
            })
          }
        >
          {options.map(([key, title]) => (
            <option value={key} key={key}>
              {title}
            </option>
          ))}
        </select>
      ) : (
        <input
          className="switch"
          type="checkbox"
          role="switch"
          checked={value}
          onChange={(e) => configure({ [name]: e.target.checked })}
        />
      )}
    </label>
  )
}
export function CardSettings() {
  return (
    <>
      <Setting label="Hiện nghĩa tiếng Việt trước" name="reverse" />
      <Setting
        label="Hướng lật"
        name="axis"
        options={[
          ['x', 'Dọc'],
          ['y', 'Ngang'],
        ]}
      />
      <Setting
        label="Tốc độ lật"
        name="speed"
        options={[
          [500, 'Chậm'],
          [420, 'Vừa'],
          [300, 'Nhanh'],
        ]}
      />
      <Setting label="Tự đọc từ tiếng Anh" name="autoSpeak" />
    </>
  )
}
function VolumeSetting({ label, name, disabled }) {
  const value = useFolio((s) => s.preferences[name])
  const configure = useFolio((s) => s.configure)
  return (
    <label className="setting volume">
      {label}
      <input
        type="range"
        aria-label={label}
        aria-valuetext={value + '%'}
        min="0"
        max="100"
        value={value}
        disabled={disabled}
        onChange={(e) => configure({ [name]: +e.target.value })}
      />
      <output>{value}%</output>
    </label>
  )
}

function AudioSettings() {
  const { sound, volume, speechVolume } = useFolio((s) => s.preferences)
  const configure = useFolio((s) => s.configure)
  return (
    <>
      <VolumeSetting label="Âm lượng phát âm" name="speechVolume" />
      <button className="text-link" onClick={() => speak('beautiful')} disabled={!speechVolume}>
        <Volume2 size={16} /> Nghe thử giọng đọc
      </button>
      <h3>Âm thanh học tập</h3>
      <Setting label="Âm thanh phản hồi" name="sound" />
      <VolumeSetting label="Âm lượng phản hồi" name="volume" disabled={!sound} />
      <div className="row audio-previews">
        <button className="text-link" onClick={() => cue('correct')} disabled={!sound || !volume}>
          <Volume2 size={16} /> Nghe thử âm đúng
        </button>
        <button className="text-link" onClick={() => cue('incorrect')} disabled={!sound || !volume}>
          <Volume2 size={16} /> Nghe thử âm sai
        </button>
      </div>
      <button className="text-link" onClick={() => configure(audioDefaults)}>
        <RotateCcw size={16} /> Khôi phục âm lượng mặc định
      </button>
    </>
  )
}
function Data() {
  const input = useRef()
  const [policy, choose] = useState('replace')
  const [pending, set] = useState(null)
  const [busy, lock] = useState(false)
  async function download() {
    try {
      const { backup } = await import('../../database/backup')
      const payload = await backup()
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(payload)], { type: 'application/json' }),
      )
      const a = document.createElement('a')
      a.href = url
      a.download = 'folio-v2-' + new Date().toISOString().slice(0, 10) + '.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 5000)
    } catch {
      notify('Không thể tạo tệp sao lưu.')
    }
  }
  async function inspect(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    set(null)
    try {
      const { inspectBackup } = await import('../../database/backup')
      const payload = JSON.parse(await file.text())
      await inspectBackup(payload)
      set({ payload, name: file.name })
    } catch {
      notify('Tệp không hợp lệ hoặc sai phiên bản. Dữ liệu được giữ nguyên.')
    }
  }
  async function replace() {
    lock(true)
    try {
      const { restore } = await import('../../database/backup')
      await restore(pending.payload, policy)
      location.reload()
    } catch {
      notify('Khôi phục thất bại. Đã giữ nguyên dữ liệu.')
      lock(false)
    }
  }
  return (
    <>
      <h3>Dữ liệu</h3>
      <p className="tip">
        Dữ liệu chỉ lưu trong trình duyệt này. Hãy sao lưu trước khi đổi thiết bị hoặc xóa dữ liệu
        trang web. Tệp JSON không gồm âm thanh. Tải bản thu riêng trong lịch sử bản thu của
        Listening.
      </p>
      <input type="file" ref={input} className="hidden" accept=".json" onChange={inspect} />
      <div className="row mt-3">
        <button className="btn secondary" onClick={download}>
          <Download />
          Sao lưu
        </button>
        <button className="btn secondary" onClick={() => input.current.click()}>
          <Upload />
          Khôi phục
        </button>
      </div>
      {pending && (
        <Dialog title="Thay thế dữ liệu cá nhân?" onClose={() => !busy && set(null)}>
          <p>
            {pending.name} · {pending.payload.tables.entries.length} mục ·{' '}
            {pending.payload.tables.reviews.length} lượt ôn
            {pending.payload.extensions ? (
              <span>
                {' '}
                · {pending.payload.extensions.lessons.length} bài thêm ·{' '}
                {pending.payload.extensions.study.length} phiên ·{' '}
                {pending.payload.extensions.speaking.length} lượt nói
              </span>
            ) : (
              ' · Tệp cũ chỉ áp dụng cho dữ liệu V2.'
            )}
          </p>
          <select
            className="w-full"
            aria-label="Xử lý dữ liệu trùng"
            value={policy}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="skip">Giữ bản hiện có khi trùng ID</option>
            <option value="update">Cập nhật các ID trùng</option>
            <option value="replace">Thay thế toàn bộ các bảng có trong tệp</option>
          </select>
          <p>
            {policy === 'replace'
              ? 'Các mục hiện tại trong những bảng này sẽ bị thay thế, kể cả mục không có trong tệp.'
              : 'Giữ các mục khác trên máy.'}
          </p>
          <div className="row mt-4">
            <button className="btn secondary" disabled={busy} onClick={() => set(null)}>
              Hủy
            </button>
            <button className="btn" disabled={busy} onClick={replace}>
              {policy === 'replace' ? 'Xác nhận thay thế' : 'Xác nhận nhập'}
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
export default function Settings({ onClose }) {
  return (
    <Dialog title="Cài đặt" onClose={onClose} className="settings">
      <h3>Giao diện</h3>
      <ThemePicker full />
      <Setting
        name="scale"
        label="Cỡ chữ"
        options={[
          [95, 'Nhỏ'],
          [100, 'Mặc định'],
          [110, 'Lớn'],
        ]}
      />
      <Setting name="reduce" label="Giảm chuyển động" />
      <h3>Flashcard</h3>
      <Setting
        name="size"
        label="Số từ mỗi lần học"
        options={[5, 10, 15, 20, 0].map((n) => [n, n || 'Tất cả'])}
      />
      <CardSettings />
      <h3>Phát âm</h3>
      <Setting
        name="accent"
        label="Giọng đọc"
        options={[
          ['us', 'Anh – Mỹ'],
          ['uk', 'Anh – Anh'],
        ]}
      />
      <Setting
        name="rate"
        label="Tốc độ đọc"
        options={[0.7, 0.9, 1, 1.2].map((n) => [n, n + '×'])}
      />
      <AudioSettings />
      <Suspense>
        <MicSettings close={onClose} />
      </Suspense>
      <Data />
    </Dialog>
  )
}
