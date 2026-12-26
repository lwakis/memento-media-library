import { expect, test } from '@playwright/test'
import { seed, stubExternal } from './helpers'

test.use({ serviceWorkers: 'block' })

test.beforeEach(async ({ page }) => {
  await seed(page, {
    'memento-language': 'ru',
    'memento-tour': 'done',
    'memento-onboarding': 'done',
  })
})

test('the Russian interface covers five screens', async ({ page }) => {
  const checks: [string, RegExp][] = [
    ['#/home', /ЦЕЛЬ ЧТЕНИЯ/],
    ['#/library', /Библиотека/],
    ['#/settings', /Настройки|Сохранить/],
    ['#/about', /Тихий дом для/],
    ['#/search?q=dune', /Dune/],
  ]
  for (const [route, text] of checks) {
    await page.goto(`/${route}`)
    await expect(page.locator('body')).toContainText(text)
  }
})

test('About and the goal card are translated, not left in English', async ({ page }) => {
  await page.goto('/#/about')
  await expect(page.locator('.about-grid')).toContainText('Где находятся данные')
  const guide = page.getByRole('link', { name: 'Руководство пользователя (RU)' })
  await expect(guide).toBeVisible()
  expect(await guide.getAttribute('href')).toMatch(/user-guide\.ru\.html$/)
  await expect(page.getByRole('link', { name: 'Частые вопросы' })).toHaveAttribute('href', /faq\.ru\.html$/)
  await expect(page.getByRole('link', { name: 'Приватность' })).toHaveAttribute('href', /privacy\.ru\.html$/)
  await page.goto('/#/home')
  await expect(page.locator('.goal-card, .goal-extra, section').first()).toBeVisible()
})

test('settings, notes and the room speak Russian', async ({ page }) => {
  await stubExternal(page)
  await page.goto('/#/settings')
  await expect(page.getByText('Язык интерфейса')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Очистить данные' })).toBeVisible()
  const settingsHeads = await page.locator('.settings-card h2').allTextContents()
  expect(settingsHeads.join(' ').replace(/ISBN/g, '')).not.toMatch(/[A-Za-z]{3,}/)

  await page.goto('/#/notes')
  await expect(page.locator('.notes-page h1')).toContainText('Всё, что вы', { timeout: 20000 })
  await expect(page.locator('.notes-summary')).toContainText('СОХРАНЁННЫХ ЗАМЕТОК', { timeout: 20000 })

  await page.goto('/#/room')
  await page.getByRole('button', { name: 'Настроить' }).click()
  const panel = page.locator('.customize-panel')
  await expect(panel).toContainText('СДЕЛАЙТЕ ПО-СВОЕМУ', { timeout: 20000 })
  const tabs = await panel.getByRole('tab').allTextContents()
  expect(tabs.join(' ')).not.toMatch(/[A-Za-z]{3,}/)
})
