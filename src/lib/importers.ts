import type { Item, Kind, Note } from '../types'
import { coverFallback } from '../data/collection'
import { makeNote } from './notes'
import { splitTags } from './tags'
import { MONTHS } from './dates'

export type ImportSource = 'goodreads' | 'letterboxd' | 'calibre'
export type ImportResult = { source: ImportSource; items: Item[]; skipped: number }

export const MAX_CSV_CHARS = 5_000_000
const SYSTEM_SHELVES = ['read', 'currently-reading', 'to-read', 'did-not-finish', 'owned', 'favorites']

/** a small RFC-4180 reader: quotes, doubled quotes, commas and newlines inside cells */
export function parseCsv(text: string): string[][] {
  if (text.length > MAX_CSV_CHARS) throw new Error('That CSV is too large')
  const rows: string[][] = []
  const src = text.replace(/^\uFEFF/, '')
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let i = 0; i < src.length; i += 1) {
    const char = src[i]
    if (quoted) {
      if (char === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i += 1
        } else quoted = false
      } else field += char
      continue
    }
    if (char === '"') quoted = true
    else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char !== '\r') field += char
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''))
}

export function detectSource(header: string[]): ImportSource | null {
  const columns = header.map((cell) => cell.trim().toLowerCase())
  if (columns.includes('exclusive shelf') || columns.includes('my rating')) return 'goodreads'
  if (columns.includes('letterboxd uri') || columns.includes('watched date')) return 'letterboxd'
  return null
}

export function formatDate(raw: string): string {
  const value = (raw || '').trim()
  if (!value) return ''
  const iso = value.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (iso) return `${MONTHS[Number(iso[2]) - 1] || 'Jan'} ${String(Number(iso[3])).padStart(2, '0')}`
  const us = value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/)
  if (us) return `${MONTHS[Number(us[1]) - 1] || 'Jan'} ${String(Number(us[2])).padStart(2, '0')}`
  return ''
}

const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'",
}

