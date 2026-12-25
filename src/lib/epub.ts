import { mimeForName } from './media'
import { readZip } from './zip'

export type EpubChapter = { id: string; title: string; html: string }
export type EpubBook = { title: string; author: string; chapters: EpubChapter[]; urls: string[] }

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
    const href = (node.getAttribute('href') || '').trim().toLowerCase()
    if (href.startsWith('javascript:')) node.removeAttribute('href')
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
  const manifest = new Map<string, { href: string; mediaType: string }>()
  for (const item of Array.from(opf.getElementsByTagName('item'))) {
    const id = item.getAttribute('id') || ''
    const href = item.getAttribute('href') || ''
    if (id && href) manifest.set(id, { href, mediaType: item.getAttribute('media-type') || '' })
  }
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
      })
    }
  } catch (error) {
    urls.forEach((url) => URL.revokeObjectURL(url))
    throw error
  }
  if (!chapters.length) throw new Error('This EPUB has no readable chapters')
  return { title: title || 'Untitled', author, chapters, urls }
}
