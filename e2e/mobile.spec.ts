import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { seed, stubExternal } from './helpers'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

const LIBRARY = JSON.stringify([
  { id: 'dune', title: 'Dune', creator: 'Frank Herbert', kind: 'Book', year: '1965', status: 'Reading', rating: 5, progress: 42, genre: 'Sci-fi', pages: '412 / 412', tags: ['sci-fi'], color: '#5b4636', spine: '#5b4636', notes: [{ id: 'n1', text: 'A **desert** planet, see [[Dune]]', added: '2026-02-02' }], reads: [{ id: 'r1', started: '2026-01-01', finished: '2026-02-01', minutes: 120 }] },
  { id: 'blue', title: 'Blue', creator: 'Joni Mitchell', kind: 'Music Album', year: '1971', status: 'Want to listen', rating: 4, genre: 'Folk', color: '#3b4a5a', spine: '#3b4a5a' },
  { id: 'next', title: 'Next', creator: 'Someone', kind: 'Book', year: '2020', status: 'Want to read', rating: 0, genre: 'Sci-fi', pages: '300 / 300', color: '#4a5a3b', spine: '#4a5a3b' },
  { id: 'manga', title: 'Vagabond', creator: 'Takehiko Inoue', kind: 'Manga', year: '1998', status: 'Reading', rating: 5, progress: 30, genre: 'Historical', series: 'Vagabond', volume: 1, pages: '200 / 200', color: '#5a3b4a', spine: '#5a3b4a' },
])
const SHELVES = JSON.stringify([{ id: 'bookshelf', name: 'Bookshelf', subtitle: 'Home', ids: ['dune', 'blue', 'next', 'manga'], tone: 'walnut' }])

async function open(page: import('@playwright/test').Page, route: string, extra: Record<string, string> = {}): Promise<void> {
  await stubExternal(page)
  await seed(page, {
    'memento-onboarding': 'done',
    'memento-tour': 'done',
    'memento-theme': 'light',
    'memento-language': 'en',
    'memento-font-scale': '100',
    'memento-last-export': '2026-12-28T09:00:00.000Z',
    'memento-items': LIBRARY,
    'memento-shelves': SHELVES,
    ...extra,
  })
  await page.goto('/' + route)
  await expect(page.locator('.app-shell')).toBeVisible()
}

test('no screen scrolls sideways on a phone', async ({ page }) => {
  for (const route of ['#/home', '#/library', '#/search?q=dune', '#/settings', '#/room']) {
    await open(page, route)
    await page.waitForTimeout(route === '#/room' ? 1200 : 500)
    const width = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, view: window.innerWidth }))
    expect(width.doc, route).toBeLessThanOrEqual(width.view)
  }
})

test('search keeps the kept-line cover small and renders its formatting', async ({ page }) => {
  await open(page, '#/search?q=dune')
  await expect(page.locator('.search-notes strong')).toHaveText('desert')
  const cover = await page.locator('.search-notes .note-cover').boundingBox()
  expect(cover).not.toBeNull()
  expect(cover!.width).toBeLessThanOrEqual(50)
  const width = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, view: window.innerWidth }))
  expect(width.doc).toBeLessThanOrEqual(width.view)
})

test('room controls stay above the bottom bar and open the room list', async ({ page }) => {
  await open(page, '#/room')
  await expect(page.locator('.room-tool').first()).toBeVisible()
  const tools = await page.locator('.room-tools').boundingBox()
  const nav = await page.locator('.mobile-nav').boundingBox()
  expect(tools).not.toBeNull()
  expect(nav).not.toBeNull()
  expect(tools!.y + tools!.height).toBeLessThanOrEqual(nav!.y)
  await page.locator('.room-tool').first().click()
  await expect(page.getByRole('region', { name: 'The room as a list' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to the room' }).click()
  await expect(page.getByRole('region', { name: 'The room as a list' })).toHaveCount(0)
})

test('the detail sheet keeps its close button in view while scrolling', async ({ page }) => {
  await open(page, '#/library')
  await page.locator('.media-card').first().click()
  await expect(page.locator('.detail-modal')).toBeVisible()
  await page.locator('.detail-modal').evaluate((element) => element.scrollTo(0, element.scrollHeight))
  const close = await page.locator('.detail-modal .close-btn').boundingBox()
  expect(close).not.toBeNull()
  expect(close!.y).toBeGreaterThanOrEqual(0)
  expect(close!.y + close!.height).toBeLessThanOrEqual(844)
  await page.locator('.detail-modal .close-btn').click()
  await expect(page.locator('.detail-modal')).toHaveCount(0)
})

test('the add form keeps its header and close button in view while scrolling', async ({ page }) => {
  await open(page, '#/library')
  await page.getByRole('button', { name: /Add to archive/ }).first().click()
  await expect(page.locator('.form-modal')).toBeVisible()
  await page.locator('.form-modal').evaluate((element) => element.scrollTo(0, element.scrollHeight))
  const head = await page.locator('.form-modal .modal-head').boundingBox()
  expect(head).not.toBeNull()
  expect(head!.y).toBeGreaterThanOrEqual(0)
  expect(head!.y + head!.height).toBeLessThanOrEqual(844)
  await page.locator('.form-modal .modal-head .close-btn').click()
  await expect(page.locator('.form-modal')).toHaveCount(0)
})

test('recommendation cards fill the phone width', async ({ page }) => {
  await open(page, '#/home')
  const row = await page.locator('.recommend-row').boundingBox()
  const card = await page.locator('.recommend-card').first().boundingBox()
  expect(row).not.toBeNull()
  expect(card).not.toBeNull()
  expect(card!.width).toBeGreaterThanOrEqual(row!.width - 2)
})

test('the ambience popover closes on Escape and on an outside tap', async ({ page }) => {
  await open(page, '#/home')
  await page.locator('.ambience-btn').click()
  await expect(page.locator('.ambience-pop')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.ambience-pop')).toHaveCount(0)
  await page.locator('.ambience-btn').click()
  await expect(page.locator('.ambience-pop')).toBeVisible()
  await page.mouse.click(5, 300)
  await expect(page.locator('.ambience-pop')).toHaveCount(0)
})

test('the library toolbar stays compact at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page, '#/library')
  const width = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, view: window.innerWidth }))
  expect(width.doc).toBeLessThanOrEqual(width.view)
  const stars = await page.locator('.library-tools > .stars-toggle').boundingBox()
  const sort = await page.locator('.library-tools > .sort-select').boundingBox()
  expect(stars).not.toBeNull()
  expect(sort).not.toBeNull()
  expect(Math.abs(stars!.y - sort!.y)).toBeLessThanOrEqual(1)
  expect(stars!.width).toBeLessThanOrEqual(150)
  expect(sort!.width).toBeLessThanOrEqual(150)
})

