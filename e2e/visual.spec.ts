import { expect, test } from '@playwright/test'
import { seed } from './helpers'

/**
 * A small, deterministic subset of the manual shots/ library. External hosts are
 * blocked so screenshots depend on our own CSS/markup, not on cover APIs; the
 * reduced-motion emulation freezes the decorative animations.
 */
for (const [name, theme, route] of [
  ['home-light', 'light', '#/home'],
  ['library-light', 'light', '#/library'],
  ['library-dark', 'dark', '#/library'],
  ['settings-light', 'light', '#/settings'],
] as const) {
  test(`visual baseline: ${name}`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'visual baselines are captured in Chromium')
    await page.route('**/*', (routeRequest) => {
      const url = routeRequest.request().url()
      if (url.startsWith('http://127.0.0.1:') || url.startsWith('data:')) return routeRequest.continue()
      return routeRequest.abort()
    })
    /* the date on Home, the reading pace and the "this year" counters all read
       the clock; a screenshot that changes at midnight is not a baseline */
    await page.clock.setFixedTime(new Date('2026-03-14T09:00:00'))
    await seed(page, {
      'memento-onboarding': 'done',
      'memento-tour': 'done',
      'memento-theme': theme,
      'memento-font-scale': '100',
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(`/${route}`)
    await expect(page.locator('.app-shell')).toBeVisible()
    await expect(page).toHaveScreenshot(`${name}.png`, {
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.02,
    })
  })
}
