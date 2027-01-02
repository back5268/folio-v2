import { test, expect } from '@playwright/test'

const btn = (p, name) => p.getByRole('button', { name, exact: true })
const modal = (p) => p.getByRole('dialog')
const mode = (p) => p.getByLabel('Chế độ học', { exact: true })
const face = (p) => p.locator('.flash-face[aria-hidden=false]')
const errors = new WeakMap()
test.beforeEach(async ({ page: p }) => {
  const issues = []
  errors.set(p, issues)
  p.on('pageerror', (e) => issues.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text())
  })
  await p.goto('./#/vocabulary')
  await expect(p.locator('.topic').first()).toBeVisible()
  await btn(p, 'Từ vựng (900)').click()
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

async function snapshot(p) {
  return p.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('folio-v2-db')
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    try {
      const read = (name) =>
        new Promise((resolve, reject) => {
          const r = db.transaction(name).objectStore(name).getAll()
          r.onsuccess = () => resolve(r.result)
          r.onerror = () => reject(r.error)
        })
      const [sessions, entries, cards, reviews, attempts, words] = await Promise.all(
        ['sessions', 'entries', 'cards', 'reviews', 'attempts', 'words'].map(read),
      )
      return {
        session: sessions.find((s) => s.plan),
        entries,
        cards,
        reviews,
        attempts,
        topics: Object.fromEntries(words.map((w) => [w.id, w.topicId])),
      }
    } finally {
      db.close()
    }
  })
}
async function layout(p) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0)
  if (await modal(p).count())
    expect(await modal(p).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
}
async function choose(p, n) {
  await btn(p, 'Chọn nhiều chủ đề').click()
  for (let i = 0; i < n; i++) await p.locator('.topic').nth(i).click()
  await btn(p, 'Bắt đầu học').click()
  await expect(modal(p)).toBeVisible()
}
async function launch(p, size, exercise = 'flashcards') {
  await btn(modal(p), 'Tùy chỉnh').click()
  await p.getByLabel('Số lượng tùy chỉnh').fill(String(size))
  await mode(modal(p)).selectOption(exercise)
  await btn(modal(p), 'Bắt đầu học').click()
  await expect(p.locator('.combined-heading')).toBeVisible()
  await expect(mode(p)).toHaveValue(exercise)
}

for (const [width, height, theme] of [
  [1366, 768, 'Pine Green'],
  [768, 1024, 'Iris'],
  [390, 844, 'Clay'],
  [360, 800, 'Mist'],
]) {
  test('chọn, bỏ chọn, chọn tất cả và thiết lập · ' + theme, async ({ page: p }) => {
    await p.setViewportSize({ width, height })
    const swatch = btn(p.locator('.swatches'), theme)
    if (await swatch.isVisible()) await swatch.click()
    else {
      await btn(p, 'Cài đặt').click()
      await btn(modal(p), theme).click()
      await p.keyboard.press('Escape')
    }
    await btn(p, 'Chọn nhiều chủ đề').click()
    const picked = p.locator('.topic.selected')
    const bar = p.locator('.selection-bar')
    await expect(bar).toBeHidden()
    await p.locator('.topic').first().click()
    await expect(bar).toContainText('Đã chọn 1 chủ đề')
    await expect(bar).toContainText('135 từ')
    await p.locator('.topic').nth(1).click()
    await expect(bar).toContainText('172 từ')
    await p.locator('.topic').first().click()
    await expect(picked).toHaveCount(1)
    await expect(bar).toContainText('37 từ')
    await btn(p, 'Chọn tất cả').click()
    await expect(picked).toHaveCount(16)
    await expect(bar).toContainText('900 từ')
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const rect = await bar.boundingBox()
    const last = await picked.last().boundingBox()
    expect(last.y + last.height).toBeLessThanOrEqual(rect.y)
    if (width < 741)
      expect(rect.y + rect.height).toBeLessThanOrEqual((await p.locator('nav').boundingBox()).y)
    await layout(p)
    await btn(p, 'Bỏ chọn tất cả').click()
    await expect(bar).toBeHidden()
    await btn(p, 'Dạng danh sách').click()
    await p.locator('.topic').first().click()
    await btn(p, 'Bắt đầu học').click()
    await expect(modal(p)).toContainText('1 chủ đề · 135 từ')
    await p.getByLabel('Phạm vi từ vựng').selectOption('due')
    await expect(modal(p)).toContainText('Chưa có từ phù hợp')
    await expect(btn(modal(p), 'Bắt đầu học')).toBeDisabled()
    await layout(p)
    await p.keyboard.press('Escape')
    await expect(picked).toHaveCount(1)
    await p.keyboard.press('Escape')
    await expect(btn(p, 'Học tất cả')).toBeVisible()
    await btn(p, 'Học tất cả').click()
    await expect(modal(p)).toContainText('16 chủ đề · 900 từ')
    await expect(p.getByLabel('Thứ tự học')).toHaveValue('balanced')
    await btn(modal(p), 'Tất cả').click()
    await p.getByLabel('Thứ tự học').selectOption('shuffle')
    await btn(modal(p), 'Bắt đầu học').click()
    await expect(p.locator('.pager')).toContainText('1 / 900')
    const { session } = await snapshot(p)
    expect(new Set(session.ids).size).toBe(900)
    expect(session.plan.remaining).toHaveLength(0)
    await p.keyboard.press('Space')
    await expect(p.locator('.grades')).toBeVisible()
    await layout(p)
    await btn(p, 'Thiết lập buổi học').click()
    await expect(p.getByLabel('Thứ tự học')).toHaveValue('shuffle')
    await expect(btn(modal(p), 'Tất cả')).toHaveAttribute('aria-pressed', 'true')
    await layout(p)
  })
}

