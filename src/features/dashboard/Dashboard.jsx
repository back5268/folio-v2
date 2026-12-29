import { useState, useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Dialog, Progress, Loading } from '../../components/UI'
import { listeningDB as store } from '../../database/listening'
import { notify, onFailure } from '../../stores/useFolio'
import { useFocus } from './Clock'
import { elapsed, portions } from './focus'
import { useNoise, playNoise, tune, silence } from './noise'
import { clock, dayOf, shift, initial, totals, names } from './time'
const date = (ms) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
const skills = Object.entries(names).filter(([key]) => key !== 'notebook')
function Goals({ config, close }) {
  function save(e) {
    e.preventDefault()
    const data = new FormData(e.target)
    const value = {
      ...config,
      enabled: data.has('enabled'),
      goals: config.goals.map((_, i) => +data.get('day' + i)),
    }
    store.settings.put({ id: 'clock', value }).then(close).catch(onFailure)
  }
  return (
    <Dialog title="Mục tiêu học" onClose={close}>
      <form onSubmit={save}>
        <label className="setting">
          Bật mục tiêu
          <input type="checkbox" name="enabled" defaultChecked={config.enabled} />
        </label>
        <p>Nhập số phút mỗi ngày. Đặt 0 cho ngày nghỉ.</p>
        {[1, 2, 3, 4, 5, 6, 0].map((i) => (
          <label key={i} className="setting">
            {i ? 'Thứ ' + (i + 1) : 'Chủ nhật'}
            <input
              type="number"
              required
              min="0"
              max="1440"
              name={'day' + i}
              defaultValue={config.goals[i]}
            />
          </label>
        ))}
        <button className="btn mt-3">Lưu mục tiêu</button>
      </form>
    </Dialog>
  )
}
function Editor({ row, act, close }) {
  const [busy, set] = useState(false)
  const draft = row.id === 'current'
  const original = row.duration ?? elapsed(row)
  async function save(e) {
    e.preventDefault()
    if (busy) return
    const data = new FormData(e.target)
    const [h, m, s] = data.get('duration').split(':').map(Number)
    const duration =
      data.get('duration') === clock(original) ? original : (h * 3600 + m * 60 + s) * 1000
    if (!Number.isSafeInteger(duration) || duration <= 0) return notify('Thời lượng cần lớn hơn 0.')
    set(true)
    const values = { duration, module: data.get('module'), note: data.get('note').trim() }
    try {
      const ok = draft ? await act('save', values) : await store.focus.update(row.id, values)
      if (ok) close()
      else set(false)
    } catch (e) {
      set(false)
      onFailure(e)
    }
  }
  return (
    <Dialog title={draft ? 'Lưu phiên Focus' : 'Sửa phiên Focus'} onClose={close}>
      <form className="v-form" onSubmit={save}>
        <div>
          Bắt đầu · {date(row.startedAt)}
          <br />
          Kết thúc · {date(row.endedAt)}
          <br />
          Tổng thời gian · {clock(original)}
        </div>
        <label>
          Thời lượng (HH:MM:SS)
          <input
            name="duration"
            required
            pattern="[0-9]{1,9}:[0-5][0-9]:[0-5][0-9]"
            defaultValue={clock(original)}
          />
        </label>
        <label>
          Kỹ năng
          <select name="module" required defaultValue={row.module ?? ''}>
            <option value="" disabled>
              Chọn kỹ năng
            </option>
            {skills.map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Ghi chú
          <input name="note" defaultValue={row.note} maxLength={250} />
        </label>
        <button className="btn" disabled={busy}>
          Xác nhận lưu
        </button>
        {!draft && (
          <button
            type="button"
            className="text-link error"
            onClick={() => {
              if (confirm('Xóa phiên Focus này?'))
                store.focus.delete(row.id).then(close).catch(onFailure)
            }}
          >
            Xóa phiên
          </button>
        )}
      </form>
    </Dialog>
  )
}
function Sounds({ audio: saved, running }) {
  const [audio, edit] = useState(saved)
  const [previous, sync] = useState(saved)
  if (previous !== saved) {
    sync(saved)
    edit(saved)
  }
  const { playing, error } = useNoise()
  function change(patch) {
    const next = { ...audio, ...patch }
    if (!next.enabled) silence()
    else if (running && (patch.enabled || (playing && patch.kind))) playNoise(next)
    else tune(next)
    edit(next)
    store.settings.put(next).catch((error) => {
      edit(saved)
      onFailure(error)
    })
  }
  return (
    <div className="focus-audio">
      <div className="v-row">
        <label>
          <input
            type="checkbox"
            checked={audio.enabled}
            onChange={(e) => change({ enabled: e.target.checked })}
          />{' '}
          Âm thanh tập trung
        </label>
        {audio.enabled && (
          <button
            className="text-link"
            disabled={!running}
            onClick={() => (playing ? silence() : playNoise(audio))}
          >
            {playing ? 'Tạm dừng âm thanh' : 'Phát âm thanh'}
          </button>
        )}
      </div>
      {audio.enabled && (
        <div className="v-row">
          <select
            aria-label="Loại âm thanh"
            value={audio.kind}
            onChange={(e) => change({ kind: e.target.value })}
          >
            <option value="brown">Brown noise</option>
            <option value="white">White noise</option>
          </select>
          <input
            aria-label="Âm lượng tập trung"
            type="range"
            value={audio.volume}
            onChange={(e) => change({ volume: +e.target.value })}
          />
          <label>
            <input
              type="checkbox"
              checked={audio.loop}
              onChange={(e) => change({ loop: e.target.checked })}
            />{' '}
            Lặp
          </label>
        </div>
      )}
      {error && audio.enabled && <small role="status">{error}</small>}
    </div>
  )
}
function Manual({ row, close }) {
  async function save(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    try {
      await store.manual.put({
        ...data,
        duration: +data.duration * 60000,
        id: row?.id ?? crypto.randomUUID(),
      })
      close()
    } catch (err) {
      onFailure(err)
    }
  }
  return (
    <Dialog title="Thêm thời gian học" onClose={close}>
      <form onSubmit={save} className="v-form">
        <label>
          Ngày học
          <input name="day" type="date" max={dayOf()} required defaultValue={row?.day ?? dayOf()} />
        </label>
        <label>
          Kỹ năng
          <select name="module" defaultValue={row?.module}>
            {(row?.module === 'notebook' ? Object.entries(names) : skills).map(([key, n]) => (
              <option key={key} value={key}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Thời lượng (phút)
          <input
            name="duration"
            type="number"
            required
            min="1"
            max="1440"
            defaultValue={row?.duration / 60000 || 30}
          />
        </label>
        <label>
          Nguồn
          <select name="source" defaultValue={row?.source}>
            {['ChatGPT', 'BBC', 'Other'].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label>
          Ghi chú
          <input name="note" maxLength={200} defaultValue={row?.note} />
        </label>
        <button className="btn">Lưu thời gian</button>
        {row?.id && (
          <button
            type="button"
            className="text-link error"
            onClick={async () => {
              if (confirm('Xóa bản ghi này?')) {
                await store.manual.delete(row.id)
                close()
              }
            }}
          >
            Xóa
          </button>
        )}
      </form>
    </Dialog>
  )
}
function summary(data, from, to) {
  const within = (r) => r.day >= from && r.day <= to
  const rows = data.old.filter(within)
  const manual = data.manual.filter(within)
  const entries = data.saved.filter((r) => r.parts.some(within))
  const total = totals(rows, [...manual, ...entries.flatMap((r) => r.parts.filter(within))], {
    manual: true,
    include: data.config.include,
  })
  const history = [...entries, ...rows, ...manual].sort(
    (a, b) => (b.startedAt ?? Date.parse(b.day)) - (a.startedAt ?? Date.parse(a.day)),
  )
  return { ...total, history }
}
export default function Dashboard() {
  const { draft, day, ready, act, time, running, audio } = useFocus()
  const [modal, show] = useState(null),
    [range, pick] = useState(7)
  const close = () => show(null)
  const data = useLiveQuery(async () => {
    const range = (table) => table.where('day').between(shift(day, -29), day, true, true).toArray()
    const config = { ...initial, ...(await store.settings.get('clock'))?.value }
    const saved = (await store.focus.toArray())
      .filter((r) => r.id !== 'current')
      .map((row) => ({ ...row, parts: portions(row) }))
    return { saved, old: await range(store.study), manual: await range(store.manual), config }
  }, [day])
  const days = useMemo(
    () =>
      data &&
      Array.from({ length: 7 }, (_, i) => {
        const d = shift(day, i - 6)
        return { day: d, value: summary(data, d, d).total }
      }),
    [data, day],
  )
  const report = useMemo(
    () => data && summary(data, shift(day, 1 - range), day),
    [data, day, range],
  )
  if (!ready || !data) return <Loading />
  const { config } = data
  const max = Math.max(1, ...days.map((d) => d.value))
  const today = days.at(-1).value
  const goal = config.enabled ? config.goals[new Date(day).getUTCDay()] * 60000 : 0
  const pending = modal?.id === 'current' && modal.rev === draft?.rev
  async function open() {
    const row = running ? await act('pause') : draft
    if (row) show(row)
  }
  return (
    <div className="dashboard">
      <div className="page-heading">
        <h1>Trang chủ</h1>
        <p>{day.split('-').reverse().join('/')}</p>
      </div>
      <div className="v-grid">
        <div>
          <section className="surface v-panel">
            <div className="v-row">
              <h2>Focus Mode</h2>
              <small>
                {pending
                  ? 'Chờ lưu'
                  : running
                    ? 'Đang tập trung'
                    : draft
                      ? 'Tạm dừng'
                      : 'Chưa bắt đầu'}
              </small>
            </div>
            <div className="v-time">{time}</div>
            <div className="v-row focus-actions">
              <button
                className="btn"
                onClick={() => act(!draft ? 'start' : running ? 'pause' : 'resume')}
              >
                {!draft ? 'Bắt đầu' : running ? 'Tạm dừng' : 'Tiếp tục'}
              </button>
              {draft && (
                <>
                  <button className="text-link" onClick={open}>
                    Lưu phiên
                  </button>
                  <button
                    className="text-link"
                    onClick={() => {
                      if (confirm('Hủy phiên này và bỏ thời gian chưa lưu?')) act('cancel')
                    }}
                  >
                    Hủy phiên
                  </button>
                </>
              )}
            </div>
            <Sounds audio={audio} running={running} />
          </section>
          <section className="paper v-panel mt-5">
            <div className="v-row">
              <h2>Hôm nay</h2>
              <button className="text-link" onClick={() => show('goals')}>
                Đặt mục tiêu
              </button>
            </div>
            <strong className="focus-total">{clock(today)}</strong>
            {goal ? (
              <>
                <div className="v-row">
                  <span>Mục tiêu {clock(goal)}</span>
                  <b>{Math.floor((100 * today) / goal)}%</b>
                </div>
                <Progress value={Math.min(today, goal)} total={goal} label="Mục tiêu ngày" />
              </>
            ) : (
              <p>{config.enabled ? 'Ngày nghỉ' : 'Đã tắt mục tiêu'}</p>
            )}
            <button className="text-link mt-3" onClick={() => show({})}>
              + Thêm thời gian học
            </button>
          </section>
        </div>
        <section className="paper v-panel">
          <h2>7 ngày gần nhất</h2>
          <div className="v-bars">
            {days.map((r) => (
              <div key={r.day} title={clock(r.value)}>
                <small>{clock(r.value).slice(0, -3)}</small>
                <span style={{ height: (100 * r.value) / max }} />
                {r.day.slice(5).split('-').reverse().join('/')}
              </div>
            ))}
          </div>
          <div className="v-row">
            <h2>Theo kỹ năng</h2>
            <select
              aria-label="Khoảng thống kê"
              value={range}
              onChange={(e) => pick(+e.target.value)}
            >
              {[1, 7, 30].map((n) => (
                <option value={n} key={n}>
                  {n === 1 ? 'Hôm nay' : n + ' ngày'}
                </option>
              ))}
            </select>
          </div>
          {Object.entries(report.skills).map(([key, value]) => (
            <div className="v-stat" key={key}>
              <div className="v-row">
                <span>{names[key]}</span>
                {clock(value)}
              </div>
              <Progress value={value} total={report.total || 1} label={names[key]} />
            </div>
          ))}
          <div className="v-row mt-4">
            <strong>Tổng đã lưu</strong>
            {clock(report.total)}
          </div>
          <h2 className="mt-6">Lịch sử phiên</h2>
          {!report.history.length && <p className="mt-3">Chưa có phiên đã lưu trong khoảng này.</p>}
          {report.history.map((r) => (
            <div key={r.id} className="focus-row">
              <div className="v-row">
                <strong>
                  {names[r.module]} · {clock(r.duration ?? r.endedAt - r.startedAt)}
                </strong>
                {(r.parts || r.source) && (
                  <button className="text-link" onClick={() => show(r)}>
                    Sửa
                  </button>
                )}
              </div>
              <small>
                {r.parts
                  ? 'Focus'
                  : r.source
                    ? 'Nhập tay · ' + r.source
                    : r.passive
                      ? 'Nghe thụ động cũ'
                      : 'Tự động cũ'}{' '}
                · {r.startedAt ? date(r.startedAt) : r.day}
                {r.parts && ' – ' + date(r.endedAt)}
              </small>
              {r.note && <p>{r.note}</p>}
            </div>
          ))}
        </section>
      </div>
      {modal === 'goals' ? (
        <Goals config={config} close={close} />
      ) : (
        modal &&
        (modal.id === 'current' ? (
          pending && <Editor row={modal} act={act} close={close} />
        ) : modal.parts ? (
          <Editor row={modal} close={close} />
        ) : (
          <Manual row={modal} close={close} />
        ))
      )}
    </div>
  )
}
