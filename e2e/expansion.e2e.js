import { expect, test } from '@playwright/test'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const face = (p) => p.locator('.flash-face[aria-hidden=false]')
const heading = (p) => face(p).locator('h1')
const level = (p, name) => button(p.locator('.library-level'), name).click()
const navigate = (p, path) => p.locator('nav a[href="#/' + path + '"]').click()
const dialog = (p) => p.getByRole('dialog')
const open = async (p, path = '') => {
  await p.goto('./#/vocabulary' + path)
  await p.getByRole('navigation').waitFor()
}
async function snapshot(p) {
  return p.evaluate(async () => {
    const read = (req) =>
      new Promise((ok, no) => {
        req.onsuccess = () => ok(req.result)
        req.onerror = () => no(req.error)
      })
    const db = await read(indexedDB.open('folio-v2-db'))
    try {
      const table = (name) => read(db.transaction(name).objectStore(name).getAll())
      const [words, sessions, cards, reviews, entries, settings] = await Promise.all(
        ['words', 'sessions', 'cards', 'reviews', 'entries', 'settings'].map(table),
      )
      const index = Object.fromEntries(words.map((w) => [w.id, w]))
      return {
        sessions,
        cards,
        reviews,
        entries,
        settings,
        items: sessions.map((s) => s.ids.map((id) => index[id])),
      }
    } finally {
      db.close()
    }
  })
}
test('library scopes, A2 words and phrases, accents, topics, saved entries and resume', async ({
  page: p,
}) => {
  await open(p)
  await expect(p.locator('.library-level [aria-pressed=true]')).toHaveText('A1')
  await expect(p.locator('.type-switch button')).toHaveText([
    'Tất cả (1150)',
    'Từ vựng (900)',
    'Cụm từ (250)',
  ])
  await button(p, 'Cụm từ (250)').click()
  await expect(p.locator('.topic')).toHaveCount(12)
  await p.locator('.topic .text-link').first().click()
  await expect(heading(p)).toHaveText('good morning')
  await p.keyboard.press('s')
  await expect(face(p).locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await p.keyboard.press('ArrowRight')
  await expect(heading(p)).toHaveText('good afternoon')
  await navigate(p, 'vocabulary')
  await level(p, 'A2')
  await expect(p.locator('.topic')).toHaveCount(11)
  await expect(p.locator('.resume')).toHaveCount(0)
  await button(p, 'Từ vựng (867)').click()
  await p.locator('.topic .text-link').first().click()
  await expect(heading(p)).toHaveText('according to')
  await navigate(p, 'vocabulary')
  await button(p, 'Cụm từ (286)').click()
  await expect.poll(async () => (await snapshot(p)).settings[0].value.libraryType).toBe('phrase')
  await p.reload()
  await expect(p.locator('.library-level [aria-pressed=true]')).toHaveText('A2')
  await expect(p.locator('.type-switch [aria-pressed=true]')).toHaveText('Cụm từ (286)')
  const search = p.getByRole('searchbox')
  const row = p.locator('.word-row').filter({ hasText: 'take care of' })
  for (const query of ['thien nhien', 'care of', 'cham soc', 'chăm sóc']) {
    await search.fill(query)
    await expect(row).toHaveCount(1)
    await expect(row).toContainText('A2 · Cụm từ · Thiên nhiên và sở thích')
    await expect(row).toContainText('Chưa học')
  }
  await row.locator('.save').click()
  await expect(row.locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await row.locator('.word-info').click()
  await expect(dialog(p)).toContainText('I take care of my plants.')
  await expect(dialog(p)).toContainText('Cụm tự biên soạn')
  await p.locator('textarea').fill('Dễ quên giới từ of.')
  await button(p, 'Lưu ghi chú').click()
  await expect(row).toContainText('Dễ quên giới từ of.')
  expect((await snapshot(p)).cards).toEqual([])
  await navigate(p, 'notebook')
  await expect(p.locator('.word-row')).toHaveCount(2)
  await p.getByRole('combobox', { name: 'Trình độ' }).selectOption('A2')
  await p.getByRole('combobox', { name: 'Loại nội dung' }).selectOption('word')
  await expect(p.locator('.word-row')).toHaveCount(0)
  await p.getByRole('combobox', { name: 'Loại nội dung' }).selectOption('phrase')
  await button(p, 'Có ghi chú').click()
  await p.getByRole('searchbox').fill('gioi tu')
  await expect(row).toContainText('Dễ quên giới từ of.')
  await button(p, 'Luyện viết').click()
  await p.locator('.response').fill('take care')
  await button(p, 'Kiểm tra').click()
  await expect(p.locator('.correction mark').first()).toHaveText('of')
  await button(p, 'Xem kết quả').click()
  await button(p, 'Học lại').click()
  await p.locator('.response').fill('take of care')
  await button(p, 'Kiểm tra').click()
  await expect(p.locator('.correction')).toBeVisible()
  await navigate(p, 'notebook')
  await button(p, 'Hay sai').click()
  await expect(row).toContainText('Cần ôn')
  await button(p, 'Flashcard').click()
  for (let i = 0; i < 2; i++) {
    await expect(heading(p)).toHaveText('take care of')
    await p.keyboard.press('Space')
    await expect(p.locator('.grades')).toBeVisible()
    await p.keyboard.press('1')
    await expect(p.locator('.results')).toBeVisible()
    if (i === 0) await button(p, 'Học lại').click()
  }
  await navigate(p, 'notebook')
  await button(p, 'Hay quên').click()
  await expect(row).toHaveCount(1)
  await row.locator('.save').click()
  await expect(row.locator('.save')).toHaveAttribute('aria-pressed', 'false')
  const data = await snapshot(p)
  expect(data.cards).toHaveLength(1)
  expect(data.reviews).toHaveLength(2)
  expect(data.reviews.filter((r) => r.early)).toHaveLength(1)
  await p.clock.setFixedTime(new Date(data.cards[0].due + 1000))
  await navigate(p, 'vocabulary')
  await expect(p.locator('.deck-progress')).toContainText('1/286')
  await expect(button(p, 'Ôn 1 cụm từ đến hạn')).toBeVisible()
  await level(p, 'A1')
  await expect(p.locator('.deck-progress')).toContainText('0/250')
  await expect(button(p, 'Ôn 1 cụm từ đến hạn')).toHaveCount(0)
  await p.locator('.resume').click()
  await expect(heading(p)).toHaveText('good afternoon')
})

test('whole-phrase speech uses one utterance, selected volume, rate and accent, cancels on advance', async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    window.speechLog = []
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(text) {
          this.text = text
        }
      },
    })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ lang: 'en-GB', localService: true }],
        speak: (msg) => {
          window.speechLog.push([msg.text, msg.volume, msg.rate, msg.voice.lang])
          msg.onstart()
        },
        cancel: () => window.speechLog.push('cancel'),
      },
    })
  })
  await open(p, '/a1-phrase-01/flashcards')
  await button(p, 'Cài đặt').click()
  await p.getByLabel('Giọng đọc').selectOption('uk')
  await p.getByLabel('Tốc độ đọc').selectOption('1.2')
  await p.getByRole('slider', { name: 'Âm lượng phát âm' }).fill('42')
  await p.keyboard.press('Escape')
  await button(p, 'Nghe phát âm · good morning').click()
  await p.keyboard.press('ArrowRight')
  await expect(heading(p)).toHaveText('good afternoon')
  await button(p, 'Nghe phát âm · good afternoon').click()
  await expect
    .poll(() => p.evaluate(() => window.speechLog))
    .toEqual([
      ['good morning', 0.42, 1.2, 'en-GB'],
      'cancel',
      ['good afternoon', 0.42, 1.2, 'en-GB'],
    ])
})

