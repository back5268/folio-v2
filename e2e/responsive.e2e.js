import { test, expect } from '@playwright/test'

const sizes = [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 720],
  [768, 1024],
  [390, 844],
  [360, 800],
]
async function layout(p) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0)
  await expect(p.locator('main')).not.toContainText(/undefined|null|Không thể mở/)
}
for (const [width, height] of sizes) {
  test('layout ' + width + '×' + height + ' and all color themes', async ({ page: p }) => {
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.setViewportSize({ width, height })
    await p.goto('./')
    await expect(p.locator('.topic')).toHaveCount(34)
    await expect(p.getByRole('navigation').getByRole('link')).toHaveCount(3)
    const mobile = width < 741
    const nav = await p.locator('nav').boundingBox()
    if (mobile) expect(Math.round(nav.y + nav.height)).toBe(height)
    for (const [name, value] of [
      ['Iris', 'iris'],
      ['Clay', 'clay'],
      ['Mist', 'mist'],
      ['Pine Green', 'pine'],
    ]) {
      const swatch = p.locator('.swatches').getByRole('button', { name })
      if (await swatch.isVisible()) await swatch.click()
      else {
        await p.getByRole('button', { name: 'Cài đặt' }).click()
        await p.getByRole('dialog').getByRole('button', { name }).click()
        await p.keyboard.press('Escape')
      }
      await expect(p.locator('html')).toHaveAttribute('data-theme', value)
      await layout(p)
    }
    await p.locator('.topic h3').first().click()
    await expect(p.locator('.word-list')).toBeVisible()
    await layout(p)
    await p.getByRole('button', { name: 'Ghi chú · a', exact: true }).click()
    await p
      .locator('textarea')
      .fill('Ghi chú rất dài để kiểm tra khả năng xuống dòng khi ôn tập. '.repeat(5))
    await p.getByText('Lưu ghi chú', { exact: true }).click()
    await p.getByRole('button', { name: 'Flashcard', exact: true }).click()
    await expect(p.locator('.flash-face').first()).toBeVisible()
    await p.keyboard.press('Space')
    await expect(p.locator('.grades button')).toHaveCount(4)
    await expect(p.locator('.flash-note')).toBeVisible()
    await layout(p)
    for (const b of await p.locator('.grades button').all()) {
      const box = await b.boundingBox()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)
      expect(box.y + box.height).toBeLessThanOrEqual(mobile ? nav.y : height)
    }
    await p.goto('./#/grammar/A2/folio-vn-a2-16')
    await p.locator('.step-list button').nth(3).click()
    await expect(p.locator('.parts')).toBeVisible()
    await layout(p)
    await p.locator('nav').getByText('Sổ tay').click()
    await expect(p.locator('.word-row')).toBeVisible()
    await layout(p)
    expect(errors).toEqual([])
  })
}

test('due review, time, repeated click, swipe and feedback', async ({ page: p }) => {
  await p.clock.install({ time: new Date('2026-12-01T10:00:00Z') })
  await p.goto('./#/vocabulary/a1-01/flashcards')
  const face = p.locator('.flash-face[aria-hidden=false]')
  await expect(face.locator('h1')).toHaveText('a')
  const box = await face.boundingBox()
  await p.mouse.move(box.x + 220, box.y + 150)
  await p.mouse.down()
  await p.mouse.move(box.x + 80, box.y + 150, { steps: 4 })
  await p.mouse.up()
  await expect(face.locator('h1')).toHaveText('about')
  await p.clock.fastForward(500)
  await p.keyboard.press('Space')
  await expect(p.locator('.grades button').first()).toBeEnabled()
  await p
    .locator('.grades button')
    .first()
    .evaluate((el) => {
      el.click()
      el.click()
    })
  await expect(face.locator('h1')).toHaveText('above')
  await p.locator('nav').getByText('Từ vựng').click()
  await expect(p.locator('.deck-progress')).toContainText('1/1215')
  await p.clock.fastForward(71000)
  await p.getByText('Ôn 1 từ đến hạn').click()
  await expect(face.locator('h1')).toHaveText('about')
  await p.keyboard.press('Space')
  await p.keyboard.press('3')
  await expect(p.locator('.results h1')).toContainText('1/1')
  await p.getByText('Hoàn tác đánh giá').click()
  await expect(face.locator('h1')).toHaveText('about')
})

