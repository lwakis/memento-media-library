import { describe, expect, it } from 'vitest'
import type { Item } from '../types'
import { addNote, cleanNoteText, countNotes, formatNoteDate, makeNote, noteExcerpt, noteSearchText, removeNote, updateNote } from '../lib/notes'
import { addTag, addTags, allTags, hasTag, normalizeTag, removeTag, splitTags, tagCounts, tagSuggestions, taggedWith, topTags } from '../lib/tags'
import { missingVolumes, nextUnread, nextVolume, seriesGroups, seriesLabel, seriesName, seriesStats, siblings, sortVolumes, volumeNumber } from '../lib/series'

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

describe('notes', () => {
  it('trims a note and leaves blank ones out', () => {
    expect(cleanNoteText('  hello  ')).toBe('hello')
    expect(cleanNoteText('a\n\n\n\nb')).toBe('a\n\nb')
    expect(makeNote('   ')).toBeNull()
    expect(makeNote('x'.repeat(2100))?.text).toHaveLength(2000)
  })

  it('keeps a quote with its page and date', () => {
    const note = makeNote('  Fear is the mind-killer.  ', { quote: true, at: 'p. 8', added: '2026-11-28' })
    expect(note).toMatchObject({ text: 'Fear is the mind-killer.', quote: true, at: 'p. 8', added: '2026-11-28' })
    expect(note?.id).toMatch(/^note-/)
  })

  it('leaves the quote flag off a plain note, and stamps it with today', () => {
    const note = makeNote('a thought')
    expect(note?.quote).toBeUndefined()
    expect(note?.at).toBeUndefined()
    expect(note?.added).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('adds without touching the old list, and ignores an empty note', () => {
    const first = addNote(undefined, 'one')
    expect(first).toHaveLength(1)
    const second = addNote(first, 'two', { quote: true })
    expect(first).toHaveLength(1)
    expect(second).toHaveLength(2)
    expect(addNote(second, '   ')).toBe(second)
  })

  it('removes a note by id and keeps the rest', () => {
    const notes = addNote(addNote([], 'one'), 'two')
    const kept = removeNote(notes, notes[0].id)
    expect(kept.map((note) => note.text)).toEqual(['two'])
    expect(removeNote(undefined, 'nothing')).toEqual([])
  })

  it('changes a note in place without touching the others', () => {
    const notes = addNote(addNote([], 'one'), 'two', { quote: true, at: 'p. 12' })
    const edited = updateNote(notes, notes[0].id, { text: '  one, revised  ', at: 'p. 40', quote: true })
    expect(edited[0]).toMatchObject({ text: 'one, revised', at: 'p. 40', quote: true })
    expect(edited[1]).toBe(notes[1])
  })

  it('keeps the old wording when an edit is empty, and ignores an unknown note', () => {
    const notes = addNote([], 'one', { at: 'p. 3' })
    expect(updateNote(notes, notes[0].id, { text: '   ' })).toBe(notes)
    expect(updateNote(notes, 'missing', { text: 'nope' })).toBe(notes)
    expect(updateNote(undefined, 'missing', { text: 'nope' })).toEqual([])
  })

  it('can turn a quote back into a plain note and clear its page', () => {
    const notes = addNote([], 'a line', { quote: true, at: 'p. 9' })
    const plain = updateNote(notes, notes[0].id, { quote: false, at: '' })
    expect(plain[0].quote).toBeUndefined()
    expect(plain[0].at).toBeUndefined()
    expect(plain[0].text).toBe('a line')
  })

  it('counts notes and quotes across the library', () => {
    const library = [
      item({ id: 'a', notes: addNote(addNote([], 'x', { quote: true }), 'y') }),
      item({ id: 'b' }),
      item({ id: 'c', notes: addNote([], 'z', { quote: true }) }),
    ]
    expect(countNotes(library)).toEqual({ notes: 3, quotes: 2 })
  })

  it('flattens a note for a preview and finds it in a search', () => {
    expect(noteExcerpt('one\n  two')).toBe('one two')
    expect(noteExcerpt('x'.repeat(120))).toHaveLength(96)
    expect(noteExcerpt('x'.repeat(120)).endsWith('…')).toBe(true)
    const withNote = item({ id: 'a', notes: addNote([], 'a line about the sea', { at: 'p. 4' }) })
    expect(noteSearchText(withNote)).toContain('sea')
    expect(noteSearchText(withNote)).toContain('p. 4')
    expect(noteSearchText(item({ id: 'b' }))).toBe('')
  })

  it('reads a stored date back as a short label', () => {
    expect(formatNoteDate('2026-11-28')).toBe('Nov 28')
    expect(formatNoteDate('nonsense')).toBe('nonsense')
    expect(formatNoteDate('2026-13-40')).toBe('40')
  })
})

describe('tags', () => {
  it('normalises one spelling per tag', () => {
    expect(normalizeTag('  #Sci-Fi  ')).toBe('sci-fi')
    expect(normalizeTag('dark   fantasy')).toBe('dark fantasy')
    expect(normalizeTag('x'.repeat(40))).toHaveLength(24)
    expect(normalizeTag('   ')).toBe('')
  })

  it('splits a comma list, dropping blanks and duplicates', () => {
    expect(splitTags('sci-fi, 1990s , #noir, sci-fi, ,')).toEqual(['sci-fi', '1990s', 'noir'])
  })

  it('adds a tag once, and stops at the cap', () => {
    expect(addTag(undefined, 'Dune')).toEqual(['dune'])
    const tags = addTag(['dune'], 'dune')
    expect(tags).toEqual(['dune'])
    expect(addTag(tags, 'dune')).toBe(tags)
    expect(addTag(tags, '  ')).toBe(tags)
    const full = Array.from({ length: 12 }, (_, n) => `tag-${n}`)
    expect(addTag(full, 'one more')).toHaveLength(12)
    expect(addTags(undefined, 'a, b')).toEqual(['a', 'b'])
  })

  it('removes a tag and answers whether an item carries one', () => {
    expect(removeTag(['a', 'b'], 'a')).toEqual(['b'])
    expect(removeTag(undefined, 'a')).toEqual([])
    expect(hasTag(item({ id: 'a', tags: ['sci-fi'] }), 'SCI-FI')).toBe(true)
    expect(hasTag(item({ id: 'b' }), 'sci-fi')).toBe(false)
  })

  it('counts tags across the library, biggest first then alphabetically', () => {
    const library = [
      item({ id: 'a', tags: ['sci-fi', 'desert'] }),
      item({ id: 'b', tags: ['sci-fi', 'classic'] }),
      item({ id: 'c', tags: ['classic'] }),
    ]
    expect(tagCounts(library)).toEqual([
      ['classic', 2],
      ['sci-fi', 2],
      ['desert', 1],
    ])
    expect(topTags(library, 1)).toEqual(['classic'])
    expect(allTags(library)).toEqual(['classic', 'sci-fi', 'desert'])
    expect(taggedWith(library, 'desert').map((entry) => entry.id)).toEqual(['a'])
  })

  it('suggests tags the item does not carry yet', () => {
    const library = [item({ id: 'a', tags: ['sci-fi'] }), item({ id: 'b', tags: ['sci-fi', 'noir'] })]
    expect(tagSuggestions(library, ['sci-fi'], 2)).toEqual(['noir'])
    expect(tagSuggestions([], [], 4)).toEqual([])
  })
})

describe('series', () => {
  const run = [
    item({ id: 'v2', series: 'Berserk', volume: 2, status: 'Completed' }),
    item({ id: 'v1', series: 'Berserk', volume: 1, status: 'Reading' }),
    item({ id: 'v4', series: 'Berserk', volume: 4 }),
    item({ id: 'loose' }),
    item({ id: 'other', series: 'Pluto', volume: 1 }),
    item({ id: 'other-2', series: 'Pluto', volume: 2, status: 'Completed' }),
  ]

  it('reads the name and the number, and survives junk', () => {
    expect(seriesName(run[0])).toBe('Berserk')
    expect(seriesName(item({ id: 'x', series: '   ' }))).toBeNull()
    expect(volumeNumber(run[0])).toBe(2)
    expect(volumeNumber(item({ id: 'y', volume: 0 }))).toBeNull()
    expect(volumeNumber(item({ id: 'z', volume: Number.NaN }))).toBeNull()
  })

  it('puts volumes in reading order, unnumbered ones last', () => {
    const mixed = [item({ id: 'c' }), item({ id: 'b', volume: 2 }), item({ id: 'a', volume: 1 }), item({ id: 'd' })]
    expect(sortVolumes(mixed).map((entry) => entry.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(sortVolumes([item({ id: 'z', volume: 1 }), item({ id: 'y' })]).map((entry) => entry.id)).toEqual(['z', 'y'])
  })

  it('walks the run: siblings, the next number and the next unread volume', () => {
    expect(siblings(run, run[0]).map((entry) => entry.id)).toEqual(['v1', 'v2', 'v4'])
    expect(siblings(run, run[3])).toEqual([])
    expect(nextVolume(run, run[1])?.id).toBe('v2')
    expect(nextVolume(run, run[2])).toBeNull()
    expect(nextUnread(run, run[0])?.id).toBe('v4')
    expect(nextUnread(run, run[1])?.id).toBe('v4')
    expect(nextUnread(run, item({ id: 'none' }))).toBeNull()
  })

  it('spots the gaps in a run, but not in an endless one', () => {
    expect(missingVolumes([item({ id: 'a', volume: 1 }), item({ id: 'c', volume: 3 })])).toEqual([2])
    expect(missingVolumes([item({ id: 'a' })])).toEqual([])
    expect(missingVolumes([item({ id: 'a', volume: 1 }), item({ id: 'z', volume: 99 })])).toEqual([])
  })

  it('groups the runs that have more than one volume', () => {
    const groups = seriesGroups(run)
    expect(groups.map((group) => group.name)).toEqual(['Berserk', 'Pluto'])
    expect(groups[0]).toMatchObject({ read: 1, missing: [3], next: expect.objectContaining({ id: 'v1' }) })
    expect(seriesGroups(run, 4)).toEqual([])
    expect(seriesGroups(run, 1)).toHaveLength(2)
  })

  it('counts series, volumes and finished copies', () => {
    expect(seriesStats(run)).toEqual({ series: 2, volumes: 5, finished: 2 })
    expect(seriesStats([item({ id: 'alone' })])).toEqual({ series: 0, volumes: 0, finished: 0 })
  })

  it('labels a copy with its run and number', () => {
    expect(seriesLabel(run[0])).toBe('Berserk · Vol. 2')
    expect(seriesLabel(item({ id: 'x', series: 'Dune' }))).toBe('Dune')
    expect(seriesLabel(item({ id: 'y' }))).toBe('')
  })
})
