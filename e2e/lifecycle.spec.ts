import { expect, test } from '@playwright/test'
import { consoleErrors, seed } from './helpers'

test.describe('application lifecycle controls', () => {
  test('clears every browser copy when the visitor asks for it', async ({ page }) => {
    const errors = consoleErrors(page)
    await seed(page, { 'memento-onboarding': 'done', 'memento-tour': 'done' })
    await page.addInitScript(() => {
      localStorage.setItem('memento.covers.test', '{"at":1,"value":"cached"}')
      localStorage.setItem('memento-snapshot.1', JSON.stringify({ at: '2026-01-01', items: [], shelves: [] }))
      localStorage.setItem('memento-schema', '1')
    })
    await page.goto('/#/settings')
    await page.getByRole('button', { name: 'Clear local data' }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Clear local data' }).click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('memento-items'))).toBeNull()
    expect(await page.evaluate(() => localStorage.getItem('memento.covers.test'))).toBeNull()
    expect(await page.evaluate(() => localStorage.getItem('memento-snapshot.1'))).toBeNull()
    expect(await page.evaluate(() => localStorage.getItem('memento-schema'))).toBeNull()
    expect(await page.evaluate(() => caches.keys().then((keys) => keys.filter((key) => key.startsWith('memento-'))))).toEqual([])
    expect(errors).toEqual([])
  })

  test('keeps three restore points and can open an older one', async ({ page }) => {
    const errors = consoleErrors(page)
    await seed(page, { 'memento-onboarding': 'done', 'memento-tour': 'done' })
    await page.addInitScript(() => {
      const snap = (daysAgo: number, id: string) => JSON.stringify({
        at: new Date(Date.now() - daysAgo * 86400000).toISOString(),
        items: [{ id, title: id, kind: 'Book', status: 'Read' }], shelves: [],
      })
      localStorage.setItem('memento-snapshot', snap(0, 'newest'))
      localStorage.setItem('memento-snapshot.1', snap(1, 'middle'))
      localStorage.setItem('memento-snapshot.2', snap(2, 'oldest'))
    })
    await page.goto('/#/settings')
    await expect(page.getByRole('button', { name: 'Restore latest snapshot' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Restore', exact: true })).toHaveCount(3)
    await page.getByRole('button', { name: 'Restore', exact: true }).nth(2).click()
    await expect(page.getByRole('alertdialog')).toContainText('Export first if you are not sure')
    await page.getByRole('button', { name: 'Cancel' }).click()
    expect(errors).toEqual([])
  })

  test('asks replace or merge before importing over a library', async ({ page }) => {
    const errors = consoleErrors(page)
    await seed(page, { 'memento-onboarding': 'done', 'memento-tour': 'done' })
    await page.goto('/#/settings')
    const file = '{"app":"memento","version":1,"items":[{"id":"imported","title":"Imported","kind":"Book","status":"Read"}]}'
    await page.locator('.archive-import input[type=file]').first().setInputFiles({
      name: 'archive.json', mimeType: 'application/json', buffer: Buffer.from(file),
    })
    await expect(page.getByRole('button', { name: 'Replace library', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Merge instead' })).toBeVisible()
    await page.getByRole('button', { name: 'Merge instead' }).click()
    await expect(page.locator('.toast')).toContainText('1 new, 0 updated')
    expect(errors).toEqual([])
  })

  test('rejects an archive from a newer version', async ({ page }) => {
    await page.goto('/#/settings')
    const file = '{"app":"memento","version":99,"items":[]}'
    await page.locator('.archive-import input[type=file]').first().setInputFiles({
      name: 'future.json', mimeType: 'application/json', buffer: Buffer.from(file),
    })
    await expect(page.locator('.toast')).toContainText('newer version of Memento')
  })

  test('replays the guide without touching the archive', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('memento-onboarding', 'done'))
    await page.goto('/#/settings')
    await page.getByRole('button', { name: 'Replay guide' }).click()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('memento-onboarding'))).toBeNull()
    await expect(page.locator('.toast')).toContainText('guide will start again')
  })
})
