import { test, expect } from '@playwright/test'
import fs from 'node:fs'

const source = JSON.parse(fs.readFileSync('Folio_Grammar_Reference.json', 'utf8'))
const button = (p, name) => p.getByRole('button', { name, exact: true })
let sequence = 0
const groups = source.groups.map((g) => ({
  ...g,
  sections: g.sections.map((s) => ({ ...s, number: ++sequence, title: sequence + '. ' + s.title })),
}))
const topics = groups.flatMap((g) => g.sections)
const titleFor = (id) => topics.find((s) => s.id === id).title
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
  await expect(book.locator('.ref-group > h2')).toHaveText([
    ...groups.map((g) => g.title),
    source.verbs.title,
    source.rules.title,
  ])
  await expect(book.locator('[data-topic] > h3')).toHaveText(topics.map((s) => s.title))
  await expect(book.locator('[data-topic] .ref-english')).toHaveText(topics.map((s) => s.english))
  const anchors = await book.locator('[data-topic]').evaluateAll((nodes) => nodes.map((n) => n.id))
  expect(anchors).toEqual(topics.map((s) => s.id))
  expect(await book.locator('dt,dd').allTextContents()).toEqual(
    Object.entries(source.symbols).flat(),
  )
  const content = await book
    .locator('.ref-block h4,.ref-block p, th,td,.ref-caption')
    .allTextContents()
  const sectionText = (s) =>
    s.blocks.flatMap((b) => [
      ...(b.label ? [b.label] : []),
      ...(b.text ? [b.text] : [...b.columns, ...b.rows.flatMap((r) => r.cells)]),
    ])
  expect(content).toEqual([
    ...topics.flatMap(sectionText),
    ...source.verbs.columns,
    ...source.verbs.rows.flat(),
    source.rules.caption,
    ...source.rules.sections.flatMap(sectionText),
  ])
  const styles = await book.locator('[data-topic] > h3').evaluateAll((nodes) =>
    nodes.map((n) => {
      const { fontSize, fontWeight, fontFamily } = getComputedStyle(n)
      return [fontSize, fontWeight, fontFamily]
    }),
  )
  expect(new Set(styles.map((s) => s.join())).size).toBe(1)
  expect(styles[0][0]).toBe('20px')
  expect(styles[0][2]).toContain('Inter')
  await expect(book.locator('h2').first()).toHaveCSS('font-size', '24px')
  await expect(book.locator('[data-topic] h2')).toHaveCount(0)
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
    ['đại từ bất định', 'topic-indefinite-pronouns'],
    ['dai tu bat dinh', 'topic-indefinite-pronouns'],
    ['indefinite pronouns', 'topic-indefinite-pronouns'],
    ['something new', 'something-new'],
    ['have got', 'topic-have-got'],
    ['present perfect', 'topic-19'],
    ['hiện tại hoàn thành', 'topic-19'],
    ['HIEN TAI HOAN THANH', 'topic-19'],
    ['have been', 'topic-19-3'],
    ['might be', 'topic-20-1'],
    ['enough', 'topic-23'],
    ['prepare for', 'topic-30-0-1'],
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
    await expect(p.locator('.ref-group')).toHaveCount(groups.length + 2)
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

test('all contents links, search results and headings agree and navigate independently', async ({
  page: p,
}) => {
  await p.goto('./#/grammar')
  const index = p.locator('.ref-index')
  const search = p.locator('.ref-search input')
  const sections = topics
  await expect(index.locator('.ref-link > :first-child')).toHaveText([
    ...source.groups.map((g) => g.title),
    'Động từ bất quy tắc',
    'Quy tắc cần ghi nhớ',
  ])
  await expect(index.locator('a[href*="to=topic-"]')).toHaveText(sections.map((s) => s.title))
  const first = button(index, source.groups[0].title)
  await first.click()
  await expect(first).toHaveAttribute('aria-expanded', 'false')
  for (const group of groups) {
    const toggle = button(index, group.title)
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    for (const { number, id, title } of group.sections) {
      const link = index.getByRole('link', { name: title, exact: true })
      await expect(link).toHaveAttribute('href', '#/grammar?to=' + id)
      await link.click()
      await checkPosition(p, id)
      await expect(
        p.locator('#' + id).getByRole('heading', { name: title, exact: true }),
      ).toBeInViewport()
      await expect(link).toHaveAttribute('aria-current', 'location')
      await search.fill(String(number))
      const hit = p.locator('.ref-results a')
      await expect(hit).toHaveText(title)
      await expect(hit).toHaveAttribute('href', '#/grammar?to=' + id)
      await search.press('Escape')
    }
  }
})

