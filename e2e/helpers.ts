import { Page } from '@playwright/test'

/** Seed a clean profile before the app script runs. */
export async function seed(page: Page, values: Record<string, string>): Promise<void> {
  await page.addInitScript((entries) => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
  }, values)
}

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')

/** Keep external art from holding up local chunks or logging network errors in tests. */
export async function stubExternal(page: Page): Promise<void> {
  await page.route('**/*', (route) => {
    const url = route.request().url()
    const host = (() => { try { return new URL(url).hostname } catch { return '' } })()
    if (host === '127.0.0.1' || host === 'localhost' || url.startsWith('data:') || url.startsWith('blob:')) return route.continue()
    if (route.request().resourceType() === 'image') return route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL })
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
  })
}

export function consoleErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  return errors
}