test('all of either level, isolated combined sessions and explicit cross-level selection', async ({
  page: p,
}) => {
  await open(p)
  for (const [name, n, count] of [
    ['A1', 1150, 28],
    ['A2', 1153, 27],
  ]) {
    await level(p, name)
    await expect(p.locator('.combined-notice')).toHaveCount(0)
    await button(p, 'Học tất cả').click()
    await expect(dialog(p)).toContainText(count + ' chủ đề')
    await expect(dialog(p)).toContainText('Tổng cộng ' + n + ' mục')
    await button(dialog(p), 'Tất cả').click()
    await button(dialog(p), 'Bắt đầu học').click()
    await expect(p.locator('.pager')).toContainText('1 / ' + n)
    const { items } = await snapshot(p)
    const group = items.find((rows) => rows[0].level === name)
    expect(group.every((w) => w.level === name)).toBe(true)
    expect(new Set(group.map((w) => w.id)).size).toBe(n)
    await p.keyboard.press('ArrowRight')
    await expect(p.locator('.pager')).toContainText('2 / ' + n)
    await navigate(p, 'vocabulary')
  }
  await level(p, 'A1')
  await p.locator('.combined-notice a').click()
  await expect(p.locator('.pager')).toContainText('2 / 1150')
  await navigate(p, 'vocabulary')
  await button(p, 'Học tất cả').click()
  await dialog(p).getByLabel('Trình độ', { exact: true }).selectOption('all')
  await expect(dialog(p)).toContainText('55 chủ đề · 1767 từ · 536 cụm từ')
  await dialog(p).getByLabel('Loại nội dung', { exact: true }).selectOption('phrase')
  await expect(dialog(p)).toContainText('23 chủ đề · 536 cụm từ')
  await dialog(p).getByLabel('Chế độ học', { exact: true }).selectOption('blank')
  await expect(dialog(p)).toContainText('394 câu ví dụ')
  await dialog(p).getByLabel('Chế độ học', { exact: true }).selectOption('flashcards')
  await dialog(p).getByLabel('Loại nội dung', { exact: true }).selectOption('all')
  await button(dialog(p), '30 mục').click()
  await expect(dialog(p)).toContainText('Lượt này 30 / 2303 mục')
  await button(dialog(p), 'Bắt đầu học').click()
  await expect(p.locator('.pager')).toContainText('1 / 30')
  const { sessions, items } = await snapshot(p)
  expect(sessions).toHaveLength(3)
  const batch = items.find((b) => b.length === 30)
  expect(batch.filter((w) => w.contentType === 'phrase')).toHaveLength(15)
  expect(new Set(batch.map((w) => w.topicId)).size).toBe(30)
  expect(new Set(batch.map((w) => w.level)).size).toBe(2)
  await p.getByLabel('Chế độ học', { exact: true }).selectOption('list')
  await expect(p.locator('.word-row')).toHaveCount(30)
  await p.reload()
  await expect(p.locator('.word-row')).toHaveCount(30)
})

