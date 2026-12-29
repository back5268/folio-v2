import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Dialog, Progress } from '../../components/UI'
import { db } from '../../database/db'
import { listeningDB as store } from '../../database/listening'
import { onFailure } from '../../stores/useFolio'
import { useToday, Pause } from './Clock'
import { configureClock } from './tracking'
import { clock, dayOf, shift, start, totals, names } from './time'

function Goals({ close, config: c }) {
  return (
    <Dialog title="Mục tiêu và đồng hồ" onClose={close}>
      {['enabled', 'include', 'manual'].map((key, i) => (
        <label className="setting" key={key}>
          {
            ['Bật mục tiêu', 'Tính thời gian nghe thụ động không trùng', 'Cộng thời gian nhập tay'][
              i
            ]
          }
          <input
            type="checkbox"
            checked={c[key]}
            onChange={(e) => configureClock({ [key]: e.target.checked })}
          />
        </label>
      ))}
      <label className="setting">
        Tạm dừng sau
        <select value={c.idle} onChange={(e) => configureClock({ idle: +e.target.value })}>
          {[1, 2, 3, 5, 10].map((v) => (
            <option key={v} value={v}>
              {v} phút
            </option>
          ))}
        </select>
      </label>
      <p>Mục tiêu theo phút · 0 là ngày nghỉ</p>
      {[1, 2, 3, 4, 5, 6, 0].map((i) => (
        <label className="setting" key={i}>
          {i ? 'Thứ ' + (i + 1) : 'Chủ nhật'}
          <input
            type="number"
            min={0}
            max={1440}
            value={c.goals[i] || ''}
            placeholder="Nghỉ"
            onChange={(e) =>
              configureClock({
                goals: c.goals.map((v, j) =>
                  i === j ? Math.min(1440, Math.max(0, Math.round(+e.target.value))) : v,
                ),
              })
            }
          />
        </label>
      ))}
      <button className="btn mt-3" onClick={close}>
        Xong
      </button>
    </Dialog>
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
            {Object.entries(names).map(([key, n]) => (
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
const pct = (rows) =>
  rows.length
    ? Math.round((rows.reduce((a, r) => a + Number(r.correct), 0) * 100) / rows.length) + '%'
    : ''
const unique = (a) => new Set(a.filter(Boolean)).size
function metrics(data) {
  const { attempts, reviews, events, speech, rows } = data
  const words = [...reviews.map((r) => r.cardId), ...attempts.map((r) => r.wordId)]
  const dict = events.filter((r) => r.type === 'dictation')
  const first = dict.filter((r) => r.first)
  const latestSpeech = new Map(speech.map((r) => [r.item, r]))
  const count = unique(
    rows
      .filter((r) => r.module === 'listening' && !r.passive && r.lessonId !== 'review')
      .map((r) => r.lessonId),
  )
  return {
    vocabulary:
      words.length &&
      [
        words.length + ' lượt ôn',
        unique(words) + ' từ khác nhau',
        attempts.length + ' lượt trả lời',
        pct(attempts),
      ]
        .filter(Boolean)
        .join(' · '),
    grammar:
      unique(events.filter((e) => e.type === 'grammar').map((r) => r.topic)) + ' chủ điểm đã mở',
    listening:
      count +
      ' bài · ' +
      unique(dict.map((e) => e.lessonId + ':' + e.sentenceId)) +
      ' câu · ' +
      dict.length +
      ' lượt chép' +
      (first.length
        ? ' · Lần đầu ' + Math.round(first.reduce((s, r) => s + r.accuracy, 0) / first.length) + '%'
        : ''),
    speaking:
      speech.length +
      ' lượt · ' +
      unique(speech.map((r) => r.item)) +
      ' mục · ' +
      [...latestSpeech.values()].filter((r) => r.review).length +
      ' cần ôn · Thu ' +
      clock(speech.reduce((n, r) => n + r.duration, 0)),
  }
}
async function read(from, to) {
  const range = (t) => t.where('day').between(from, to, true, true).toArray()
  const at = (t) =>
    t
      .where('at')
      .between(start(from), start(to) + 86400000, true, false)
      .toArray()
  return {
    rows: await range(store.study),
    manual: await range(store.manual),
    events: await range(store.events),
    speech: await at(store.speaking),
    reviews: await at(db.reviews),
    attempts: await at(db.attempts),
  }
}
function History({ day, config, edit }) {
  const [range, pick] = useState('7'),
    [month, m] = useState(day.slice(0, 7)),
    [a, A] = useState(day),
    [b, B] = useState(day)
  const from =
    range === 'custom' ? a : range === 'month' ? month + '-01' : shift(day, 1 - Number(range))
  const to =
    range === 'custom'
      ? b
      : range === 'month' && month
        ? dayOf(Date.UTC(+month.slice(0, 4), +month.slice(5), 0))
        : day
  const valid = !!from && !!to && from <= to && from <= day && Number.isFinite(start(from))
  const data = useLiveQuery(async () => (valid ? read(from, to) : null), [from, to, valid])
  const [detail, select] = useState(null)
  const full = data && totals(data.rows, data.manual, config)
  const days = [...new Set([...(data?.rows ?? []), ...(data?.manual ?? [])].map((r) => r.day))]
    .sort()
    .map((day) => ({
      day,
      ...totals(
        data.rows.filter((r) => r.day === day),
        data.manual.filter((r) => r.day === day),
        config,
      ),
    }))
  const max = Math.max(1, ...days.map((d) => d.total))
  const info = data && metrics(data)
  const activeDays = days.filter((d) => d.total > 0)
  let streak = 0
  for (
    let i = activeDays.length - 1;
    i >= 0 && activeDays[i].day === shift(to > day ? day : to, -streak);
    i--
  )
    streak++
  return (
    <section className="paper v-panel">
      <div className="v-row">
        <h2>Lịch sử học</h2>
        <select
          aria-label="Khoảng thống kê"
          value={range}
          onChange={(e) => {
            pick(e.target.value)
            select(null)
          }}
        >
          {Object.entries({
            1: 'Hôm nay',
            7: '7 ngày',
            30: '30 ngày',
            month: 'Theo tháng',
            custom: 'Tùy chọn',
          }).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      </div>
      {range === 'month' && (
        <input
          aria-label="Tháng"
          type="month"
          max={day.slice(0, 7)}
          value={month}
          onChange={(e) => m(e.target.value)}
        />
      )}
      {range === 'custom' && (
        <div className="v-row">
          <input
            type="date"
            aria-label="Từ ngày"
            value={a}
            max={b}
            onChange={(e) => A(e.target.value)}
          />
          <input
            type="date"
            value={b}
            aria-label="Đến ngày"
            min={a}
            max={day}
            onChange={(e) => B(e.target.value)}
          />
        </div>
      )}
      <div className="v-row">
        <label>
          <input
            type="checkbox"
            checked={config.manual}
            onChange={(e) => configureClock({ manual: e.target.checked })}
          />{' '}
          Gồm thời gian nhập tay
        </label>
        <button className="text-link" onClick={() => edit({})}>
          + Thêm thời gian học
        </button>
      </div>
      {full && (
        <>
          <p>
            Folio {clock(full.active)} · Nhập tay {clock(full.manual)} · Nghe thụ động{' '}
            {clock(full.passive)}
          </p>
          {days.length ? (
            <>
              <h3 className="mt-4">
                Tổng {clock(full.total)} · {activeDays.length} ngày học
              </h3>
              <p>
                Trung bình{' '}
                {clock(full.total / (1 + (start(to > day ? day : to) - start(from)) / 86400000))}
                /ngày · {streak} ngày liên tiếp đến cuối kỳ
              </p>
              <div className="v-bars">
                {days.map((d) => (
                  <button
                    key={d.day}
                    onClick={() => select(d.day)}
                    aria-pressed={detail === d.day}
                    title={d.day + ' · ' + clock(d.total)}
                  >
                    <small>{clock(d.total).slice(0, 5)}</small>
                    <span style={{ height: Math.max(2, (100 * d.total) / max) + 'px' }} />
                    {d.day.slice(5).split('-').reverse().join('/')}
                  </button>
                ))}
              </div>
              {detail && (
                <div>
                  <strong>{detail}</strong>
                  {data.rows
                    .filter((r) => r.day === detail)
                    .map((r) => (
                      <p key={r.id}>
                        {new Date(r.startedAt).toLocaleTimeString('vi-VN', {
                          timeZone: 'Asia/Ho_Chi_Minh',
                        })}{' '}
                        · {r.passive ? 'Thụ động' : names[r.module]} · {r.activity} ·{' '}
                        {clock(r.endedAt - r.startedAt)}
                      </p>
                    ))}
                </div>
              )}
              {data.manual.map((r) => (
                <div key={r.id} className="v-row">
                  <p>
                    {r.day} · {names[r.module]} · {r.source} · {clock(r.duration)} {r.note}
                  </p>
                  <button className="text-link" onClick={() => edit(r)}>
                    Sửa
                  </button>
                </div>
              ))}
            </>
          ) : (
            <p className="my-4">Chưa ghi nhận thời gian học trong khoảng này.</p>
          )}
          <h3 className="mt-4">Theo kỹ năng</h3>
          {Object.keys(names)
            .filter((k) => k !== 'writing' || full.skills[k])
            .map((k) => (
              <div className="v-stat" key={k}>
                <div className="v-row">
                  <strong>{names[k]}</strong>
                  {clock(full.skills[k] ?? 0)}
                </div>
                <Progress label={names[k]} value={full.skills[k] ?? 0} total={full.total || 1} />
                <small>
                  {info[k] || ''}
                  {k === 'listening' && ' · Dictation ' + clock(full.activities.dictation ?? 0)}
                </small>
              </div>
            ))}
        </>
      )}
    </section>
  )
}
function Continue() {
  const links = useLiveQuery(async () => {
    const result = new Map()
    const recent = await store.study.orderBy('startedAt').reverse().toArray()
    for (const r of recent) {
      if (
        r.passive ||
        !r.route ||
        result.has(r.module) ||
        r.lessonId === 'review' ||
        r.route.includes('@set')
      )
        continue
      if (
        r.module === 'listening' &&
        (await store.progress.get(r.lessonId))?.summary &&
        r.activity === 'dictation'
      )
        continue
      result.set(r.module, r.route)
    }
    const vocab = await db.sessions
      .orderBy('updated')
      .reverse()
      .filter((r) => !r.done)
      .first()
    if (vocab) result.set('vocabulary', '/vocabulary/' + vocab.id)
    const g = await store.settings.get('lastGrammar')
    if (g) result.set('grammar', '/grammar?to=' + g.topic)
    const unfinished = [...(await store.progress.toArray()), ...(await store.partial.toArray())]
      .filter((r) => !r.summary && r.startedAt && !r.lessonId.startsWith('review:'))
      .sort((a, b) => b.startedAt - a.startedAt)[0]
    if (
      unfinished &&
      (!result.has('listening') || result.get('listening').includes('/dictation'))
    ) {
      const [id, level] = unfinished.lessonId.split(':')
      result.set('listening', '/listening/' + id + '/dictation' + (level ? '?level=' + level : ''))
    }
    const speaking = await store.settings.get('lastSpeaking')
    if (speaking) result.set('speaking', speaking.route)
    return [...result]
  }, [])
  return links?.length ? (
    <section className="v-links">
      <h2>Tiếp tục học</h2>
      {links.map(([key, path]) => (
        <Link className="btn secondary" key={key} to={path}>
          {names[key]} →
        </Link>
      ))}
    </section>
  ) : null
}
export default function Dashboard() {
  const { day, config, today, running } = useToday()
  const [modal, set] = useState(null)
  const goal = config.enabled ? config.goals[new Date(day).getUTCDay()] * 60000 : 0
  const close = () => set(null)
  return (
    <div className="dashboard">
      <div className="page-heading">
        <h1>Trang chủ</h1>
        <p>
          {new Date(start(day)).toLocaleDateString('vi-VN', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'Asia/Ho_Chi_Minh',
          })}
        </p>
      </div>
      <div className="v-grid">
        <div>
          <section className="surface v-panel">
            <div className="v-row">
              <h2>Học chủ động hôm nay</h2>
              <small>{running ? 'Đang học' : 'Tạm dừng'}</small>
            </div>
            <div className="v-time">{clock(today.active)}</div>
            {goal ? (
              <>
                <div className="v-row">
                  <span>Mục tiêu {clock(goal)}</span>
                  <b>{Math.floor((today.total / goal) * 100)}%</b>
                </div>
                <Progress value={Math.min(goal, today.total)} total={goal} label="Mục tiêu ngày" />
                <p>
                  {today.total >= goal ? 'Đã đạt mục tiêu' : 'Còn ' + clock(goal - today.total)}
                </p>
              </>
            ) : (
              <p>{config.enabled ? 'Ngày nghỉ' : 'Đã tắt mục tiêu'}</p>
            )}
            <p>
              Tổng {clock(today.total)} · Nhập tay {clock(today.manual)}
            </p>
            <div className="v-row">
              <button className="text-link" onClick={() => set('goals')}>
                Đặt mục tiêu
              </button>
              <Pause />
            </div>
          </section>
          <Continue />
        </div>
        <History day={day} config={config} edit={set} />
      </div>
      {modal === 'goals' ? (
        <Goals close={close} config={config} />
      ) : (
        modal && <Manual row={modal} close={close} />
      )}
    </div>
  )
}
