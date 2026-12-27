import type { Item } from '../types'
import { KEYS } from './keys'
import { readJson, writeJson } from './storage'

export type ReaderTheme = 'paper' | 'sepia' | 'dark' | 'night' | 'green'
export type ReaderFit = 'width' | 'page' | 'original'
export type ReaderFont = 'serif' | 'sans' | 'literary' | 'mono'
export type ReaderWidth = 'narrow' | 'wide'
export type ReaderDirection = 'ltr' | 'rtl'

export type ReaderPreferences = {
  theme: ReaderTheme
  size: number
  fit: ReaderFit
  lineHeight: number
  font: ReaderFont
  width: ReaderWidth
  justify: boolean
  direction: ReaderDirection
  spread: boolean
  coverOffset: boolean
  vertical: boolean
  autoAdvance: number
}

export type ReaderOverride = Partial<ReaderPreferences>

export type ReaderSettings = ReaderPreferences & {
  overrides?: Record<string, ReaderOverride>
}

export const READER_DEFAULT: ReaderSettings = {
  theme: 'paper',
  size: 100,
  fit: 'width',
  lineHeight: 1.75,
  font: 'serif',
  width: 'narrow',
  justify: false,
  direction: 'ltr',
  spread: false,
  coverOffset: false,
  vertical: false,
  autoAdvance: 0,
}

const THEMES: ReaderTheme[] = ['paper', 'sepia', 'dark', 'night', 'green']
const FONTS: ReaderFont[] = ['serif', 'sans', 'literary', 'mono']
const FITS: ReaderFit[] = ['width', 'page', 'original']

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function readReaderSettings(): ReaderSettings {
  const raw = readJson<Partial<ReaderSettings> | null>(KEYS.reader, null)
  if (!raw || typeof raw !== 'object') return { ...READER_DEFAULT }
  const theme = typeof raw.theme === 'string' && THEMES.includes(raw.theme as ReaderTheme) ? raw.theme as ReaderTheme : READER_DEFAULT.theme
  const size = typeof raw.size === 'number' && Number.isFinite(raw.size) ? clamp(Math.round(raw.size), 80, 160) : READER_DEFAULT.size
  const fit = typeof raw.fit === 'string' && FITS.includes(raw.fit as ReaderFit) ? raw.fit as ReaderFit : READER_DEFAULT.fit
  const lineHeight = typeof raw.lineHeight === 'number' && Number.isFinite(raw.lineHeight)
    ? Math.round(clamp(raw.lineHeight, 1.4, 2.2) * 100) / 100
    : READER_DEFAULT.lineHeight
  const font = typeof raw.font === 'string' && FONTS.includes(raw.font as ReaderFont) ? raw.font as ReaderFont : READER_DEFAULT.font
  const width = raw.width === 'wide' ? 'wide' : 'narrow'
  const justify = raw.justify === true
  const direction = raw.direction === 'rtl' ? 'rtl' : 'ltr'
  const spread = raw.spread === true
  const coverOffset = raw.coverOffset === true
  const vertical = raw.vertical === true
  const autoAdvance = typeof raw.autoAdvance === 'number' && Number.isFinite(raw.autoAdvance)
    ? clamp(Math.round(raw.autoAdvance), 0, 30)
    : READER_DEFAULT.autoAdvance
  const overrides: Record<string, ReaderOverride> = {}
  if (raw.overrides && typeof raw.overrides === 'object' && !Array.isArray(raw.overrides)) {
    for (const [key, value] of Object.entries(raw.overrides)) {
      const override = normalizeOverride(value)
      if (override) overrides[key] = override
    }
  }
  return { theme, size, fit, lineHeight, font, width, justify, direction, spread, coverOffset, vertical, autoAdvance, ...(Object.keys(overrides).length ? { overrides } : {}) }
}

