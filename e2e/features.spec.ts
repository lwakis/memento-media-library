import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { consoleErrors, seed, stubExternal } from './helpers'

test.use({ serviceWorkers: 'block' })

/* The sprint's features touch platform APIs — share target, Web Crypto, file handlers,
   the clipboard — that a jsdom test can only imitate. These run in a real browser. */

const LIBRARY = JSON.stringify([
  { id: 'dune', title: 'Dune', creator: 'Frank Herbert', kind: 'Book', year: '1965', status: 'Completed', rating: 5, finished: '2026-02-01', genre: 'Sci-fi', pages: '412 / 412', tags: ['sci-fi'], notes: [{ id: 'n1', text: 'A **desert** planet, see [[Dune]]', added: '2026-02-02' }] },
  { id: 'blue', title: 'Blue', creator: 'Joni Mitchell', kind: 'Music Album', year: '1971', status: 'Want to listen', rating: 4, genre: 'Folk' },
  { id: 'next', title: 'Next', creator: 'Someone', kind: 'Book', year: '2020', status: 'Want to read', rating: 0, genre: 'Sci-fi', pages: '300 / 300' },
])

const SHELVES = JSON.stringify([{ id: 'bookshelf', name: 'Bookshelf', subtitle: 'Home', ids: ['dune', 'blue', 'next'], tone: 'walnut' }])

async function openApp(page: Page, hash = '#/home'): Promise<void> {
  await seed(page, { 'memento-onboarding': 'done', 'memento-tour': 'done', 'memento-items': LIBRARY, 'memento-shelves': SHELVES })
  await page.goto(`/${hash}`)
}

test('a shared link opens as a draft and leaves the address clean', async ({ page }) => {
  await stubExternal(page)
  await seed(page, { 'memento-onboarding': 'done', 'memento-tour': 'done' })
  await page.goto('/?title=Dune&text=Frank%20Herbert&url=https%3A%2F%2Fexample.com%2Fdune#/home')
  await expect(page.getByLabel('Title')).toHaveValue('Dune')
  await expect(page.getByLabel('Author / creator')).toHaveValue('Frank Herbert')
  await expect(page).not.toHaveURL(/title=/)
})

test('the command palette is usable from the keyboard alone', async ({ page }) => {
  await openApp(page)
  await page.keyboard.press('Control+p')
  const input = page.getByLabel('Find a command')
  await expect(input).toBeFocused()
  await input.fill('settings')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Make it yours.' })).toBeVisible()
  await expect(page.locator('.command-palette')).toHaveCount(0)

  await page.keyboard.press('Control+p')
  await expect(page.getByLabel('Find a command')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Escape')
  await expect(page.locator('.command-palette')).toHaveCount(0)
})

test('accessibility switches survive a reload', async ({ page }) => {
  await openApp(page, '#/settings')
  await page.getByRole('checkbox', { name: /High contrast/ }).check()
  await page.getByRole('checkbox', { name: /Easy-reading type/ }).check()
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high')
  await expect(page.locator('html')).toHaveAttribute('data-readable', 'on')
  await page.reload()
  await expect(page.getByRole('checkbox', { name: /High contrast/ })).toBeChecked()
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high')
})

test('an encrypted backup round-trips through Web Crypto', async ({ page }) => {
  await openApp(page, '#/settings')
  const errors = consoleErrors(page)
  await page.getByLabel('Backup passphrase').fill('correct horse')
  const download = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Export encrypted/ }).click(),
  ]).then(([file]) => file)
  const path = await download.path()
  const box = JSON.parse(readFileSync(path, 'utf8'))
  expect(Object.keys(box).sort()).toEqual(['data', 'iv', 'salt', 'v'])
  expect(JSON.stringify(box)).not.toContain('Dune')

  await page.getByLabel('Import encrypted backup').setInputFiles(path)
  await expect(page.locator('.encrypted-preview')).toContainText('This backup changes')
  await page.getByRole('button', { name: 'Restore this backup' }).click()
  await expect(page.getByText('Encrypted backup restored')).toBeVisible()
  expect(errors).toEqual([])
})

