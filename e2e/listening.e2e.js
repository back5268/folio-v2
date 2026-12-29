import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { template } from '../src/services/listening/model.js'
const button = (p, name) => p.getByRole('button', { name, exact: true })
const open = (p, path = '') => p.goto('./#/listening' + path)
const topic = '/a1-hobbies'
const input = (p) => p.getByRole('textbox', { name: 'Nhập nội dung nghe được' })
const errors = new WeakMap()
test.beforeEach(async ({ page: p }) => {
  errors.set(p, [])
  p.on('pageerror', (e) => errors.get(p).push(e.message))
  await p.addInitScript(() => {
    const speech = new EventTarget()
    window.spoken = []
    window.voices = ['Zira', 'David', 'Alex'].map((name) => ({
      name,
      lang: 'en-US',
      voiceURI: name,
    }))
    Object.assign(speech, {
      getVoices: () => window.voices,
      speak: (m) => {
        window.spoken.push({ text: m.text, name: m.voice.name, speed: m.rate })
        window.speechCanceled = false
        window.end = m.onend
        m.onstart?.()
      },
      pause() {},
      resume() {},
      cancel() {
        window.speechCanceled = true
      },
    })
    Object.defineProperty(window, 'speechSynthesis', { value: speech })
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(text) {
          this.text = text
        }
      },
    })
  })
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))
test('library, correction without spoilers, shortcuts, save/reload, summary and targeted review', async ({
  page: p,
}) => {
  await open(p)
  await expect(p.locator('.ear-item')).toHaveCount(30)
  await p.getByLabel('Trình độ').selectOption('A1')
  await expect(p.locator('.ear-item')).toHaveCount(14)
  await p.getByText('Talking About Hobbies', { exact: true }).click()
  await p.getByRole('link', { name: /Dictation/ }).click()
  await expect(p.locator('main')).not.toContainText('What do you')
  await input(p).press('Control+Space')
  await expect(p.getByText('1 lượt nghe')).toBeVisible()
  await input(p).fill('What do you for fun Ben')
  await input(p).press('Enter')
  await expect(input(p)).toHaveValue('What do you for fun Ben')
  await expect(p.locator('.ear-missing')).toHaveCount(1)
  await expect(p.locator('.ear-answer')).toHaveCount(0)
  await p.reload()
  await expect(input(p)).toHaveValue('What do you for fun Ben')
  await expect(p.locator('.ear-feedback')).toContainText('86%')
  await input(p).fill('what do you do for fun ben')
  await input(p).press('Enter')
  await expect(p.locator('.ear-answer')).toHaveText('What do you do for fun, Ben?')
  await expect(p.locator('.ear-feedback')).toContainText('Lần đầu 86% · Hiện tại 100%')
  await input(p).press('Enter')
  await expect(p.getByText('Câu 2 / 12')).toBeVisible()
  await button(p, 'Phát câu').click()
  await button(p, 'Tạm dừng').click()
  await button(p, 'Tiếp tục phát').click()
  await input(p).press('Escape')
  await p.reload()
  await expect(p.getByText('Câu 2 / 12')).toBeVisible()
  await input(p).fill('I like taking photos of walk')
  await input(p).press('Enter')
  await p.locator('.ear-incorrect button').click()
  await expect(p.locator('.ear-gloss')).toContainText('đi bộ')
  await button(p, 'Gợi ý').click()
  await button(p, 'Chữ cái đầu').click()
  await expect(p.getByText('Gợi ý · b…')).toBeVisible()
  await button(p, 'Hiện đáp án').click()
  await expect(p.locator('.ear-answer')).toContainText('birds')
  await button(p, 'Kết quả').click()
  await expect(p.locator('.ear-metrics')).toContainText('Xem đáp án1')
  await button(p, 'Luyện lại câu sai (2)').click()
  await expect(input(p)).toHaveValue('')
  await expect(p.locator('.ear-answer')).toHaveCount(0)
  await button(p, 'Bỏ qua').click()
  await expect(p.getByText('Ôn tập · Câu 2 / 2')).toBeVisible()
})
test('async voice selection and fallback, listen follows distinct speakers and stops after route change', async ({
  page: p,
}) => {
  await open(p, topic + '/listen')
  await p.evaluate(() => {
    window.savedVoices = window.voices
    window.voices = []
  })
  await button(p, 'Cài đặt âm thanh').click()
  await expect(p.getByRole('dialog')).toContainText('Chưa có giọng')
  await p.evaluate(() => {
    window.voices = window.savedVoices
    window.speechSynthesis.dispatchEvent(new Event('voiceschanged'))
  })
  await p.locator('#speaker0').selectOption('Alex')
  await button(p, 'Nghe thử Anna').click()
  await p.locator('input[type=range]').last().press('Home')
  await button(p, 'Xong').click()
  await p.reload()
  await button(p, 'Phát toàn bài').click()
  await p.evaluate(() => window.end())
  await expect(p.getByText('Ben · Câu 2 / 12')).toBeVisible()
  expect(await p.evaluate(() => window.spoken)).toEqual([
    { text: 'What do you do for fun, Ben?', name: 'Alex', speed: 0.8 },
    { text: 'I like taking photos of birds.', name: 'David', speed: 0.8 },
  ])
  await p.getByLabel('Transcript').uncheck()
  await expect(p.locator('main')).not.toContainText('photos')
  // Keep the destination suspended while the old voice delivers a late end event.
  const grammar = Promise.withResolvers()
  await p.route(/\/Grammar(?:-[\w-]+)?\.jsx?(?:\?.*)?$/, async (route) => {
    await grammar.promise
    await route.continue()
  })
  try {
    await p.locator('nav a[href="#/grammar"]').click()
    await expect(p).toHaveURL(/#\/grammar$/)
    const canceled = await p.evaluate(() => {
      const stopped = window.speechCanceled
      window.end()
      return stopped
    })
    expect(canceled).toBe(true)
  } finally {
    grammar.resolve()
  }
  await expect(p.locator('.ref-book')).toBeVisible()
  expect(await p.evaluate(() => window.spoken.length)).toBe(2)
})
test('Independent role-play waits until user continues, shadowing can wait indefinitely', async ({
  page: p,
}) => {
  await open(p, topic + '/role-play')
  await p.getByLabel('Mức luyện tập').selectOption('independent')
  await button(p, 'Phát hội thoại').click()
  await p.evaluate(() => window.end())
  await expect(p.getByText('Your turn')).toBeVisible()
  await expect(p.locator('main')).not.toContainText('photos')
  await button(p, 'Nghe lại câu hỏi').click()
  await p.evaluate(() => window.end())
  await button(p, 'Gợi ý trả lời').click()
  await expect(p.locator('main')).toContainText('photos')
  await button(p, 'Tiếp tục').click()
  expect(await p.evaluate(() => window.spoken.map((m) => m.name))).toEqual(['Zira', 'Zira', 'Zira'])
  await open(p, topic + '/shadowing')
  await p.getByLabel('Thời gian nói lại').selectOption('manual')
  await button(p, 'Phát câu').click()
  await p.evaluate(() => window.end())
  await expect(p.getByText('Đến lượt bạn nói lại')).toBeVisible()
  await button(p, 'Đã nói được').click()
  await button(p, 'Tiếp tục').click()
  await expect(p.getByText('Ben · Câu 2 / 12')).toBeVisible()
  await button(p, 'Câu trước').click()
  await expect(button(p, 'Đã nói được')).toHaveAttribute('aria-pressed', 'true')
})
test('saved playlist survives page navigation and cancels old callbacks', async ({ page: p }) => {
  await open(p)
  await button(p, 'Playlist').click()
  await p.getByRole('checkbox', { name: 'Talking About Hobbies' }).check()
  await p.getByRole('checkbox', { name: 'My Family' }).check()
  await button(p, 'Phát playlist (2)').click()
  await expect(p.locator('.ear-mini')).toContainText('Talking About Hobbies')
  await p.locator('nav a[href="#/notebook"]').click()
  await button(p, 'Bài kế tiếp').click()
  await expect(p.locator('.ear-mini')).toContainText('My Family')
  await button(p, 'Dừng playlist').click()
  await p.evaluate(() => window.end())
  await expect(p.locator('.ear-mini')).toHaveCount(0)
  await open(p)
  await p.reload()
  await button(p, 'Playlist').click()
  await expect(p.getByRole('checkbox', { name: 'My Family' })).toBeChecked()
})
test('paste, preview, import, score, export and copy a duplicate ID', async ({ page: p }) => {
  await open(p)
  await button(p, 'Import').click()
  const json = p.getByLabel('JSON bài nghe')
  await json.fill('{"schemaVersion":3}')
  await button(p, 'Xem trước').click()
  await expect(p.getByRole('alert')).toContainText('schemaVersion')
  await json.fill(JSON.stringify(template))
  await button(p, 'Xem trước').click()
  await button(p, 'Xác nhận lưu').click()
  await expect(p.locator('.ear-item')).toHaveCount(31)
  await p.getByRole('heading', { name: 'Breakfast' }).click()
  await p.getByRole('link', { name: /Dictation/ }).click()
  await input(p).fill('When do you have breakfast')
  await input(p).press('Enter')
  await input(p).press('Control+Enter')
  await input(p).fill('I usually eat at 7')
  await input(p).press('Enter')
  await button(p, 'Xem kết quả').click()
  await expect(p.locator('.ear-metrics')).toContainText('Đúng ngay lần đầu2')
  await p.getByText('Quay lại danh sách').click()
  const download = p.waitForEvent('download')
  await button(p, 'Xuất bài tự tạo').click()
  const file = await download
  expect(JSON.parse(readFileSync(await file.path(), 'utf8')).lessons[0].id).toBe('a1-breakfast')
  await button(p, 'Import').click()
  await json.fill(JSON.stringify(template))
  await button(p, 'Xem trước').click()
  await p.getByLabel(/Trùng ID/).selectOption('copy')
  await button(p, 'Xác nhận lưu').click()
  await expect(p.locator('.ear-item')).toHaveCount(32)
})
function wav() {
  const bytes = Buffer.alloc(32044)
  bytes.write('RIFF')
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(8000, 24)
  bytes.writeUInt32LE(16000, 28)
  bytes.writeUInt16LE(2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(bytes.length - 44, 40)
  return bytes
}
test('multiple files, WAV Blob survives reload, whole-lesson timestamps, failed MP3 falls back', async ({
  page: p,
}) => {
  const lesson = structuredClone(template.lessons[0])
  lesson.audio = 'full.wav'
  Object.assign(lesson.sentences[0], { startTime: 0.3, endTime: 0.6 })
  lesson.sentences[1].audio = 'broken.mp3'
  const json = (id, data) => ({
    name: id + '.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, lessons: data })),
  })
  await open(p)
  await button(p, 'Import').click()
  await p
    .locator('input[type=file]')
    .setInputFiles([
      json('one', [lesson, { ...lesson, id: 'other' }]),
      json('two', [{ ...lesson, id: 'third' }]),
      { name: 'full.wav', mimeType: 'audio/wav', buffer: wav() },
      { name: 'broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('invalid') },
    ])
  await button(p, 'Xem trước').click()
  await button(p, 'Xác nhận lưu').click()
  await expect(p.locator('.ear-item')).toHaveCount(33)
  await open(p, '/a1-breakfast/dictation')
  await p.reload()
  await button(p, 'Phát câu').click()
  await expect(p.getByText('1 lượt nghe')).toBeVisible()
  await expect(button(p, 'Phát câu')).toBeVisible()
  expect(await p.evaluate(() => window.spoken.length)).toBe(0)
  await button(p, 'Câu tiếp theo').click()
  await button(p, 'Phát câu').click()
  await expect.poll(() => p.evaluate(() => window.spoken.length)).toBe(1)
})
for (const width of [1280, 768, 360, 320]) {
  test('Listening is readable at ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 740 })
    for (const path of [
      '',
      topic,
      ...['dictation', 'listen', 'shadowing', 'role-play'].map((m) => topic + '/' + m),
    ]) {
      await open(p, path)
      await expect(
        p.locator(path === '' ? '.ear-library' : path === topic ? '.ear-modes' : '.ear-panel'),
      ).toBeVisible()
      await p.evaluate(() => document.fonts.ready)
      expect(
        await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0)
    }
  })
}
test('a valid MP3 sentence takes priority over the lesson audio', async ({ page: p }) => {
  // Silent MPEG-1 Layer III frames at 128 kbps, 44.1 kHz.
  const frame = Buffer.alloc(417)
  frame.set([0xff, 0xfb, 0x90, 0xc0])
  const lesson = structuredClone(template.lessons[0])
  lesson.audio = 'missing.wav'
  Object.assign(lesson.sentences[0], { audio: 'voice.mp3', startTime: 0, endTime: 1 })
  await open(p)
  await button(p, 'Import').click()
  await p
    .locator('input[type=file]')
    .setInputFiles([
      { name: 'voice.mp3', mimeType: 'audio/mpeg', buffer: Buffer.concat(Array(20).fill(frame)) },
    ])
  await p.getByLabel('JSON bài nghe').fill(JSON.stringify({ schemaVersion: 1, lessons: [lesson] }))
  await button(p, 'Xem trước').click()
  await expect(p.getByRole('alert')).toContainText('missing.wav')
  await button(p, 'Xác nhận lưu').click()
  await expect(p.locator('.ear-item')).toHaveCount(31)
  await open(p, '/a1-breakfast/dictation')
  await button(p, 'Phát câu').click()
  await expect(p.getByText('1 lượt nghe')).toBeVisible()
  await expect(button(p, 'Phát câu')).toBeVisible()
  expect(await p.evaluate(() => window.spoken.length)).toBe(0)
})
test('B1 single-speaker custom lesson, favorite, editing, progress reset and delete', async ({
  page: p,
}) => {
  const lesson = {
    id: 'work',
    title: 'A new project',
    topic: 'Work',
    level: 'B1',
    type: 'sentences',
    sentences: [
      { id: 'one', text: 'Where shall we meet?', translation: 'Chúng ta gặp nhau ở đâu?' },
    ],
  }
  await open(p)
  await button(p, 'Thêm bài').click()
  const edit = async () => {
    await p
      .getByLabel('JSON bài nghe')
      .fill(JSON.stringify({ schemaVersion: 1, lessons: [lesson] }))
    await button(p, 'Xem trước').click()
    await button(p, 'Xác nhận lưu').click()
    await expect(p.getByRole('dialog')).toHaveCount(0)
  }
  await edit()
  await p.getByLabel('Trình độ').selectOption('B1')
  await expect(p.locator('.ear-item')).toHaveCount(1)
  await button(p, 'Yêu thích · A new project').click()
  await expect(button(p, 'Yêu thích · A new project')).toHaveAttribute('aria-pressed', 'true')
  await p.getByText('A new project', { exact: true }).click()
  await expect(p.locator('.ear-modes a')).toHaveCount(3)
  await p.getByRole('link', { name: /Dictation/ }).click()
  await input(p).fill('Where shall we meet?')
  await input(p).press('Enter')
  await expect(p.locator('.ear-answer')).toBeVisible()
  await p.locator('nav a[href="#/listening"]').click()
  await button(p, 'Quản lý · A new project').click()
  await button(p, 'Chỉnh sửa bài').click()
  lesson.title = 'Next project'
  p.on('dialog', (d) => d.accept())
  await edit()
  await expect(p.locator('.ear-item').filter({ hasText: 'Next project' })).toContainText('100%')
  await button(p, 'Quản lý · Next project').click()
  await button(p, 'Đặt lại tiến độ').click()
  await expect(p.locator('.ear-item').filter({ hasText: 'Next project' })).toContainText('Chưa học')
  await button(p, 'Quản lý · Next project').click()
  await button(p, 'Xóa bài').click()
  await expect(p.locator('.ear-item')).toHaveCount(30)
})
test('prompt generator uses current schema and drag/drop previews a book', async ({ page: p }) => {
  await p.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (t) => {
          window.copied = t
        },
      },
    }),
  )
  await open(p)
  await button(p, 'Import').click()
  const dialog = p.getByRole('dialog')
  await button(dialog, 'Copy JSON mẫu').click()
  expect(JSON.parse(await p.evaluate(() => window.copied))).toEqual(template)
  await dialog.getByText('Tạo prompt cho ChatGPT').click()
  await dialog.getByLabel('Chủ đề', { exact: true }).fill('A software launch')
  await dialog.getByLabel('Trình độ').selectOption('B1')
  await dialog.getByLabel('Số câu', { exact: true }).fill('15')
  await button(dialog, 'Copy ChatGPT Prompt').click()
  const prompt = await p.evaluate(() => window.copied)
  expect(prompt).toContain('A software launch')
  expect(prompt).toContain('B1')
  expect(prompt).toContain('15 câu')
  const fields = JSON.parse(prompt.split('\n').at(-1)).properties.lessons.items.properties
  const original = JSON.parse(readFileSync('listening.schema.json', 'utf8')).properties.lessons
    .items.properties
  expect(fields.sentences).toEqual(original.sentences)
  expect(fields.speakingQuestions).toEqual(original.speakingQuestions)
  expect(prompt).not.toContain('comprehensionQuestions')
  const transfer = await p.evaluateHandle((book) => {
    const dt = new DataTransfer()
    dt.items.add(new File([JSON.stringify(book)], 'example.json', { type: 'application/json' }))
    return dt
  }, template)
  await p.locator('.ear-drop').dispatchEvent('drop', { dataTransfer: transfer })
  await button(dialog, 'Xem trước').click()
  await expect(dialog).toContainText('Breakfast')
})
