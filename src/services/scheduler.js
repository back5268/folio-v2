import { DefaultScheduler } from 'ts-fsrs'
const ready = DefaultScheduler({
  version: 'FSRS-6',
  desiredRetention: 0.93,
  enableShortTerm: true,
  allowModelOverride: false,
  learningSteps: ['1m', '10m'],
  relearningSteps: ['10m'],
  enableFuzz: false,
})
export const grades = ['Chưa nhớ', 'Khó', 'Đã nhớ', 'Dễ']
const hydrate = (scheduler, row, id, now) =>
  row
    ? { ...row, dueAt: new Date(row.due), lastReviewAt: new Date(row.last_review) }
    : scheduler.newCard({ cardId: id, now })
function pack(c) {
  return {
    ...c,
    dueAt: +c.dueAt,
    lastReviewAt: c.lastReviewAt === null ? null : +c.lastReviewAt,
    ...(c.reviewTime && { reviewTime: +c.reviewTime }),
  }
}
export function interval(ms) {
  const minutes = Math.max(1, Math.round(ms / 60000))
  if (minutes < 60) return minutes + ' phút'
  if (minutes < 1440)
    return (minutes / 60).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' giờ'
  return (minutes / 1440).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' ngày'
}
export async function preview(row, id, at = Date.now()) {
  const scheduler = await ready
  const now = new Date(at)
  const card = hydrate(scheduler, row, id, now)
  return [...scheduler.preview({ card, now })].map(({ card, grade }) => ({
    grade,
    due: +card.dueAt,
    label: interval(+card.dueAt - at),
  }))
}
export async function scheduleCard(row, id, grade, at = Date.now()) {
  if (!Number.isInteger(grade) || grade < 1 || grade > 4) throw Error('Mức ghi nhớ không hợp lệ.')
  const scheduler = await ready,
    now = new Date(at)
  const { card, revlog } = scheduler.review({ card: hydrate(scheduler, row, id, now), grade, now })
  return {
    card: { ...pack(card), id, due: +card.dueAt, last_review: +card.lastReviewAt },
    log: pack(revlog),
  }
}
