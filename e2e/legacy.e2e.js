import { test, expect } from '@playwright/test'
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const note = 'Ghi chú cũ vẫn dùng được'
const structure = 'A2:pattern:prepare-event'
const lesson = 'folio-vn-a1-13'

async function oldSettings(p) {
  await p.goto('./#/vocabulary')
  await expect(p.locator('.topic')).toHaveCount(28)
  await p.evaluate(
    async ({ structure, lesson, note }) => {
      const get = (request) =>
        new Promise((ok, no) => {
          request.onsuccess = () => ok(request.result)
          request.onerror = () => no(request.error)
        })
      const db = await get(indexedDB.open('folio-v2-db'))
      const tx = db.transaction(['settings', 'entries', 'grammar', 'words', 'topics'], 'readwrite')
      const prefs = await get(tx.objectStore('settings').get('preferences'))
      prefs.value = {
        ...prefs.value,
        libraryLevel: 'A2',
        libraryType: 'pattern',
        speechVolume: 42,
        theme: 'clay',
        combined: { mode: 'usage', order: 'balanced', filter: 'all', size: 10 },
      }
      tx.objectStore('settings').put(prefs)
      tx.objectStore('grammar').put({
        id: lesson,
        step: 1,
        seen: [0, 1],
        practice: [],
        test: [],
        history: [],
        wrong: [],
        completed: false,
        checks: { 'a1-13-offer': 'some' },
      })
      tx.objectStore('entries').put({ id: lesson, note })
      tx.objectStore('entries').put({ id: structure, saved: true, note: 'Dùng for trước danh từ' })
      tx.objectStore('entries').put({
        id: 'A1:advice',
        saved: true,
        note: 'Danh từ không đếm được',
      })
      tx.objectStore('words').put({
        id: structure,
        contentType: 'pattern',
        topicId: 'a2-pattern-01',
      })
      tx.objectStore('topics').put({ id: 'a2-pattern-01', level: 'A2', contentType: 'pattern' })
      await new Promise((ok, no) => {
        tx.oncomplete = ok
        tx.onabort = () => no(tx.error)
      })
      db.close()
    },
    { structure, lesson, note },
  )
  await p.reload()
}
test('retired filters and URLs never start a new deck or hide the existing vocabulary', async ({
  page: p,
}) => {
  await oldSettings(p)
  await expect(p.locator('.type-switch button')).toHaveText([
    'Tất cả (1153)',
    'Từ vựng (867)',
    'Cụm từ (286)',
  ])
  await expect(p.locator('.topic')).toHaveCount(27)
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'clay')
  await btn(p, 'Học tất cả').click()
  const modal = p.getByRole('dialog')
  await expect(modal.getByLabel('Chế độ học', { exact: true })).toHaveValue('flashcards')
  await expect(modal.locator('option[value="usage"], option[value="pattern"]')).toHaveCount(0)
  await p.keyboard.press('Escape')
  await btn(p, 'Cài đặt').click()
  await expect(p.getByRole('slider', { name: 'Âm lượng phát âm' })).toHaveValue('42')
  await p.keyboard.press('Escape')
  for (const path of ['a2-pattern-01/flashcards', 'a1-pattern-01/usage', 'a2-pattern-01']) {
    await p.goto('./#/vocabulary/' + path)
    await expect(p.locator('main .empty')).toBeVisible()
    await expect(p.locator('.flash-face,.exercise,.modes')).toHaveCount(0)
  }
  await p.goto('./#/grammar')
  await expect(p.locator('#topic-19')).toBeVisible()
  await expect(p.locator('.ref-verbs')).toBeVisible()
  await expect(p.locator('main')).not.toContainText('Cấu trúc vận dụng')
})

test('archived notes stay editable in the notebook and are outside vocabulary practice', async ({
  page: p,
}) => {
  await oldSettings(p)
  await p.locator('nav a[href="#/notebook"]').click()
  await expect(p.locator('.word-row')).toHaveCount(1)
  await expect(p.locator('.word-row')).toContainText('advice')
  await expect(p.locator('.lesson-note')).toHaveCount(2)
  await expect(p.locator('option[value="pattern"]')).toHaveCount(0)
  await btn(p, 'Có ghi chú').click()
  await p.getByRole('searchbox').fill('ghi chu cu')
  const item = p.locator('.lesson-note')
  await expect(item).toHaveText(/Ghi chú cũ vẫn dùng được/)
  await item.click()
  await p.locator('textarea').fill('Vẫn còn ghi chú sau nâng cấp')
  await btn(p, 'Lưu ghi chú').click()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await p.reload()
  await expect(p.locator('main')).toContainText('Vẫn còn ghi chú sau nâng cấp')
  await expect(p.locator('main')).toContainText('Dùng for trước danh từ')
  await btn(p, 'Flashcard').click()
  await expect(p.locator('.flash-face[aria-hidden=false] h1')).toHaveText('advice')
  await expect(p.locator('.pager')).toContainText('1 / 1')
})
