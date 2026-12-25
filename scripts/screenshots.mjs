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

function escapeXml(text) {
  return text.replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[char]))
}

function mangaPage(number) {
  const ink = '#1b1714'
  const layouts = [
    [[40, 40, 720, 300], [40, 360, 350, 360], [410, 360, 350, 360], [40, 740, 720, 420]],
    [[40, 40, 350, 520], [410, 40, 350, 250], [410, 310, 350, 250], [40, 580, 720, 580]],
    [[40, 40, 720, 250], [40, 310, 720, 250], [40, 580, 350, 580], [410, 580, 350, 580]],
    [[40, 40, 350, 350], [410, 40, 350, 350], [40, 410, 720, 350], [40, 780, 720, 380]],
  ]
  const panels = layouts[(number - 1) % layouts.length]
  const art = panels.map(([x, y, w, h], index) => {
    const kind = (number + index) % 4
    let detail = ''
    if (kind === 0) {
      detail = Array.from({ length: 14 }, (_, i) => `<line x1="${x + 12}" y1="${y + 18 + i * (h / 16)}" x2="${x + w - 12}" y2="${y + 8 + i * (h / 18)}" stroke="${ink}" stroke-width="1" opacity=".18"/>`).join('')
    } else if (kind === 1) {
      detail = `<circle cx="${x + w * 0.5}" cy="${y + h * 0.45}" r="${Math.min(w, h) * 0.22}" fill="none" stroke="${ink}" stroke-width="3"/><circle cx="${x + w * 0.5}" cy="${y + h * 0.45}" r="${Math.min(w, h) * 0.1}" fill="${ink}"/>`
    } else if (kind === 2) {
      detail = `<path d="M ${x + 20} ${y + h - 20} L ${x + w * 0.35} ${y + h * 0.35} L ${x + w * 0.55} ${y + h * 0.55} L ${x + w * 0.75} ${y + h * 0.25} L ${x + w - 20} ${y + h - 20} Z" fill="${ink}" opacity=".82"/>`
    } else {
      detail = `<path d="M ${x + 20} ${y + 20} Q ${x + w * 0.5} ${y + h * 0.1} ${x + w - 20} ${y + 20}" fill="none" stroke="${ink}" stroke-width="2"/><path d="M ${x + 20} ${y + h - 20} Q ${x + w * 0.5} ${y + h * 0.9} ${x + w - 20} ${y + h - 20}" fill="none" stroke="${ink}" stroke-width="2"/>`
    }
    return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fffdf8" stroke="${ink}" stroke-width="4"/>${detail}</g>`
  }).join('')
  const bubbles = [
    { x: 500, y: 100, text: 'DON' },
    { x: 120, y: 430, text: '...' },
    { x: 520, y: 700, text: 'GOOO' },
    { x: 120, y: 900, text: 'SHHH' },
  ]
  const bubbleSvg = bubbles.map(({ x, y, text }) => `<g><ellipse cx="${x}" cy="${y}" rx="86" ry="42" fill="#fffdf8" stroke="${ink}" stroke-width="3"/><text x="${x}" y="${y + 9}" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="700" fill="${ink}">${escapeXml(text)}</text></g>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200"><rect width="800" height="1200" fill="#f6f1e7"/>${art}${bubbleSvg}<text x="760" y="1180" text-anchor="end" font-family="Georgia, serif" font-size="22" fill="${ink}">${number}</text></svg>`
}

function epubBuffer() {
  const chapters = [
    ['The Lantern', 'The lighthouse had stood at the edge of the map for as long as anyone could remember. Its keeper kept a ledger of every ship that passed, and every ship that did not.'],
    ['The Map Room', 'Behind the lamp room was a smaller room lined with charts. Some showed coastlines that no longer existed. Others showed coastlines that had not yet been drawn.'],
    ['A Quiet Tide', 'On the nights when the sea was still, the keeper read the charts aloud. The words settled over the water like a second, gentler light.'],
    ['The Last Light', 'When the lamp went dark, the ledger was still open. The last line was not a ship, but a name: the one the keeper had been waiting for.'],
  ]
  const chapterFiles = chapters.map(([title, body], index) => ({
    name: `OEBPS/ch${index + 1}.xhtml`,
    data: `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>${title}</title></head><body><h1>${title}</h1><p>${body}</p><p>${body}</p></body></html>`,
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

async function main() {
  mkdirSync(outDir, { recursive: true })
  const tempDir = mkdtempSync(join(tmpdir(), 'memento-shots-'))
  const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port)], { cwd: root, stdio: 'ignore' })
  const browser = await chromium.launch({ executablePath: findChromium() })
  try {
    await waitForServer(base)
    const art = await browser.newPage({ viewport: { width: 800, height: 1200 }, deviceScaleFactor: 1 })
    const pageBuffers = []
    for (let i = 1; i <= 8; i += 1) {
      await art.setContent(`<style>html,body{margin:0;background:#f6f1e7}svg{display:block;width:800px;height:1200px}</style>${mangaPage(i)}`)
      const file = join(tempDir, `page-${i}.png`)
      await art.screenshot({ path: file, type: 'png' })
      pageBuffers.push(readFileSync(file))
    }
    await art.close()
    const cbz = zipStore(pageBuffers.map((data, index) => ({ name: `${String(index + 1).padStart(2, '0')}.png`, data })))
    const epub = epubBuffer()
    const audio = [wavDataUrl(2, 330), wavDataUrl(2, 392), wavDataUrl(2, 440)]

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
    await context.route('**/*', (routeRequest) => {
      const url = routeRequest.request().url()
      if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) return routeRequest.continue()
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
    const openPage = async (url, extra = {}) => {
      const next = await context.newPage()
      await next.clock.setFixedTime(new Date('2026-03-14T09:00:00'))
      await next.emulateMedia({ reducedMotion: 'reduce' })
      if (Object.keys(extra).length) {
        await next.addInitScript((entries) => {
          for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
        }, extra)
      }
      await next.goto(url, { waitUntil: 'commit' })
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
    attach('berserk', [{ id: 'shot-manga', name: 'Berserk Vol. 1.cbz', mime: 'application/zip', size: cbz.length, role: 'comic', storage: 'url', url: dataUrl(cbz, 'application/zip'), addedAt: '2026-01-01' }])
    attach('dune', [{ id: 'shot-epub', name: 'The Lantern.epub', mime: 'application/epub+zip', size: epub.length, role: 'epub', storage: 'url', url: dataUrl(epub, 'application/epub+zip'), addedAt: '2026-01-01' }])
    attach('ram', [
      { id: 'shot-a1', name: '01 Touch.wav', mime: 'audio/wav', size: 0, role: 'audio', storage: 'url', url: audio[0], addedAt: '2026-01-01' },
      { id: 'shot-a2', name: '02 Get Lucky.wav', mime: 'audio/wav', size: 0, role: 'audio', storage: 'url', url: audio[1], addedAt: '2026-01-01' },
      { id: 'shot-a3', name: '03 Instant Crush.wav', mime: 'audio/wav', size: 0, role: 'audio', storage: 'url', url: audio[2], addedAt: '2026-01-01' },
    ])
    await setup.evaluate((next) => localStorage.setItem('memento-items', JSON.stringify(next)), items)
    await setup.close()

    const room = await openPage(`${base}/?shot=room#/room`)
    await room.waitForTimeout(2500)
    const roomCanvas = await room.locator('.room-page canvas').count()
    if (roomCanvas) await room.screenshot({ path: join(outDir, 'room.png') })
    else {
      const home = await openPage(`${base}/?shot=home#/home`)
      await home.waitForSelector('.home-page')
      await home.screenshot({ path: join(outDir, 'home.png') })
      await home.close()
    }
    await room.close()
    console.log('captured room')

    const library = await openPage(`${base}/?shot=library#/library`)
    await library.waitForSelector('.media-card')
    await library.waitForTimeout(600)
    await library.screenshot({ path: join(outDir, 'library.png') })
    await library.close()
    console.log('captured library')

    const dark = await openPage(`${base}/?shot=dark#/library`, { 'memento-theme': 'dark' })
    await dark.waitForSelector('.media-card')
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
    })
    await epubPage.waitForSelector('.media-card')
    await epubPage.locator('.media-card', { hasText: 'Dune' }).first().click()
    await epubPage.getByRole('button', { name: 'Read', exact: true }).click()
    await epubPage.waitForSelector('.media-epub')
    await epubPage.getByRole('button', { name: 'Contents', exact: true }).click()
    await epubPage.waitForSelector('.media-toc-list')
    await epubPage.waitForTimeout(400)
    await epubPage.screenshot({ path: join(outDir, 'reader-epub.png') })
    await epubPage.close()
    console.log('captured reader-epub')

    const mangaShot = await openPage(`${base}/?shot=manga#/library?kind=Manga`, {
      'memento-reader': JSON.stringify({
        theme: 'paper', size: 100, fit: 'page', lineHeight: 1.75, font: 'serif', width: 'narrow',
        justify: false, direction: 'rtl', spread: true, coverOffset: true, vertical: false, autoAdvance: 0,
      }),
    })
    await mangaShot.waitForSelector('.media-card')
    await mangaShot.locator('.media-card', { hasText: 'Berserk, Vol. 1' }).first().click()
    await mangaShot.getByRole('button', { name: 'Read', exact: true }).click()
    await mangaShot.waitForSelector('.media-comic')
    await mangaShot.getByRole('button', { name: 'Next', exact: true }).click()
    await mangaShot.waitForTimeout(500)
    await mangaShot.screenshot({ path: join(outDir, 'reader-manga.png') })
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
    })
    await playerPage.waitForSelector('.media-card')
    await playerPage.locator('.media-card', { hasText: 'Random Access Memories' }).first().click()
    await playerPage.getByRole('button', { name: 'Listen', exact: true }).click()
    await playerPage.waitForSelector('.media-playlist')
    await playerPage.waitForTimeout(500)
    await playerPage.screenshot({ path: join(outDir, 'player.png') })
    await playerPage.close()
    console.log('captured player')

    const phone = await context.newPage()
    await phone.setViewportSize({ width: 390, height: 844 })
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
    await phone.goto(`${base}/?shot=mobile#/library?kind=Manga`, { waitUntil: 'commit' })
    await phone.waitForSelector('.media-card')
    await phone.locator('.media-card', { hasText: 'Berserk, Vol. 1' }).first().click()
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