export function stripHtml(raw: string): string {
  return (raw || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g, (entity) => HTML_ENTITIES[entity] ?? entity)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function clampRating(value: unknown, max = 5): number {
  const number = Math.round(Number(value))
  if (!Number.isFinite(number) || number < 0) return 0
  return Math.min(max, number)
}

/** "Dune (Dune, #1)" is how Goodreads writes a volume, so split it back apart */
export function parseSeriesTitle(raw: string): { title: string; series?: string; volume?: number } {
  const title = (raw || '').trim()
  const match = title.match(/^(.*?)\s*\((.*?),\s*#?([\d.]+)(?:[–-][\d.]+)?\)$/)
  if (!match) return { title }
  const volume = Number(match[3])
  return {
    title: match[1].trim(),
    series: match[2].trim() || undefined,
    volume: Number.isFinite(volume) ? Math.floor(volume) : undefined,
  }
}

export function slugId(title: string, year?: string): string {
  const base = (title || '')
    .replace(/[łŁ]/g, 'l')
    .replace(/[øØ]/g, 'o')
    .replace(/[đĐ]/g, 'd')
    .replace(/ß/g, 'ss')
    .replace(/[æÆ]/g, 'ae')
    .replace(/[œŒ]/g, 'oe')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  const suffix = year && /^\d{4}$/.test(year) ? `-${year}` : ''
  return `${base || 'imported'}${suffix}`
}

function uniqueId(title: string, year: string, used: Set<string>): string {
  const base = slugId(title, year)
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}-${n}`)) n += 1
  return `${base}-${n}`
}

export const columnReader = (header: string[]) => (...names: string[]) => {
  for (const name of names) {
    const at = header.indexOf(name)
    if (at >= 0) return at
  }
  return -1
}

export const cell = (row: string[], at: number): string => (at >= 0 ? (row[at] || '').trim() : '')

const statusForShelf = (shelf: string): string => {
  switch (shelf) {
    case 'currently-reading':
      return 'Reading'
    case 'read':
      return 'Completed'
    case 'did-not-finish':
      return 'Dropped'
    default:
      return 'Want to read'
  }
}

export function baseItem(patch: Partial<Item> & { title: string; kind: Kind; id: string }): Item {
  return {
    creator: 'Unknown creator',
    year: 'n.d.',
    cover: coverFallback,
    spine: '#9b7955',
    status: 'Want to read',
    rating: 0,
    detail: '',
    genre: 'Unsorted',
    date: 'Jan 01',
    color: '#9b7955',
    ...patch,
  }
}

function readGoodreads(rows: string[][]): ImportResult {
  const header = rows[0].map((cellValue) => cellValue.trim().toLowerCase())
  const at = columnReader(header)
  const titleAt = at('title')
  const authorAt = at('author')
  const ratingAt = at('my rating')
  const yearAt = at('original publication year', 'year published')
  const readAt = at('date read')
  const addedAt = at('date added')
  const shelfAt = at('exclusive shelf')
  const reviewAt = at('my review')
  const shelvesAt = at('bookshelves')
  const pagesAt = at('number of pages')
  const notesAt = at('private notes')

  const items: Item[] = []
  const used = new Set<string>()
  let skipped = 0

  rows.slice(1).forEach((row) => {
    const parsed = parseSeriesTitle(cell(row, titleAt))
    if (!parsed.title) {
      skipped += 1
      return
    }
    const shelf = cell(row, shelfAt)
    const status = statusForShelf(shelf)
    const completed = status === 'Completed'
    const year = cell(row, yearAt)
    const pages = Number(cell(row, pagesAt))
    const review = stripHtml(cell(row, reviewAt))
    const privateNotes = stripHtml(cell(row, notesAt))
    const tags = splitTags(cell(row, shelvesAt))
      .filter((tag) => !SYSTEM_SHELVES.includes(tag))
      .slice(0, 12)
    const id = uniqueId(parsed.title, year, used)
    used.add(id)
    const finished = completed ? formatDate(cell(row, readAt)) : ''
    const kept = privateNotes ? makeNote(privateNotes, { added: finished || undefined }) : null

    items.push(
      baseItem({
        id,
        title: parsed.title,
        kind: 'Book',
        creator: cell(row, authorAt) || 'Unknown author',
        year: year || 'n.d.',
        status,
        rating: clampRating(cell(row, ratingAt)),
        progress: completed ? 100 : undefined,
        detail: review || 'Imported from Goodreads.',
        genre: tags[0] || 'Unsorted',
        date: formatDate(cell(row, readAt)) || formatDate(cell(row, addedAt)) || 'Jan 01',
        pages: completed && pages > 0 ? `${pages} / ${pages}` : undefined,
        tags: tags.length ? tags : undefined,
        series: parsed.series,
        volume: parsed.volume,
        finished: finished || undefined,
        notes: kept ? [kept] : undefined,
      }),
    )
  })

  return { source: 'goodreads', items, skipped }
}

function readLetterboxd(rows: string[][]): ImportResult {
  const header = rows[0].map((cellValue) => cellValue.trim().toLowerCase())
  const at = columnReader(header)
  const nameAt = at('name')
  const yearAt = at('year')
  const ratingAt = at('rating')
  const watchedAt = at('watched date')
  const dateAt = at('date')
  const reviewAt = at('review')
  const tagsAt = at('tags')

  const items: Item[] = []
  const used = new Set<string>()
  let skipped = 0

  rows.slice(1).forEach((row) => {
    const title = cell(row, nameAt)
    if (!title) {
      skipped += 1
      return
    }
    const year = cell(row, yearAt)
    const review = stripHtml(cell(row, reviewAt))
    const tags = splitTags(cell(row, tagsAt))
    const id = uniqueId(title, year, used)
    used.add(id)

    items.push(
      baseItem({
        id,
        title,
        kind: 'Movie',
        creator: 'Unknown director',
        year: year || 'n.d.',
        status: 'Completed',
        rating: clampRating(cell(row, ratingAt)),
        progress: 100,
        detail: review || 'Imported from Letterboxd.',
        genre: tags[0] || 'Unsorted',
        date: formatDate(cell(row, watchedAt)) || formatDate(cell(row, dateAt)) || 'Jan 01',
        tags: tags.length ? tags : undefined,
        color: '#8b735e',
        spine: '#8b735e',
      }),
    )
  })

  return { source: 'letterboxd', items, skipped }
}

export function importCsv(text: string): ImportResult {
  const rows = parseCsv(text)
  if (rows.length < 1) throw new Error('That file is empty')
  const source = detectSource(rows[0])
  if (!source) throw new Error('That does not look like a Goodreads or Letterboxd export')
  return source === 'goodreads' ? readGoodreads(rows) : readLetterboxd(rows)
}

const libraryKey = (item: Item): string => `${item.kind}|${item.title.trim().toLowerCase()}`

const union = (a?: string[], b?: string[]): string[] | undefined => {
  const merged = [...new Set([...(a || []), ...(b || [])])]
  return merged.length ? merged : undefined
}

/** readings and status entries are histories: keep every distinct event from both sides */
function mergeHistory<T>(a?: T[], b?: T[], keyOf?: (entry: T) => string): T[] | undefined {
  const left = a || []
  const right = b || []
  if (!left.length && !right.length) return undefined
  const seen = new Set<string>()
  const result: T[] = []
  ;[...left, ...right].forEach((entry) => {
    const key = keyOf ? keyOf(entry) : JSON.stringify(entry)
    if (seen.has(key)) return
    seen.add(key)
    result.push(entry)
  })
  return result
}

const readingKey = (entry: { id?: string; started?: string; finished?: string; pages?: number }) =>
  `${entry.id ?? ''}|${entry.started ?? ''}|${entry.finished ?? ''}|${entry.pages ?? ''}`
const statusKey = (entry: { at?: string; status?: string }) => `${entry.at ?? ''}|${entry.status ?? ''}`
const noteKey = (entry: Note) => `${entry.id}|${entry.text}|${entry.added}`

/** importing twice should not double the shelf: known titles are enriched, not added again */
export function mergeLibrary(existing: Item[], incoming: Item[]): { items: Item[]; added: number; updated: number } {
  const items = [...existing]
  const byKey = new Map<string, number>()
  items.forEach((item, index) => byKey.set(libraryKey(item), index))
  const used = new Set(items.map((item) => item.id))
  let added = 0
  let updated = 0

  incoming.forEach((item) => {
    const key = libraryKey(item)
    const at = byKey.get(key)
    if (at === undefined) {
      const id = used.has(item.id) ? uniqueId(item.title, item.year, used) : item.id
      used.add(id)
      items.push({ ...item, id })
      byKey.set(key, items.length - 1)
      added += 1
      return
    }
    const current = items[at]
    items[at] = {
      ...current,
      rating: current.rating || item.rating,
      tags: union(current.tags, item.tags),
      notes: mergeHistory(current.notes, item.notes, noteKey),
      progress: current.progress ?? item.progress,
      finished: current.finished || item.finished,
      series: current.series || item.series,
      volume: current.volume ?? item.volume,
      reads: mergeHistory(current.reads, item.reads, readingKey),
      statusLog: mergeHistory(current.statusLog, item.statusLog, statusKey),
      customFields: mergeHistory(current.customFields, item.customFields, (entry) => entry.label),
      addedAt: current.addedAt || item.addedAt,
      location: current.location || item.location,
      loanedTo: current.loanedTo || item.loanedTo,
    }
    updated += 1
  })

  return { items, added, updated }
}
