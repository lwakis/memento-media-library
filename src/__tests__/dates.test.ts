import { describe, expect, it } from 'vitest'
import type { Item } from '../types'
import {
  STATUS_GROUPS, activeStatusFor, addReading, addedAtOf, daysBetween, formatLong, formatMonth, formatShort,
  isoFromShort, lastFinished, latestReading, makeReading, normalizeItem, normalizeItems, pageFromProgress,
  pagesProgress, passCount, progressFromPage, readingSpeed, readingsOf, removeReading, sessionWords, sortByAdded,
  startAnotherReading, statusGroupOf, timelineEvents, updateReading, withDates, withReadings, yearOf, yearSummary,
} from '../lib/dates'

const item = (id: string, patch: Partial<Item> = {}): Item => ({
  id,
  title: id,
  kind: 'Book',
  creator: 'Someone',
  year: '2020',
  cover: '',
  spine: '#999',
  status: 'Completed',
  rating: 4,
  detail: '',
  genre: 'Fiction',
  date: 'Nov 28',
  color: '#999',
  ...patch,
})

describe('the days the archive keeps', () => {
  it('reads the short label it always showed as a real day', () => {
    expect(isoFromShort('Nov 28')).toBe('2026-11-28')
    expect(isoFromShort('Jan 1', 2025)).toBe('2025-01-01')
    expect(isoFromShort('Nov 31')).toBe('2026-11-31')
    expect(isoFromShort('Nope 3')).toBeNull()
    expect(isoFromShort('Nov')).toBeNull()
    expect(isoFromShort(undefined)).toBeNull()
  })

  it('turns a day back into the labels the screens use', () => {
    expect(formatShort('2026-11-28')).toBe('Nov 28')
    expect(formatLong('2026-11-28')).toBe('28 November 2026')
    expect(formatMonth('2026-11-01')).toBe('November 2026')
    expect(yearOf('2026-11-28')).toBe('2026')
    expect(formatShort('nonsense')).toBe('')
    expect(yearOf(undefined)).toBeNull()
  })

  it('counts whole days between two dates, and never goes negative', () => {
    expect(daysBetween('2026-09-28', '2026-10-19')).toBe(21)
    expect(daysBetween('2026-10-19', '2026-09-28')).toBe(0)
    expect(daysBetween(undefined, '2026-09-28')).toBeNull()
  })

  it('knows when an object arrived, even from an old save', () => {
    expect(addedAtOf(item('a', { addedAt: '2026-03-04T10:00:00.000Z' }))).toBe('2026-03-04')
    expect(addedAtOf(item('b', { date: 'Feb 14' }))).toBe('2026-02-14')
    expect(addedAtOf(item('c', { date: 'someday' }))).toBe('2026-01-01')
  })

  it('sorts the newest arrival first, not the last one typed', () => {
    const list = [item('old', { date: 'Jan 02' }), item('new', { date: 'Dec 09' }), item('mid', { date: 'Jun 01' })]
    expect(sortByAdded(list).map((entry) => entry.id)).toEqual(['new', 'mid', 'old'])
  })
})

