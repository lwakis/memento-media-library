import type { Item, Note } from '../types'
import { compareText } from './text'
import { fuzzyFields } from './fuzzy'

export type NoteHit = { item: Item; note: Note }

export type SearchResult = {
  items: Item[]
  notes: NoteHit[]
}

function hits(haystack: string | undefined, needle: string): boolean {
  return !!haystack && haystack.toLowerCase().includes(needle)
}

function scoreOf(item: Item, needle: string): number {
  let score = 0
  const title = item.title?.toLowerCase() ?? ''
  if (title === needle) score += 30
  else if (title.startsWith(needle)) score += 20
  else if (hits(item.title, needle)) score += 10
  if (hits(item.creator, needle)) score += 6
  if (hits(item.series, needle)) score += 5
  if ((item.tags ?? []).some((tag) => hits(tag, needle))) score += 4
  if (hits(item.genre, needle)) score += 2
  if (hits(item.isbn, needle)) score += 8
  if ((item.notes ?? []).some((note) => hits(note.text, needle))) score += 1
  if (score === 0) {
    /* a typo should not hide an object: fall back to a careful edit-distance match */
    const near = fuzzyFields([item.title, item.creator, item.series, item.genre, ...(item.genres ?? []), ...(item.tags ?? [])].filter((value): value is string => typeof value === 'string'), needle)
    if (near >= 40) score = near / 50
  }
  return score
}

/**
 * One query over the whole archive: titles first, then creators, series, labels,
 * genres and the lines you kept. Notes are also returned on their own, because a
 * half-remembered sentence is often the way back to a book.
 */
export function searchLibrary(items: Item[], query: string): SearchResult {
  const needle = query.trim().toLowerCase()
  if (!needle) return { items: [], notes: [] }
  const itemsHit = items
    .map((item) => ({ item, score: scoreOf(item, needle) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || compareText(a.item.title, b.item.title))
    .map((row) => row.item)
  const notes: NoteHit[] = []
  for (const item of items) {
    for (const note of item.notes ?? []) {
      if (hits(note.text, needle)) notes.push({ item, note })
    }
  }
  notes.sort((a, b) => { const x = b.note.added ?? ''; const y = a.note.added ?? ''; return (x < y ? -1 : x > y ? 1 : 0) || compareText(a.item.title, b.item.title) })
  return { items: itemsHit, notes }
}
