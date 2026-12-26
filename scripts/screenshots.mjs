import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium } from '@playwright/test'

const root = resolve(import.meta.dirname, '..')
const outDir = join(root, 'docs', 'screenshots')
const port = 4175
const base = `http://127.0.0.1:${port}`

function findChromium() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH
    || (process.platform === 'darwin'
      ? join(homedir(), 'Library', 'Caches', 'ms-playwright')
      : process.platform === 'win32'
        ? join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'ms-playwright')
        : join(homedir(), '.cache', 'ms-playwright'))
  try {
    const builds = readdirSync(cache).filter((name) => /^chromium-\d+$/.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
    for (const build of builds) {
      for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium', 'chrome-win64/chrome.exe', 'chrome-win/chrome.exe']) {
        const candidate = join(cache, build, rel)
        if (existsSync(candidate)) return candidate
      }
    }
  } catch { /* fall back to Playwright's own browser */ }
  return undefined
}

function crc32(buffer) {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i]
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

/** a tiny stored ZIP writer: enough for a CBZ and an EPUB without adding a dependency */
function zipStore(entries) {
  const chunks = []
  const central = []
  let offset = 0
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8')
    const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8')
    const crc = crc32(data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(name.length, 26)
    chunks.push(local, name, data)
    const cd = Buffer.alloc(46)
    cd.writeUInt32LE(0x02014b50, 0)
    cd.writeUInt16LE(20, 4)
    cd.writeUInt16LE(20, 6)
    cd.writeUInt32LE(crc, 16)
    cd.writeUInt32LE(data.length, 20)
    cd.writeUInt32LE(data.length, 24)
    cd.writeUInt16LE(name.length, 28)
    cd.writeUInt32LE(offset, 42)
    central.push(cd, name)
    offset += local.length + name.length + data.length
  }
  const centralBuffer = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(centralBuffer.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...chunks, centralBuffer, end])
}

function dataUrl(buffer, mime) {
  return `data:${mime};base64,${buffer.toString('base64')}`
}

function wavDataUrl(seconds = 2, frequency = 440) {
  const rate = 8000
  const samples = Math.floor(rate * seconds)
  const buffer = Buffer.alloc(44 + samples * 2)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + samples * 2, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(rate, 24)
  buffer.writeUInt32LE(rate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i += 1) {
    const value = Math.sin((2 * Math.PI * frequency * i) / rate) * 0.25 * (1 - i / samples)
    buffer.writeInt16LE(Math.round(value * 32767), 44 + i * 2)
  }
  return dataUrl(buffer, 'audio/wav')
}

