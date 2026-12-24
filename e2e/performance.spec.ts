import { expect, test } from '@playwright/test'

/* Core Web Vitals budget on a real browser. Thresholds are deliberately generous
   for CI machines; they catch order-of-magnitude regressions, not 10ms noise.
   LCP is 200-240 ms and the longest task is 0 ms when the spec runs alone; under
   parallel Playwright workers the CPU is shared, so the 3D first frame can slip to
   3 s and its shader compile to ~600 ms. The guard is for order-of-magnitude
   regressions; the real numbers live in docs/performance.md. */
const BUDGET = { lcp: 4000, cls: 0.1, maxLongTask: 1000 }
/* Headless CI runners draw WebGL in software; compiling the room's shaders there is
   seconds of synchronous work, not a regression. Keep the strict guard on real GPUs. */
const SOFTWARE_LONG_TASK = 15000

async function softwareRenderer(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    try {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
      if (!gl) return true
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '')
      return !name || /swiftshader|llvmpipe|software|basic render/i.test(name)
    } catch {
      return true
    }
  })
}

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
  const software = await softwareRenderer(page)
  const v = await vitals(page)
  expect(v.lcp, `LCP ${v.lcp}ms`).toBeLessThan(BUDGET.lcp)
  expect(v.cls, `CLS ${v.cls}`).toBeLessThan(BUDGET.cls)
  expect(v.long, `long task ${v.long}ms`).toBeLessThan(software ? SOFTWARE_LONG_TASK : BUDGET.maxLongTask)
})

test('the room chunk is not fetched by the flat library', async ({ page }) => {
  const fetched: string[] = []
  page.on('request', (r) => { if (/\.js$/.test(r.url())) fetched.push(r.url()) })
  /* wait for the rendered library, not networkidle: external cover art can take
     tens of seconds and would time the navigation out before the assertion runs */
  await page.goto('#/library', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Everything you keep.' })).toBeVisible()
  expect(fetched.some((u) => /Room3D|three|postprocessing/.test(u))).toBeFalsy()
})
