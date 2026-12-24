/** Calibre's plain CSV export, mapped onto Memento fields. */
import type { Item, Kind } from '../types'
import { parseCsv, slugId } from './importers'
import { coverFallback } from '../data/collection'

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
  const header = rows[0].map((cell) => cell.trim().toLowerCase())
  const at = (row: string[], ...names: string[]): string => {
    for (const name of names) {
      const index = header.indexOf(name)
      if (index >= 0) return (row[index] ?? '').trim()
    }
    return ''
  }
  return rows.slice(1).filter((row) => at(row, 'title')).map((row) => {
    const title = at(row, 'title')
    const author = at(row, 'authors', 'author')
    const year = at(row, 'publication date', 'published date', 'year').slice(0, 4)
    const genres = at(row, 'tags').split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 6)
    return {
      id: slugId(title, year), title, kind: kindOf(at(row, 'kind', 'format', 'type')),
      creator: author, year, cover: coverFallback, spine: '#9b7955',
      status: 'Want to read', rating: 0, detail: at(row, 'comments', 'description'),
      genre: genres[0] ?? '', genres: genres.length ? genres : undefined, tags: genres.length ? genres : undefined,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit' }).replace(',', ''),
      color: '#9b7955', isbn: at(row, 'isbn') || undefined,
      publisher: at(row, 'publisher') || undefined,
      addedAt: new Date().toISOString(),
    }
  })
}
