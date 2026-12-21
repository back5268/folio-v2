import { test, expect } from '@playwright/test'
import fs from 'node:fs'

for (const level of ['A1', 'A2']) {
  const { lessons } = JSON.parse(fs.readFileSync('Folio_Grammar_' + level + '.json'))
  for (let start = 0; start < lessons.length; start += 4) {
    test(
      level + ' lessons ' + (start + 1) + '–' + (start + 4) + ' use official questions',
      async ({ page: p }) => {
        const btn = (name) => p.getByRole('button', { name, exact: true })
        const errors = []
        p.on('pageerror', (e) => errors.push(e.message))
        for (const l of lessons.slice(start, start + 4)) {
          await p.goto('./#/grammar/' + level + '/' + l.id)
          await expect(p.locator('h1')).toHaveText(l.title)
          await p.locator('.step-list button').nth(5).click()
          for (const [i, q] of l.questions.entries()) {
            if (q.type === 'choice') {
              await expect(p.locator('.prompt')).toHaveText(q.prompt)
              await expect(p.locator('.options button')).toHaveCount(q.options.length)
              await p.locator('.options button').nth(q.options.indexOf(q.answer)).click()
            }
            if (q.type === 'order') {
              for (const word of q.answer.replace(/[.,?!]/g, '').split(' ')) {
                await p
                  .locator('.bank button:enabled')
                  .getByText(word, { exact: true })
                  .first()
                  .click()
              }
            }
            if (q.type === 'translation') {
              await p.getByRole('textbox').fill(q.answer)
              await btn('Đối chiếu').click()
              await btn('Đúng ý').click()
            } else await btn('Kiểm tra đáp án').click()
            await expect(p.locator('.verdict').last()).toContainText(q.explanation)
            if (i < 4) await btn('Câu tiếp theo').click()
          }
          await expect(p.getByText('Đúng 5/5 câu', { exact: true })).toBeVisible()
          await btn('Đến phần kiểm tra').click()
          await expect(p.locator('.prompt')).toHaveText(l.final[0].prompt)
          await p
            .locator('.options button')
            .nth(l.final[0].options.indexOf(l.final[0].answer))
            .click()
          await btn('Câu tiếp theo').click()
          await p.getByRole('textbox').fill(l.final[1].answer)
          await expect(p.locator('.verdict')).toHaveCount(0)
          await btn('Nộp bài').click()
          await btn('Đúng ý').click()
          await expect(p.getByText('Đúng 2/2 câu', { exact: true })).toBeVisible()
        }
        expect(errors).toEqual([])
      },
    )
  }
}
