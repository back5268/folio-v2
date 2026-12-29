import { test, expect } from '@playwright/test'
const button = (p, name) => p.getByRole('button', { name, exact: true })
const errors = new WeakMap()
test.beforeEach(async ({ page: p }) => {
  errors.set(p, [])
  p.on('pageerror', (err) => errors.get(p).push(err.message))
  await p.addInitScript(() => {
    window.requests = 0
    window.tracks = []
    window.order = []
    const realPlay = Audio.prototype.play
    Audio.prototype.play = function () {
      window.order.push('recording')
      return realPlay.call(this)
    }
    // Real MediaRecorder and audio decoding in Chromium, with a synthetic stream.
    navigator.mediaDevices.getUserMedia = async () => {
      window.requests++
      if (window.fail) throw new DOMException('Unavailable', window.fail)
      const context = new AudioContext()
      const dest = context.createMediaStreamDestination()
      const osc = context.createOscillator()
      osc.connect(dest)
      osc.start()
      window.tracks.push(...dest.stream.getTracks())
      return dest.stream
    }
    window.SpeechRecognition = class {
      start() {
        window.recognition = this
      }
      stop() {}
      abort() {}
    }
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(text) {
          this.text = text
        }
      },
    })
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ lang: 'en-US', name: 'Test' }],
        speak: (m) => {
          window.order.push(m.text)
          m.onstart()
          window.end = m.onend
        },
        pause() {},
        resume() {},
        cancel() {},
      },
    })
  })
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))
async function record(p) {
  await button(p, 'Bắt đầu thu âm').click()
  await expect(button(p, 'Dừng thu')).toBeVisible()
  await expect(p.getByText(/Đang thu · 0\.[2-9]|Đang thu · [1-9]/)).toBeVisible()
}
test('Focus is explicit, counts hidden time and persists a paused confirmation', async ({
  page: p,
}) => {
  const t = Date.parse('2026-12-28T04:00:00Z')
  const at = (seconds) => p.clock.setFixedTime(t + seconds * 1000)
  await at(0)
  await p.goto('./#/listening/a1-hobbies/dictation')
  await p.locator('textarea').fill('try')
  await at(100)
  const timer = button(p, 'Đồng hồ học tập')
  await expect(timer).toHaveText('Focus')
  await p.goto('./#/')
  const total = p.locator('.focus-total')
  await expect(total).toHaveText('00:00:00')
  await button(p, 'Bắt đầu').click()
  await expect(timer).toContainText('●')
  await p.goto('./#/listening')
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await at(180)
  await expect(timer).toContainText('00:01:20')
  await p.reload()
  await expect(timer).toContainText('00:01:20')
  await timer.click()
  await button(p, 'Tạm dừng').click()
  await expect(timer).toContainText('Ⅱ')
  await at(300)
  await p.reload()
  await p.goto('./#/')
  await expect(p.locator('.v-time')).toHaveText('00:01:20')
  await button(p, 'Tiếp tục').click()
  await expect(timer).toContainText('●')
  await at(340)
  await button(p, 'Lưu phiên').click()
  await expect(p.locator('[name=duration]')).toHaveValue('00:02:00')
  await p.keyboard.press('Escape')
  await expect(button(p, 'Tiếp tục')).toBeVisible()
  await expect(total).toHaveText('00:00:00')
  await button(p, 'Lưu phiên').click()
  await button(p, 'Xác nhận lưu').click()
  await p.locator('[name=module]').selectOption('speaking')
  await p.locator('[name=note]').fill('ChatGPT')
  await button(p, 'Xác nhận lưu').click()
  await expect(total).toHaveText('00:02:00')
  await expect(p.locator('.focus-row')).toContainText('ChatGPT')
  await expect(timer).toHaveText('Focus')
  await button(p, 'Sửa').click()
  await p.locator('[name=duration]').fill('00:01:00')
  await button(p, 'Xác nhận lưu').click()
  await expect(total).toHaveText('00:01:00')
  await button(p, 'Sửa').click()
  p.once('dialog', (d) => d.accept())
  await button(p, 'Xóa phiên').click()
  await expect(total).toHaveText('00:00:00')
  await button(p, '+ Thêm thời gian học').click()
  await button(p, 'Lưu thời gian').click()
  await expect(total).toHaveText('00:30:00')
  await button(p, 'Đặt mục tiêu').click()
  await button(p, 'Lưu mục tiêu').click()
})
test('Focus is shared and Listening interrupts noise without stopping the timer', async ({
  page: p,
  context,
}) => {
  await p.goto('./#/')
  await p.getByLabel('Âm thanh tập trung').check()
  await expect(p.getByLabel('Loại âm thanh')).toBeVisible()
  await button(p, 'Bắt đầu').click()
  await expect(button(p, 'Tạm dừng âm thanh')).toBeVisible()
  const other = await context.newPage()
  await other.goto(p.url())
  await expect(button(other, 'Tạm dừng')).toBeVisible()
  await p.goto('./#/listening/a1-hobbies/quick')
  await button(p, 'Nghe câu hỏi').click()
  await p.goto('./#/')
  await expect(button(p, 'Phát âm thanh')).toBeEnabled()
  await button(other, 'Tạm dừng').click()
  await expect(button(p, 'Tiếp tục')).toBeVisible()
  p.once('dialog', (d) => d.accept())
  await button(p, 'Hủy phiên').click()
  await expect(button(other, 'Bắt đầu')).toBeVisible()
  await other.close()
})
test('Word and Full store separate attempts and restore the selected mode', async ({ page: p }) => {
  await p.goto('./#/listening/a1-introducing-yourself/comprehension')
  await expect(p.locator('.ear-modes')).toBeVisible()
  await p.goto('./#/listening/a1-introducing-yourself/dictation')
  await p.locator('textarea').fill('Hi')
  await button(p, 'Chép từ').click()
  const blanks = p.locator('.v-blanks input')
  await expect(blanks).toHaveCount(1)
  await blanks.fill('not')
  await blanks.press('Enter')
  await expect(blanks).toHaveAttribute('aria-invalid', 'true')
  await expect(p.locator('.ear-answer')).toHaveCount(0)
  await blanks.fill('name')
  await button(p, 'Kiểm tra').click()
  await expect(p.locator('.ear-answer')).toContainText('Hi, my name is Minh.')
  await p.reload()
  await expect(p.locator('.ear-answer')).toBeVisible()
  await button(p, 'Chép cả câu').click()
  await expect(p.locator('textarea')).toHaveValue('Hi')
})
test('independent cursors survive switching listening, shadowing and dictation modes', async ({
  page: p,
}) => {
  const path = './#/listening/a1-hobbies/'
  for (const [mode, n] of [
    ['listen', 2],
    ['shadowing', 3],
    ['dictation?level=full', 2],
    ['dictation?level=word', 4],
  ]) {
    await p.goto(path + mode)
    for (let i = 1; i < n; i++) await button(p, 'Câu tiếp theo').click()
    await expect(p.locator('.ear-study')).toContainText('Câu ' + n + ' /')
    await p.reload()
    await expect(p.locator('.ear-study')).toContainText('Câu ' + n + ' /')
  }
  await p.goto(path + 'dictation?level=full')
  await expect(p.locator('.ear-study')).toContainText('Câu 2 /')
})
test('personal text, sentence selection, two blanks, retry and library', async ({ page: p }) => {
  await p.goto('./#/listening')
  await button(p, 'Đọc đoạn tự nhập').click()
  await p.locator('[name=text]').fill('Hello there. I usually spend an hour learning English.')
  await button(p, 'Luyện ngay').click()
  await p.getByLabel('Phần đọc').selectOption('s2')
  await expect(p.getByLabel('Phần đọc')).toHaveValue('s2')
  await p.reload()
  await expect(p.getByLabel('Phần đọc')).toHaveValue('s2')
  await p.getByRole('link', { name: 'Dictation' }).click()
  await button(p, 'Chép từ').click()
  const blanks = p.locator('.v-blanks input')
  await expect(blanks).toHaveCount(2)
  await blanks.first().fill('spend')
  await blanks.first().press('Tab')
  await expect(blanks.last()).toBeFocused()
  await blanks.last().fill('learn')
  await blanks.last().press('Enter')
  await expect(p.locator('.ear-feedback')).toContainText('50%')
  await blanks.last().fill('learning')
  await blanks.last().press('Enter')
  await expect(p.locator('.ear-answer')).toBeVisible()
  await p.goto('./#/listening')
  await button(p, 'Đọc đoạn tự nhập').click()
  await p.locator('[name=title]').fill('My dialogue')
  await p.locator('[name=text]').fill('Ben: Hello!\nAmy: Hi!')
  await button(p, 'Lưu vào thư viện').click()
  await expect(p.locator('h1')).toHaveText('My dialogue')
  await p.goto('./#/listening')
  await expect(p.locator('.ear-item')).toHaveCount(31)
})
test('permission denied, missing mic, missing recognition and release on route change', async ({
  page: p,
}) => {
  await p.goto('./#/listening/a1-hobbies/shadowing')
  await expect(button(p, 'Bắt đầu thu âm')).toBeVisible()
  expect(await p.evaluate(() => window.requests)).toBe(0)
  for (const [failure, text] of [
    ['NotAllowedError', 'cho phép dùng mic'],
    ['NotFoundError', 'Không tìm thấy microphone'],
  ]) {
    await p.evaluate((x) => (window.fail = x), failure)
    await button(p, 'Bắt đầu thu âm').click()
    await expect(p.locator('.mic')).toContainText(text)
  }
  await p.evaluate(() => {
    window.fail = null
    window.SpeechRecognition = window.webkitSpeechRecognition = undefined
  })
  await record(p)
  await expect(p.locator('.mic')).toContainText('chưa hỗ trợ nhận diện')
  await p.locator('nav a[href="#/listening"]').click()
  await expect
    .poll(() => p.evaluate(() => window.tracks.every((t) => t.readyState === 'ended')))
    .toBe(true)
})
test('silence and network errors preserve recordings, correct WebM export, compare, saved history and deletion', async ({
  page: p,
}) => {
  await p.goto('./#/listening/a1-introducing-yourself/shadowing')
  await record(p)
  await p.evaluate(() => {
    const e = { results: [{ isFinal: true, 0: { transcript: 'My name is Jane.' } }] }
    window.recognition.onresult(e)
    window.recognition.onresult(e)
    window.recognition.onend()
  })
  await expect(p.locator('.mic p')).toHaveText('My name is Jane.')
  await expect(p.getByText(/Đang thu · [1-9]/)).toBeVisible()
  await p.evaluate(() => window.recognition.onerror({ error: 'network' }))
  await button(p, 'Dừng thu').click()
  await expect(p.locator('.mic')).toContainText('My name is Jane.')
  await expect(p.locator('.mic')).not.toContainText('Độ khớp')
  await button(p, 'Compare').click()
  await expect.poll(() => p.evaluate(() => window.order)).toEqual(['Hi, my name is Minh.'])
  await p.evaluate(() => window.end())
  await expect
    .poll(() => p.evaluate(() => window.order))
    .toEqual(['Hi, my name is Minh.', 'recording'])
  const wait = p.waitForEvent('download')
  await button(p, 'Tải âm thanh').click()
  expect((await wait).suggestedFilename()).toMatch(/\.webm$/)
  await button(p, 'Lưu bản thu').click()
  await expect(p.getByText('Đã lưu bản thu.')).toBeVisible()
  await button(p, 'Thu lại').click()
  await expect(p.getByText(/Đang thu · 0\.[2-9]|Đang thu · [1-9]/)).toBeVisible()
  await expect(button(p, 'Dừng thu')).toBeVisible()
  await p.evaluate(() =>
    window.recognition.onresult({
      results: [{ isFinal: true, 0: { transcript: 'Hi my name is Minh' } }],
    }),
  )
  await button(p, 'Dừng thu').click()
  await expect(p.locator('.mic')).toContainText('Độ khớp văn bản · 100%')
  await p.goto('./#/speaking/history')
  await p.reload()
  await expect(p.locator('article')).toHaveCount(2)
  await p.getByLabel('Có bản thu đã lưu').check()
  await expect(p.locator('article')).toHaveCount(1)
  await p.locator('article > label input').check()
  p.once('dialog', (d) => d.accept())
  await button(p, 'Xóa âm thanh đã chọn').click()
  await expect(p.locator('article')).toHaveCount(0)
})
test('Q&A restores shuffled question 2, keeps references closed and leaves free answers ungraded', async ({
  page: p,
}) => {
  await p.goto('./#/speaking')
  await expect(p.locator('.ear-library')).toBeVisible()
  await p.goto('./#/listening/a1-hobbies/quick')
  await button(p, 'Trộn câu').click()
  await button(p, 'Câu tiếp theo').click()
  await expect(p.locator('.practice-room')).toContainText('Câu 2 / 5')
  const q = p.locator('.practice-room details').first().locator('p').first()
  await expect(q).toBeHidden()
  const question = await q.textContent()
  await p.reload()
  await expect(p.locator('.practice-room')).toContainText('Câu 2 / 5')
  await button(p, 'Nghe câu hỏi').click()
  await p.evaluate(() => window.end())
  await expect(p.getByText('Đến lượt bạn')).toBeVisible()
  await p.getByText('Câu hỏi và nghĩa tiếng Việt').click()
  await expect(q).toHaveText(question)
  await record(p)
  await p.evaluate(() =>
    window.recognition.onresult({
      results: [{ isFinal: true, 0: { transcript: 'A different answer' } }],
    }),
  )
  await button(p, 'Dừng thu').click()
  await expect(p.locator('.mic')).toContainText('A different answer')
  await expect(p.locator('.mic')).not.toContainText('Độ khớp')
  await p.getByLabel('Tự đánh giá').selectOption({ label: 'Cần gợi ý' })
  await button(p, 'Cài đặt').click()
  await p.getByText('Microphone và bản thu').click()
  await p.getByLabel('Ngôn ngữ nhận diện').selectOption('en-GB')
  await p.getByLabel('Tự lưu âm thanh').selectOption('last')
  await expect(button(p, 'Kiểm tra microphone')).toBeVisible()
})
for (const width of [320, 390, 768, 1024, 1440])
  test('V3 responsive ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 850 })
    for (const [path, selector] of [
      ['', '.dashboard'],
      ['speaking', '.ear-library'],
      ['listening/a1-hobbies/quick', '.practice-room'],
      ['listening/a1-hobbies/dictation', '.ear-switch'],
    ]) {
      await p.goto('./#/' + path)
      await expect(p.locator(selector).first()).toBeVisible()
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(1)
    }
  })
