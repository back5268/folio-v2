import { test, expect } from '@playwright/test'

const routes = [
  ['vocabulary', '.topic'],
  ['vocabulary/a1-01', '.word-list'],
  ['vocabulary/a2-01', '.word-list'],
  ['vocabulary/a1-phrase-01/flashcards', '.flash-face[aria-hidden=false] .phrase'],
  ['vocabulary/a2-phrase-07/quiz', '.exercise .options'],
  ['vocabulary/a1-pattern-05/flashcards', '.flash-face[aria-hidden=false] .phrase'],
  ['vocabulary/a2-pattern-01/usage', '.application .options'],
  ['vocabulary/a1-01/flashcards', '.flash-face[aria-hidden=false]'],
  ...['learn', 'quiz', 'writing', 'matching', 'test'].map((mode) => [
    'vocabulary/a1-01/' + mode,
    '.exercise',
  ]),
  ['grammar', '.lesson-link'],
  ['grammar/A1', '.lesson-link'],
  ['grammar/A2', '.lesson-link'],
  ['grammar/A1/folio-vn-a1-01', '.lesson'],
  ['grammar/A2/folio-vn-a2-16', '.lesson'],
  ['notebook', '.tabs'],
]

const issues = new WeakMap()
test.beforeEach(({ page, baseURL }) => {
  const errors = []
  issues.set(page, errors)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('response', (response) => {
    if (response.status() >= 400 || !response.url().startsWith(baseURL))
      errors.push([response.status(), response.url()])
  })
})
test.afterEach(({ page }) => expect(issues.get(page)).toEqual([]))

for (const [path, selector] of routes) {
  test('Pages · ' + path, async ({ page, baseURL }) => {
    const url = baseURL + '#/' + path
    const check = async () => {
      await expect(page).toHaveURL(url)
      await expect(page.locator(selector).first()).toBeVisible()
    }
    expect((await page.goto(url)).status()).toBe(200)
    await check()
    const links = await page
      .locator('a[href]')
      .evaluateAll((nodes) => nodes.map((node) => node.href))
    expect(links.filter((link) => !link.startsWith(baseURL + '#/'))).toEqual([])
    expect((await page.reload()).status()).toBe(200)
    await check()
    const next = path === 'notebook' ? 'vocabulary' : 'notebook'
    await page.locator('nav a[href="#/' + next + '"]').click()
    await expect(page).toHaveURL(baseURL + '#/' + next)
    await page.goBack()
    await check()
    await page.goForward()
    await expect(page).toHaveURL(baseURL + '#/' + next)
    await expect(page.locator(next === 'vocabulary' ? '.topic' : '.tabs').first()).toBeVisible()
  })
}

test('Pages · landing page, fonts, artwork and favicon', async ({ page, baseURL }) => {
  expect((await page.goto(baseURL)).status()).toBe(200)
  await expect(page).toHaveURL(baseURL + '#/vocabulary')
  await expect(page.locator('.topic')).toHaveCount(34)
  const icon = await page.locator('link[rel=icon]').evaluate((node) => node.href)
  expect(icon).toBe(baseURL + 'folio.svg')
  expect((await page.request.get(icon)).headers()['content-type']).toContain('image/svg+xml')
  const images = page.locator('.topic img')
  await expect(images).toHaveCount(34)
  await images.evaluateAll((nodes) =>
    Promise.all(
      nodes.map((img) => {
        img.loading = 'eager'
        return img.decode()
      }),
    ),
  )
  await page.evaluate(async () => {
    const background = getComputedStyle(document.querySelector('.scenery')).backgroundImage
    const image = new Image()
    image.src = background.slice(5, -2)
    await image.decode()
    for (const family of ['Inter Variable', 'Lora Variable']) {
      const fonts = await document.fonts.load('16px "' + family + '"', 'Từ vựng')
      if (!fonts.length) throw Error(family)
    }
  })
  for (const path of ['grammar', 'notebook', 'vocabulary']) {
    await page.locator('nav a[href="#/' + path + '"]').click()
    await expect(page).toHaveURL(baseURL + '#/' + path)
    await expect(page.locator('nav [aria-current=page]')).toHaveAttribute('href', '#/' + path)
  }
})

test('Pages · content, notes and FSRS survive a fresh page load', async ({ page, baseURL }) => {
  await page.goto(baseURL + '#/vocabulary/a1-01/flashcards')
  const face = page.locator('.flash-face[aria-hidden=false]')
  await expect(face.locator('h1')).toHaveText('a')
  await page.keyboard.press('s')
  await expect(face.locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Space')
  await page.getByRole('button', { name: 'Chi tiết' }).click()
  await page.locator('textarea').fill('Kiểm tra sau cập nhật')
  await page.getByRole('button', { name: 'Lưu ghi chú' }).click()
  await expect(face.locator('.flash-note')).toBeVisible()
  await page.keyboard.press('3')
  await expect(face.locator('h1')).toHaveText('about')

  const snapshot = () =>
    page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const open = indexedDB.open('folio-v2-db')
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      try {
        const read = (name) =>
          new Promise((resolve, reject) => {
            const req = db.transaction(name).objectStore(name).getAll()
            req.onsuccess = () => resolve(req.result)
            req.onerror = () => reject(req.error)
          })
        const [words, topics, lessons, meta, entries, cards, reviews] = await Promise.all(
          ['words', 'topics', 'lessons', 'meta', 'entries', 'cards', 'reviews'].map(read),
        )
        return {
          words: words.filter((w) => w.level === 'A1').length,
          a2: words.filter((w) => w.level === 'A2').length,
          topicsA2: topics.filter((t) => t.level === 'A2').length,
          topics: topics.filter((t) => t.level === 'A1').length,
          levels: ['A1', 'A2'].map((level) => lessons.filter((l) => l.level === level).length),
          questions: lessons.flatMap((l) => [...l.questions, ...l.final]).length,
          meta,
          entries,
          cards,
          reviews,
        }
      } finally {
        db.close()
      }
    })
  const before = await snapshot()
  expect(before).toMatchObject({
    words: 1215,
    a2: 1238,
    topicsA2: 33,
    topics: 34,
    levels: [16, 16],
    questions: 224,
    entries: [{ saved: true, note: 'Kiểm tra sau cập nhật' }],
  })
  expect(before.cards).toHaveLength(1)
  expect(before.reviews).toHaveLength(1)
  expect(before.cards[0].due).toBeGreaterThan(before.cards[0].last_review)
  await page.reload()
  await expect(face.locator('h1')).toHaveText('about')
  expect(await snapshot()).toEqual(before)
})
