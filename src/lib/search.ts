import type { Item, Note } from '../types'
import { compareText } from './text'
import { fuzzyFields } from './fuzzy'

export type NoteHit = { item: Item; note: Note }

export type SearchResult = {
  items: Item[]
  notes: NoteHit[]
}

type IndexedNote = { note: Note; text: string }

type IndexedItem = {
  item: Item
  title: string
  creator: string
  series: string
  tags: string[]
  genre: string
  isbn: string
  notes: IndexedNote[]
  fuzzy: string[]
}

export type SearchIndex = IndexedItem[]

const lower = (value: string | undefined) => (value ?? '').toLowerCase()

/** Lower-case the searchable fields once, so typing does not redo it for every object. */
export function buildSearchIndex(items: Item[]): SearchIndex {
  return items.map((item) => ({
    item,
    title: lower(item.title),
    creator: lower(item.creator),
    series: lower(item.series),
    tags: (item.tags ?? []).map((tag) => tag.toLowerCase()),
    genre: lower(item.genre),
    isbn: lower(item.isbn),
    notes: (item.notes ?? []).map((note) => ({ note, text: lower(note.text) })),
    fuzzy: [item.title, item.creator, item.series, item.genre, ...(item.genres ?? []), ...(item.tags ?? [])]
      .filter((value): value is string => typeof value === 'string')
      .map((value) => value.toLowerCase()),
  }))
}

function hits(haystack: string, needle: string): boolean {
  return haystack.includes(needle)
}

function scoreOf(entry: IndexedItem, needle: string): number {
  let score = 0
  const title = entry.title
  if (title === needle) score += 30
  else if (title.startsWith(needle)) score += 20
  else if (hits(title, needle)) score += 10
  if (hits(entry.creator, needle)) score += 6
  if (hits(entry.series, needle)) score += 5
  if (entry.tags.some((tag) => hits(tag, needle))) score += 4
  if (hits(entry.genre, needle)) score += 2
  if (hits(entry.isbn, needle)) score += 8
  if (entry.notes.some((note) => hits(note.text, needle))) score += 1
  if (score === 0) {
    /* a typo should not hide an object: fall back to a careful edit-distance match */
    const near = fuzzyFields(entry.fuzzy, needle)
    if (near >= 40) score = near / 50
  }
  return score
}

/**
 * One query over the whole archive: titles first, then creators, series, labels,
 * genres and the lines you kept. Notes are also returned on their own, because a
 * half-remembered sentence is often the way back to a book.
 */
export function searchLibrary(items: Item[], query: string, index?: SearchIndex): SearchResult {
  const needle = query.trim().toLowerCase()
  if (!needle) return { items: [], notes: [] }
  const entries = index ?? buildSearchIndex(items)
  const itemsHit = entries
    .map((entry) => ({ item: entry.item, score: scoreOf(entry, needle) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || compareText(a.item.title, b.item.title))
    .map((row) => row.item)
  const notes: NoteHit[] = []
  for (const entry of entries) {
    for (const { note, text } of entry.notes) {
      if (hits(text, needle)) notes.push({ item: entry.item, note })
    }
  }
  notes.sort((a, b) => { const x = b.note.added ?? ''; const y = a.note.added ?? ''; return (x < y ? -1 : x > y ? 1 : 0) || compareText(a.item.title, b.item.title) })
  return { items: itemsHit, notes }
}