test('role play replay orders model and actual recording, simultaneous shadowing stays ungraded', async ({
  page: p,
}) => {
  await p.goto('./#/listening')
  await button(p, 'Import').click()
  await p.getByLabel('JSON bài nghe').fill(
    JSON.stringify({
      schemaVersion: 1,
      lessons: [
        {
          id: 'test-dialogue',
          topic: 'Greetings',
          level: 'A1',
          type: 'dialogue',
          title: 'Short greeting',
          speakers: [
            { id: 'a', name: 'A' },
            { id: 'b', name: 'B' },
          ],
          sentences: [
            { id: 'a1', speakerId: 'a', text: 'How are you?' },
            { id: 'b1', speakerId: 'b', text: 'Fine, thanks.' },
          ],
        },
      ],
    }),
  )
  await button(p, 'Xem trước').click()
  await button(p, 'Xác nhận lưu').click()
  await expect(p.getByText('Short greeting', { exact: true })).toBeVisible()
  await p.goto('./#/listening/test-dialogue/role-play')
  await button(p, 'Phát hội thoại').click()
  await p.evaluate(() => window.end())
  await expect(p.getByText('Lượt 2 / 2')).toBeVisible()
  await p.reload()
  await expect(p.getByText('Lượt 2 / 2')).toBeVisible()
  await record(p)
  await expect(button(p, 'Tiếp tục')).toBeDisabled()
  await button(p, 'Dừng thu').click()
  await button(p, 'Tiếp tục').click()
  await button(p, 'Replay Conversation').click()
  await expect.poll(() => p.evaluate(() => window.order)).toEqual(['How are you?'])
  await p.evaluate(() => window.end())
  await expect.poll(() => p.evaluate(() => window.order.at(-1))).toBe('recording')
  await p.goto('./#/listening/test-dialogue/shadowing')
  await p.getByLabel('Cách luyện nói').selectOption('shadow')
  await record(p)
  await p.evaluate(() =>
    window.recognition.onresult({ results: [{ isFinal: true, 0: { transcript: 'How are you' } }] }),
  )
  await button(p, 'Dừng thu').click()
  await expect(button(p, 'Nghe bản thu')).toBeVisible()
  await expect(p.locator('.mic')).not.toContainText('Độ khớp')
})
