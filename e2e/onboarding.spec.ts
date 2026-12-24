import { expect, test } from '@playwright/test'
import { seed } from './helpers'

test.beforeEach(async ({ page }) => {
  await seed(page, { 'memento-items': '[]', 'memento-tour': 'done' })
})

test('an empty archive offers a four-step guide that can be skipped', async ({ page }) => {
  await page.goto('/#/home')
  const dialog = page.getByRole('dialog', { name: 'Welcome guide' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('1 / 4')
  await dialog.getByRole('button', { name: 'Next' }).click()
  await expect(dialog).toContainText('2 / 4')
  await dialog.getByRole('button', { name: /Skip guide/ }).last().click()
  await expect(dialog).toBeHidden()
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'Welcome guide' })).toBeHidden()
})

test('the guide finishes and opens the add form', async ({ page }) => {
  await page.goto('/#/home')
  const dialog = page.getByRole('dialog', { name: 'Welcome guide' })
  for (let step = 0; step < 3; step++) await dialog.getByRole('button', { name: 'Next' }).click()
  await dialog.getByRole('button', { name: 'Start adding' }).click()
  await expect(page.getByRole('dialog', { name: 'What are we adding?' })).toBeVisible()
})
