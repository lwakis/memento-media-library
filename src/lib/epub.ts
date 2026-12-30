import { mimeForName } from './media'
import { readZip } from './zip'

export type EpubChapter = { id: string; title: string; html: string; path: string }
export type EpubTocEntry = { title: string; chapterIndex: number }
export type EpubBook = { title: string; author: string; chapters: EpubChapter[]; toc: EpubTocEntry[]; urls: string[] }

function decodeText(data: Uint8Array): string {
  return new TextDecoder().decode(data)
}

function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Broken EPUB metadata')
  return doc
}

function firstText(doc: Document, names: string[]): string {
  for (const name of names) {
    const nodes = doc.getElementsByTagName(name)
    if (nodes.length && nodes[0].textContent?.trim()) return nodes[0].textContent.trim()
  }
  return ''
}

function findEntry(entries: Map<string, Uint8Array>, path: string): { name: string; data: Uint8Array } | null {
  const exact = entries.get(path)
  if (exact) return { name: path, data: exact }
  const lower = path.toLowerCase()
  for (const [name, data] of entries) {
    if (name.toLowerCase() === lower) return { name, data }
  }
  return null
}

export function resolveZipPath(baseFile: string, href: string): string {
  const cleanHref = (href || '').split('#')[0].split('?')[0]
  const baseParts = baseFile.split('/')
  baseParts.pop()
  const parts = [...baseParts, ...cleanHref.split('/')]
  const out: string[] = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  const joined = out.join('/')
  try {
    return decodeURIComponent(joined)
  } catch {
    return joined
  }
}

function isHtmlItem(href: string, mediaType: string): boolean {
  return mediaType.toLowerCase().includes('html') || /\.x?html?$/i.test(href)
}

function isExternalHref(href: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')
}

export function sanitizeEpubHtml(
  html: string,
  chapterPath: string,
  entries: Map<string, Uint8Array>,
  urls: string[],
): { html: string; title: string } {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script, style, iframe, object, embed, form, link, meta, base').forEach((node) => node.remove())
  doc.querySelectorAll('*').forEach((node) => {
    for (const attr of Array.from(node.attributes)) {
      const name = attr.name.toLowerCase()
      if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction' || name === 'srcset') {
        node.removeAttribute(attr.name)
      }
    }
  })
  doc.querySelectorAll('a[href]').forEach((node) => {
    const raw = (node.getAttribute('href') || '').trim()
    const href = raw.toLowerCase()
    if (href.startsWith('javascript:')) {
      node.removeAttribute('href')
      return
    }
    if (!raw || raw.startsWith('#') || isExternalHref(raw)) return
    const target = resolveZipPath(chapterPath, raw)
    node.setAttribute('data-epub-target', target)
    const hash = raw.indexOf('#')
    if (hash >= 0 && raw.slice(hash + 1)) node.setAttribute('data-epub-anchor', raw.slice(hash + 1))
    node.setAttribute('href', '#')
  })
  doc.querySelectorAll('img[src]').forEach((node) => {
    const src = node.getAttribute('src') || ''
    const path = resolveZipPath(chapterPath, src)
    const entry = findEntry(entries, path)
    if (!entry) {
      node.removeAttribute('src')
      return
    }
    const blob = new Blob([entry.data], { type: mimeForName(entry.name) || 'image/jpeg' })
    const url = URL.createObjectURL(blob)
    urls.push(url)
    node.setAttribute('src', url)
  })
  const title = firstText(doc, ['h1', 'h2', 'h3', 'title'])
  return { html: doc.body ? doc.body.innerHTML : '', title }
}

