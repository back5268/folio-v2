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

for (const level of ['A1', 'A2']) {
  test(
    level + ' shows every reference cell and the appendix without opening lessons',
    async ({ page: p }) => {
      await p.goto('./#/grammar/' + level)
      const groups = source.parts
        .filter((part) => [level, 'appendix'].includes(part.level))
        .flatMap((part) => part.groups)
      const topics = groups.flatMap((g) => g.topics)
      const book = p.locator('.ref-book')
      await expect(book.locator('.ref-group')).toHaveCount(groups.length)
      await expect(book.locator('.ref-topic')).toHaveCount(topics.length)
      const actual = await book.locator('.ref-topic').evaluateAll((nodes) =>
        nodes.map((node) => {
          const text = (selector) => node.querySelector(selector)?.textContent
          return {
            title: text(':scope > h3, :scope > th'),
            formula: text('.ref-formula'),
            usage: text('.ref-use'),
            example: text('.ref-example i'),
          }
        }),
      )
      expect(actual).toEqual(topics)
      await expect(book.locator('.ref-closing')).toHaveText(source.closing)
      await expect(book.locator('.ref-table')).toHaveCount(3)
      await expect(book.locator('.ref-compare').first()).toBeVisible()
      await expect(
        p.locator(
          'main .step-list, main .lesson-link, main .quick-check, main .grades, main form, main [role=progressbar]',
        ),
      ).toHaveCount(0)
      await expect(book.getByRole('button')).toHaveCount(0)
      await button(p, 'Ký hiệu').click()
      const dialog = p.getByRole('dialog')
      await expect(dialog.locator('dt')).toHaveCount(12)
      await expect(dialog).toContainText('quá khứ phân từ')
      await expect(dialog).toContainText(source.intro)
      await expect(dialog).toContainText(source.scope)
      await p.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await p.reload()
      await expect(book.locator('.ref-topic')).toHaveCount(topics.length)
    },
  )
}

test('switch levels, find unaccented titles, notes, examples, formulas and no matches', async ({
  page: p,
}) => {
  await p.goto('./#/grammar')
  await expect(p.locator('#group-1')).toBeVisible()
  const search = p.getByRole('searchbox')
  for (const [query, id] of [
    ['dai tu nhan xung', '1-2'],
    ['S + am/is/are+V-ing', '4-3'],
    ['furniture', '2-4'],
    ['I talk to her', '1-2'],
    ['MAO TU VA LUONG TU', '2-8'],
  ]) {
    await search.fill(query)
    await expect(p.locator('#topic-' + id)).toBeVisible()
  }
  await search.fill('foobarnothing')
  await expect(p.locator('.ref-group')).toHaveCount(0)
  await expect(p.locator('.ref-results')).toContainText('Không tìm thấy')
  await button(p, 'Xóa tìm kiếm').click()
  await expect(p.locator('.ref-group')).toHaveCount(8)
  await p.getByRole('link', { name: 'A2', exact: true }).click()
  await expect(p.locator('.ref-group')).toHaveCount(10)
  await expect(p.locator('#group-1')).toHaveCount(0)
  await search.fill('have / has + V3')
  await expect(p.locator('#topic-8-1')).toBeVisible()
  await search.fill("didn't")
  await expect(p.locator('#topic-6-2')).toBeVisible()
  await search.fill('verb+v-ing')
  await expect(p.locator('.ref-topic')).toHaveCount(1)
  await expect(p.locator('.ref-topic h3')).toHaveText('Verb + V-ing')
  await p.getByRole('link', { name: 'A1', exact: true }).click()
  await expect(search).toHaveValue('')
  await expect(p.locator('#group-1')).toBeVisible()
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
    await p.goto('./#/grammar/A2')
    await expect(p.locator('.ref-book')).toBeVisible()
    await p.evaluate(() => document.fonts.ready)
    const url = p.url()
    const contents = async () => {
      if (width > 900) return p.locator('.ref-index')
      await button(p, 'Mục lục').click()
      return p.getByRole('dialog')
    }
    const check = async (id) => {
      const target = p.locator(id)
      await expect(target).toBeInViewport()
      await expect
        .poll(async () =>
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
      expect(p.url()).toBe(url)
    }
    await button(await contents(), '11 Cấu trúc động từ và cách kết hợp từ').click()
    await check('#group-11')
    const menu = await contents()
    await button(menu, 'Chủ điểm trong nhóm 8').click()
    await button(menu, 'For / since').click()
    await check('#topic-8-3')
    await button(await contents(), '14 Một số động từ bất quy tắc cần nhớ').click()
    await check('#group-14')
    await p.getByRole('searchbox').fill('since')
    await expect(p.locator('.ref-results')).toBeInViewport()
    await expect(p.locator('#topic-8-3')).toBeInViewport()
    await button(p, 'Xóa tìm kiếm').click()
    await expect(p.locator('#group-6')).toBeInViewport()
  })
}