function epubBuffer() {
  const chapters = [
    ['The Lantern', [
      'The lighthouse had stood at the edge of the map for as long as anyone could remember. Its keeper kept a ledger of every ship that passed, and every ship that did not.',
      'The lamp was lit at dusk and trimmed at midnight, and in between the keeper listened to the sea as though it might say something new.',
      'Sailors said the light could be seen from three days out, a small gold pin in the dark. The keeper had never seen it from the water. He only knew the stairs, the oil, the glass, and the long habit of looking out.',
      'On the wall beside the door hung a chart of the coast, drawn by a hand that had not been steady. Some of the names had faded. The keeper had learned to read the empty spaces.',
    ]],
    ['The Map Room', [
      'Behind the lamp room was a smaller room lined with charts. Some showed coastlines that no longer existed. Others showed coastlines that had not yet been drawn.',
      'The keeper kept a brass compass on the table and a cup that was always half full. In the morning the cup was cold. In the evening it was cold again.',
      'One chart had been folded so many times that the creases had become a kind of road. The keeper followed it with a finger whenever the fog came in.',
    ]],
    ['A Quiet Tide', [
      'On the nights when the sea was still, the keeper read the charts aloud. The words settled over the water like a second, gentler light.',
      'The gulls slept on the rail. The bell in the tower hung silent. Even the wind seemed to be listening, and the keeper read a little softer for its sake.',
      'He had been told once that a quiet sea was a sea holding its breath. He did not know if that was true. He only knew that the ledger filled more slowly on those nights.',
    ]],
    ['The Last Light', [
      'When the lamp went dark, the ledger was still open. The last line was not a ship, but a name: the one the keeper had been waiting for.',
      'He climbed the stairs without hurrying. The glass was cold under his hand. Beyond it the horizon had begun to pale, and somewhere below a door opened and closed.',
      'The chart on the wall stirred in the draft. The keeper turned the page, wrote the date, and left the lamp unlit for the first time in forty years.',
    ]],
  ]
  const chapterFiles = chapters.map(([title, paragraphs], index) => ({
    name: `OEBPS/ch${index + 1}.xhtml`,
    data: `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h1>${title}</h1>${paragraphs.map((paragraph) => `<p>${paragraph}</p>`).join('')}</body></html>`,
  }))
  const nav = `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol>${chapters.map(([title], index) => `<li><a href="ch${index + 1}.xhtml">${title}</a></li>`).join('')}</ol></nav></body></html>`
  const opf = `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>The Lantern at the Edge of the Map</dc:title><dc:creator>Mira Vale</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map((_, index) => `<item id="ch${index + 1}" href="ch${index + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')}</manifest><spine>${chapters.map((_, index) => `<itemref idref="ch${index + 1}"/>`).join('')}</spine></package>`
  return zipStore([
    { name: 'mimetype', data: 'application/epub+zip' },
    { name: 'META-INF/container.xml', data: '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>' },
    { name: 'OEBPS/content.opf', data: opf },
    { name: 'OEBPS/nav.xhtml', data: nav },
    ...chapterFiles,
  ])
}

async function waitForServer(url, timeout = 30000) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch { /* not up yet */ }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250))
  }
  throw new Error(`Preview server did not start at ${url}`)
}