function normalizeOverride(raw: unknown): ReaderOverride | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const row = raw as Record<string, unknown>
  const out: ReaderOverride = {}
  if (typeof row.theme === 'string' && THEMES.includes(row.theme as ReaderTheme)) out.theme = row.theme as ReaderTheme
  if (typeof row.size === 'number' && Number.isFinite(row.size)) out.size = clamp(Math.round(row.size), 80, 160)
  if (typeof row.fit === 'string' && FITS.includes(row.fit as ReaderFit)) out.fit = row.fit as ReaderFit
  if (typeof row.lineHeight === 'number' && Number.isFinite(row.lineHeight)) out.lineHeight = Math.round(clamp(row.lineHeight, 1.4, 2.2) * 100) / 100
  if (typeof row.font === 'string' && FONTS.includes(row.font as ReaderFont)) out.font = row.font as ReaderFont
  if (row.width === 'wide' || row.width === 'narrow') out.width = row.width
  if (typeof row.justify === 'boolean') out.justify = row.justify
  if (row.direction === 'ltr' || row.direction === 'rtl') out.direction = row.direction
  if (typeof row.spread === 'boolean') out.spread = row.spread
  if (typeof row.coverOffset === 'boolean') out.coverOffset = row.coverOffset
  if (typeof row.vertical === 'boolean') out.vertical = row.vertical
  if (typeof row.autoAdvance === 'number' && Number.isFinite(row.autoAdvance)) out.autoAdvance = clamp(Math.round(row.autoAdvance), 0, 30)
  return Object.keys(out).length ? out : null
}

export function saveReaderSettings(settings: ReaderSettings): boolean {
  return writeJson(KEYS.reader, settings)
}

export function readerOverrideKey(item: Item): string {
  const series = item.series?.trim()
  return series ? `series:${series.toLowerCase()}` : `item:${item.id}`
}

export function resolveReaderSettings(settings: ReaderSettings, item: Item): ReaderSettings {
  const override = settings.overrides?.[readerOverrideKey(item)]
  if (!override) return settings
  return { ...settings, ...override, overrides: settings.overrides }
}

export function saveReaderOverride(settings: ReaderSettings, item: Item, patch: ReaderOverride): ReaderSettings {
  const key = readerOverrideKey(item)
  const overrides = { ...(settings.overrides ?? {}), [key]: { ...(settings.overrides?.[key] ?? {}), ...patch } }
  return { ...settings, overrides }
}

export function clearReaderOverride(settings: ReaderSettings, item: Item): ReaderSettings {
  const key = readerOverrideKey(item)
  if (!settings.overrides?.[key]) return settings
  const overrides = { ...settings.overrides }
  delete overrides[key]
  return { ...settings, overrides: Object.keys(overrides).length ? overrides : undefined }
}

export function nextReaderTheme(theme: ReaderTheme): ReaderTheme {
  const index = THEMES.indexOf(theme)
  return THEMES[(index + 1) % THEMES.length]
}

export function stepReaderSize(size: number, delta: number): number {
  return clamp(size + delta, 80, 160)
}

export function stepReaderLineHeight(value: number, delta: number): number {
  return Math.round(clamp(value + delta, 1.4, 2.2) * 100) / 100
}

export function nextReaderFit(fit: ReaderFit): ReaderFit {
  if (fit === 'width') return 'page'
  if (fit === 'page') return 'original'
  return 'width'
}

/** how many pages a turn advances: one for single pages and a cover, two for a spread */
export function comicStep(index: number, spread: boolean, coverOffset: boolean): number {
  if (!spread) return 1
  if (coverOffset && index === 0) return 1
  return 2
}

/** keep a spread aligned to its first page when the cover stands alone */
export function normalizeComicIndex(index: number, spread: boolean, coverOffset: boolean): number {
  const safe = Math.max(0, Math.round(index))
  if (!spread || !coverOffset || safe <= 0) return safe
  return safe % 2 === 0 ? safe - 1 : safe
}

/** the first page, how many pages show together and how far a turn moves */
export function comicRange(index: number, spread: boolean, coverOffset: boolean, total: number): { start: number; count: number; step: number } {
  if (total <= 0) return { start: 0, count: 0, step: 1 }
  const start = Math.min(total - 1, normalizeComicIndex(index, spread, coverOffset))
  const count = !spread ? 1 : coverOffset && start === 0 ? 1 : Math.min(2, total - start)
  return { start, count, step: comicStep(start, spread, coverOffset) }
}

export type ReaderBookmark = {
  id: string
  label: string
  chapter?: number
  scroll?: number
  page?: number
  time?: number
  createdAt: string
}

export type ReadingState = {
  chapter?: number
  scroll?: number
  page?: number
  time?: number
  trackId?: string
  bookmarks?: ReaderBookmark[]
  updatedAt?: string
}

