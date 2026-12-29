import { expect, test } from '@playwright/test'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const voiceLevel = (p) => p.getByRole('slider', { name: 'Âm lượng phát âm' })
const feedbackLevel = (p) => p.getByRole('slider', { name: 'Âm lượng phản hồi' })

async function instrument(p) {
  await p.addInitScript(() => {
    window.events = []
    window.AudioContext = class extends AudioContext {
      createOscillator() {
        const node = super.createOscillator()
        const start = node.start.bind(node)
        node.start = (time) => {
          window.events.push(node.frequency.value)
          start(time)
        }
        return node
      }
    }
    // Headless Chromium has no SpeechSynthesisVoice instances. Keep its native
    // utterance (including volume) and allow a stand-in for the voice only.
    window.SpeechSynthesisUtterance = class extends SpeechSynthesisUtterance {
      voice = null
    }
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [{ lang: 'en-US', localService: true }],
        speak: (msg) => {
          window.events.push([msg.text, Number(msg.volume.toFixed(2))])
          msg.onstart()
        },
        cancel: () => window.events.push('cancel'),
      },
    })
  })
}
const events = (p) => p.evaluate(() => window.events)

test('two independent sliders, preview, mute, reload and volume reset', async ({ page: p }) => {
  await instrument(p)
  await p.setViewportSize({ width: 360, height: 800 })
  await p.goto('./#/vocabulary')
  await button(p, 'Cài đặt').click()
  await expect(voiceLevel(p)).toHaveValue('100')
  await expect(feedbackLevel(p)).toHaveValue('85')
  await button(p, 'Nghe thử giọng đọc').click()
  await button(p, 'Nghe thử âm đúng').click()
  await button(p, 'Nghe thử âm sai').click()
  expect(await events(p)).toEqual([['beautiful', 1], 523, 659, 'cancel', 330, 294])
  await voiceLevel(p).fill('42')
  await feedbackLevel(p).fill('35')
  await button(p, 'Nghe thử giọng đọc').click()
  await expect.poll(async () => (await events(p)).at(-1)).toEqual(['beautiful', 0.42])
  await p.getByRole('switch', { name: 'Âm thanh phản hồi' }).uncheck()
  await expect(button(p, 'Nghe thử âm sai')).toBeDisabled()
  await expect(button(p, 'Nghe thử giọng đọc')).toBeEnabled()
  // Observe the committed preference before ending the page's IndexedDB connection.
  const saved = await p.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open('folio-v2-db')
      open.onsuccess = () => resolve(open.result)
      open.onerror = () => reject(open.error)
    })
    try {
      return await new Promise((resolve, reject) => {
        const read = db.transaction('settings').objectStore('settings').get('preferences')
        read.onsuccess = () => resolve(read.result.value)
        read.onerror = () => reject(read.error)
      })
    } finally {
      db.close()
    }
  })
  expect(saved).toMatchObject({ volume: 35, speechVolume: 42, sound: false })
  await p.reload()
  await button(p, 'Cài đặt').click()
  await expect(voiceLevel(p)).toHaveValue('42')
  await expect(feedbackLevel(p)).toHaveValue('35')
  await expect(feedbackLevel(p)).toBeDisabled()
  await p.getByRole('switch', { name: 'Âm thanh phản hồi' }).check()
  await feedbackLevel(p).fill('0')
  await expect(button(p, 'Nghe thử âm đúng')).toBeDisabled()
  await button(p, 'Nghe thử giọng đọc').click()
  await voiceLevel(p).fill('0')
  await expect(button(p, 'Nghe thử giọng đọc')).toBeDisabled()
  expect(await events(p)).toEqual([['beautiful', 0.42], 'cancel'])
  await button(p, 'Khôi phục âm lượng mặc định').click()
  await expect(voiceLevel(p)).toHaveValue('100')
  await expect(feedbackLevel(p)).toHaveValue('85')
  expect(await p.locator('.settings').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
})

// Render the actual Web Audio graph into a buffer with no output device.
test('feedback signal has headroom, follows the slider and replaces rapid repeats', async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    window.AudioContext = class {
      constructor() {
        const offline = new OfflineAudioContext(1, 19200, 48000)
        window.render = async () => {
          const data = (await offline.startRendering()).getChannelData(0)
          const energy = data.reduce((sum, v) => sum + v * v, 0)
          return { peak: Math.max(...data.map(Math.abs)), rms: Math.sqrt(energy / data.length) }
        }
        Object.defineProperty(offline, 'state', { get: () => 'running' })
        return offline
      }
    }
  })
  async function render(label, volume, times = 1) {
    await p.goto('./')
    await button(p, 'Cài đặt').click()
    await feedbackLevel(p).fill(String(volume))
    await button(p, label).evaluate((btn, n) => {
      for (let i = 0; i < n; i++) btn.click()
    }, times)
    return p.evaluate(() => window.render())
  }
  const yes = await render('Nghe thử âm đúng', 85)
  const no = await render('Nghe thử âm sai', 85)
  const max = await render('Nghe thử âm đúng', 100)
  const half = await render('Nghe thử âm đúng', 50)
  const burst = await render('Nghe thử âm đúng', 100, 20)
  expect(yes.rms).toBeGreaterThan(0.055)
  expect(no.rms).toBeGreaterThan(0.05)
  expect(no.rms).toBeLessThan(yes.rms)
  expect(max.peak).toBeLessThan(0.4)
  expect(half.rms).toBeCloseTo(max.rms / 2, 4)
  expect(burst.peak).toBeCloseTo(max.peak, 4)
  expect(burst.rms).toBeCloseTo(max.rms, 4)
})

test('review cue precedes pronunciation and test answers stay private until submission', async ({
  page: p,
}) => {
  await instrument(p)
  await p.goto('./#/vocabulary/a1-01')
  await button(p, 'Cài đặt').click()
  await voiceLevel(p).fill('70')
  await p.getByLabel('Tự đọc từ tiếng Anh').check()
  await p.keyboard.press('Escape')
  await button(p, 'Flashcard').click()
  await expect.poll(() => events(p)).toEqual([['a', 0.7]])
  await p.keyboard.press('Space')
  await expect(p.locator('.grades')).toBeVisible()
  await p.keyboard.press('3')
  await expect.poll(() => events(p)).toEqual([['a', 0.7], 'cancel', 440, ['about', 0.7]])
  await p.locator('.study-heading a').click()
  await p.getByLabel('Chọn a', { exact: true }).check()
  await p.getByLabel('Chọn about', { exact: true }).check()
  await button(p, 'Kiểm tra').click()
  const before = await events(p)
  await p.locator('.options button').first().click()
  await expect(p.locator('.exercise .eyebrow')).toContainText('Câu 2')
  expect(await events(p)).toEqual(before)
  await p.locator('.options button').first().click()
  await expect(p.locator('.results')).toBeVisible()
  expect(await events(p)).toEqual([...before, 523, 659, 784])
})