test('chia đều, trộn thẻ, tải lại, trở về thư viện, đồng bộ và hủy buổi', async ({ page: p }) => {
  await choose(p, 3)
  await btn(modal(p), '30 từ').click()
  await btn(modal(p), 'Bắt đầu học').click()
  await expect(p.locator('.pager')).toContainText('1 / 30')
  await expect(face(p).locator('.word-topic')).toBeVisible()
  const { session, topics } = await snapshot(p)
  const ids = session.ids
  expect(session.plan.topicIds).toHaveLength(3)
  for (const topic of session.plan.topicIds)
    expect(ids.filter((id) => topics[id] === topic)).toHaveLength(10)
  expect(ids.every((id, i) => !i || topics[id] !== topics[ids[i - 1]])).toBe(true)
  await btn(p, '3 chủ đề').click()
  await expect(modal(p).locator('input:checked')).toHaveCount(3)
  await p.keyboard.press('Escape')
  await btn(p, 'Trộn thẻ').click()
  await expect(btn(p, 'Trộn thẻ')).toHaveAttribute('aria-pressed', 'true')
  await p.keyboard.press('s')
  await expect(face(p).locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await p.keyboard.press('Space')
  await expect(p.locator('.grades')).toBeVisible()
  await p.keyboard.press('3')
  await expect(p.locator('.pager')).toContainText('2 / 30')
  const after = await snapshot(p)
  expect(after.session.ids).not.toEqual(ids)
  expect(after.cards[0].id).toBe(after.session.ids[0])
  expect(after.entries[0].id).toBe(after.cards[0].id)
  await p.reload()
  await expect(p.locator('.pager')).toContainText('2 / 30')
  expect(await snapshot(p)).toEqual(after)
  await p.locator('nav a[href="#/vocabulary"]').click()
  await expect(p.locator('.deck-progress')).toContainText('Đã học 1/900')
  const topic = topics[after.cards[0].id]
  await expect(
    p.locator('.topic').filter({ has: p.locator('a[href="#/vocabulary/' + topic + '"]') }),
  ).toContainText('Đã học 1')
  await btn(p, 'Bắt đầu buổi học mới').click()
  await expect(btn(modal(p), '30 từ')).toHaveAttribute('aria-pressed', 'true')
  await p.keyboard.press('Escape')
  await p.locator('.combined-notice a').click()
  await expect(p.locator('.pager')).toContainText('2 / 30')
  await btn(p, 'Thẻ trước').click()
  await expect(p.locator('.assessment')).toContainText('Bạn đã chọn')
  await p.locator('nav a[href="#/vocabulary"]').click()
  await btn(p, 'Hủy buổi học đang dở').click()
  await btn(modal(p), 'Hủy buổi học').click()
  await expect(p.locator('.combined-notice')).toHaveCount(0)
  expect(await snapshot(p)).toEqual({ ...after, session: undefined })
  await p.locator('nav a').last().click()
  await expect(p.locator('.word-row')).toHaveCount(1)
})

test('đổi giữa các chế độ giữ từ, câu trả lời, kết quả và vị trí từng chế độ', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await choose(p, 2)
  await launch(p, 5)
  const { session } = await snapshot(p)
  await p.keyboard.press('ArrowRight')
  await expect(p.locator('.pager')).toContainText('2 / 5')
  await btn(p, 'Thiết lập buổi học').click()
  await mode(modal(p)).selectOption('writing')
  await btn(modal(p), 'Đổi chế độ').click()
  const field = p.getByLabel('Từ tiếng Anh', { exact: true })
  await field.fill('sai')
  await btn(p, 'Kiểm tra').click()
  await expect(p.locator('.feedback')).toContainText('Chưa đúng')
  for (const id of ['learn', 'quiz', 'matching', 'test', 'list', 'writing', 'flashcards']) {
    await mode(p).selectOption(id)
    await expect(mode(p)).toHaveValue(id)
    const current = (await snapshot(p)).session
    expect(current.ids).toEqual(session.ids)
    expect(current.plan).toEqual(session.plan)
    expect(current.mode).toBe(id)
    if (id === 'matching') {
      await p.locator('.pairs > div:first-child button').first().click()
      await p.locator('.pairs > div:last-child button').first().click()
      await expect(p.locator('.exercise .eyebrow')).toContainText('Đã ghép 1')
    } else if (id === 'list') {
      await expect(p.locator('.word-row')).toHaveCount(5)
      await p.locator('.word-row .save').first().click()
      await expect(p.locator('.word-row .save').first()).toHaveAttribute('aria-pressed', 'true')
    } else if (id === 'flashcards') {
      await expect(p.locator('.pager')).toContainText('2 / 5')
    } else if (id === 'writing') {
      await p.reload()
      await expect(field).toHaveValue('sai')
      await expect(field).toBeDisabled()
      await expect(p.locator('.feedback')).toContainText('Chưa đúng')
    } else {
      await p.locator('.options button').first().click()
      if (id === 'test') await expect(p.locator('.exercise .eyebrow')).toContainText('Câu 2')
      else await expect(p.locator('.feedback')).toBeVisible()
    }
    await layout(p)
  }
  const state = await snapshot(p)
  expect(state.attempts).toHaveLength(5)
  expect(state.cards).toHaveLength(0)
  expect(state.entries.find((e) => e.id === session.ids[0]).saved).toBe(true)
  expect(state.session.views.matching.answers).toHaveLength(1)
})