for (const [width, height] of sizes) {
  test(
    'long phrases, multiple topics, matching and notebook at ' + width + '×' + height,
    async ({ page: p }) => {
      await p.setViewportSize({ width, height })
      await p.goto('./#/vocabulary')
      const click = (name) => p.getByRole('button', { name, exact: true }).click()
      const fit = async (selector) => {
        await layout(p)
        const nodes = p.locator(selector)
        await expect(nodes.first()).toBeVisible()
        expect(
          await nodes.evaluateAll((nodes) =>
            nodes
              .filter(
                (el) =>
                  el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
              )
              .map((el) => el.textContent),
          ),
        ).toEqual([])
      }
      await click('A2')
      await click('Cụm từ (286)')
      await fit('.topic h3, .library-level button, .type-switch button')
      await click('Chọn nhiều chủ đề')
      for (const index of [6, 7]) await p.locator('.topic').nth(index).click()
      await expect(p.locator('.selection-bar')).toContainText('2 chủ đề')
      const bounds = await p.locator('.selection-bar').boundingBox()
      const limit = width < 741 ? (await p.locator('nav').boundingBox()).y : height
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(limit)
      await click('Bắt đầu học')
      await expect(p.locator('dialog')).toContainText('2 chủ đề · 56 cụm từ')
      await fit('.scope-toggle,.size-choices button,.setup-end .btn')
      await p.keyboard.press('Escape')
      await click('Thoát chế độ chọn')
      await p.locator('.topic h3').nth(6).click()
      const long = 'have difficulty doing something'
      await p.getByLabel('Chọn ' + long, { exact: true }).check()
      await click('Flashcard')
      const front = p.locator('.flash-face[aria-hidden=false]')
      await expect(front.locator('h1')).toHaveText(long)
      await expect(front.locator('.kind')).toContainText('Cụm từ')
      await fit('.flash-face[aria-hidden=false] h1')
      await p.keyboard.press('s')
      await expect(front.locator('.save')).toHaveAttribute('aria-pressed', 'true')
      await p.keyboard.press('Space')
      await expect(front.locator('.example-line')).toContainText(
        'I have difficulty remembering words.',
      )
      await fit('.flash-face[aria-hidden=false] h1, .example-line, .grades button')
      const grades = await p.locator('.grades').boundingBox()
      expect(grades.y + grades.height).toBeLessThanOrEqual(limit)
      await p.locator('nav a[href="#/notebook"]').click()
      await p.getByRole('combobox', { name: 'Trình độ' }).selectOption('A2')
      await p.getByRole('combobox', { name: 'Loại nội dung' }).selectOption('phrase')
      await fit('.word-row,.item-info,.tabs button')
      await click('Ghép thẻ')
      await fit('.pairs button')
      await p.locator('.pairs button').first().click()
      await p.locator('.pairs button').filter({ hasText: 'gặp khó khăn khi làm việc gì' }).click()
      await expect(p.locator('.results h1')).toHaveText('Đúng 1/1 câu')
      await p.locator('nav a[href="#/notebook"]').click()
      await click('Trắc nghiệm')
      await fit('.options button,.prompt')
      await p.locator('.options button').filter({ hasText: 'gặp khó khăn khi làm việc gì' }).click()
      await expect(p.locator('.feedback')).toContainText('Chính xác')
    },
  )
}

for (const [width, height] of sizes) {
  test(
    'pattern study, details and comparison tables at ' + width + '×' + height,
    async ({ page: p }) => {
      await p.setViewportSize({ width, height })
      await p.goto('./#/vocabulary')
      await p.getByRole('button', { name: 'Cấu trúc vận dụng (65)' }).click()
      await expect(p.locator('.topic')).toHaveCount(6)
      await layout(p)
      await p.goto('./#/vocabulary/a2-pattern-05/flashcards')
      const face = p.locator('.flash-face[aria-hidden=false]')
      await expect(face.locator('h1')).toContainText('How long')
      await p.keyboard.press('Space')
      await expect(face.locator('.card-formula')).toBeVisible()
      await layout(p)
      await p.getByRole('button', { name: 'Chi tiết', exact: true }).click()
      const modal = p.getByRole('dialog')
      await expect(modal.locator('.usage-example')).toHaveCount(2)
      expect(await modal.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
      await p.keyboard.press('Escape')
      await p.goto('./#/vocabulary/a2-pattern-05/usage')
      await p.getByLabel('Dạng bài vận dụng').selectOption('order')
      await expect(p.locator('.bank')).toBeVisible()
      await layout(p)
      await p.goto('./#/grammar/A2/folio-vn-a2-13')
      await p.locator('.step-list button').nth(1).click()
      await expect(p.locator('.usage-table')).toBeVisible()
      await layout(p)
    },
  )
}
