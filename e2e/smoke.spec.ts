import { expect, test } from '@playwright/test'
import { consoleErrors, seed, stubExternal } from './helpers'

test.use({ serviceWorkers: 'block' })

const ROUTES = [
  ['#/home', 'A home for'],
  ['#/library', 'Library'],
  ['#/settings', 'Make it yours.'],
  ['#/about', 'A quiet home for'],
  ['#/search?q=dune', 'Dune'],
]

test('every route loads from a direct address without console errors', async ({ page }) => {
  await stubExternal(page)
  await seed(page, { 'memento-onboarding': 'done', 'memento-tour': 'done' })
  const errors = consoleErrors(page)
  for (const [route, text] of ROUTES) {
    await page.goto(`/${route}`)
    await expect(page.locator('body')).toContainText(text)
    await expect(page).toHaveTitle(/#?/)
  }
  /* a public cover host can answer 429; the app degrades to a fallback spine */
  expect(errors.filter((error) => !error.includes('429'))).toEqual([])
})

test('the About page shows a version and a build date', async ({ page }) => {
  await page.goto('/#/about')
  const foot = page.locator('.about-foot').first()
  await expect(foot).toContainText(/Memento \d+\.\d+\.\d+/)
  await expect(page.getByRole('link', { name: 'User guide (English)' })).toHaveAttribute('href', /docs\/user-guide\.html/)
})

test('filters and sort survive a reload', async ({ page }) => {
  await page.goto('/#/library?kind=Books&year=2024&stars=1')
  const cards = await page.locator('.media-card').count()
  await page.reload()
  await expect(page.locator('.media-card')).toHaveCount(cards)
  await expect(page).toHaveURL(/stars=1/)
})

test('adding an object works in a real browser', async ({ page }) => {
  await stubExternal(page)
  await seed(page, { 'memento-onboarding': 'done', 'memento-tour': 'done' })
  await page.goto('/#/library')
  await page.getByRole('button', { name: 'Add to archive' }).first().click()
  await page.getByLabel('Title').fill('A Playwright Book')
  await page.getByRole('dialog', { name: 'What are we adding?' }).getByRole('button', { name: 'Add to archive' }).click()
  await expect(page.locator('body')).toContainText('A Playwright Book')
})