test('tổng kết, luyện lại lỗi và học tiếp không lặp từ đã gặp', async ({ page: p }) => {
  await choose(p, 2)
  await p.getByLabel('Thứ tự học').selectOption('topic')
  await launch(p, 2, 'writing')
  const first = (await snapshot(p)).session
  const field = p.getByLabel('Từ tiếng Anh', { exact: true })
  await field.fill('a')
  await btn(p, 'Kiểm tra').click()
  await btn(p, 'Tiếp theo').click()
  await field.fill('abc')
  await btn(p, 'Kiểm tra').click()
  await btn(p, 'Xem kết quả').click()
  await expect(p.locator('.results')).toBeVisible()
  await expect(p.locator('.round-totals b')).toHaveText(['2', '1', '1', '1'])
  await expect(p.locator('.results')).toContainText('Còn 170 từ')
  await btn(p, 'Luyện lại từ sai (1)').click()
  await expect(p.locator('.prompt')).toHaveText('về; khoảng')
  await field.fill('xyz')
  await btn(p, 'Kiểm tra').click()
  await btn(p, 'Xem kết quả').click()
  await expect(p.locator('.results')).toBeVisible()
  await btn(p, 'Ôn lại từ chưa nhớ (1)').click()
  await expect(face(p).locator('h1')).toHaveText('about')
  await p.keyboard.press('Space')
  await expect(p.locator('.grades')).toBeVisible()
  await p.keyboard.press('4')
  await expect(p.locator('.round-totals b')).toHaveText(['1', '1', '0', '0'])
  await btn(p, 'Học lại lượt vừa rồi').click()
  await expect(face(p).locator('h1')).toHaveText('about')
  await btn(p, 'Xem kết quả').click()
  await expect(p.locator('.results')).toBeVisible()
  await p.reload()
  await btn(p, 'Học tiếp nhóm từ mới').click()
  await expect(p.locator('.pager')).toContainText('1 / 2')
  const next = (await snapshot(p)).session
  expect(next.ids).toEqual(first.plan.remaining.slice(0, 2))
  expect(next.plan.remaining).toEqual(first.plan.remaining.slice(2))
  expect(next.ids.some((id) => first.ids.includes(id))).toBe(false)
  await expect(face(p).locator('h1')).toHaveText('above')
})