test('phrase exercises, both multiple choice directions, guided learning, test and cloze', async ({
  page: p,
}) => {
  await open(p, '/a1-phrase-01')
  await button(p, 'Trắc nghiệm').click()
  await expect(p.locator('.prompt')).toHaveText('good morning')
  await expect(p.locator('.exercise .ipa')).toHaveText('/ɡʊd ˈmɔːrnɪŋ/')
  await p.locator('.options button').filter({ hasText: 'chào buổi sáng' }).click()
  await expect(p.locator('.feedback')).toContainText('Chính xác')
  await button(p, 'Tiếp theo').click()
  await expect(p.locator('.prompt')).toHaveText('chào buổi chiều')
  await expect(
    p.locator('.options button').filter({ hasText: 'good afternoon' }).locator('.ipa'),
  ).toHaveText('/ɡʊd ˌæftɚˈnuːn/')
  await p.locator('.options button').filter({ hasText: 'good afternoon' }).click()
  await expect(p.locator('.feedback')).toContainText('Chính xác')
  await p.reload()
  await expect(p.locator('.feedback')).toContainText('good afternoon')
  await open(p, '/a1-phrase-01')
  await p.locator('.modes button').filter({ hasText: 'Điền từ' }).click()
  await expect(p.locator('.prompt')).toHaveText('_____, Anna.')
  await expect(p.locator('.exercise .ipa')).toHaveCount(0)
  await p.locator('.response').fill(' GOOD   morning!')
  await button(p, 'Kiểm tra').click()
  await expect(p.locator('.feedback')).toContainText('Chính xác')
  await open(p, '/a1-phrase-01')
  await button(p, 'Học có hướng dẫn').click()
  await expect(p.locator('.tip')).toContainText('Cụm từ')
  await p.locator('.options button').first().click()
  await expect(p.locator('.feedback')).toBeVisible()
  await open(p, '/a1-phrase-01')
  for (const en of ['good morning', 'good afternoon', 'good evening'])
    await p.getByLabel('Chọn ' + en, { exact: true }).check()
  await button(p, 'Kiểm tra').click()
  await p.locator('.options button').filter({ hasText: 'chào buổi sáng' }).click()
  await p.locator('.options button').filter({ hasText: 'good afternoon' }).click()
  await p.locator('.response').fill('good')
  await expect(p.locator('.exercise .ipa')).toHaveCount(0)
  await button(p, 'Nộp bài').click()
  await expect(p.locator('.results h1')).toHaveText('Đúng 2/3 câu')
  await expect(p.locator('.results .ipa')).toHaveCount(3)
  await expect(p.locator('.correction mark').first()).toHaveText('evening')
})

