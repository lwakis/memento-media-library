import { afterEach, describe, expect, it, vi } from 'vitest'
import { backupDue, daysSinceExport, markExported, readLastExport, snoozeBackup } from '../lib/backup'
import { itemsToCsv, readingsToCsv, csvCell, CSV_COLUMNS } from '../lib/exportCsv'
import { DEFAULT_BOOKS, finishedIn, goalProgress, readGoal, saveGoal } from '../lib/goal'
import { hashFor, parseHash, slugFor, titleFor, PAGES, DEFAULT_PAGE } from '../lib/route'
import { buildSearchIndex, searchLibrary } from '../lib/search'
import { keysWithPrefix, readJson, readRaw, removeRaw, resetStorageState, storageHealthy, writeJson, writeRaw } from '../lib/storage'
import { normalizeItem } from '../lib/dates'
import type { Item } from '../types'

const item = (patch: Partial<Item> = {}): Item => normalizeItem({
  id: 'x', title: 'A book', kind: 'Book', creator: 'Someone', year: '2001', cover: '', spine: '#000',
  status: 'Completed', rating: 4, detail: '', genre: 'Fiction', date: 'Jan 1', color: '#000', ...patch,
})

afterEach(() => {
  resetStorageState()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('hash routes', () => {
  it('round-trips every screen, with the query and kind kept', () => {
    expect(PAGES).toContain('Home')
    for (const page of PAGES) expect(parseHash(hashFor(page)).page).toBe(page)
    const hash = hashFor('Library', { q: '  dune  ', kind: 'Books' })
    expect(hash).toBe('#/library?q=dune&kind=Books')
    expect(parseHash(hash)).toMatchObject({ page: 'Library', q: 'dune', kind: 'Books', status: 'All', stars: false })
    expect(hashFor('Library', { kind: 'All' })).toBe('#/library')
    expect(slugFor('Some new page')).toBe('room')
    expect(parseHash('#/nonsense')).toMatchObject({ page: DEFAULT_PAGE, q: '', kind: 'All' })
    expect(parseHash('#/stats/')).toMatchObject({ page: 'Statistics', q: '', kind: 'All' })
    const full = hashFor('Library', { kind: 'Books', status: 'Reading', tag: 'dune', year: '2024', genre: 'Sci-fi', shelf: 's1', stars: true, sort: 'Year new' })
    expect(parseHash(full)).toMatchObject({ kind: 'Books', status: 'Reading', tag: 'dune', year: '2024', genre: 'Sci-fi', shelf: 's1', stars: true, sort: 'Year new' })
  })

  it('writes a title that tells the tabs apart', () => {
    expect(titleFor('Home')).toBe('Home — Memento')
    expect(titleFor('The Room')).toContain('Memento')
    expect(titleFor('Search', '  dune ')).toBe('“dune” — Memento')
    expect(titleFor('Search')).toBe('Search — Memento')
  })
})

describe('storage that never throws', () => {
  it('reads and writes raw and json, and clears what it owns', () => {
    expect(storageHealthy()).toBe(true)
    expect(writeRaw('k', 'v')).toBe(true)
    expect(readRaw('k')).toBe('v')
    expect(writeJson('j', { a: 1 })).toBe(true)
    expect(readJson('j', null)).toEqual({ a: 1 })
    expect(readJson('missing', 12)).toBe(12)
    localStorage.setItem('broken', '{oops')
    expect(readJson('broken', 'fallback')).toBe('fallback')
    removeRaw('k')
    removeRaw('missing')
    expect(readRaw('k')).toBeNull()
  })

  it('falls back to memory when the browser refuses the store', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked') })
    expect(writeRaw('k', 'v')).toBe(false)
    expect(storageHealthy()).toBe(false)
    expect(readRaw('k')).toBe('v')
    expect(writeJson('j', 1)).toBe(false)
    expect(() => removeRaw('k')).not.toThrow()
    expect(readRaw('k')).toBeNull()
  })

  it('works with no localStorage at all', () => {
    const original = Object.getOwnPropertyDescriptor(window, 'localStorage')
    Object.defineProperty(window, 'localStorage', { configurable: true, get: () => { throw new Error('gone') } })
    try {
      expect(readRaw('k')).toBeNull()
      expect(writeRaw('k', 'v')).toBe(false)
      expect(readJson('k', 7)).toBe(7)
      expect(() => removeRaw('k')).not.toThrow()
      expect(keysWithPrefix('memento-')).toEqual([])
    } finally {
      if (original) Object.defineProperty(window, 'localStorage', original)
    }
  })

  it('lists the keys a prefix owns, including ones only in memory', () => {
    writeRaw('memento-a', '1')
    writeRaw('other', '2')
    expect(keysWithPrefix('memento-')).toEqual(['memento-a'])

    /* a write the browser refused still has to be listed, or a cache can never be cleared */
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    writeRaw('memento-b', '3')
    expect(keysWithPrefix('memento-')).toEqual(['memento-a', 'memento-b'])
    vi.restoreAllMocks()

    vi.spyOn(Storage.prototype, 'key').mockImplementation(() => { throw new Error('no list') })
    expect(keysWithPrefix('memento-')).toEqual(['memento-a', 'memento-b'])
    vi.restoreAllMocks()
  })

  it('says no when the value cannot be turned into json', () => {
    const cyclic: Record<string, unknown> = {}
    cyclic.self = cyclic
    expect(writeJson('c', cyclic)).toBe(false)
    expect(storageHealthy()).toBe(false)
  })
})

describe('one search over the archive', () => {
  it('returns nothing for an empty question', () => {
    expect(searchLibrary([item()], '  ')).toEqual({ items: [], notes: [] })
  })

  it('finds objects by title, creator, series, label, genre, isbn and note', () => {
    const library = [
      item({ id: 'a', title: 'The Dune', notes: [{ id: 'n', text: 'a note about spice', added: '2026-01-01' }] }),
      item({ id: 'b', title: 'Other', creator: 'Frank Herbert', series: 'Dune chronicles', tags: ['dune-ish'], genre: 'Dune fiction', isbn: '123dune' }),
      item({ id: 'c', title: 'Unrelated' }),
    ]
    expect(searchLibrary(library, 'dune').items.map((entry) => entry.id)).toEqual(['b', 'a'])
    expect(searchLibrary(library, 'spice').notes).toHaveLength(1)
    expect(searchLibrary(library, 'Herbert').items[0].id).toBe('b')
    expect(searchLibrary(library, 'chronicles').items[0].id).toBe('b')
    expect(searchLibrary(library, 'dune-ish').items[0].id).toBe('b')
    expect(searchLibrary(library, 'Dune fiction').items[0].id).toBe('b')
    expect(searchLibrary(library, '123dune').items[0].id).toBe('b')
  })

  it('reuses a prebuilt index for repeated queries', () => {
    const library = [
      item({ id: 'a', title: 'The Dune', notes: [{ id: 'n', text: 'a note about spice', added: '2026-01-01' }] }),
      item({ id: 'b', title: 'Other', creator: 'Frank Herbert' }),
    ]
    const index = buildSearchIndex(library)
    expect(searchLibrary(library, 'dune', index).items.map((entry) => entry.id)).toEqual(['a'])
    expect(searchLibrary(library, 'spice', index).notes).toHaveLength(1)
    expect(searchLibrary(library, 'Herbert', index).items[0].id).toBe('b')
  })

  it('sorts notes with the same day by title and tolerates missing dates', () => {
    const library = [
      item({ id: 'a', title: 'Zeta', notes: [{ id: 'n1', text: 'dune note', added: undefined as unknown as string }] }),
      item({ id: 'b', title: 'Alpha', notes: [{ id: 'n2', text: 'dune note', added: '2026-01-01' }] }),
      item({ id: 'c', title: 'Beta', notes: [{ id: 'n3', text: 'dune note', added: '2026-01-01' }] }),
    ]
    expect(searchLibrary(library, 'dune').notes.map((hit) => hit.note.id)).toEqual(['n2', 'n3', 'n1'])
  })

  it('sorts notes newest first and objects by score', () => {
    const library = [
      item({ id: 'a', title: 'Dune', notes: [
        { id: 'old', text: 'dune note', added: '2020-01-01' },
        { id: 'new', text: 'dune note', added: '2025-01-01' },
      ] }),
      item({ id: 'b', title: 'Z Dune', creator: 'Dune' }),
    ]
    const result = searchLibrary(library, 'dune')
    expect(result.items[0].id).toBe('a')
    expect(result.notes.map((hit) => hit.note.id)).toEqual(['new', 'old'])
  })
})

describe('the way out', () => {
  it('quotes only what needs quoting', () => {
    expect(csvCell(null)).toBe('')
    expect(csvCell(42)).toBe('42')
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('a "quote" and a\nline')).toBe('"a ""quote"" and a\nline"')
    expect(CSV_COLUMNS).toContain('ISBN')
  })

  it('exports objects with their latest reading and all the edition fields', () => {
    const csv = itemsToCsv([
      item({
        title: 'A, book', pages: '10 / 100', reads: [{ id: 'r', started: '2025-01-01', finished: '2025-02-01' }],
        notes: [{ id: 'n', text: 'a line', added: '2025-01-02', quote: true }],
        isbn: '123', publisher: 'Press', language: 'English', format: 'Paperback',
        location: 'Top shelf', loanedTo: 'Anna', price: '18 €', tags: ['favourite'],
      }),
    ])
    const [header, row] = csv.split('\r\n')
    expect(header).toBe(CSV_COLUMNS.join(','))
    expect(row).toContain('"A, book"')
    expect(row).toContain('“a line”')
    expect(row).toContain('2025-02-01')
    expect(row).toContain('Top shelf')
    expect(row).toContain('18 €')
    expect(itemsToCsv([]).split('\r\n')).toHaveLength(1)
  })

  it('exports every pass as its own row', () => {
    const csv = readingsToCsv([item({ title: 'Twice', reads: [
      { id: '1', started: '2024-01-01', finished: '2024-02-01', pages: 100 },
      { id: '2', started: '2025-01-01', finished: '2025-02-01', pages: 100 },
    ] })])
    expect(csv.split('\r\n')).toHaveLength(3)
    expect(csv).toContain('2025-02-01')
    expect(readingsToCsv([])).toBe('Title,Kind,Started,Finished,Pages')
  })
})