test('một chủ đề, giới hạn theo bộ lọc, thay đổi cấu hình và kết thúc phạm vi', async ({
  page: p,
}) => {
  await choose(p, 1)
  await p.getByLabel('Thứ tự học').selectOption('topic')
  await launch(p, 1)
  await expect(face(p).locator('h1')).toHaveText('a')
  await p.keyboard.press('s')
  await expect(face(p).locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await p.keyboard.press('Space')
  await expect(p.locator('.grades')).toBeVisible()
  await p.keyboard.press('1')
  await expect(p.locator('.round-totals b')).toHaveText(['1', '0', '1', '0'])
  await btn(p, 'Thay đổi chủ đề').click()
  await modal(p).getByRole('checkbox').nth(1).check()
  const filters = p.getByLabel('Phạm vi từ vựng')
  await expect(filters.locator('option')).toHaveText([
    'Tất cả từ (172)',
    'Chưa học (171)',
    'Đang học (1)',
    'Chưa nhớ (1)',
    'Đến hạn ôn tập (0)',
    'Đã lưu vào Sổ tay (1)',
    'Hay sai (0)',
  ])
  await filters.selectOption('saved')
  await btn(modal(p), '100 từ').click()
  await expect(modal(p)).toContainText('Lượt này 1 / 1 từ')
  await btn(modal(p), 'Bắt đầu học').click()
  await expect(btn(p, '2 chủ đề')).toBeVisible()
  await expect(face(p).locator('h1')).toHaveText('a')
  await p.keyboard.press('Space')
  await expect(p.locator('.grades')).toBeVisible()
  await p.keyboard.press('3')
  await expect(p.locator('.results')).toContainText('Đã hết từ')
  await expect(btn(p, 'Học tiếp nhóm từ mới')).toHaveCount(0)
  const { cards, reviews } = await snapshot(p)
  expect(cards).toHaveLength(1)
  expect(reviews).toHaveLength(2)
  await p.getByRole('link', { name: 'Quay về thư viện' }).click()
  await expect(p.locator('.topic').first()).toContainText('Đã học 1')
  await expect(p.locator('.combined-notice')).toHaveCount(0)
})

test('mở lại buổi đang dở ở tab mới và ôn từ đến hạn của hai chủ đề', async ({
  page: p,
  context,
}) => {
  await choose(p, 2)
  await launch(p, 2)
  await p.keyboard.press('Space')
  await expect(p.locator('.grades')).toBeVisible()
  await p.keyboard.press('1')
  await expect(p.locator('.pager')).toContainText('2 / 2')
  const saved = await snapshot(p)
  const url = p.url().split('#')[0]
  await p.close()
  const reopened = await context.newPage()
  await reopened.goto(url + '#/vocabulary')
  await reopened.locator('.combined-notice a').click()
  await expect(reopened.locator('.pager')).toContainText('2 / 2')
  expect(await snapshot(reopened)).toEqual(saved)
  await reopened.keyboard.press('Space')
  await expect(reopened.locator('.grades')).toBeVisible()
  await reopened.keyboard.press('1')
  await expect(reopened.locator('.round-totals b')).toHaveText(['2', '0', '2', '0'])
  const { cards, topics } = await snapshot(reopened)
  expect(new Set(cards.map((c) => topics[c.id])).size).toBe(2)
  await reopened.clock.setFixedTime(new Date(Math.max(...cards.map((c) => c.due)) + 500))
  await reopened.getByRole('link', { name: 'Quay về thư viện' }).click()
  await btn(reopened, 'Bắt đầu buổi học mới').click()
  await reopened.getByLabel('Phạm vi từ vựng').selectOption('due')
  await expect(modal(reopened)).toContainText('Lượt này 2 / 2 từ')
  await btn(modal(reopened), 'Bắt đầu học').click()
  await expect(reopened.locator('.pager')).toContainText('1 / 2')
  const due = await snapshot(reopened)
  expect(new Set(due.session.ids)).toEqual(new Set(saved.session.ids))
  expect(due.reviews).toHaveLength(2)
  await reopened.close()
})

test('combined writing skips without adding an attempt or grading an unfinished word', async ({
  page: p,
}) => {
  await choose(p, 2)
  await launch(p, 2, 'writing')
  const field = p.locator('.response')
  await field.fill('unfinished')
  await btn(p, 'Cài đặt').click()
  await p.keyboard.press('Control+Enter')
  await p.keyboard.press('Escape')
  await expect(field).toHaveValue('unfinished')
  await field.press('Control+Enter')
  await expect(p.locator('.exercise .eyebrow')).toContainText('Câu 2 / 2')
  await p.reload()
  await expect(p.locator('.exercise .eyebrow')).toContainText('Câu 2 / 2')
  await field.fill('wrong')
  await field.press('Enter')
  await expect(p.locator('.feedback')).toContainText('Chưa đúng')
  await p.keyboard.press('Control+Enter')
  await expect(p.locator('.round-totals b')).toHaveText(['1', '0', '1', '1'])
  const { session, entries, attempts } = await snapshot(p)
  expect(entries).toHaveLength(1)
  expect(attempts).toHaveLength(1)
  expect(attempts[0].wordId).toBe(session.ids[1])
})
