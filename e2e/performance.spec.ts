import { expect, test } from '@playwright/test'

/* Core Web Vitals budget on a real browser. Thresholds are deliberately generous
   for CI machines; they catch order-of-magnitude regressions, not 10ms noise.
   LCP is 200-240 ms and the longest task is 0 ms when the spec runs alone; under
   parallel Playwright workers the CPU is shared, so the 3D first frame can slip to
   3 s and its shader compile to ~600 ms. The guard is for order-of-magnitude
   regressions; the real numbers live in docs/performance.md. */
const BUDGET = { lcp: 4000, cls: 0.1, maxLongTask: 1000 }

async function vitals(page: import('@playwright/test').Page) {
  return page.evaluate(() => new Promise<{ lcp: number; cls: number; long: number }>((resolve) => {
    let lcp = 0, cls = 0, long = 0
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) lcp = Math.max(lcp, entry.startTime)
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) cls += entry.value
      }).observe({ type: 'layout-shift', buffered: true })
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) long = Math.max(long, entry.duration)
      }).observe({ type: 'longtask', buffered: true })
    } catch { /* observers unsupported: leave zeros */ }
    setTimeout(() => resolve({ lcp, cls, long }), 1200)
  }))
}

test('home meets the Core Web Vitals budget', async ({ page }) => {
  await page.goto('#/', { waitUntil: 'load' })
  const v = await vitals(page)
  expect(v.lcp, `LCP ${v.lcp}ms`).toBeLessThan(BUDGET.lcp)
  expect(v.cls, `CLS ${v.cls}`).toBeLessThan(BUDGET.cls)
  expect(v.long, `long task ${v.long}ms`).toBeLessThan(BUDGET.maxLongTask)
})

test('the room chunk is not fetched by the flat library', async ({ page }) => {
  const fetched: string[] = []
  page.on('request', (r) => { if (/\.js$/.test(r.url())) fetched.push(r.url()) })
  await page.goto('#/library', { waitUntil: 'networkidle' })
  expect(fetched.some((u) => /Room3D|three|postprocessing/.test(u))).toBeFalsy()
})
