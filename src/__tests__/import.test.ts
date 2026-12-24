import { describe, expect, it } from 'vitest'
import type { Item } from '../types'
import {
  clampRating, detectSource, formatDate, importCsv, mergeLibrary, parseCsv, parseSeriesTitle, slugId, stripHtml,
} from '../lib/importers'

const item = (patch: Partial<Item> & { id: string }): Item => ({
  title: patch.id,
  kind: 'Book',
  creator: 'Someone',
  year: '2020',
  cover: 'https://example.com/cover.jpg',
  spine: '#9b7955',
  status: 'Want to read',
  rating: 0,
  detail: '',
  genre: 'Unsorted',
  date: 'Jan 01',
  color: '#9b7955',
  ...patch,
})

const GOODREADS = `Title,Author,ISBN,My Rating,Average Rating,Publisher,Binding,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Bookshelves,Bookshelf,Exclusive Shelf,My Review,Spoiler,Private Notes,Read Count,Owned Copies
"Dune (Dune, #1)",Frank Herbert,="9780441172719",5,4.27,Chilton,Paperback,604,1965,1965,2024/03/12,2024/02/01,"sci-fi, desert",sci-fi,read,"Loved it, ""the spice"" and all.",,A note to self,1,1
"Solaris",Stanisław Lem,,0,3.9,,Paperback,204,1961,1961,,2024/01/05,,,to-read,,,,
, ,,,,,,,,,,,,,,,,
"Berserk, Vol. 1",Kentaro Miura,,5,4.6,,Paperback,240,1989,1989,2024/04/02,2024/03/01,"manga, dark fantasy",manga,read,,,,
`

const LETTERBOXD = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date,Review
2024-03-01,Arrival,2016,https://boxd.it/1,4.5,false,"sci-fi, slow",2024-03-01,"Still cries, every time."
2024-02-01,Perfect Blue,1997,https://boxd.it/2,,,anime,2024-02-01,
2024-01-05,,1999,https://boxd.it/3,3,,,,,
`

describe('the CSV reader', () => {
  it('keeps quoted commas, doubled quotes and newlines inside a cell', () => {
    const rows = parseCsv('a,b\n"one, two","he said ""hi"""\n"line\nbreak",c\n')
    expect(rows).toEqual([
      ['a', 'b'],
      ['one, two', 'he said "hi"'],
      ['line\nbreak', 'c'],
    ])
  })

  it('drops the byte-order mark and blank lines', () => {
    const rows = parseCsv('\uFEFFname,year\n\nDune,1965\n')
    expect(rows).toEqual([
      ['name', 'year'],
      ['Dune', '1965'],
    ])
  })

  it('reads the last row even without a trailing newline', () => {
    expect(parseCsv('a,b\n1,2')).toEqual([['a', 'b'], ['1', '2']])
  })

  it('recognises which service wrote the header', () => {
    expect(detectSource(['Title', 'Author', 'Exclusive Shelf'])).toBe('goodreads')
    expect(detectSource(['Date', 'Name', 'Letterboxd URI'])).toBe('letterboxd')
    expect(detectSource(['Watched Date', 'Name'])).toBe('letterboxd')
    expect(detectSource(['anything', 'else'])).toBeNull()
  })
})

describe('small parsers', () => {
  it('turns a date into a shelf label, and gives up quietly', () => {
    expect(formatDate('2024/03/12')).toBe('Mar 12')
    expect(formatDate('2024-3-2')).toBe('Mar 02')
    expect(formatDate('3/12/2024')).toBe('Mar 12')
    expect(formatDate('')).toBe('')
    expect(formatDate('sometime')).toBe('')
  })

  it('strips the html a review arrives in', () => {
    expect(stripHtml('<p>One<br>two</p><i>three</i> &amp; four &quot;five&quot;')).toBe('One\ntwo\nthree & four "five"')
    expect(stripHtml('')).toBe('')
  })

  it('keeps a rating between zero and five', () => {
    expect(clampRating('4.4')).toBe(4)
    expect(clampRating('9')).toBe(5)
    expect(clampRating('-2')).toBe(0)
    expect(clampRating('')).toBe(0)
    expect(clampRating('nonsense')).toBe(0)
  })

  it('splits a Goodreads series title apart', () => {
    expect(parseSeriesTitle('Dune (Dune, #1)')).toEqual({ title: 'Dune', series: 'Dune', volume: 1 })
    expect(parseSeriesTitle('Berserk, Vol. 1')).toEqual({ title: 'Berserk, Vol. 1' })
    expect(parseSeriesTitle('Omnibus (Run, #1-3)')).toEqual({ title: 'Omnibus', series: 'Run', volume: 1 })
    expect(parseSeriesTitle('  ')).toEqual({ title: '' })
  })

  it('builds a readable id out of a title', () => {
    expect(slugId('Nausicaä of the Valley', '1982')).toBe('nausicaa-of-the-valley-1982')
    expect(slugId('Stanisław Lem', '1961')).toBe('stanislaw-lem-1961')
    expect(slugId('   ', '')).toBe('imported')
  })
})

describe('a Goodreads export', () => {
  const result = importCsv(GOODREADS)

  it('reads every row with a title and skips a blank line', () => {
    expect(result.source).toBe('goodreads')
    expect(result.items).toHaveLength(3)
    expect(result.skipped).toBe(0)
  })

  it('maps a finished book: rating, shelf, pages, dates and the review', () => {
    const dune = result.items[0]
    expect(dune).toMatchObject({
      title: 'Dune',
      kind: 'Book',
      creator: 'Frank Herbert',
      year: '1965',
      status: 'Completed',
      rating: 5,
      progress: 100,
      pages: '604 / 604',
      date: 'Mar 12',
      finished: 'Mar 12',
      series: 'Dune',
      volume: 1,
      genre: 'sci-fi',
    })
    expect(dune.detail).toBe('Loved it, "the spice" and all.')
    expect(dune.tags).toEqual(['sci-fi', 'desert'])
    expect(dune.notes?.[0].text).toBe('A note to self')
  })

  it('maps a to-read book without inventing progress', () => {
    const solaris = result.items[1]
    expect(solaris.status).toBe('Want to read')
    expect(solaris.progress).toBeUndefined()
    expect(solaris.pages).toBeUndefined()
    expect(solaris.date).toBe('Jan 05')
    expect(solaris.detail).toBe('Imported from Goodreads.')
    expect(solaris.notes).toBeUndefined()
  })

  it('maps a dropped book and an unknown shelf without losing either', () => {
    const csv = `Title,Author,Exclusive Shelf,Original Publication Year
