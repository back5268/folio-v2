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
test('active time, idle, visibility, reload, pause, goals and manual editing', async ({
  page: p,
}) => {
  await p.clock.install()
  await p.goto('./')
  await expect(p.locator('.v-time')).toHaveText('00:00:00')
  await p.clock.runFor(12000)
  await expect(p.locator('.v-time')).toHaveText('00:00:00')
  await button(p, '+ Thêm thời gian học').click()
  await button(p, 'Lưu thời gian').click()
  await expect(p.locator('.v-panel').first()).toContainText('00:30:00')
  await button(p, 'Sửa').click()
  await p.locator('[name=duration]').fill('45')
  await button(p, 'Lưu thời gian').click()
  await expect(p.locator('.v-panel').first()).toContainText('00:45:00')
  await button(p, 'Đặt mục tiêu').click()
  await p.getByLabel('Tạm dừng sau').selectOption('1')
  await button(p, 'Xong').click()
  await p.goto('./#/listening/a1-hobbies/dictation')
  await p.locator('textarea').fill('try')
  const timer = button(p, 'Đồng hồ học tập')
  await expect(timer).toContainText('●')
  await p.clock.runFor(65000)
  await expect(timer).toHaveText('00:01:00')
  await p.locator('textarea').fill('Hi')
  await p.clock.runFor(12000)
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.clock.runFor(20000)
  await expect(timer).toHaveText(/00:01:1[23]/)
  await p.reload()
  await expect(timer).toHaveText(/00:01:1[23]/)
  await timer.click()
  await button(p, 'Tạm dừng tính giờ').click()
  await expect(button(p, 'Tiếp tục tính giờ')).toBeVisible()
  await expect
    .poll(() =>
      p.evaluate(
        () =>
          new Promise((resolve) => {
            const d = indexedDB.open('folio-listening')
            d.onsuccess = () => {
              const q = d.result.transaction('settings').objectStore('settings').get('clock')
              q.onsuccess = () => {
                resolve(q.result?.value.paused)
                d.result.close()
              }
            }
          }),
      ),
    )
    .toBe(true)
  await p.reload()
  await p.locator('textarea').fill('paused')
  await p.clock.runFor(10000)
  await expect(timer).toHaveText(/00:01:1[23]/)
})
test('listening test locks replay, hides transcript, explains on submit and keeps partial separate', async ({
  page: p,
}) => {
  await p.goto('./#/listening/a1-introducing-yourself/comprehension')
  await p.getByLabel('Chế độ nghe hiểu').selectOption('test')
  await p.getByLabel('Giới hạn').selectOption('1')
  await button(p, 'Nghe bài').click()
  await expect(button(p, 'Phát lại')).toBeDisabled()
  await button(p, 'Dừng').click()
  await expect(button(p, 'Nghe bài')).toBeDisabled()
  await expect(p.getByText(/Xem transcript/)).toHaveCount(0)
  await expect(p.getByText(/Đáp án/)).toHaveCount(0)
  await button(p, 'Nộp bài').click()
  await expect(p.getByText(/0\/5 đúng/)).toBeVisible()
  await p.goto('./#/listening/review/session')
  await p.getByLabel('Nhóm ôn').selectOption({ label: 'Nghe hiểu sai' })
  await button(p, 'Làm lại 5 câu nghe hiểu').click()
  await expect(p.locator('fieldset')).toHaveCount(5)
  await expect(p.locator('main')).not.toContainText('Đáp án')
  await p.goto('./#/listening/a1-introducing-yourself/dictation')
  await p.getByLabel('Mức chép').selectOption('easy')
  const blanks = p.locator('.v-blanks input')
  await expect(blanks).toHaveCount(2)
  await blanks.first().fill('not')
  await button(p, 'Kiểm tra').click()
  await expect(p.locator('.ear-answer')).toHaveCount(0)
  await blanks.first().fill('my')
  await blanks.first().press('Tab')
  await expect(blanks.last()).toBeFocused()
  await blanks.last().fill('is')
  await button(p, 'Kiểm tra').click()
  await expect(p.locator('.ear-answer')).toContainText('Hi, my name is Minh.')
  await p.reload()
  await expect(p.locator('.ear-answer')).toBeVisible()
  await p.getByLabel('Mức chép').selectOption('full')
  await expect(p.locator('textarea')).toHaveValue('')
})
test('permission denied, missing mic, missing recognition and release on route change', async ({
  page: p,
}) => {
  await p.goto('./#/speaking/read/a1-hobbies')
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
  await p.locator('nav a[href="#/speaking"]').click()
  await expect
    .poll(() => p.evaluate(() => window.tracks.every((t) => t.readyState === 'ended')))
    .toBe(true)
})
test('silence and network errors preserve recordings, correct WebM export, compare, saved history and deletion', async ({
  page: p,
}) => {
  await p.goto('./#/speaking/read/a1-introducing-yourself')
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
test('Speaking library, quick response, free answers, mock interview, topic and settings', async ({
  page: p,
}) => {
  await p.goto('./#/speaking')
  await button(p, 'Sentence Practice').click()
  await button(p, 'Daily Routine').click()
  await expect(p.locator('main h2')).toContainText('Tôi thức dậy')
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
  await p.goto('./#/speaking/quick/a1-hobbies')
  await button(p, 'Nghe câu hỏi').click()
  await p.evaluate(() => window.end())
  await expect(p.getByText('Your turn')).toBeVisible()
  await p.goto('./#/speaking/topic/folio-speaking')
  await p.getByLabel('Mục tiêu nói').selectOption('15')
  await p.getByText('Dàn ý').click()
  await expect(p.getByText(/Tên và nơi sống/)).toBeVisible()
  await p.goto('./#/speaking/interview/folio-speaking')
  await p.getByLabel('Chế độ phỏng vấn').selectOption('mock')
  await p.getByLabel('Số câu').fill('1')
  await button(p, 'Bắt đầu phỏng vấn').click()
  await expect(p.getByText('Ví dụ tham khảo')).toHaveCount(0)
  await record(p)
  await button(p, 'Dừng thu').click()
  await button(p, 'Kết thúc').click()
  await expect(button(p, 'Phát lại phiên')).toBeVisible()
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
      ['speaking/topic/folio-speaking', '.practice-room'],
      ['listening/a1-hobbies/comprehension', 'fieldset'],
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
  await record(p)
  await expect(button(p, 'Tiếp tục')).toBeDisabled()
  await button(p, 'Dừng thu').click()
  await button(p, 'Tiếp tục').click()
  await button(p, 'Replay Conversation').click()
  await expect.poll(() => p.evaluate(() => window.order)).toEqual(['How are you?', 'How are you?'])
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