test('a Calibre CSV lands on the shelves', async ({ page }) => {
  await openApp(page, '#/settings')
  await page.getByLabel('Import Calibre CSV').setInputFiles({
    name: 'calibre.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Title,Authors,Tags,ISBN\nEarthsea,Ursula K. Le Guin,Fantasy,9780547773742\n'),
  })
  await expect(page.locator('.calibre-import .archive-note')).toContainText('1 found')
  await page.goto('/#/library')
  await expect(page.getByRole('button', { name: 'Earthsea' })).toBeVisible()
})

test('a challenge can be created, exported and imported again', async ({ page }) => {
  await openApp(page, '#/collections')
  await page.getByLabel('Challenge title').fill('Classics')
  await page.getByLabel('Challenge tag').fill('sci-fi')
  await page.getByLabel('Challenge target').fill('2')
  await page.getByRole('button', { name: /Create challenge/ }).click()
  await expect(page.locator('.challenge-list')).toContainText('Classics')
  await expect(page.locator('.challenge-list')).toContainText('1 / 2')

  const download = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export Classics' }).click(),
  ]).then(([file]) => file)
  const path = await download.path()
  expect(JSON.parse(readFileSync(path, 'utf8'))).toMatchObject({ app: 'memento-challenge', title: 'Classics', target: 2 })
  await page.getByLabel('Import challenge').setInputFiles(path)
  await expect(page.locator('.challenge-list li')).toHaveCount(2)
  await page.reload()
  await expect(page.locator('.challenge-list li')).toHaveCount(2)
})

test('notes render formatting and jump to a referenced object', async ({ page }) => {
  await openApp(page, '#/notes')
  await expect(page.locator('.notes-page strong')).toHaveText('desert')
  await page.locator('.rich-ref').first().click()
  await expect(page.locator('.detail-modal')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Dune' })).toBeVisible()
})

test('a typo finds the right object without dragging in strangers', async ({ page }) => {
  await openApp(page, '#/search?q=dnue')
  await expect(page.locator('.media-card')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Dune' })).toBeVisible()
})

test('a saved library and a room look persist and can be applied', async ({ page }) => {
  await openApp(page, '#/settings')
  await page.getByLabel('Library name').fill('Home')
  await page.getByRole('button', { name: /Save this library as/ }).click()
  await page.getByLabel('Room look name').fill('Winter')
  await page.getByRole('button', { name: /Save this look/ }).click()
  await page.reload()
  await expect(page.locator('.profile-list')).toContainText('Home')
  await expect(page.locator('.room-look-list')).toContainText('Winter')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.locator('.toast')).toContainText('Applied room look')
})

test('a file handed over by the system opens straight into the archive', async ({ page }) => {
  await seed(page, { 'memento-onboarding': 'done', 'memento-tour': 'done' })
  /* Chromium ships a native launchQueue, so the stub has to replace the property, not assign to it */
  await page.addInitScript(
    "Object.defineProperty(window, 'launchQueue', { configurable: true, value: { setConsumer: (cb) => { window.__handed = cb } } })",
  )
  await page.goto('/#/home')
  const archive = JSON.stringify({ app: 'memento', version: 1, items: [{ id: 'handed', title: 'Handed over', creator: 'OS', kind: 'Book', year: '2026', status: 'Want to read', rating: 0 }], shelves: [] })
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { __handed?: unknown }).__handed)).toBe('function')
  await page.evaluate(async (payload) => {
    const consumer = (window as unknown as { __handed?: (params: { files: { getFile: () => Promise<File> }[] }) => void }).__handed
    await consumer?.({ files: [{ getFile: async () => new File([payload], 'memento.json', { type: 'application/json' }) }] })
  }, archive)
  await expect.poll(() => page.evaluate(() => localStorage.getItem('memento-items') ?? '')).toContain('Handed over')
})

test('pasting an ISBN from the clipboard fills the add form', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openApp(page)
  await page.evaluate(() => navigator.clipboard.writeText('978-0-13-110362-7'))
  await page.getByRole('button', { name: /Add to archive/ }).click()
  await page.getByRole('button', { name: /Paste from clipboard/ }).click()
  await expect(page.getByLabel('ISBN')).toHaveValue('9780131103627')
})
