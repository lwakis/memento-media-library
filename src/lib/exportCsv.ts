import type { Item } from '../types'
import { latestReading, readingsOf } from './dates'

/** one cell, quoted only when it has to be */
export function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value)
  const text = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export const CSV_COLUMNS = [
  'Title', 'Author', 'Kind', 'Year', 'Status', 'Rating', 'Pages', 'Genre', 'Series', 'Volume',
  'Tags', 'Started', 'Finished', 'Added', 'ISBN', 'Publisher', 'Language', 'Format', 'Location',
  'Loaned to', 'Price', 'Notes', 'Description',
] as const

/**
 * The way out. A JSON file is a backup; a CSV is something you can open in a
 * spreadsheet, hand to Goodreads or carry to another app.
 */
export function itemsToCsv(items: Item[]): string {
  const rows = items.map((item) => {
    const last = latestReading(item)
    const notes = (item.notes ?? []).map((note) => `${note.quote ? '“' : ''}${note.text}${note.quote ? '”' : ''}`).join(' | ')
    return [
      item.title,
      item.creator,
      item.kind,
      item.year,
      item.status,
      item.rating || '',
      item.pages ?? '',
      item.genre,
      item.series ?? '',
      item.volume ?? '',
      (item.tags ?? []).join('; '),
      last?.started ?? item.started ?? '',
      last?.finished ?? item.finished ?? '',
      item.addedAt ?? '',
      item.isbn ?? '',
      item.publisher ?? '',
      item.language ?? '',
      item.format ?? '',
      item.location ?? '',
      item.loanedTo ?? '',
      item.price ?? '',
      notes,
      item.detail,
    ].map(csvCell).join(',')
  })
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n')
}

/** every pass through an object is a row too, for anyone counting re-reads */
export function readingsToCsv(items: Item[]): string {
  const rows: string[] = []
  for (const item of items) {
    for (const read of readingsOf(item)) {
      rows.push([item.title, item.kind, read.started ?? '', read.finished ?? '', read.pages ?? ''].map(csvCell).join(','))
    }
  }
  return ['Title,Kind,Started,Finished,Pages', ...rows].join('\r\n')
}

/** Goodreads' import columns, close enough to carry ratings and dates back */
export const GOODREADS_COLUMNS = [
  'Book Id', 'Title', 'Author', 'ISBN', 'ISBN13', 'My Rating', 'Publisher', 'Binding',
  'Number of Pages', 'Year Published', 'Date Read', 'Date Added', 'Bookshelves', 'My Review', 'Read Count',
] as const

export const GOODREADS_BINDINGS: Record<string, string> = {
  Hardback: 'Hardcover', Paperback: 'Paperback', Ebook: 'ebook', Audiobook: 'Audio CD',
  'Box set': 'Hardcover', Vinyl: 'Other', 'Blu-ray': 'Other', DVD: 'Other', Cartridge: 'Other',
}

export function goodreadsRating(rating: number): number {
  return Math.max(0, Math.min(5, Math.round(rating)))
}

export function itemsToGoodreadsCsv(items: Item[]): string {
  const rows = items.filter((item) => ['Book', 'Manga', 'Comic'].includes(item.kind)).map((item) => {
    const last = latestReading(item)
    const pages = item.pages?.match(/\d+/)?.[0] ?? ''
    return [
      '', item.title, item.creator, item.isbn && item.isbn.length === 10 ? item.isbn : '',
      item.isbn && item.isbn.length === 13 ? item.isbn : '', goodreadsRating(item.rating),
      item.publisher ?? '', item.format ? (GOODREADS_BINDINGS[item.format] ?? 'Other') : '',
      pages, /^\d{4}$/.test(item.year) ? item.year : '',
      last?.finished ?? item.finished ?? '', (item.addedAt ?? '').slice(0, 10),
      (item.tags ?? []).join('; '), (item.notes ?? []).map((note) => note.text).join(' | '),
      item.reads?.length ?? (item.finished ? 1 : 0),
    ].map(csvCell).join(',')
  })
  return [GOODREADS_COLUMNS.join(','), ...rows].join('\r\n')
}

/** Letterboxd wants one line per watched film, with a five-point half-star scale */
export const LETTERBOXD_COLUMNS = ['Date', 'Name', 'Year', 'Rating', 'Liked', 'Watched Date', 'Review'] as const

export function letterboxdRating(rating: number): string {
  const half = Math.max(0, Math.min(10, Math.round(rating * 2)))
  return String(half / 2)
}

export function itemsToLetterboxdCsv(items: Item[]): string {
  const rows = items.filter((item) => ['Movie', 'TV Series', 'Anime'].includes(item.kind)).map((item) => {
    const last = latestReading(item)
    const watched = last?.finished ?? item.finished ?? ''
    return [
      watched, item.title, /^\d{4}$/.test(item.year) ? item.year : '', letterboxdRating(item.rating),
      item.rating >= 4 ? 'true' : 'false', watched,
      (item.notes ?? []).map((note) => note.text).join(' | '),
    ].map(csvCell).join(',')
  })
  return [LETTERBOXD_COLUMNS.join(','), ...rows].join('\r\n')
}
