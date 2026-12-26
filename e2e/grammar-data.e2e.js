import { test, expect } from '@playwright/test'
import fs from 'node:fs'

const source = JSON.parse(fs.readFileSync('Folio_Grammar_Reference.json', 'utf8'))
const button = (p, name) => p.getByRole('button', { name, exact: true })
const errors = new WeakMap()
test.beforeEach(({ page }) => {
  errors.set(page, [])
  page.on('pageerror', (e) => errors.get(page).push(e.message))
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))

test('one handbook renders every topic, paragraph, table cell, verb and rule in order', async ({
  page: p,
}) => {
  await p.goto('./#/grammar')
  const book = p.locator('.ref-book')
  await expect(book.locator('.ref-group')).toHaveCount(14)
  await expect(book.locator('[data-topic]')).toHaveCount(36)
  const anchors = await book.locator('[data-topic]').evaluateAll((nodes) => nodes.map((n) => n.id))
  expect(anchors).toEqual(Array.from({ length: 36 }, (_, i) => 'topic-' + (i + 1)))
  const sectionText = (s) => [
    s.title,
    ...s.blocks.flatMap((b) => (typeof b === 'string' ? [b] : [...b.columns, ...b.rows.flat()])),
  ]
  expect(await book.locator('dt,dd').allTextContents()).toEqual(
    source.symbols.flatMap((s) => s.split(' • ').flatMap((t) => t.split(' = '))),
  )
  const content = await book
    .locator('.ref-section h3,.ref-section h2,.ref-section p, th,td,.ref-caption')
    .allTextContents()
  expect(content).toEqual([
    ...source.groups.flatMap((g) => g.sections.flatMap(sectionText)),
    'V1',
    'V2',
    'V3',
    'Nghĩa tiếng Việt',
    ...source.verbs.flatMap((v) => v.rows.flat()),
    source.rules.heading,
    ...source.rules.sections.flatMap(sectionText),
  ])
  await expect(p.locator('main')).not.toContainText(/\bA[12]\b/)
  await expect(
    p.locator(
      'main .tabs, main .step-list, main .lesson-link, main .quick-check, main .grades, main form, main [role=progressbar]',
    ),
  ).toHaveCount(0)
  await expect(book.getByRole('button')).toHaveCount(0)
})

async function checkPosition(p, id) {
  const target = p.locator('#' + id)
  await expect(target).toBeFocused()
  await expect(target).toBeInViewport()
  await expect
    .poll(() =>
      target.evaluate(
        (el) =>
          el.getBoundingClientRect().top >=
          document.querySelector('.ref-tools').getBoundingClientRect().bottom - 1,
      ),
    )
    .toBe(true)
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0)
  expect(p.url()).toContain('#/grammar?to=' + id)
}

test('a deep link stays aligned after a slow first font load', async ({ page: p }) => {
  await p.setViewportSize({ width: 360, height: 800 })
  let release
  const fonts = new Promise((resolve) => {
    release = resolve
  })
  await p.route('**/*.woff2', async (route) => {
    await fonts
    await route.continue()
  })
  await p.goto('./#/grammar?to=topic-36', { waitUntil: 'domcontentloaded' })
  await p.locator('#topic-36').waitFor()
  await p.evaluate(
    () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  )
  release()
  await p.evaluate(() => document.fonts.ready)
  await checkPosition(p, 'topic-36')
})