function chapterIndexFor(chapters: EpubChapter[], path: string): number {
  const clean = path.replace(/^\.\//, '').toLowerCase()
  return chapters.findIndex((chapter) => chapter.path.replace(/^\.\//, '').toLowerCase() === clean)
}

function parseNavToc(entries: Map<string, Uint8Array>, navPath: string, chapters: EpubChapter[]): EpubTocEntry[] {
  const entry = findEntry(entries, navPath)
  if (!entry) return []
  const doc = new DOMParser().parseFromString(decodeText(entry.data), 'text/html')
  const navs = Array.from(doc.querySelectorAll('nav'))
  const tocNav = navs.find((nav) => (nav.getAttribute('epub:type') || nav.getAttribute('type') || '').toLowerCase().includes('toc')) ?? navs[0] ?? doc
  const out: EpubTocEntry[] = []
  for (const link of Array.from(tocNav.querySelectorAll('a[href]'))) {
    const href = (link.getAttribute('href') || '').trim()
    if (!href || isExternalHref(href)) continue
    const path = resolveZipPath(navPath, href)
    const chapterIndex = chapterIndexFor(chapters, path)
    if (chapterIndex < 0) continue
    const title = (link.textContent || '').replace(/\s+/g, ' ').trim() || chapters[chapterIndex].title
    out.push({ title, chapterIndex })
  }
  return out
}

function parseNcxToc(entries: Map<string, Uint8Array>, ncxPath: string, chapters: EpubChapter[]): EpubTocEntry[] {
  const entry = findEntry(entries, ncxPath)
  if (!entry) return []
  const doc = parseXml(decodeText(entry.data))
  const out: EpubTocEntry[] = []
  for (const point of Array.from(doc.getElementsByTagName('navPoint'))) {
    const label = point.getElementsByTagName('navLabel')[0]?.textContent?.replace(/\s+/g, ' ').trim() || ''
    const src = point.getElementsByTagName('content')[0]?.getAttribute('src') || ''
    if (!src || isExternalHref(src)) continue
    const path = resolveZipPath(ncxPath, src)
    const chapterIndex = chapterIndexFor(chapters, path)
    if (chapterIndex < 0) continue
    out.push({ title: label || chapters[chapterIndex].title, chapterIndex })
  }
  return out
}

export async function parseEpub(buffer: ArrayBuffer): Promise<EpubBook> {
  const entries = await readZip(buffer)
  const container = findEntry(entries, 'META-INF/container.xml')
  if (!container) throw new Error('This EPUB has no container.xml')
  const containerDoc = parseXml(decodeText(container.data))
  const rootfile = containerDoc.getElementsByTagName('rootfile')[0]
  const opfPath = rootfile?.getAttribute('full-path') || ''
  if (!opfPath) throw new Error('This EPUB has no package document')
  const opfEntry = findEntry(entries, opfPath)
  if (!opfEntry) throw new Error('This EPUB package is missing')
  const opf = parseXml(decodeText(opfEntry.data))
  const title = firstText(opf, ['dc:title', 'title'])
  const author = firstText(opf, ['dc:creator', 'creator'])
  const manifest = new Map<string, { href: string; mediaType: string; properties: string }>()
  for (const item of Array.from(opf.getElementsByTagName('item'))) {
    const id = item.getAttribute('id') || ''
    const href = item.getAttribute('href') || ''
    if (id && href) manifest.set(id, { href, mediaType: item.getAttribute('media-type') || '', properties: item.getAttribute('properties') || '' })
  }
  const spineNode = opf.getElementsByTagName('spine')[0]
  const spine = Array.from(opf.getElementsByTagName('itemref'))
    .map((item) => item.getAttribute('idref') || '')
    .filter(Boolean)
  if (!spine.length) throw new Error('This EPUB has no chapters')
  const urls: string[] = []
  const chapters: EpubChapter[] = []
  try {
    for (const idref of spine) {
      const item = manifest.get(idref)
      if (!item || !isHtmlItem(item.href, item.mediaType)) continue
      const path = resolveZipPath(opfPath, item.href)
      const entry = findEntry(entries, path)
      if (!entry) continue
      const clean = sanitizeEpubHtml(decodeText(entry.data), path, entries, urls)
      if (!clean.html.trim()) continue
      chapters.push({
        id: idref,
        title: clean.title || `Chapter ${chapters.length + 1}`,
        html: clean.html,
        path,
      })
    }
  } catch (error) {
    urls.forEach((url) => URL.revokeObjectURL(url))
    throw error
  }
  if (!chapters.length) throw new Error('This EPUB has no readable chapters')
  let toc: EpubTocEntry[] = []
  try {
    const navItem = Array.from(manifest.values()).find((item) => item.properties.split(/\s+/).includes('nav'))
    if (navItem) toc = parseNavToc(entries, resolveZipPath(opfPath, navItem.href), chapters)
    if (!toc.length) {
      const spineToc = spineNode?.getAttribute('toc') || ''
      const ncxItem = (spineToc ? manifest.get(spineToc) : undefined)
        ?? Array.from(manifest.values()).find((item) => item.mediaType.toLowerCase() === 'application/x-dtbncx+xml')
      if (ncxItem) toc = parseNcxToc(entries, resolveZipPath(opfPath, ncxItem.href), chapters)
    }
  } catch {
    toc = []
  }
  if (!toc.length) toc = chapters.map((chapter, index) => ({ title: chapter.title, chapterIndex: index }))
  return { title: title || 'Untitled', author, chapters, toc, urls }
}