"Abandoned",Someone,did-not-finish,2001
"Paused for now",Someone,on-hold,2002
"Halfway through",Someone,currently-reading,2004
,Someone,read,2003
`
    const parsed = importCsv(csv)
    expect(parsed.items.map((i) => i.status)).toEqual(['Dropped', 'Want to read', 'Reading'])
    expect(parsed.skipped).toBe(1)
  })

  it('keeps a title that only looks like a series', () => {
    expect(result.items[2]).toMatchObject({ title: 'Berserk, Vol. 1', series: undefined, tags: ['manga', 'dark fantasy'] })
  })
})

describe('a Letterboxd export', () => {
  const result = importCsv(LETTERBOXD)

  it('reads films, rounds half stars and drops nameless rows', () => {
    expect(result.source).toBe('letterboxd')
    expect(result.items).toHaveLength(2)
    expect(result.skipped).toBe(1)
    expect(result.items[0]).toMatchObject({
      title: 'Arrival',
      kind: 'Movie',
      year: '2016',
      status: 'Completed',
      rating: 5,
      date: 'Mar 01',
      tags: ['sci-fi', 'slow'],
      detail: 'Still cries, every time.',
    })
  })

  it('falls back to a neutral review and no tags', () => {
    expect(result.items[1]).toMatchObject({ title: 'Perfect Blue', rating: 0, detail: 'Imported from Letterboxd.' })
    expect(result.items[1].tags).toEqual(['anime'])
  })
})

describe('reading a file', () => {
  it('refuses a file it does not recognise', () => {
    expect(() => importCsv('a,b\n1,2')).toThrow(/Goodreads or Letterboxd/)
    expect(() => importCsv('')).toThrow(/empty/)
  })

  it('gives every imported object a unique id', () => {
    const rows = 'Title,Author,My Rating,Exclusive Shelf\nDune,Frank Herbert,5,read\nDune,Frank Herbert,4,read\n'
    const items = importCsv(rows).items
    expect(items[0].id).toBe('dune')
    expect(items[1].id).toBe('dune-2')
  })
})

describe('merging an import into the library', () => {
  it('adds what is new and enriches what is already there', () => {
    const existing = [item({ id: 'dune', title: 'Dune', rating: 0, tags: ['desert'] })]
    const incoming = [
      item({ id: 'dune', title: 'Dune', rating: 5, tags: ['desert', 'sci-fi'], series: 'Dune', volume: 1 }),
      item({ id: 'solaris', title: 'Solaris', rating: 4 }),
    ]
    const merged = mergeLibrary(existing, incoming)
    expect(merged.added).toBe(1)
    expect(merged.updated).toBe(1)
    expect(merged.items).toHaveLength(2)
    expect(merged.items[0]).toMatchObject({ id: 'dune', rating: 5, tags: ['desert', 'sci-fi'], series: 'Dune', volume: 1 })
    expect(merged.items[1]).toMatchObject({ id: 'solaris', rating: 4 })
  })

  it('does not lose an existing rating, and never repeats a note', () => {
    const existing = [item({ id: 'dune', title: 'Dune', rating: 4, notes: [{ id: 'n1', text: 'mine', added: '2026-01-01' }] })]
    const incoming = [item({ id: 'dune', title: 'Dune', rating: 5, notes: [{ id: 'n2', text: 'theirs', added: '2026-02-01' }] })]
    const merged = mergeLibrary(existing, incoming)
    expect(merged.items[0].rating).toBe(4)
    expect(merged.items[0].notes?.map((note) => note.text)).toEqual(['mine', 'theirs'])
  })

  it('leaves the library alone when nothing comes in', () => {
    const existing = [item({ id: 'dune', title: 'Dune' })]
    expect(mergeLibrary(existing, [])).toEqual({ items: existing, added: 0, updated: 0 })
  })
})
