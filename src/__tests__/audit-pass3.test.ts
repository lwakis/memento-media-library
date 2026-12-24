import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Item } from '../types'
import { normalizeItem } from '../lib/dates'
import {
  readSnapshot, writeSnapshot, snapshotAgeDays, snapshotDue, SNAPSHOT_KEY,
} from '../lib/autoBackup'
import {
  readTrash, saveTrash, pushTrash, findTrash, dropTrash, clearTrash, TRASH_KEY, TRASH_LIMIT,
} from '../lib/trash'
import { readViews, saveViews, makeView, VIEWS_KEY } from '../lib/views'
import {
  validYear, validPrice, validPages, validIsbn, parseIsbnList, validateDraft, hasIssues,
} from '../lib/validate'
import {
  GOODREADS_COLUMNS, GOODREADS_BINDINGS, LETTERBOXD_COLUMNS, goodreadsRating, letterboxdRating,
  itemsToGoodreadsCsv, itemsToLetterboxdCsv,
} from '../lib/exportCsv'
import { countedKinds, finishedIn, goalProgress, pagesFinishedIn, readGoal, seriesFinishedIn } from '../lib/goal'
import { dictionarySize, readLang, saveLang, t, tr } from '../lib/i18n'
import { resetStorageState } from '../lib/storage'

const item = (patch: Partial<Item> = {}): Item => normalizeItem({
  id: 'x', title: 'A book', kind: 'Book', creator: 'Someone', year: '2024', cover: '', spine: '#000',
  status: 'Completed', rating: 4, detail: '', genre: 'Fiction', date: 'Jan 1', color: '#000', ...patch,
})

afterEach(() => {
  resetStorageState()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('emergency snapshot', () => {
  it('stores a copy, reads it back and knows when it is old', () => {
    expect(readSnapshot()).toBeNull()
    expect(snapshotAgeDays()).toBeNull()
    expect(snapshotDue()).toBe(true)
    const now = Date.parse('2026-06-10T12:00:00Z')
    expect(writeSnapshot([item()], [], { light: 'warm' }, new Date(now).toISOString())).toBe(true)
    const snap = readSnapshot()
    expect(snap?.items).toHaveLength(1)
    expect(snap?.room).toEqual({ light: 'warm' })
    expect(snapshotAgeDays(now)).toBe(0)
    expect(snapshotDue(now)).toBe(false)
    expect(snapshotDue(now + 2 * 86400000)).toBe(true)
    localStorage.setItem(SNAPSHOT_KEY, '{broken')
    expect(readSnapshot()).toBeNull()
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ at: 'nonsense', items: [], shelves: [] }))
    expect(snapshotAgeDays(now)).toBeNull()
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ at: '2026-01-01', items: 'no', shelves: [] }))
    expect(readSnapshot()).toBeNull()
  })
})

describe('recently removed', () => {
  it('keeps a bounded, restorable list of removals', () => {
    expect(readTrash()).toEqual([])
    const one = pushTrash([], [item()], [], 'One')
    expect(one).toHaveLength(1)
    expect(saveTrash(one)).toBe(true)
    expect(readTrash()).toEqual(one)
    expect(findTrash(one, one[0].id)?.label).toBe('One')
    expect(findTrash(one, 'missing')).toBeNull()
    expect(dropTrash(one, one[0].id)).toEqual([])
    const many = pushTrash(one, [item({ id: 'two' })], [], 'Two')
    expect(many).toHaveLength(2)
    expect(pushTrash(many, [], [], 'Nothing')).toBe(many)
    const full = Array.from({ length: TRASH_LIMIT + 4 }, (_, i) => ({ id: `t${i}`, at: '', label: '', items: [item()], shelves: [] }))
    expect(saveTrash(full)).toBe(true)
    expect(readTrash()).toHaveLength(TRASH_LIMIT)
    expect(clearTrash()).toBe(true)
    expect(readTrash()).toEqual([])
    localStorage.setItem(TRASH_KEY, JSON.stringify([{ id: 'bad' }, { id: 'ok', items: [], shelves: [] }]))
    expect(readTrash().map((entry) => entry.id)).toEqual(['ok'])
  })
})

describe('saved views', () => {
  it('remembers a named set of filters', () => {
    expect(readViews()).toEqual([])
    const view = makeView('  rainy films  ', { kind: 'Films', status: 'All', tag: 'All', year: 'All', genre: 'All', shelf: 'All', stars: false, sort: 'Year new' }, 'v1')
    expect(view.name).toBe('rainy films')
    expect(saveViews([view])).toBe(true)
    expect(readViews()).toEqual([view])
    localStorage.setItem(VIEWS_KEY, JSON.stringify([{ id: 'broken' }]))
    expect(readViews()).toEqual([])
  })
})

