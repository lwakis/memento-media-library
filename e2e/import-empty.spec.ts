import { expect, test } from '@playwright/test'
import { seed } from './helpers'

test('a JSON archive can be imported into an empty profile', async ({ page }) => {
  await seed(page, { 'memento-items': '[]', 'memento-onboarding': 'done', 'memento-tour': 'done' })
  const archive = JSON.stringify({
    items: [{ id: 'imported', title: 'Imported Object', kind: 'Book', creator: 'Someone', year: '2020', status: 'Completed', rating: 4 }],
    shelves: [],
    room: null,
  })
  await page.goto('/#/settings')
  await page.locator('input[type=file][accept*="json"]').first().setInputFiles({
    name: 'archive.json', mimeType: 'application/json', buffer: Buffer.from(archive),
  })
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('memento-items') || '[]').length)).toBe(1)
  await page.goto('/#/library')
  await expect(page.locator('body')).toContainText('Imported Object')
})