describe('a year of reading', () => {
  it('reads a goal for this year only, and saves it', () => {
    const now = new Date('2026-06-01T00:00:00Z')
    expect(readGoal(now)).toMatchObject({ year: 2026, books: DEFAULT_BOOKS })
    saveGoal({ year: 2025, books: 40 })
    expect(readGoal(now).books).toBe(DEFAULT_BOOKS)
    saveGoal({ year: 2026, books: 2000 })
    expect(readGoal(now).books).toBe(999)
    saveGoal({ year: 2026, books: -5 })
    expect(readGoal(now).books).toBe(DEFAULT_BOOKS)
    expect(saveGoal({ year: 2026, books: 12 })).toBe(true)
    expect(readGoal(now).books).toBe(12)
    /* a goal written by an older version may carry junk in the kind list */
    saveGoal({ year: 2026, books: 12, kinds: ['Book', 7, null] } as unknown as Parameters<typeof saveGoal>[0])
    expect(readGoal(now).kinds).toEqual(['Book'])
    saveGoal({ year: 2026, books: 12, kinds: [] })
    expect(readGoal(now).kinds?.length).toBeGreaterThan(0)
  })

  it('counts finished passes, including re-reads, and never above a hundred percent', () => {
    const library = [
      item({ id: 'a', reads: [{ id: '1', finished: '2026-01-01' }, { id: '2', finished: '2026-02-01' }, { id: '3', finished: '2025-02-01' }] }),
      item({ id: 'b', finished: '2026-03-01' }),
      item({ id: 'c', kind: 'Movie', finished: '2026-03-01' }),
    ]
    expect(finishedIn(library, 2026)).toBe(3)
    expect(goalProgress(library, { year: 2026, books: 2 })).toMatchObject({ done: 3, target: 2, pct: 100, met: true })
    expect(goalProgress(library, { year: 2026, books: 10 })).toMatchObject({ done: 3, target: 10, pct: 30, met: false })
  })
})

describe('a reminder to make a copy', () => {
  it('remembers an export and a snooze', () => {
    const now = Date.parse('2026-06-30T00:00:00Z')
    expect(backupDue(10, now)).toBe(true)
    expect(daysSinceExport(now)).toBeNull()
    markExported('2026-06-01T00:00:00Z')
    expect(readLastExport()).toBe('2026-06-01T00:00:00Z')
    expect(daysSinceExport(now)).toBe(29)
    expect(backupDue(10, now)).toBe(false)
    expect(backupDue(10, now + 2 * 86400000)).toBe(true)
    markExported('not a date')
    expect(daysSinceExport(now)).toBeNull()
    snoozeBackup(now + 7 * 86400000)
    expect(backupDue(10, now)).toBe(false)
    expect(backupDue(0, now)).toBe(false)
  })
})
