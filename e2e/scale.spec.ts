import { expect, test } from '@playwright/test'
import { seed } from './helpers'

/**
 * The five-thousand-object promise from the roadmap, in CI.
 *
 * It checks the two things that actually break at scale: how long the first
 * screen takes to appear, and how much of the archive is mounted in the DOM.
 * The rest of the library is behind the incremental loader and the card window.
 */
const items = Array.from({ length: 5000 }, (_, i) => ({
  id: `stress-${i}`,
  title: `Stress book ${String(i).padStart(4, '0')}`,
  kind: 'Book',
  creator: 'A. Writer',
  year: '2024',
  status: 'Want to read',
  rating: 0,
  detail: '',
  genre: 'Unsorted',
  date: 'Jan 01',
  addedAt: '2024-01-01T09:00:00.000Z',
}))

test('five thousand objects: first screen under a second, a window of cards in the DOM', async ({ page }) => {
  await seed(page, {
    'memento-onboarding': 'done',
    'memento-tour': 'done',
    'memento-theme': 'light',
    'memento-items': JSON.stringify(items),
  })

  /* stamp the first card from inside the page: the test runner's polling and a
     busy CI worker must not be counted as the app's first paint */
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('.library-grid .media-card')) {
        (window as unknown as { __firstCardAt?: number }).__firstCardAt = performance.now()
        observer.disconnect()
      }
    })
    observer.observe(document.documentElement, { childList: true, subtree: true })
  })
  await page.goto('/#/library')
  await expect(page.locator('.library-grid .media-card').first()).toBeVisible({ timeout: 15000 })
  const firstPaint = await page.evaluate(() => (window as unknown as { __firstCardAt?: number }).__firstCardAt ?? -1)

  await expect(page.locator('.library-count')).toContainText('5000')
  expect(firstPaint, `first screen took ${firstPaint} ms`).toBeLessThan(1000)
  expect(await page.locator('.library-grid .media-card').count()).toBeLessThan(300)

  /* typing stays responsive: the search result is there as soon as the field settles */
  const typed = Date.now()
  await page.getByRole('textbox', { name: 'Search your collection' }).fill('Stress book 0421')
  await expect(page.getByText('Stress book 0421').first()).toBeVisible({ timeout: 5000 })
  expect(Date.now() - typed, `search took ${Date.now() - typed} ms`).toBeLessThan(3000)
})