export type ReadingStates = Record<string, ReadingState>

export function readingKey(itemId: string, attachmentId: string): string {
  return `${itemId}:${attachmentId}`
}

function finiteNumber(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return clamp(value, min, max)
}

function normalizeBookmark(raw: unknown): ReaderBookmark | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  if (typeof row.id !== 'string' || typeof row.label !== 'string' || !row.label.trim()) return null
  const bookmark: ReaderBookmark = {
    id: row.id,
    label: row.label.trim(),
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : '',
  }
  const chapter = finiteNumber(row.chapter, 0, 100000)
  const scroll = finiteNumber(row.scroll, 0, 1)
  const page = finiteNumber(row.page, 0, 100000)
  const time = finiteNumber(row.time, 0, 1000000)
  if (chapter !== undefined) bookmark.chapter = Math.round(chapter)
  if (scroll !== undefined) bookmark.scroll = scroll
  if (page !== undefined) bookmark.page = Math.round(page)
  if (time !== undefined) bookmark.time = time
  return bookmark
}

function normalizeReadingState(raw: unknown): ReadingState | null {
  if (!raw || typeof raw !== 'object') return null
  const row = raw as Record<string, unknown>
  const state: ReadingState = {}
  const chapter = finiteNumber(row.chapter, 0, 100000)
  const scroll = finiteNumber(row.scroll, 0, 1)
  const page = finiteNumber(row.page, 0, 100000)
  const time = finiteNumber(row.time, 0, 1000000)
  if (chapter !== undefined) state.chapter = Math.round(chapter)
  if (scroll !== undefined) state.scroll = scroll
  if (page !== undefined) state.page = Math.round(page)
  if (time !== undefined) state.time = time
  if (typeof row.trackId === 'string' && row.trackId) state.trackId = row.trackId
  if (Array.isArray(row.bookmarks)) {
    const bookmarks = row.bookmarks.map(normalizeBookmark).filter((entry): entry is ReaderBookmark => entry !== null)
    if (bookmarks.length) state.bookmarks = bookmarks
  }
  if (typeof row.updatedAt === 'string') state.updatedAt = row.updatedAt
  return state
}

export function readReadingStates(): ReadingStates {
  const raw = readJson<Record<string, unknown> | null>(KEYS.reading, null)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const states: ReadingStates = {}
  for (const [key, value] of Object.entries(raw)) {
    const state = normalizeReadingState(value)
    if (state) states[key] = state
  }
  return states
}

export function readReadingState(key: string): ReadingState | null {
  if (!key) return null
  return readReadingStates()[key] ?? null
}

export function saveReadingState(key: string, patch: Partial<ReadingState>): boolean {
  if (!key) return false
  const states = readReadingStates()
  const current = states[key] ?? {}
  const next: ReadingState = { ...current, ...patch, updatedAt: new Date().toISOString() }
  if (patch.bookmarks === undefined && current.bookmarks) next.bookmarks = current.bookmarks
  states[key] = next
  return writeJson(KEYS.reading, states)
}

let bookmarkCounter = 0

export function addReaderBookmark(key: string, bookmark: Omit<ReaderBookmark, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): ReaderBookmark | null {
  if (!key || !bookmark.label.trim()) return null
  bookmarkCounter += 1
  const entry: ReaderBookmark = {
    ...bookmark,
    id: bookmark.id || `bookmark-${Date.now().toString(36)}-${bookmarkCounter.toString(36)}`,
    label: bookmark.label.trim(),
    createdAt: bookmark.createdAt || new Date().toISOString(),
  }
  const current = readReadingState(key) ?? {}
  const bookmarks = [...(current.bookmarks ?? []), entry]
  return saveReadingState(key, { ...current, bookmarks }) ? entry : null
}

export function removeReaderBookmark(key: string, id: string): boolean {
  if (!key || !id) return false
  const current = readReadingState(key)
  if (!current?.bookmarks?.length) return false
  const bookmarks = current.bookmarks.filter((entry) => entry.id !== id)
  return saveReadingState(key, { ...current, bookmarks })
}

export function clearReadingState(key: string): boolean {
  if (!key) return false
  const states = readReadingStates()
  if (!(key in states)) return false
  delete states[key]
  return writeJson(KEYS.reading, states)
}