describe('form guardrails', () => {
  it('accepts empty fields and rejects bad ones', () => {
    expect(validYear()).toBe(true)
    expect(validYear('2024')).toBe(true)
    expect(validYear('24')).toBe(false)
    expect(validPrice()).toBe(true)
    expect(validPrice('18 €')).toBe(true)
    expect(validPrice('€ 12.50')).toBe(true)
    expect(validPrice('free')).toBe(false)
    expect(validPages()).toBe(true)
    expect(validPages('112 / 340')).toBe(true)
    expect(validPages('many')).toBe(false)
  })

  it('checks ISBN checksums and splits a pasted list', () => {
    expect(validIsbn()).toBe(true)
    expect(validIsbn('9780306406157')).toBe(true)
    expect(validIsbn('0306406152')).toBe(true)
    expect(validIsbn('9780306406158')).toBe(false)
    expect(validIsbn('123')).toBe(false)
    const result = parseIsbnList('9780306406157, 0306406152 9780306406157; nope')
    expect(result.valid).toEqual(['9780306406157', '0306406152'])
    expect(result.invalid).toEqual(['nope'])
  })

  it('reports every problem with a draft at once', () => {
    expect(hasIssues(validateDraft({}))).toBe(true)
    const issues = validateDraft({ title: '', year: '24', isbn: 'nope', price: 'free', pages: 'many' })
    expect(Object.keys(issues)).toHaveLength(5)
    expect(hasIssues(validateDraft(item()))).toBe(false)
  })
})

describe('symmetry with the importers', () => {
  it('maps ratings and bindings into the other services' , () => {
    expect(goodreadsRating(-3)).toBe(0)
    expect(goodreadsRating(2.6)).toBe(3)
    expect(goodreadsRating(99)).toBe(5)
    expect(letterboxdRating(-2)).toBe('0')
    expect(letterboxdRating(3.7)).toBe('3.5')
    expect(letterboxdRating(9)).toBe('5')
    expect(GOODREADS_BINDINGS.Hardback).toBe('Hardcover')
    expect(GOODREADS_COLUMNS).toContain('My Rating')
    expect(LETTERBOXD_COLUMNS).toContain('Watched Date')
  })

  it('exports books to Goodreads and films to Letterboxd, skipping the rest', () => {
    const books = [
      item({ title: 'Dune, part one', isbn: '0306406152', publisher: 'Ace', format: 'Paperback', pages: '412 / 604', reads: [{ id: 'r', finished: '2026-01-04' }], notes: [{ id: 'n', text: 'a line', added: '2026-01-05' }] }),
      item({ id: 'film', title: 'Arrival', kind: 'Movie', isbn: '9780306406157', rating: 5, finished: '2026-02-01' }),
    ]
    const goodreads = itemsToGoodreadsCsv(books)
    const [header, row] = goodreads.split('\r\n')
    expect(header).toBe(GOODREADS_COLUMNS.join(','))
    expect(row).toContain('"Dune, part one"')
    expect(row).toContain('0306406152')
    expect(row).toContain('Paperback')
    expect(row).toContain('2026-01-04')
    expect(row).toContain('a line')
    expect(goodreads.split('\r\n')).toHaveLength(2)

    const letterboxd = itemsToLetterboxdCsv(books)
    expect(letterboxd.split('\r\n')).toHaveLength(2)
    expect(letterboxd).toContain('Arrival')
    expect(letterboxd).toContain('5')
    expect(itemsToGoodreadsCsv([]).split('\r\n')).toHaveLength(1)
    expect(itemsToLetterboxdCsv([]).split('\r\n')).toHaveLength(1)
  })
})

describe('a goal that counts what the reader counts', () => {
  it('includes manga by default and can be narrowed', () => {
    const now = new Date('2026-06-01T00:00:00Z')
    const goal = readGoal(now)
    expect(countedKinds(goal)).toEqual(['Book', 'Manga', 'Comic'])
    expect(countedKinds({ year: 2026, books: 1, kinds: ['Book'] })).toEqual(['Book'])
    const library = [
      item({ id: 'm', kind: 'Manga', finished: '2026-01-01', series: 'Berserk', pages: '100 / 200' }),
      item({ id: 'b', finished: '2026-01-02', series: 'Berserk', reads: [{ id: 'r', finished: '2026-01-02', pages: 300 }] }),
    ]
    expect(finishedIn(library, 2026)).toBe(1)
    expect(finishedIn(library, 2026, ['Book', 'Manga'])).toBe(2)
    expect(pagesFinishedIn(library, 2026)).toBe(500)
    expect(seriesFinishedIn(library, 2026)).toBe(1)
    const progress = goalProgress(library, { year: 2026, books: 3, pages: 400, series: 2 })
    expect(progress).toMatchObject({ done: 2, pages: 500, pagesMet: true, series: 1, seriesMet: false, seriesPct: 50 })
    const withMinutes = goalProgress(library, { year: 2026, books: 3, minutes: 100 }, 250)
    expect(withMinutes).toMatchObject({ minutes: 250, minutesMet: true, minutesPct: 100 })
    expect(readGoal(now).kinds).toContain('Manga')
  })
})

describe('the interface in two languages', () => {
  it('translates known strings and leaves the archive untouched', () => {
    expect(readLang()).toBe('en')
    saveLang('ru')
    expect(readLang()).toBe('ru')
    expect(tr('ru', 'Library')).toBe('Библиотека')
    expect(tr('en', 'Library')).toBe('Library')
    expect(tr('ru', 'Dune')).toBe('Dune')
    expect(t('The Room')).toBe('Комната')
    expect(dictionarySize()).toBeGreaterThan(300)
    saveLang('en')
    expect(t('The Room')).toBe('The Room')
  })
})