test('a combined cloze round and personal phrase history survive a browser backup and restore', async ({
  page: p,
}) => {
  await open(p)
  await level(p, 'A2')
  await button(p, 'Cụm từ (286)').click()
  await button(p, 'Học tất cả').click()
  await dialog(p).getByLabel('Chế độ học', { exact: true }).selectOption('blank')
  await dialog(p).getByLabel('Thứ tự học', { exact: true }).selectOption('topic')
  await expect(dialog(p)).toContainText('Lượt này 10 / 187 cụm từ')
  await button(dialog(p), 'Bắt đầu học').click()
  await expect(p.locator('.prompt')).toHaveText('Hi, _____')
  await p.locator('.save').click()
  await expect(p.locator('.save')).toHaveAttribute('aria-pressed', 'true')
  await p.locator('.response').fill('How’s it going!')
  await button(p, 'Kiểm tra').click()
  await expect(p.locator('.feedback')).toContainText('Chính xác')
  await button(p, 'Tiếp theo').click()
  await expect(p.locator('.prompt')).toContainText('Hey,')
  await p.getByLabel('Chế độ học', { exact: true }).selectOption('flashcards')
  await expect(heading(p)).toHaveText("how's it going?")
  await p.keyboard.press('Space')
  await button(p, 'Chi tiết').click()
  await p.locator('textarea').fill('Ghi chú cụm từ A2')
  await button(p, 'Lưu ghi chú').click()
  await expect(face(p).locator('.flash-note')).toBeVisible()
  await p.keyboard.press('3')
  await expect(heading(p)).toHaveText('long time no see')
  await button(p, 'Cài đặt').click()
  const download = p.waitForEvent('download')
  await button(p, 'Sao lưu').click()
  const path = await (await download).path()
  await p.keyboard.press('Escape')
  await p.keyboard.press('ArrowRight')
  await expect(p.locator('.pager')).toContainText('3 / 10')
  await button(p, 'Cài đặt').click()
  await p.locator('input[type=file]').setInputFiles(path)
  await button(p, 'Xác nhận thay thế').click()
  await expect(heading(p)).toHaveText('long time no see')
  const { sessions, cards, reviews, entries, settings } = await snapshot(p)
  expect(settings[0].value).toMatchObject({ libraryLevel: 'A2', libraryType: 'phrase' })
  expect(sessions[0].plan.remaining).toHaveLength(177)
  expect(entries[0]).toMatchObject({ saved: true, note: 'Ghi chú cụm từ A2', total: 1 })
  expect(reviews[0].cardId).toBe(entries[0].id)
  expect(cards[0].latest).toBe(reviews[0].id)
  await p.getByLabel('Chế độ học', { exact: true }).selectOption('blank')
  await expect(p.locator('.prompt')).toContainText('Hey,')
})

test('same Vietnamese meaning and length has a disambiguating cue, with strict spelling', async ({
  page: p,
}) => {
  await open(p, '/a1-phrase-09')
  await p.getByLabel('Chọn learn English', { exact: true }).check()
  await button(p, 'Luyện viết').click()
  await expect(p.locator('.exercise')).toContainText('Bắt đầu bằng “l”')
  await p.locator('.response').fill('study English')
  await button(p, 'Kiểm tra').click()
  await expect(p.locator('.correction mark')).toHaveText(['learn', 'study'])
})