test('global search opens and highlights matching titles, keywords, formulas and bilingual terms', async ({
  page: p,
}) => {
  await p.goto('./#/grammar')
  const search = p.locator('.ref-search input')
  for (const [query, id] of [
    ['present perfect', 'topic-19'],
    ['hiện tại hoàn thành', 'topic-19'],
    ['HIEN TAI HOAN THANH', 'topic-19'],
    ['have been', 'topic-19-3'],
    ['might be', 'topic-20-1'],
    ['enough', 'topic-23'],
    ['prepare for', 'group-12-section-1-0-5'],
    ['s+have / has+v3', 'topic-19-0'],
    ['tro nen', 'verb-get'],
    ['sau do/does/did', 'group-14-section-1-1'],
  ]) {
    await search.fill(query)
    await p.locator('.ref-results a[href$="to=' + id + '"]').click()
    await checkPosition(p, id)
    const selected = p.locator('#' + id)
    expect(
      await selected.evaluate((el) => {
        const node = el.querySelector('h2,h3,th') ?? el
        return getComputedStyle(node).backgroundColor
      }),
    ).not.toEqual('rgba(0, 0, 0, 0)')
    await expect(p.locator('.ref-results')).toHaveCount(0)
    await expect(p.locator('.ref-group')).toHaveCount(14)
  }
  await search.fill('foobarnothing')
  await expect(p.locator('.ref-results')).toContainText('Không tìm thấy')
  await search.press('Escape')
  await expect(p.locator('.ref-results')).toHaveCount(0)
  await search.fill('past continuous')
  await search.press('Enter')
  await checkPosition(p, 'topic-16')
  await p.reload()
  await checkPosition(p, 'topic-16')
  await p.goBack()
  await checkPosition(p, 'group-14-section-1-1')
})

test('filter irregular verbs by any column and jump to an excluded verb from global search', async ({
  page: p,
}) => {
  await p.goto('./#/grammar?to=group-13')
  await checkPosition(p, 'group-13')
  const input = p.locator('.ref-verbs input')
  const rows = p.locator('.ref-verbs tbody tr')
  for (const query of ['write', 'WROTE', 'written', 'viết', 'viet']) {
    await input.fill(query)
    await expect(rows).toHaveCount(1)
    await expect(rows).toHaveAttribute('id', 'verb-write')
  }
  await input.fill('invalidverb')
  await expect(rows).toHaveCount(0)
  await expect(p.locator('.ref-verbs')).toContainText('Không tìm thấy')
  await p.locator('.ref-tools input').fill('swam')
  await p.locator('.ref-results a').click()
  await checkPosition(p, 'verb-swim')
  await expect(rows).toHaveCount(60)
})

test('scrolling updates the active contents link including individual comparison rows', async ({
  page: p,
}) => {
  await p.goto('./#/grammar')
  const menu = p.locator('.ref-index')
  await button(menu, 'Chủ điểm trong nhóm 4').click()
  for (const id of ['topic-14', 'topic-19', 'group-13', 'group-2']) {
    await p.locator('#' + id).evaluate((node) => node.scrollIntoView())
    await expect(menu.locator('a[aria-current]')).toHaveAttribute('href', '#/grammar?to=' + id)
    await expect(menu.locator('a[aria-current]')).toBeInViewport()
  }
})

for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [1366, 768],
  [1280, 720],
  [768, 1024],
  [390, 844],
  [360, 800],
  [320, 640],
]) {
  test('contents and topic jumps stay on one readable page at ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height })
    await p.goto('./#/grammar')
    await expect(p.locator('.ref-book')).toBeVisible()
    await p.evaluate(() => document.fonts.ready)
    const contents = async () => {
      if (width > 900) return p.locator('.ref-index')
      await button(p, 'Mục lục').click()
      return p.getByRole('dialog')
    }
    await (await contents()).getByRole('link', { name: /11 Câu bị động/ }).click()
    await checkPosition(p, 'group-11')
    const menu = await contents()
    await button(menu, 'Chủ điểm trong nhóm 4').click()
    await menu.getByRole('link', { name: '14. Hiện tại tiếp diễn' }).click()
    await checkPosition(p, 'topic-14')
    await (await contents()).getByRole('link', { name: /13 Động từ bất quy tắc/ }).click()
    await checkPosition(p, 'group-13')
    expect(
      await p.locator('.ref-verbs .ref-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true)
    await p.locator('.ref-tools input').fill('prepare for')
    await expect(p.locator('.ref-results')).toBeInViewport()
    await p.locator('.ref-results a').click()
    await checkPosition(p, 'group-12-section-1-0-5')
  })
}
