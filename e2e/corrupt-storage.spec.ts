import { expect, test } from '@playwright/test'
import { consoleErrors, seed } from './helpers'

test('malformed saved data does not take the app down', async ({ page }) => {
  await seed(page, { 'memento-items': '{', 'memento-shelves': '[' })
  const errors = consoleErrors(page)
  await page.goto('/#/library')
  await expect(page.locator('.topbar')).toBeVisible()
  await expect(page.locator('body')).not.toContainText('Something went wrong')
  expect(errors).toEqual([])
})

test('offline first run keeps the shell and shows the welcome', async ({ page }) => {
  await seed(page, { 'memento-items': '[]', 'memento-tour': 'done', 'memento-onboarding': 'done' })
  await page.goto('/#/home')
  await page.evaluate(() => navigator.serviceWorker?.ready)
  await page.reload()
  await expect(page.locator('.first-run')).toBeVisible()
  await page.context().setOffline(true)
  const cached = await page.evaluate(async () => {
    const names = await caches.keys()
    const cache = await caches.open(names[0])
    const urls = (await cache.keys()).map((request) => request.url)
    return {
      shell: !!(await cache.match('/')),
      scripts: urls.filter((url) => url.endsWith('.js')).length,
      styles: urls.filter((url) => url.endsWith('.css')).length,
      shellFetch: (await fetch('/')).status,
    }
  })
  expect(cached.shell).toBe(true)
  expect(cached.scripts).toBeGreaterThanOrEqual(2)
  expect(cached.styles).toBeGreaterThanOrEqual(1)
  expect(cached.shellFetch).toBe(200)
  await page.context().setOffline(false)
})