test('phrase IPA follows the saved accent, stays on the English side and waits for grading', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 360, height: 800 })
  await open(p, '/a1-phrase-01')
  const row = p.locator('.word-row').first()
  await expect(row.locator('.ipa')).toHaveText('/ɡʊd ˈmɔːrnɪŋ/')
  await row.locator('.word-info').click()
  await expect(dialog(p).locator('.ipa')).toHaveText('/ɡʊd ˈmɔːrnɪŋ/')
  await p.keyboard.press('Escape')
  await button(p, 'Flashcard').click()
  await expect(face(p).locator('.ipa')).toHaveText('/ɡʊd ˈmɔːrnɪŋ/')
  await button(p, 'Cài đặt').click()
  await p.getByLabel('Giọng đọc').selectOption('uk')
  await p.keyboard.press('Escape')
  await expect(face(p).locator('.ipa')).toHaveText('/ɡʊd ˈmɔːnɪŋ/')
  await p.keyboard.press('Space')
  await expect(heading(p)).toHaveText('chào buổi sáng')
  await expect(face(p).locator('.ipa')).toHaveCount(0)
  await open(p, '/a1-phrase-01/writing')
  await p.reload()
  await p.locator('.response').fill('good morning')
  await expect(p.locator('.exercise .ipa')).toHaveCount(0)
  await p.locator('.response').press('Enter')
  await expect(p.locator('.feedback .ipa')).toHaveText('/ɡʊd ˈmɔːnɪŋ/')
  await button(p, 'Tiếp theo').click()
  await expect(p.locator('.exercise .ipa')).toHaveCount(0)
})

test('writing compares lend and borrow, keeps the score and restores feedback on reload', async ({
  page: p,
}) => {
  await open(p, '/a2-15')
  await p.getByRole('searchbox').fill('lend')
  await p.getByLabel('Chọn lend', { exact: true }).check()
  await button(p, 'Luyện viết').click()
  const input = p.locator('.response')
  const feedback = p.locator('.feedback')
  await input.fill('  BoRRoW  ')
  await expect(p.locator('.exercise .ipa')).toHaveCount(0)
  await input.press('Enter')
  await expect(feedback.locator('.ipa')).toHaveText('/lend/')
  await expect(feedback).toContainText('Chưa đúng')
  const lines = feedback.locator('.correction div')
  const comparison = ['Đáp án đúng · lend — cho mượn; cho vay', 'Từ bạn nhập · BoRRoW — mượn; vay']
  await expect(lines).toHaveText(comparison)
  await p.reload()
  await expect(lines).toHaveText(comparison)
  await button(p, 'Xem kết quả').click()
  await expect(p.locator('.results h1')).toHaveText('Đúng 0/1 câu')
  await p.getByText(/Làm lại câu sai/).click()
  await input.fill(' LEND ')
  await button(p, 'Kiểm tra').click()
  await expect(feedback.locator('p')).toHaveText('Chính xác · lend — cho mượn; cho vay')
  await expect(lines).toHaveCount(0)
})

test('mobile writing finds other decks, combines meanings and leaves unknown input alone', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 640 })
  await open(p, '/a1-01/writing')
  const feedback = p.locator('.feedback')
  for (const [answer, meaning] of [
    ['borrow!', null],
    ['book', 'sách; đặt trước; đặt chỗ'],
    ['  TAKE   care OF  ', 'chăm sóc'],
    ['all', 'tất cả; hoàn toàn'],
  ]) {
    await p.locator('.response').fill(answer)
    await button(p, 'Kiểm tra').click()
    await expect(feedback).toContainText('Chưa đúng')
    if (meaning) {
      await expect(feedback.locator('.correction div').last()).toHaveText(
        'Từ bạn nhập · ' + answer.trim().replace(/\s+/g, ' ') + ' — ' + meaning,
      )
    } else {
      await expect(feedback.locator('p')).toHaveText(
        'Chưa đúng · a — một (mạo từ bất định trước âm phụ âm)',
      )
      await expect(feedback.locator('.correction')).toHaveCount(0)
    }
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await button(p, 'Tiếp theo').click()
  }
})