async function waitForImages(page, minimum = 1, timeout = 15000, selector = 'img') {
  await page.waitForFunction(({ min, selector }) => {
    const images = Array.from(document.querySelectorAll(selector)).filter((img) => /^(https?:|data:)/.test(img.src))
    if (!images.length) return true
    return images.slice(0, min).every((img) => img.complete && img.naturalWidth > 0)
  }, { min: minimum, selector }, { timeout }).catch(() => {})
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const tempDir = mkdtempSync(join(tmpdir(), 'memento-shots-'))
  const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' })
  const browser = await chromium.launch({ executablePath: findChromium() })
  try {
    await waitForServer(base)
    const mangaDir = join(root, 'scripts', 'assets', 'manga')
    const coverDir = join(root, 'scripts', 'assets', 'covers')
    const pageBuffers = readdirSync(mangaDir)
      .filter((name) => /^page-\d+\.jpg$/.test(name))
      .sort()
      .map((name) => readFileSync(join(mangaDir, name)))
    const cbz = zipStore(pageBuffers.map((data, index) => ({ name: `${String(index + 1).padStart(2, '0')}.jpg`, data })))
    const epub = epubBuffer()
    const audio = [wavDataUrl(10, 330), wavDataUrl(10, 392), wavDataUrl(10, 440)]

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, serviceWorkers: 'block' })
    const coverHosts = new Set([
      'covers.openlibrary.org', 'image.tmdb.org', 'coverartarchive.org',
      'upload.wikimedia.org', 'thumb.wikimedia.org', 'is1-ssl.mzstatic.com',
      'images.unsplash.com', 'books.google.com', 'books.google.ru', 'i.imgur.com',
    ])
    await context.route('**/*', (routeRequest) => {
      const url = routeRequest.request().url()
      if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) return routeRequest.continue()
      try {
        const host = new URL(url).hostname
        if (coverHosts.has(host) || host === 'archive.org' || host.endsWith('.archive.org')) return routeRequest.continue()
      } catch { /* ignore malformed urls */ }
      return routeRequest.abort()
    })
    await context.addInitScript(() => {
      localStorage.setItem('memento-onboarding', 'done')
      localStorage.setItem('memento-tour', 'done')
      localStorage.setItem('memento-theme', 'light')
      localStorage.setItem('memento-language', 'en')
      localStorage.setItem('memento-font-scale', '100')
      localStorage.setItem('memento-last-export', '2026-03-14T09:00:00.000Z')
    })
    const openPage = async (url, extra = {}, abortExternal = false) => {
      const next = await context.newPage()
      await next.clock.setFixedTime(new Date('2026-03-14T09:00:00'))
      await next.emulateMedia({ reducedMotion: 'reduce' })
      if (abortExternal) {
        await next.route('**/*', (routeRequest) => {
          const target = routeRequest.request().url()
          if (target.startsWith(base) || target.startsWith('data:') || target.startsWith('blob:')) return routeRequest.continue()
          return routeRequest.abort()
        })
      }
      if (Object.keys(extra).length) {
        await next.addInitScript((entries) => {
          for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
        }, extra)
      }
      try {
        await next.goto(url, { waitUntil: 'commit', timeout: 15000 })
      } catch {
        await next.goto(url, { waitUntil: 'commit', timeout: 30000 })
      }
      return next
    }

    const setup = await openPage(`${base}/?shot=setup#/library`)
    await setup.waitForSelector('.media-card')
    await setup.waitForFunction(() => localStorage.getItem('memento-items'))
    const items = JSON.parse(await setup.evaluate(() => localStorage.getItem('memento-items')))
    const attach = (id, media) => {
      const item = items.find((entry) => entry.id === id)
      if (item) item.media = media
    }
    const manga = items.find((entry) => entry.id === 'berserk')
    if (manga) {
      manga.title = 'Hokusai Manga, Vol. 1'
      manga.creator = 'Katsushika Hokusai'
      manga.year = '1814'
      manga.cover = dataUrl(readFileSync(join(mangaDir, 'cover.jpg')), 'image/jpeg')
      manga.genre = 'Manga'
      manga.detail = 'Sketches and studies from the master of ukiyo-e.'
    }
    const localCovers = {
      dune: ['dune.jpg', 'image/jpeg'],
      hobbit: ['hobbit.jpg', 'image/jpeg'],
      '1984': ['1984.jpg', 'image/jpeg'],
      namewind: ['namewind.jpg', 'image/jpeg'],
      vagabond: ['vagabond.jpg', 'image/jpeg'],
      vinland: ['vinland.jpg', 'image/jpeg'],
      chainsaw: ['chainsaw.jpg', 'image/jpeg'],
      interstellar: ['interstellar.jpg', 'image/jpeg'],
      blade: ['blade.jpg', 'image/jpeg'],
      arrival: ['arrival.jpg', 'image/jpeg'],
      'blade-runner': ['blade-runner.jpg', 'image/jpeg'],
      'children-of-time': ['children-of-time.jpg', 'image/jpeg'],
      solaris: ['solaris.jpg', 'image/jpeg'],
    }
    for (const [id, [file, mime]] of Object.entries(localCovers)) {
      const item = items.find((entry) => entry.id === id)
      if (item) item.cover = dataUrl(readFileSync(join(coverDir, file)), mime)
    }
    attach('berserk', [{ id: 'shot-manga', name: 'Hokusai Manga, Vol. 1.cbz', mime: 'application/zip', size: cbz.length, role: 'comic', storage: 'url', url: dataUrl(cbz, 'application/zip'), addedAt: '2026-01-01' }])
    attach('dune', [{ id: 'shot-epub', name: 'The Lantern.epub', mime: 'application/epub+zip', size: epub.length, role: 'epub', storage: 'url', url: dataUrl(epub, 'application/epub+zip'), addedAt: '2026-01-01' }])
    attach('ram', [
      { id: 'shot-a1', name: '01 Touch.wav', mime: 'audio/wav', size: 0, role: 'audio', storage: 'url', url: audio[0], addedAt: '2026-01-01' },
      { id: 'shot-a2', name: '02 Get Lucky.wav', mime: 'audio/wav', size: 0, role: 'audio', storage: 'url', url: audio[1], addedAt: '2026-01-01' },
      { id: 'shot-a3', name: '03 Instant Crush.wav', mime: 'audio/wav', size: 0, role: 'audio', storage: 'url', url: audio[2], addedAt: '2026-01-01' },
    ])
    await setup.evaluate((next) => localStorage.setItem('memento-items', JSON.stringify(next)), items)
    await setup.close()

    const room = await openPage(`${base}/?shot=room#/room`)
    await room.waitForTimeout(3500)
    await room.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
    const roomCanvas = await room.locator('.room-page canvas').count()
    if (roomCanvas) await room.screenshot({ path: join(outDir, 'room.png') })
    await room.close()
    console.log('captured room')

    const home = await openPage(`${base}/?shot=home#/home`)
    await home.setViewportSize({ width: 1440, height: 790 })
    await home.waitForSelector('.home-page')
    await home.waitForSelector('.recommend-card')
    await waitForImages(home, 4, 15000, '.recommend-card img')
    await home.waitForTimeout(600)
    await home.screenshot({ path: join(outDir, 'home.png') })
    await home.close()
    console.log('captured home')

    const library = await openPage(`${base}/?shot=library#/library`)
    await library.waitForSelector('.media-card')
    await waitForImages(library, 10, 30000, '.media-card img')
    await library.waitForTimeout(600)
    await library.screenshot({ path: join(outDir, 'library.png') })
    await library.close()
    console.log('captured library')

    const dark = await openPage(`${base}/?shot=dark#/library`, { 'memento-theme': 'dark' })
    await dark.waitForSelector('.media-card')
    await waitForImages(dark, 10, 30000, '.media-card img')
    await dark.waitForTimeout(600)
    await dark.screenshot({ path: join(outDir, 'library-dark.png') })
    await dark.close()
    console.log('captured library-dark')

    const settings = await openPage(`${base}/?shot=settings#/settings`)
    await settings.waitForSelector('.settings-card')
    await settings.waitForTimeout(600)
    await settings.screenshot({ path: join(outDir, 'settings.png') })
    await settings.close()
    console.log('captured settings')

    const epubPage = await openPage(`${base}/?shot=epub#/library?kind=Books`, {
      'memento-reader': JSON.stringify({
        theme: 'sepia', size: 100, fit: 'width', lineHeight: 1.75, font: 'serif', width: 'narrow',
        justify: false, direction: 'ltr', spread: false, coverOffset: false, vertical: false, autoAdvance: 0,
      }),
    }, true)
    await epubPage.waitForSelector('.media-card')
    await epubPage.locator('.media-card', { hasText: 'Dune' }).first().click()
    await epubPage.getByRole('button', { name: 'Read', exact: true }).click()
    await epubPage.waitForSelector('.media-epub')
    await epubPage.getByRole('button', { name: 'Contents', exact: true }).click()
    await epubPage.waitForSelector('.media-toc-list')
    await epubPage.waitForTimeout(400)
    await epubPage.screenshot({ path: join(outDir, 'reader-epub.png') })
    await epubPage.getByRole('button', { name: 'Close panel' }).click()
    await epubPage.getByRole('button', { name: 'Reader settings', exact: true }).click()
    await epubPage.waitForSelector('.media-panel')
    await epubPage.waitForTimeout(300)
    await epubPage.screenshot({ path: join(outDir, 'reader-book-settings.png') })
    await epubPage.close()
    console.log('captured reader-epub')

    const mangaShot = await openPage(`${base}/?shot=manga#/library?kind=Manga`, {
      'memento-reader': JSON.stringify({
        theme: 'paper', size: 100, fit: 'page', lineHeight: 1.75, font: 'serif', width: 'narrow',
        justify: false, direction: 'rtl', spread: true, coverOffset: true, vertical: false, autoAdvance: 0,
      }),
    }, true)
    await mangaShot.waitForSelector('.media-card')
    await mangaShot.locator('.media-card', { hasText: 'Hokusai Manga, Vol. 1' }).first().click()
    await mangaShot.getByRole('button', { name: 'Read', exact: true }).click()
    await mangaShot.waitForSelector('.media-comic')
    await mangaShot.getByRole('button', { name: 'Next', exact: true }).click()
    await mangaShot.waitForTimeout(500)
    await mangaShot.screenshot({ path: join(outDir, 'reader-manga.png') })
    await mangaShot.getByRole('button', { name: 'Reader settings', exact: true }).click()
    await mangaShot.waitForSelector('.media-panel')
    await mangaShot.waitForTimeout(300)
    await mangaShot.screenshot({ path: join(outDir, 'reader-manga-settings.png') })
    await mangaShot.getByRole('button', { name: 'Close panel' }).click()
    await mangaShot.getByRole('button', { name: 'Pages', exact: true }).click()
    await mangaShot.waitForSelector('.media-page-grid')
    await mangaShot.waitForTimeout(400)
    await mangaShot.screenshot({ path: join(outDir, 'reader-manga-pages.png') })
    await mangaShot.close()
    console.log('captured reader-manga')

    const playerPage = await openPage(`${base}/?shot=player#/library?kind=Music`, {
      'memento-reader': JSON.stringify({
        theme: 'paper', size: 100, fit: 'width', lineHeight: 1.75, font: 'serif', width: 'narrow',
        justify: false, direction: 'ltr', spread: false, coverOffset: false, vertical: false, autoAdvance: 0,
      }),
    }, true)
    await playerPage.waitForSelector('.media-card')
    await playerPage.locator('.media-card', { hasText: 'Random Access Memories' }).first().click()
    await playerPage.getByRole('button', { name: 'Listen', exact: true }).click()
    await playerPage.waitForSelector('.media-playlist')
    await playerPage.locator('.media-viewer').getByRole('button', { name: 'Listen in the room', exact: true }).click()
    await playerPage.waitForSelector('.room-player')
    await playerPage.waitForSelector('.room-page canvas', { timeout: 15000 }).catch(() => {})
    await playerPage.waitForTimeout(2500)
    await playerPage.waitForFunction(() => {
      const img = document.querySelector('.room-player-disc img')
      return !img || (img.complete && img.naturalWidth > 0)
    }, null, { timeout: 8000 }).catch(() => {})
    const playButton = playerPage.locator('.room-player').getByRole('button', { name: 'Play', exact: true })
    if (await playButton.count()) await playButton.click()
    await playerPage.mouse.move(20, 20)
    await playerPage.waitForTimeout(800)
    await playerPage.screenshot({ path: join(outDir, 'player.png') })
    await playerPage.close()
    console.log('captured player')

    const phone = await context.newPage()
    await phone.setViewportSize({ width: 390, height: 844 })
    await phone.route('**/*', (routeRequest) => {
      const url = routeRequest.request().url()
      if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) return routeRequest.continue()
      return routeRequest.abort()
    })
    await phone.clock.setFixedTime(new Date('2026-03-14T09:00:00'))
    await phone.emulateMedia({ reducedMotion: 'reduce' })
    await phone.addInitScript((entries) => {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
    }, {
      'memento-reader': JSON.stringify({
        theme: 'paper', size: 100, fit: 'page', lineHeight: 1.75, font: 'serif', width: 'narrow',
        justify: false, direction: 'rtl', spread: false, coverOffset: false, vertical: false, autoAdvance: 0,
      }),
    })
    try {
      await phone.goto(`${base}/?shot=mobile#/library?kind=Manga`, { waitUntil: 'commit', timeout: 15000 })
    } catch {
      await phone.goto(`${base}/?shot=mobile#/library?kind=Manga`, { waitUntil: 'commit', timeout: 30000 })
    }
    await phone.waitForSelector('.media-card')
    await phone.locator('.media-card', { hasText: 'Hokusai Manga, Vol. 1' }).first().click()
    await phone.getByRole('button', { name: 'Read', exact: true }).click()
    await phone.waitForSelector('.media-comic')
    await phone.getByRole('button', { name: 'Next', exact: true }).click()
    await phone.waitForTimeout(500)
    await phone.screenshot({ path: join(outDir, 'reader-manga-mobile.png') })
    await phone.close()
    console.log('captured reader-manga-mobile')

    await context.close()
    console.log(`Screenshots written to ${outDir}`)
  } finally {
    await browser.close()
    server.kill('SIGTERM')
    rmSync(tempDir, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