export type TextMatch = { index: number; length: number; snippet: string }

export function findTextMatches(text: string, query: string): TextMatch[] {
  const needle = (query || '').trim().toLowerCase()
  if (!needle || !text) return []
  const haystack = text.toLowerCase()
  const matches: TextMatch[] = []
  let from = 0
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from)
    if (index < 0) break
    const start = Math.max(0, index - 40)
    const end = Math.min(text.length, index + needle.length + 60)
    const snippet = `${start > 0 ? '…' : ''}${text.slice(start, end).replace(/\s+/g, ' ').trim()}${end < text.length ? '…' : ''}`
    matches.push({ index, length: needle.length, snippet })
    from = index + Math.max(1, needle.length)
  }
  return matches
}

export function plainTextFromHtml(html: string): string {
  if (!html) return ''
  if (typeof DOMParser !== 'undefined') {
    const spaced = html.replace(/<\/(p|div|h[1-6]|li|blockquote|pre|tr|section|article)>/gi, ' ').replace(/<br\s*\/?>/gi, ' ')
    const doc = new DOMParser().parseFromString(spaced, 'text/html')
    return (doc.body?.textContent || '').replace(/\s+/g, ' ').trim()
  }
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

export function countWords(text: string): number {
  const clean = (text || '').trim()
  return clean ? clean.split(/\s+/).length : 0
}

export function readingMinutes(text: string, wordsPerMinute = 200): number {
  const words = countWords(text)
  if (!words) return 0
  return Math.max(1, Math.ceil(words / Math.max(1, wordsPerMinute)))
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  return `${minutes}:${String(secs).padStart(2, '0')}`
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function inlineMarkdown(text: string): string {
  let out = escapeHtml(text)
  out = out.replace(/`([^`]+)`/g, '<code>$1</code>')
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>')
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
  return out
}

export function plainTextToHtml(source: string): string {
  const blocks = (source || '').replace(/\r\n?/g, '\n').split(/\n{2,}/)
  return blocks.map((block) => `<p>${block.split('\n').map((line) => escapeHtml(line)).join('<br/>')}</p>`).join('\n')
}

export function markdownToHtml(source: string): string {
  const lines = (source || '').replace(/\r\n?/g, '\n').split('\n')
  const out: string[] = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    if (/^```/.test(line)) {
      const code: string[] = []
      index += 1
      while (index < lines.length && !/^```/.test(lines[index])) {
        code.push(lines[index])
        index += 1
      }
      index += 1
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
      continue
    }
    if (!line.trim()) { index += 1; continue }
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      out.push(`<h${level}>${inlineMarkdown(heading[2].trim())}</h${level}>`)
      index += 1
      continue
    }
    if (/^(\*\*\*|---|___)\s*$/.test(line.trim())) {
      out.push('<hr/>')
      index += 1
      continue
    }
    if (/^\s*>\s?/.test(line)) {
      const quote: string[] = []
      while (index < lines.length && /^\s*>\s?/.test(lines[index])) {
        quote.push(lines[index].replace(/^\s*>\s?/, ''))
        index += 1
      }
      out.push(`<blockquote><p>${quote.map(inlineMarkdown).join('<br/>')}</p></blockquote>`)
      continue
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length && /^\s*[-*+]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*+]\s+/, ''))
        index += 1
      }
      out.push(`<ul>${items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join('')}</ul>`)
      continue
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = []
      while (index < lines.length && /^\s*\d+[.)]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+[.)]\s+/, ''))
        index += 1
      }
      out.push(`<ol>${items.map((item) => `<li>${inlineMarkdown(item)}</li>`).join('')}</ol>`)
      continue
    }
    const paragraph: string[] = []
    while (index < lines.length && lines[index].trim() && !/^(#{1,6})\s+/.test(lines[index]) && !/^\s*[-*+]\s+/.test(lines[index]) && !/^\s*\d+[.)]\s+/.test(lines[index]) && !/^\s*>\s?/.test(lines[index]) && !/^```/.test(lines[index])) {
      paragraph.push(lines[index])
      index += 1
    }
    out.push(`<p>${paragraph.map(inlineMarkdown).join('<br/>')}</p>`)
  }
  return out.join('\n')
}
