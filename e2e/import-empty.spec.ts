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
  await expect(page.locator('.settings-card:not([aria-busy])')).toBeVisible()
  const input = page.locator('.archive-import input[type=file]').first()
  await expect(input).toBeAttached()
  await input.setInputFiles({
    name: 'archive.json', mimeType: 'application/json', buffer: Buffer.from(archive),
  })
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('memento-items') || '[]').length), { timeout: 10000 }).toBe(1)
  await page.goto('/#/library')
  await expect(page.locator('body')).toContainText('Imported Object')
})
