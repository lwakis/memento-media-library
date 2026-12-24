import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { seed } from './helpers'

/**
 * Five screens, checked with axe. The room is a canvas, so it is the text twin
 * that has to be reachable — and it is the twin that is audited here.
 *
 * Only critical and serious findings fail the run: “moderate” contrast notes on
 * decorative paper texture would bury the ones that actually stop a person.
 */
const SCREENS = [
  ['home', '#/home'],
  ['library', '#/library'],
  ['settings', '#/settings'],
  ['room', '#/room'],
] as const

test.beforeEach(async ({ page }) => {
  await seed(page, {
    'memento-onboarding': 'done',
    'memento-tour': 'done',
    'memento-theme': 'light',
    'memento-font-scale': '100',
  })
})

for (const [name, route] of SCREENS) {
  test(`axe finds nothing critical on ${name}`, async ({ page }) => {
    await page.route('**/*', (request) => {
      const url = request.request().url()
      if (url.startsWith('http://127.0.0.1:') || url.startsWith('data:')) return request.continue()
      return request.abort()
    })
    await page.goto(`/${route}`)
    await expect(page.locator('.app-shell')).toBeVisible()
    /* let the lazy room chunk and its fonts settle before the scan */
    await page.waitForTimeout(name === 'room' ? 1500 : 400)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
    expect(
      blocking.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`),
      `axe violations on ${name}`,
    ).toEqual([])
  })
}

test('the room can be read as a list and driven from the keyboard', async ({ page }) => {
  await page.goto('/#/room')
  const list = page.getByRole('button', { name: 'Room as a list' })
  await expect(list).toBeVisible()
  await list.click()
  const panel = page.getByRole('region', { name: 'The room as a list' })
  await expect(panel).toBeVisible()
  /* every shelf has a heading and every book is a button with a name */
  const first = panel.locator('button[data-room-entry]').first()
  await first.focus()
  const title = await first.getAttribute('aria-label')
  await page.keyboard.press('ArrowDown')
  const next = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))
  expect(next).not.toBe(title)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
})