test('former shared-table bookmarks still show the same example', async ({ page: p }) => {
  await p.goto('./#/grammar?to=group-12-section-1-0-5')
  const example = p.locator('#topic-30-0-1')
  await expect(example).toBeFocused()
  await expect(example).toContainText('prepare for an interview')
  await expect(p.locator('.ref-index a[aria-current]')).toHaveText(titleFor('topic-30'))
})

test('scrolling opens the current group and highlights the topic', async ({ page: p }) => {
  await p.goto('./#/grammar')
  const menu = p.locator('.ref-index')
  for (const id of ['topic-14', 'topic-19', 'topic-30', 'group-13', 'topic-6']) {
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
    expect(
      await p
        .locator('.ref-scroll')
        .evaluateAll((nodes) =>
          nodes.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.id),
        ),
    ).toEqual([])
    expect(
      await p
        .locator('.ref-section h3')
        .evaluateAll((nodes) => new Set(nodes.map((n) => getComputedStyle(n).fontSize)).size),
    ).toBe(1)
    const contents = async () => {
      if (width > 900) return p.locator('.ref-index')
      await button(p, 'Mục lục').click()
      return p.getByRole('dialog')
    }
    const first = await contents()
    await button(first, groups.find((g) => g.id === 'group-11').title).click()
    await first.getByRole('link', { name: titleFor('topic-28') }).click()
    await checkPosition(p, 'topic-28')
    const menu = await contents()
    await expect(menu.getByRole('link', { name: titleFor('topic-28') })).toHaveAttribute(
      'aria-current',
      'location',
    )
    await button(menu, 'Các thì trong tiếng Anh').click()
    await menu.getByRole('link', { name: titleFor('topic-14') }).click()
    await checkPosition(p, 'topic-14')
    await (await contents()).getByRole('link', { name: 'Động từ bất quy tắc' }).click()
    await checkPosition(p, 'group-13')
    expect(
      await p.locator('.ref-verbs .ref-scroll').evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true)
    await p.locator('.ref-tools input').fill('prepare for')
    await expect(p.locator('.ref-results')).toBeInViewport()
    await p.locator('.ref-results a').click()
    await checkPosition(p, 'topic-30-0-1')
  })
}

for (const width of [1280, 768, 360]) {
  test('sticky header, Focus and Settings above Grammar at ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 780 })
    await p.goto('./#/')
    await button(p, 'Bắt đầu').click()
    const bar = p.locator('header.header')
    const clock = button(p, 'Đồng hồ học tập')
    await expect(clock).toContainText('●')
    const height = (await bar.boundingBox()).height
    await p.goto('./#/grammar?to=topic-30')
    await checkPosition(p, 'topic-30')
    await p.evaluate(() => window.scrollBy(0, 430))
    const check = async () => {
      const box = await bar.boundingBox()
      expect(box.y).toBe(0)
      expect(box.height).toBe(height)
      expect((await p.locator('.ref-tools').boundingBox()).y).toBeGreaterThanOrEqual(height - 1)
      expect(await p.evaluate(() => window.scrollY)).toBeGreaterThan(400)
      if (width <= 740) {
        const nav = await bar.locator('nav').boundingBox()
        expect(nav.y + nav.height).toBeCloseTo(780, 0)
      }
    }
    await check()
    await clock.click()
    await button(p, 'Tạm dừng').click()
    await expect(clock).toContainText('Ⅱ')
    await button(p, 'Tiếp tục').click()
    await expect(clock).toContainText('●')
    await p.keyboard.press('Escape')
    await button(p, 'Cài đặt').click()
    await expect(p.getByRole('dialog')).toBeVisible()
    await check()
    await p.keyboard.press('Escape')
    await check()
    await p.locator('.ref-tools input').fill('prepare for')
    await p.locator('.ref-results a').first().click()
    await expect(p.locator('.ref-results')).not.toBeVisible()
    await check()
  })
}
