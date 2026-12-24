import { test, expect } from '@playwright/test'

const btn = (root, name) => root.getByRole('button', { name, exact: true })
const face = (p) => p.locator('.flash-face[aria-hidden=false]')
const open = (p, mode) => p.goto('./#/vocabulary/a2-pattern-01/' + mode)
const mode = (p) => p.getByLabel('Chế độ học', { exact: true })
const activity = (p) => p.getByLabel('Dạng bài vận dụng')
const rows = (p, table) =>
  p.evaluate(async (name) => {
    const read = (request) =>
      new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const db = await read(indexedDB.open('folio-v2-db'))
    try {
      return await read(db.transaction(name).objectStore(name).getAll())
    } finally {
      db.close()
    }
  }, table)

test('pattern filter, formula search, related word, notes and practice from notebook', async ({
  page: p,
}) => {
  await p.goto('./#/vocabulary')
  await btn(p, 'Cấu trúc vận dụng (65)').click()
  await expect(p.locator('.topic')).toHaveCount(6)
  await btn(p.locator('.library-level'), 'A2').click()
  await expect(btn(p, 'Cấu trúc vận dụng (85)')).toHaveAttribute('aria-pressed', 'true')
  await expect(p.locator('.topic')).toHaveCount(6)
  const row = p.locator('.word-row').filter({ hasText: 'prepare to do something' })
  for (const query of ['prepare to', 'chuan bi lam gi', 'prepare+to+verb']) {
    await p.getByRole('searchbox').fill(query)
    await expect(row).toBeVisible()
  }
  await row.locator('.save').click()
  await expect(row.locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await row.locator('.word-info').click()
  const dialog = p.getByRole('dialog')
  await expect(dialog.locator('.usage-example')).toHaveCount(2)
  await expect(dialog).toContainText('Cô ấy đang chuẩn bị rời đi.')
  await dialog.locator('.related').first().click()
  await expect(dialog).toContainText('preparation · danh từ')
  await expect(dialog).toContainText('prepare for leave → prepare to leave')
  await expect(dialog.locator('.related')).toHaveCount(3)
  await btn(p, '← Quay lại mục trước').click()
  await expect(dialog.locator('.usage-rule')).toHaveText('prepare + to + verb')
  await dialog.locator('textarea').fill('Theo sau là hành động')
  await btn(dialog, 'Lưu ghi chú').click()
  await expect(row).toContainText('Theo sau là hành động')
  await p.reload()
  await expect(btn(p, 'Cấu trúc vận dụng (85)')).toHaveAttribute('aria-pressed', 'true')
  await p.locator('nav a[href="#/notebook"]').click()
  await p.getByRole('combobox', { name: 'Loại nội dung', exact: true }).selectOption('pattern')
  await expect(row).toContainText('Theo sau là hành động')
  await btn(p, 'Vận dụng (1)').click()
  await expect(p.locator('.prompt')).toHaveText('She is preparing _____ leave.')
  await p.locator('.options button').filter({ hasText: 'for' }).click()
  await btn(p, 'Kiểm tra đáp án').click()
  await expect(p.locator('.verdict')).toContainText('Đáp án · to')
  await btn(p, 'Xem kết quả').click()
  await expect(p.locator('.results')).toContainText('Đúng 0/1 câu')
  await btn(p, 'Làm lại câu sai (1)').click()
  await expect(p.locator('.prompt')).toHaveText('She is preparing _____ leave.')
})

test('a full rotation includes a persistent translation with learner assessment exactly once', async ({
  page: p,
}) => {
  await open(p, 'usage')
  const check = async () => {
    await btn(p, 'Kiểm tra đáp án').click()
    await expect(p.locator('.application .success').last()).toHaveText('Chính xác')
    await expect(p.locator('.usage-rule')).toBeVisible()
    await btn(p, 'Tiếp theo').click()
  }
  await expect(p.locator('.prompt')).toContainText("I'm preparing _____ an interview.")
  await p.locator('.options button').filter({ hasText: 'for' }).click()
  await check()
  await p.getByLabel('Phần còn thiếu').fill('TO')
  await check()
  await p.getByLabel('Câu đã sửa').fill('Please explain the rule to me.')
  await check()
  for (const word of 'My brother helped me find a job.'.split(' ')) {
    await btn(p.locator('.bank'), word).click()
  }
  await check()
  const translation = 'Could you ask her to give me a call?'
  await p.getByLabel('Bản dịch tiếng Anh').fill(translation)
  await btn(p, 'Đối chiếu').click()
  await expect(p.locator('.verdict')).toContainText('Câu tham khảo · Could you ask her to call me?')
  expect(await rows(p, 'attempts')).toHaveLength(4)
  await p.reload()
  await expect(p.locator('.verdict')).toContainText(translation)
  await btn(p, 'Đúng ý').click()
  await expect(btn(p, 'Tiếp theo')).toBeVisible()
  await p.reload()
  await expect(btn(p, 'Tiếp theo')).toBeVisible()
  await expect(btn(p, 'Đúng ý')).toHaveCount(0)
  const answers = (await rows(p, 'sessions'))[0].answers
  expect(answers.map((a) => a.activity)).toEqual(['choice', 'gap', 'fix', 'order', 'translation'])
  expect(answers.every((a) => a.correct)).toBe(true)
  expect(await rows(p, 'attempts')).toHaveLength(5)
})

test('reverse flashcards hide the answer, audio and formula before revealing, then schedule review', async ({
  page: p,
}) => {
  await open(p, 'flashcards')
  await expect(face(p).locator('h1')).toHaveText('prepare for something')
  await expect(face(p).locator('.card-formula')).toHaveCount(0)
  await btn(p, 'Đảo chiều Anh – Việt').click()
  await expect(face(p).locator('h1')).toHaveText('chuẩn bị cho một sự kiện')
  await expect(face(p).locator('.flash-top button')).toHaveCount(1)
  await expect(face(p).locator('.save')).toHaveAttribute('aria-label', 'Lưu vào Sổ tay')
  await expect(face(p)).not.toContainText('prepare')
  await p.keyboard.press('s')
  await expect(face(p).locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await face(p).locator('.flip-hit').click()
  await expect(face(p).locator('.card-formula')).toHaveText('prepare for + noun')
  await expect(face(p)).toContainText('Tôi đang chuẩn bị cho một buổi phỏng vấn.')
  await p.keyboard.press('3')
  await expect(p.locator('.pager')).toContainText('2 / 10')
  await p.reload()
  await expect(face(p).locator('h1')).toHaveText('chuẩn bị làm gì')
  expect((await rows(p, 'cards'))[0].id).toBe('A2:pattern:prepare-event')
  expect((await rows(p, 'entries'))[0].saved).toBe(true)
})

test('combined study selects multiple groups, keeps a pending translation across modes and reloads', async ({
  page: p,
}) => {
  await p.goto('./#/vocabulary')
  await btn(p, 'Cấu trúc vận dụng (65)').click()
  await btn(p, 'Chọn nhiều chủ đề').click()
  for (const i of [0, 1]) await p.locator('.topic').nth(i).click()
  await btn(p, 'Bắt đầu học').click()
  const modal = p.getByRole('dialog')
  await expect(modal).toContainText('2 chủ đề · 22 cấu trúc')
  await mode(modal).selectOption('usage')
  await btn(modal, 'Bắt đầu học').click()
  await activity(p).selectOption('translation')
  await p.getByLabel('Bản dịch tiếng Anh').fill('My own version.')
  await btn(p, 'Đối chiếu').click()
  await expect(btn(p, 'Đúng ý')).toBeVisible()
  await mode(p).selectOption('flashcards')
  await expect(p.locator('.pager')).toContainText('1 / 10')
  await p.reload()
  await mode(p).selectOption('usage')
  await expect(p.locator('.verdict')).toContainText('My own version.')
  await btn(p, 'Cần luyện thêm').click()
  await btn(p, 'Tiếp theo').click()
  await expect(p.getByLabel('Bản dịch tiếng Anh')).toHaveValue('')
  const [session] = await rows(p, 'sessions')
  expect(session.plan.remaining).toHaveLength(12)
  expect(session.answers[0].correct).toBe(false)
})

test('combined use of all levels only schedules eligible structures', async ({ page: p }) => {
  await p.goto('./#/vocabulary')
  await btn(p, 'Học tất cả').click()
  const modal = p.getByRole('dialog')
  await modal.getByLabel('Trình độ', { exact: true }).selectOption('all')
  await mode(modal).selectOption('usage')
  await expect(modal).toContainText('Chỉ luyện 150 cấu trúc')
  await btn(modal, 'Bắt đầu học').click()
  await expect(p.locator('.application')).toBeVisible()
  const [s] = await rows(p, 'sessions')
  const all = [...s.ids, ...s.plan.remaining]
  expect(new Set(all).size).toBe(150)
  expect(all.filter((id) => id.startsWith('A1:pattern:'))).toHaveLength(65)
  expect(all.filter((id) => id.startsWith('A2:pattern:'))).toHaveLength(85)
})

for (const [level, word, count] of [
  ['A1', 'some', 11],
  ['A2', 'a key', 8],
]) {
  test(
    level + ' lesson 13 saves new checks separately from the original tests',
    async ({ page: p }) => {
      await p.goto('./#/grammar/' + level + '/folio-vn-' + level.toLowerCase() + '-13')
      await p.locator('.step-list button').nth(1).click()
      await expect(p.locator('.usage-table tbody tr')).toHaveCount(8)
      const tip = p.locator('.quick-check')
      await btn(tip, word).click()
      await expect(tip.getByRole('status')).toContainText('Chính xác')
      await p.reload()
      await expect(tip).toContainText('1/' + count + ' câu')
      const [lesson] = await rows(p, 'grammar')
      expect(Object.values(lesson.checks)).toEqual([word])
      expect(lesson.test).toEqual([])
      expect(lesson.practice).toEqual([])
    },
  )
}

test('guided choice, cloze, writing, both quiz directions, matching and test use the same pattern IDs', async ({
  page: p,
}) => {
  await open(p, 'learn')
  await p.locator('.options button').filter({ hasText: 'for' }).click()
  await btn(p, 'Kiểm tra đáp án').click()
  await expect(p.locator('.verdict')).toContainText('For dẫn vào')
  for (const name of ['blank', 'writing']) {
    await open(p, name)
    await expect(p.locator('.prompt')).toHaveText("I'm preparing _____ an interview.")
    await p.locator('.response').fill('for')
    await btn(p, 'Kiểm tra').click()
    await expect(p.locator('.feedback')).toContainText('Chính xác')
    await expect(p.locator('.feedback')).toContainText('For dẫn vào')
  }
  await open(p, 'quiz')
  await expect(p.locator('.prompt')).toHaveText('prepare for something')
  await p.locator('.options button').filter({ hasText: 'chuẩn bị cho một sự kiện' }).click()
  await btn(p, 'Tiếp theo').click()
  await expect(p.locator('.prompt')).toHaveText('chuẩn bị làm gì')
  await p.locator('.options button').filter({ hasText: 'prepare to do something' }).click()
  await expect(p.locator('.feedback')).toContainText('Chính xác')
  await open(p, 'matching')
  const items = await rows(p, 'words')
  const left = p.locator('.pairs > div:first-child button:enabled').first()
  const first = await left.textContent()
  const pair = items.find((w) => w.en === first)
  await left.click()
  await btn(p, pair.meaning).click()
  await expect(p.locator('.exercise [role=status]')).toContainText('Đúng')
  await open(p, 'test')
  await p.locator('.options button').filter({ hasText: 'chuẩn bị cho một sự kiện' }).click()
  await p.locator('.options button').filter({ hasText: 'prepare to do something' }).click()
  await p.locator('.response').fill('to')
  await btn(p, 'Tiếp theo').click()
  await expect(p.locator('.eyebrow').last()).toContainText('4 / 10')
  await p.reload()
  await expect(p.locator('.prompt')).toHaveText('help someone do something')
  const attempts = await rows(p, 'attempts')
  expect(attempts.every((a) => a.correct)).toBe(true)
  expect(
    attempts.filter((a) => a.mode !== 'matching' && a.wordId === 'A2:pattern:prepare-event'),
  ).toHaveLength(5)
  expect(attempts.find((a) => a.mode === 'matching').wordId).toBe(pair.id)
})
