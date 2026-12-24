/** Calibre's plain CSV export, mapped onto Memento fields. */
import type { Item, Kind } from '../types'
import { baseItem, cell, columnReader, parseCsv, slugId } from './importers'

function kindOf(value: string): Kind {
  const text = value.toLowerCase()
  if (text.includes('manga')) return 'Manga'
  if (text.includes('comic')) return 'Comic'
  if (text.includes('film') || text.includes('movie')) return 'Movie'
  if (text.includes('music') || text.includes('album')) return 'Music Album'
  if (text.includes('game')) return 'Game'
  return 'Book'
}

export function calibreItems(text: string): Item[] {
  const rows = parseCsv(text)
  if (rows.length < 2) return []
  const header = rows[0].map((value) => value.trim().toLowerCase())
  const at = columnReader(header)
  const read = (row: string[], ...names: string[]): string => cell(row, at(...names))
  return rows.slice(1).filter((row) => read(row, 'title')).map((row) => {
    const title = read(row, 'title')
    const author = read(row, 'authors', 'author')
    const year = read(row, 'publication date', 'published date', 'year').slice(0, 4)
    const genres = read(row, 'tags').split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 6)
    return baseItem({
      id: slugId(title, year), title, kind: kindOf(read(row, 'kind', 'format', 'type')),
      creator: author, year,
      status: 'Want to read', rating: 0, detail: read(row, 'comments', 'description'),
      genre: genres[0] ?? '', genres: genres.length ? genres : undefined, tags: genres.length ? genres : undefined,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit' }).replace(',', ''),
      isbn: read(row, 'isbn') || undefined,
      publisher: read(row, 'publisher') || undefined,
      addedAt: new Date().toISOString(),
    })
  })
}