test('detail and add sheets fit a 320px phone above the bottom bar', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page, '#/library')
  const nav = await page.locator('.mobile-nav').boundingBox()
  expect(nav).not.toBeNull()
  await page.locator('.media-card').first().click()
  await expect(page.locator('.detail-modal')).toBeVisible()
  await page.waitForTimeout(400)
  const detail = await page.locator('.detail-modal').boundingBox()
  expect(detail).not.toBeNull()
  expect(detail!.x).toBeGreaterThanOrEqual(0)
  expect(detail!.x + detail!.width).toBeLessThanOrEqual(320)
  expect(detail!.y + detail!.height).toBeLessThanOrEqual(nav!.y)
  expect(await page.locator('.detail-modal').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  await page.locator('.detail-modal .close-btn').click()
  await page.getByRole('button', { name: /Add to archive/ }).first().click()
  await expect(page.locator('.form-modal')).toBeVisible()
  await page.waitForTimeout(400)
  const form = await page.locator('.form-modal').boundingBox()
  expect(form).not.toBeNull()
  expect(form!.x).toBeGreaterThanOrEqual(0)
  expect(form!.x + form!.width).toBeLessThanOrEqual(320)
  expect(form!.y + form!.height).toBeLessThanOrEqual(nav!.y)
  expect(await page.locator('.form-modal').evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
})

test('card quick actions respond without opening the card', async ({ page }) => {
  await open(page, '#/library')
  await page.getByRole('button', { name: /Add ten pages to Dune/ }).click()
  await expect(page.locator('.toast')).toContainText('10 pages added to Dune')
  await expect(page.locator('.detail-modal')).toHaveCount(0)
})

test('landscape phones keep the mobile navigation and fit the width', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await open(page, '#/home')
  await expect(page.locator('.mobile-nav')).toBeVisible()
  const width = await page.evaluate(() => ({ doc: document.documentElement.scrollWidth, view: window.innerWidth }))
  expect(width.view).toBe(844)
  expect(width.doc).toBeLessThanOrEqual(width.view)
})

test('mobile form fields are large enough to avoid iOS zoom', async ({ page }) => {
  await open(page, '#/library')
  await page.getByRole('button', { name: /Add to archive/ }).first().click()
  await expect(page.locator('.form-modal')).toBeVisible()
  const small = await page.evaluate(() => [...document.querySelectorAll('input,select,textarea')]
    .filter((el) => !el.matches('input[type=checkbox],input[type=radio],input[type=range],input[type=file],input[type=hidden],input[type=color]'))
    .filter((el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 })
    .map((el) => ({ name: el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('name') || el.tagName, size: parseFloat(getComputedStyle(el).fontSize) }))
    .filter((entry) => entry.size < 16))
  expect(small).toEqual([])
})

test('mobile dark theme passes axe on key screens', async ({ page }) => {
  const scan = async (name: string) => {
    await page.waitForTimeout(name === 'room' ? 1200 : 400)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
    expect(blocking.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`), `axe on dark ${name}`).toEqual([])
  }
  for (const [name, route] of [['home', '#/home'], ['library', '#/library'], ['settings', '#/settings'], ['room', '#/room']] as const) {
    await open(page, route, { 'memento-theme': 'dark' })
    await scan(name)
  }
  await open(page, '#/library', { 'memento-theme': 'dark' })
  await page.getByRole('button', { name: /Add to archive/ }).first().click()
  await expect(page.locator('.form-modal')).toBeVisible()
  await scan('add')
  await page.locator('.form-modal .modal-head .close-btn').click()
  await page.keyboard.press('Control+p')
  await expect(page.getByLabel('Find a command')).toBeVisible()
  await scan('palette')
})

test('room panel tabs stay tappable at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page, '#/room')
  await page.locator('.room-customize').click()
  await expect(page.locator('.customize-panel')).toBeVisible()
  const tabs = page.locator('.customize-panel .panel-tabs button')
  const count = await tabs.count()
  for (let i = 0; i < count; i++) {
    await tabs.nth(i).click()
    await page.waitForTimeout(250)
    const small = await page.evaluate(() => [...document.querySelectorAll('.customize-panel button, .customize-panel select')]
      .filter((el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 && (r.width < 40 || r.height < 40) })
      .map((el) => `${el.tagName} ${el.getAttribute('aria-label') || el.textContent?.trim()}: ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`))
    expect(small, `small room panel controls in tab ${i}`).toEqual([])
  }
})