describe('a pass through an object', () => {
  it('reads the old single pair of dates as one pass', () => {
    const old = item('a', { started: '2026-10-02', finished: '2026-10-19' })
    expect(readingsOf(old)).toHaveLength(1)
    expect(latestReading(old)?.finished).toBe('2026-10-19')
    expect(readingsOf(item('b'))).toEqual([])
    expect(latestReading(item('b'))).toBeNull()
  })

  it('keeps the old fields in step with the latest pass', () => {
    const two = withReadings(item('a'), [makeReading('2026-01-01', '2026-01-09'), makeReading('2026-05-01')])
    expect(two.started).toBe('2026-05-01')
    expect(two.finished).toBeUndefined()
    expect(two.reads).toHaveLength(2)
  })

  it('adds, edits and removes a pass without touching the others', () => {
    const first = withReadings(item('a'), [makeReading('2026-01-01', '2026-01-09')])
    const second = addReading(first, makeReading('2026-05-01'))
    expect(readingsOf(second)).toHaveLength(2)

    const edited = updateReading(second, readingsOf(second)[0].id, { finished: '2026-01-12' })
    expect(readingsOf(edited)[0].finished).toBe('2026-01-12')
    expect(readingsOf(edited)[1].started).toBe('2026-05-01')

    const one = removeReading(edited, readingsOf(edited)[1].id)
    expect(readingsOf(one)).toHaveLength(1)
    expect(one.finished).toBe('2026-01-12')
  })

  it('starts a second pass today and leaves the first alone', () => {
    const first = withReadings(item('a'), [makeReading('2026-01-01', '2026-01-09')])
    const again = startAnotherReading(first)
    expect(readingsOf(again)).toHaveLength(2)
    expect(readingsOf(again)[0].finished).toBe('2026-01-09')
    expect(readingsOf(again)[1].started).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('writes the single pair from the edit form into the latest pass', () => {
    const none = withDates(item('a'), '2026-02-01', '2026-02-09')
    expect(readingsOf(none)).toHaveLength(1)

    const moved = withDates(none, '2026-02-03', '2026-02-11')
    expect(readingsOf(moved)).toHaveLength(1)
    expect(readingsOf(moved)[0].started).toBe('2026-02-03')

    expect(withDates(moved, '2026-02-03', '2026-02-11')).toBe(moved)
    expect(withDates(item('b'))).toEqual(item('b'))
  })

  it('ignores a date that is not a day', () => {
    const odd = withReadings(item('a'), [makeReading('soon', '2026-02-30x')])
    expect(odd.reads?.[0].started).toBeUndefined()
    expect(odd.reads?.[0].finished).toBeUndefined()
  })

  it('counts the passes and remembers the last finish', () => {
    const two = withReadings(item('a'), [makeReading('2026-01-01', '2026-01-09'), makeReading('2026-05-01')])
    expect(passCount(two)).toBe(2)
    expect(lastFinished(two)).toBe('2026-01-09')
    expect(lastFinished(item('b'))).toBeUndefined()
  })
})

describe('pages and speed', () => {
  it('reads a page count out of both shapes the archive uses', () => {
    expect(pagesProgress('412 / 604')).toEqual({ read: 412, total: 604 })
    expect(pagesProgress('Chapter 112 / 349')).toEqual({ read: 112, total: 349 })
    expect(pagesProgress('604')).toEqual({ read: 0, total: 604 })
    expect(pagesProgress('0')).toBeNull()
    expect(pagesProgress('no idea')).toBeNull()
    expect(pagesProgress(undefined)).toBeNull()
  })

  it('keeps the page and the percentage in agreement', () => {
    expect(progressFromPage(302, 604)).toBe(50)
    expect(progressFromPage(9999, 604)).toBe(100)
    expect(progressFromPage(10, 0)).toBe(0)
    expect(pageFromProgress(50, 604)).toBe(302)
    expect(pageFromProgress(120, 604)).toBe(604)
  })

  it('works out how fast the last pass went', () => {
    const speed = readingSpeed(item('a', { pages: '412 / 604', reads: [makeReading('2026-09-28', '2026-10-19')] }))
    expect(speed).toEqual({ days: 21, pages: 604, perDay: 29, reading: expect.objectContaining({ started: '2026-09-28' }) })

    expect(readingSpeed(item('b', { pages: '412 / 604' }))).toBeNull()
    expect(readingSpeed(item('c', { reads: [makeReading('2026-09-28', '2026-10-19')] }))).toBeNull()
  })
})

describe('the timeline', () => {
  const items = [
    item('one', { title: 'One', reads: [makeReading('2026-01-02', '2026-01-12'), makeReading('2026-05-01')] }),
    item('two', { title: 'Two', reads: [makeReading('2025-11-01', '2025-11-20')] }),
  ]

  it('collects every start and finish, newest first', () => {
    const events = timelineEvents(items)
    expect(events.map((event) => `${event.item.id}:${event.kind}:${event.date}`)).toEqual([
      'one:started:2026-05-01',
      'one:finished:2026-01-12',
      'one:started:2026-01-02',
      'two:finished:2025-11-20',
      'two:started:2025-11-01',
    ])
    expect(events[0].pass).toBe(2)
  })

  it('counts what each year held', () => {
    const years = yearSummary([
      ...items,
      item('three', { pages: '100 / 300', reads: [makeReading('2026-02-01', '2026-02-11')] }),
    ])
    expect(years.map((year) => [year.year, year.finished, year.started, year.pages])).toEqual([
      ['2026', 2, 3, 300],
      ['2025', 1, 1, 0],
    ])
  })

  it('has nothing to show for an archive without dates', () => {
    expect(timelineEvents([item('a')])).toEqual([])
    expect(yearSummary([item('a')])).toEqual([])
  })
})

describe('statuses and words', () => {
  it('groups every status the archive can hold', () => {
    expect(STATUS_GROUPS.map((group) => group.id)).toEqual(['reading', 'next', 'done', 'dropped'])
    expect(statusGroupOf('Reading')).toBe('reading')
    expect(statusGroupOf('Watching')).toBe('reading')
    expect(statusGroupOf('In rotation')).toBe('reading')
    expect(statusGroupOf('Backlog')).toBe('next')
    expect(statusGroupOf('Completed')).toBe('done')
    expect(statusGroupOf('Dropped')).toBe('dropped')
    expect(statusGroupOf('Something else')).toBeNull()
    expect(statusGroupOf(undefined)).toBeNull()
  })

  it('names a pass the way each kind deserves', () => {
    expect(sessionWords('Book').title).toBe('Readings')
    expect(sessionWords('Manga').one).toBe('Reading')
    expect(sessionWords('Movie').title).toBe('Viewings')
    expect(sessionWords('TV Series').finished).toBe('Finished watching')
    expect(sessionWords('Game').title).toBe('Playthroughs')
    expect(sessionWords('Music Album').add).toBe('Add another listen')
    expect(sessionWords('Comic').started).toBe('Started reading')
  })

  it('picks the status an object takes when you begin it again', () => {
    expect(activeStatusFor('Book')).toBe('Reading')
    expect(activeStatusFor('Manga')).toBe('Reading')
    expect(activeStatusFor('Movie')).toBe('Watching')
    expect(activeStatusFor('Anime')).toBe('Watching')
    expect(activeStatusFor('Game')).toBe('Playing')
    expect(activeStatusFor('Music Album')).toBe('In rotation')
  })
})

describe('loading an older save', () => {
  it('fills in the arrival day and turns the old dates into a pass', () => {
    const saved = normalizeItem(item('a', { date: 'Mar 04', started: '2026-03-05', finished: '2026-03-20' }))
    expect(saved.addedAt).toBe('2026-03-04')
    expect(saved.reads).toHaveLength(1)
    expect(saved.reads?.[0].started).toBe('2026-03-05')
    expect(saved.started).toBe('2026-03-05')
    expect(saved.finished).toBe('2026-03-20')
  })

  it('is stable when it runs twice', () => {
    const once = normalizeItem(item('a', { date: 'Mar 04', started: '2026-03-05' }))
    expect(normalizeItem(once)).toEqual(once)
    expect(normalizeItems([once])[0]).toEqual(once)
  })

  it('leaves an object without any dates alone', () => {
    const plain = normalizeItem(item('a'))
    expect(plain.reads).toBeUndefined()
    expect(plain.started).toBeUndefined()
  })
})
