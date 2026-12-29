import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { listeningDB as db } from '../../database/listening'
import { onFailure } from '../../stores/useFolio'
import Recorder from './Recorder'
import '../listening/listening.css'
export function Storage() {
  const summary = useLiveQuery(async () => {
    let bytes = 0,
      count = 0
    await db.recordings.each((r) => {
      bytes += r.blob.size
      count++
    })
    const estimate = await navigator.storage?.estimate?.().catch(() => null)
    return (
      <p>
        {count} bản thu · {(bytes / 1048576).toFixed(2)} MB
        {estimate?.quota > 0 && (
          <>
            {' '}
            · Tổng dữ liệu trang {(estimate.usage / 1048576).toFixed(1)} MB{' '}
            {estimate.usage > estimate.quota * 0.85 && <strong>Gần hết dung lượng lưu trữ</strong>}
          </>
        )}
      </p>
    )
  }, [])
  return summary
}
export default function MicSettings({ close }) {
  const o = useLiveQuery(async () => await db.settings.get('mic'), []) ?? {}
  const update = (patch) => db.settings.put({ ...o, id: 'mic', ...patch }).catch(onFailure)
  const [devices, list] = useState([]),
    [opened, toggle] = useState(false)
  return (
    <details className="ear mic" onToggle={(e) => toggle(e.currentTarget.open)}>
      <summary>Microphone và bản thu</summary>
      <div className="ear-stack">
        <p>
          Nhận diện giọng nói có thể sử dụng dịch vụ trực tuyến của trình duyệt và có thể nhận diện
          sai. Kết quả nhận diện không phải điểm phát âm.
        </p>
        <label>
          <input
            type="checkbox"
            checked={o.recognition !== false}
            onChange={(e) => update({ recognition: e.target.checked })}
          />{' '}
          Nhận diện giọng nói
        </label>
        <select
          aria-label="Ngôn ngữ nhận diện"
          value={o.lang ?? 'en-US'}
          onChange={(e) => update({ lang: e.target.value })}
        >
          <option>en-US</option>
          <option>en-GB</option>
        </select>
        <button
          className="text-link"
          onClick={async () => {
            try {
              list(
                (await navigator.mediaDevices.enumerateDevices()).filter(
                  (r) => r.kind === 'audioinput' && r.deviceId,
                ),
              )
            } catch {
              onFailure()
            }
          }}
        >
          Tìm thiết bị sau khi cấp quyền
        </button>
        <select
          aria-label="Microphone"
          value={o.device ?? ''}
          onChange={(e) => update({ device: e.target.value })}
        >
          <option value="">Microphone mặc định</option>
          {devices.map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || 'Mic ' + (i + 1)}
            </option>
          ))}
        </select>
        {opened && <Recorder test />}
        <select
          aria-label="Tự lưu âm thanh"
          value={o.policy ?? 'off'}
          onChange={(e) => update({ policy: e.target.value })}
        >
          <option value="off">Chỉ lưu khi yêu cầu</option>
          <option value="last">Giữ bản tự lưu cuối mỗi câu</option>
          <option value="favorite">Tự lưu bản yêu thích</option>
          <option value="all">Lưu tất cả</option>
        </select>
        <Storage />
        <Link className="text-link" to="/listening/recordings/history" onClick={close}>
          Quản lý và xuất bản thu
        </Link>
      </div>
    </details>
  )
}
