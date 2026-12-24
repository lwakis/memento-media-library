import { describe, expect, it, beforeEach, vi } from 'vitest'
import { parseSharedText, readShareQuery, sharedDraft } from '../lib/share'
import { parseClipboard } from '../lib/clipboardAdd'
import { fuzzyFields, fuzzyScore } from '../lib/fuzzy'
import { readingVelocity } from '../lib/velocity'
import { rouletteOptions, spin } from '../lib/roulette'
import { inlineMarkdown, referencedTitles } from '../lib/markdown'
import { clearWishlist, readWishlist, saveWishlist, toggleWish, wishFromItem } from '../lib/wishlist'
import { clearHistory, pushHistory, readHistory, saveHistory } from '../lib/searchHistory'
import { applyA11y, readA11y, saveA11y } from '../lib/a11y'
import { reviewYears, yearReview } from '../lib/review'
import { clearProfiles, makeProfile, readProfiles, saveProfiles, upsertProfile } from '../lib/profiles'
import { addFocusSession, clearFocusLog, focusMinutes, readFocusLog, saveFocusLog } from '../lib/focusLog'
import { calibreItems } from '../lib/calibre'
import { decryptBackup, diffArchives, encryptBackup } from '../lib/backupCrypto'
import { challengeDone, challengeFile, clearChallenges, makeChallenge, parseChallenge, readChallenges, saveChallenges } from '../lib/challenges'
import { recommend } from '../lib/recommend'
import { clearRoomPresets, makeRoomPreset, readRoomPresets, saveRoomPresets, upsertPreset } from '../lib/roomPresets'
import { archiveNameOf, isArchiveFile, readHandedFile } from '../lib/fileHandling'
import { filterCommands } from '../lib/commands'
import { makeItem, makeShelf } from '../test/factories'
import { DEFAULT_ROOM } from '../room/config'

describe('share target helpers', () => {
  it('parses shared text with a link and lines', () => {
    expect(parseSharedText('Dune\nFrank Herbert\nhttps://example.com/dune')).toEqual({ title: 'Dune', creator: 'Frank Herbert', url: 'https://example.com/dune' })
    expect(parseSharedText('Only title')).toEqual({ title: 'Only title', creator: '', url: '' })
  })
  it('reads share query and builds a draft', () => {
    expect(readShareQuery('')).toBeNull()
    expect(readShareQuery('?x=1')).toBeNull()
    const shared = readShareQuery('?title=Dune&text=Frank%20Herbert&url=https%3A%2F%2Fex.com')
    expect(shared?.title).toBe('Dune')
    expect(sharedDraft(shared!)).toEqual({ title: 'Dune', creator: 'Frank Herbert', detail: 'https://ex.com\nFrank Herbert', isbn: '' })
    expect(sharedDraft({ title: '', text: '1234567890123', url: '', kind: '' })).toEqual({ title: '1234567890123', creator: '', detail: '', isbn: '1234567890123' })
    expect(sharedDraft({ title: '', text: '', url: 'https://ex.com/thing', kind: '' }).title).toBe('ex.com')
    expect(sharedDraft({ title: '', text: '', url: 'not a url', kind: '' }).title).toBe('')
  })
})

describe('clipboard quick add', () => {
  it('recognises an ISBN', () => {
    expect(parseClipboard('')).toEqual({ isbn: '', url: '', title: '', creator: '' })
    expect(parseClipboard('978-0-13-110362-7').isbn).toBe('9780131103627')
  })
  it('recognises a link and title/creator lines', () => {
    expect(parseClipboard('Dune — Frank Herbert\nhttps://ex.com')).toEqual({ isbn: '', url: 'https://ex.com', title: 'Dune', creator: 'Frank Herbert' })
    expect(parseClipboard('Dune\nFrank Herbert')).toEqual({ isbn: '', url: '', title: 'Dune', creator: 'Frank Herbert' })
  })
})

describe('fuzzy search', () => {
  it('scores substrings and typos', () => {
    expect(fuzzyScore('Dune', '')).toBe(0)
    expect(fuzzyScore('Dune', 'dune')).toBe(100)
    expect(fuzzyScore('Dune', 'duen')).toBeGreaterThan(0)
    expect(fuzzyScore('Dune', 'zzzz')).toBe(0)
    expect(fuzzyScore('VeryLongTitle', 'verylongtitel')).toBeGreaterThan(0)
    expect(fuzzyScore('a', 'longquery')).toBe(0)
    expect(fuzzyFields(['', 'Dune', 'Frank'], 'dun')).toBeGreaterThan(0)
    expect(fuzzyFields([], 'x')).toBe(0)
  })
  it('accepts a swapped pair but does not match a different short word', () => {
    expect(fuzzyScore('Dune', 'dnue')).toBeGreaterThan(0)
    expect(fuzzyScore('Blue', 'dnue')).toBe(0)
    expect(fuzzyScore('Blue', 'bluu')).toBeGreaterThan(0)
  })
})

describe('reading velocity', () => {
  it('counts finished passes in the last 30 days and projects', () => {
    const now = new Date('2026-03-20T00:00:00Z')
    const done = makeItem({ id: 'a', pages: '100 / 300', status: 'Completed', finished: '2026-03-10', reads: [{ id: 'r', started: '2026-03-01', finished: '2026-03-10' }] })
    const open = makeItem({ id: 'b', pages: '50 / 300', status: 'Reading', progress: 50, reads: [] })
    const old = makeItem({ id: 'c', pages: '200', status: 'Completed', finished: '2024-01-01', reads: [{ id: 'r2', finished: '2024-01-01' }] })
    const pace = readingVelocity([done, open, old], now)
    expect(pace.finished).toBe(1)
    expect(pace.pages).toBe(300)
    expect(pace.perDay).toBeCloseTo(10)
    expect(pace.etaDays).toBe(15)
    const idle = readingVelocity([makeItem({ id: 'd', status: 'Reading', pages: '10 / 100', progress: 0, reads: [] })], now)
    expect(idle.etaDays).toBeNull()
    const noPages = readingVelocity([makeItem({ id: 'e', status: 'Completed', pages: undefined, finished: '2026-03-10', reads: [{ id: 'r3', finished: '2026-03-10' }] })], now)
    expect(noPages.pages).toBe(0)
  })
  it('does not count a book that was only started', () => {
    const now = new Date('2026-03-20T00:00:00Z')
    const started = makeItem({ id: 's', pages: '10 / 400', status: 'Reading', reads: [{ id: 'r', started: '2026-03-18' }] })
    const pace = readingVelocity([started], now)
    expect(pace.finished).toBe(0)
    expect(pace.pages).toBe(0)
    expect(pace.etaDays).toBeNull()
  })
})

describe('roulette', () => {
  it('picks from candidates with an injectable random', () => {
    expect(spin([])).toBeNull()
    const list = [1, 2, 3]
    expect(spin(list, () => 0)).toBe(1)
    expect(spin(list, () => 0.999)).toBe(3)
    const items = [
      makeItem({ id: '1', status: 'Want to read' }),
      makeItem({ id: '2', status: 'Reading' }),
      makeItem({ id: '3', status: 'Completed' }),
    ]
    expect(rouletteOptions(items).map((item) => item.id)).toEqual(['1'])
    expect(rouletteOptions(items, 'reading').map((item) => item.id)).toEqual(['2'])
  })
})

describe('inline markdown', () => {
  it('splits bold, italic, code and references safely', () => {
    expect(inlineMarkdown('plain **bold** *it* `code` [[Dune]] tail').map((p) => p.style)).toEqual(['plain', 'bold', 'plain', 'italic', 'plain', 'code', 'plain', 'reference', 'plain'])
    expect(inlineMarkdown('')).toEqual([])
    expect(inlineMarkdown('no markup')).toEqual([{ text: 'no markup', style: 'plain' }])
    expect(referencedTitles('see [[Dune]] and [[Foundation]]')).toEqual(['Dune', 'Foundation'])
  })
})

describe('wishlist and search history', () => {
  beforeEach(() => { localStorage.clear() })
  it('reads, toggles and saves wishes', () => {
    expect(readWishlist()).toEqual([])
    const item = makeItem({ id: 'w1', title: 'Wish', price: '¥90' })
    const one = toggleWish([], item)
    expect(one).toHaveLength(1)
    expect(saveWishlist(one)).toBe(true)
    expect(readWishlist()).toHaveLength(1)
    expect(toggleWish(one, item)).toEqual([])
    expect(wishFromItem(item).price).toBe('¥90')
    clearWishlist()
    expect(readWishlist()).toEqual([])
  })
  it('keeps recent searches capped and deduped', () => {
    expect(readHistory()).toEqual([])
    expect(pushHistory('a', [])).toEqual([])
    expect(pushHistory('  ', ['kept'])).toEqual(['kept'])
    expect(pushHistory('', ['kept'])).toEqual(['kept'])
    expect(pushHistory(undefined as unknown as string, ['kept'])).toEqual(['kept'])
    let history: string[] = []
    for (let i = 0; i < 15; i += 1) history = pushHistory(`query ${i}`, history)
    expect(history).toHaveLength(12)
    expect(pushHistory('QUERY 14', history)[0]).toBe('QUERY 14')
    expect(pushHistory('QUERY 14', history)).toHaveLength(12)
    expect(saveHistory(history)).toBe(true)
    expect(readHistory()).toHaveLength(12)
    clearHistory()
    expect(readHistory()).toEqual([])
  })
})

describe('accessibility prefs', () => {
  beforeEach(() => { localStorage.clear() })
  it('reads, saves and applies flags', () => {
    expect(readA11y()).toEqual({ contrast: false, readable: false })
    expect(saveA11y({ contrast: true, readable: true })).toBe(true)
    expect(readA11y()).toEqual({ contrast: true, readable: true })
    applyA11y({ contrast: true, readable: false })
    expect(document.documentElement.dataset.contrast).toBe('high')
    expect(document.documentElement.dataset.readable).toBe('off')
    applyA11y({ contrast: false, readable: true })
    expect(document.documentElement.dataset.contrast).toBe('normal')
    expect(document.documentElement.dataset.readable).toBe('on')
  })

  it('skips applying flags when there is no document', () => {
    vi.stubGlobal('document', undefined)
    try {
      expect(() => applyA11y({ contrast: true, readable: true })).not.toThrow()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('year in review', () => {
  it('aggregates the year and lists years', () => {
    const items = [
      makeItem({ id: 'a', kind: 'Book', status: 'Completed', finished: '2025-04-01', genre: 'Sci-fi', creator: 'Herbert', rating: 5, pages: '100 / 300', notes: [{ id: 'n', text: 'hi', added: '2025-04-02' }] }),
      makeItem({ id: 'b', kind: 'Book', status: 'Completed', finished: '2025-06-01', genre: 'Sci-fi', creator: 'Herbert', rating: 4, pages: '200', notes: [] }),
      makeItem({ id: 'c', kind: 'Movie', status: 'Completed', finished: '2024-01-01', genre: 'Drama', creator: 'X', rating: 5 }),
    ]
    const review = yearReview(items, 2025)
    expect(review.finished).toBe(2)
    expect(review.pages).toBe(500)
    expect(review.fiveStars).toBe(1)
    expect(review.notes).toBe(1)
    expect(review.topGenres[0]).toEqual(['Sci-fi', 2])
    expect(review.topCreators[0]).toEqual(['Herbert', 2])
    expect(yearReview(items, 2025, { year: 2025, books: 5, kinds: ['Book', 'Movie'] }).finished).toBe(2)
    expect(reviewYears(items)).toEqual([2025, 2024])
    expect(reviewYears([makeItem({ finished: 'unknown' })])).toEqual([])
  })
  it('counts a year an object was reread in, not only the latest pass', () => {
    const reread = makeItem({
      id: 'r', kind: 'Book', status: 'Completed', finished: '2026-01-10', genre: 'Fantasy', creator: 'Le Guin', rating: 5,
      reads: [{ id: 'p1', finished: '2024-05-01' }, { id: 'p2', finished: '2026-01-10' }],
    })
    const review = yearReview([reread], 2024)
    expect(review.finished).toBe(1)
    expect(review.fiveStars).toBe(1)
    expect(review.topGenres).toEqual([['Fantasy', 1]])
    expect(review.topCreators).toEqual([['Le Guin', 1]])
    expect(reviewYears([reread])).toEqual([2026, 2024])
  })
})

describe('profiles and room presets', () => {
  beforeEach(() => { localStorage.clear() })
  it('stores, upserts and clears profiles', () => {
    expect(readProfiles()).toEqual([])
    const shelf = makeShelf({ id: 's1' })
    const one = makeProfile('Home', [makeItem()], [shelf], DEFAULT_ROOM, 'p1')
    expect(saveProfiles([one])).toBe(true)
    expect(readProfiles()).toHaveLength(1)
    const two = makeProfile('Work', [], [], undefined, 'p2')
    expect(upsertProfile([one], two)).toHaveLength(2)
    expect(upsertProfile([one], { ...one, name: 'Updated' })[0].name).toBe('Updated')
    clearProfiles()
    expect(readProfiles()).toEqual([])
  })
  it('stores, upserts and clears room looks', () => {
    expect(readRoomPresets()).toEqual([])
    const preset = makeRoomPreset('Winter', DEFAULT_ROOM, 'r1')
    expect(saveRoomPresets([preset])).toBe(true)
    expect(readRoomPresets()).toHaveLength(1)
    const other = makeRoomPreset('Summer', DEFAULT_ROOM, 'r2')
    expect(upsertPreset([preset], other)).toHaveLength(2)
    expect(upsertPreset([preset], { ...preset, name: 'Renamed' })[0].name).toBe('Renamed')
    clearRoomPresets()
    expect(readRoomPresets()).toEqual([])
  })
})

describe('focus log', () => {
  beforeEach(() => { localStorage.clear() })
  it('adds sessions and totals minutes', () => {
    expect(readFocusLog()).toEqual([])
    let log = addFocusSession([], 25, new Date().toISOString())
    expect(log).toHaveLength(1)
    log = addFocusSession(log, 0.2)
    expect(log[1].minutes).toBe(1)
    expect(focusMinutes(log)).toBe(26)
    expect(focusMinutes(log, 0)).toBe(0)
    expect(saveFocusLog(log)).toBe(true)
    expect(readFocusLog()).toHaveLength(2)
    clearFocusLog()
    expect(readFocusLog()).toEqual([])
  })
})

describe('calibre csv', () => {
  it('maps rows into items and ignores bad files', () => {
    expect(calibreItems('')).toEqual([])
    const csv = 'Title,Authors,ISBN,Publisher,Tags,Publication Date,Format,Comments\nDune,Frank Herbert,9780441172719,Ace,"Sci-fi, Classic",1965,Book,"A desert planet"\nManga One,Someone,,,Manga,2001,Manga,\n\n'
    const items = calibreItems(csv)
    expect(items).toHaveLength(2)
    expect(items[0].title).toBe('Dune')
    expect(items[0].genre).toBe('Sci-fi')
    expect(items[0].tags).toEqual(['Sci-fi', 'Classic'])
    expect(items[0].isbn).toBe('9780441172719')
    expect(items[0].publisher).toBe('Ace')
    expect(items[0].year).toBe('1965')
    expect(items[1].kind).toBe('Manga')
    expect(calibreItems('Title\n').length).toBe(0)
  })
})

describe('challenges', () => {
  beforeEach(() => { localStorage.clear() })
  it('creates, saves, parses and counts progress', () => {
    expect(readChallenges()).toEqual([])
    const challenge = makeChallenge('Classics', '#Classic', 2, 2025)
    expect(challenge.tag).toBe('classic')
    expect(saveChallenges([challenge])).toBe(true)
    expect(readChallenges()).toHaveLength(1)
    const done = [
      makeItem({ id: '1', status: 'Completed', finished: '2025-02-01', tags: ['classic'] }),
      makeItem({ id: '2', status: 'Completed', finished: '2024-02-01', tags: ['classic'] }),
      makeItem({ id: '3', status: 'Reading', tags: ['classic'] }),
      makeItem({ id: '4', status: 'Completed', finished: '2025-03-01', tags: ['other'] }),
    ]
    expect(challengeDone(challenge, done)).toBe(1)
    expect(challengeDone({ ...challenge, tag: '' }, done)).toBe(2)
    /* a re-read counts by the pass that finished this year */
    const reread = [makeItem({ id: '5', status: 'Completed', tags: ['classic'], reads: [{ id: 'r1', finished: '2025-05-05' }, { id: 'r2', finished: '2024-01-01' }] })]
    expect(challengeDone(challenge, reread)).toBe(1)
    const parsed = JSON.parse(challengeFile(challenge))
    expect(parsed.app).toBe('memento-challenge')
    expect(parseChallenge(parsed)?.title).toBe('Classics')
    expect(parseChallenge(null)).toBeNull()
    expect(parseChallenge({ app: 'other' })).toBeNull()
    expect(parseChallenge({ app: 'memento-challenge', title: 'x', target: 0 })).toBeNull()
    expect(parseChallenge({ app: 'memento-challenge', title: 'x', target: 3, year: 'bad' })?.year).toBe(new Date().getFullYear())
    clearChallenges()
    expect(readChallenges()).toEqual([])
  })
})

describe('recommendations', () => {
  it('explains picks by genre, tag or creator', () => {
    const items = [
      makeItem({ id: 'loved', status: 'Completed', rating: 5, genre: 'Sci-fi', creator: 'Herbert', tags: ['space'] }),
      makeItem({ id: 'g', status: 'Want to read', genre: 'Sci-fi', rating: 0, tags: [], creator: 'Other' }),
      makeItem({ id: 't', status: 'Want to read', genre: 'Drama', tags: ['space'], creator: 'Other' }),
      makeItem({ id: 'c', status: 'Want to read', genre: 'Drama', tags: [], creator: 'Herbert' }),
      makeItem({ id: 'skip', status: 'Completed', rating: 5, genre: 'Sci-fi' }),
      makeItem({ id: 'read', status: 'Reading', progress: 20, genre: 'Sci-fi' }),
      makeItem({ id: 'none', status: 'Want to read', genre: 'Unknown', tags: [], creator: 'Nobody' }),
    ]
    const picks = recommend(items, 5)
    expect(picks.map((pick) => pick.item.id)).toEqual(['g', 't', 'c'])
    expect(picks[0].why).toBe('Sci-fi')
    expect(picks[1].why).toBe('#space')
    expect(picks[2].why).toBe('Herbert')
    expect(recommend(items, 1)).toHaveLength(1)
  })
})

describe('file handling and commands', () => {
  it('recognises archive files and reads them', async () => {
    expect(isArchiveFile('memento-archive.json')).toBe(true)
    expect(isArchiveFile('room.memento')).toBe(true)
    expect(isArchiveFile('  archive.JSON  ')).toBe(true)
    expect(isArchiveFile('photo.png')).toBe(false)
    expect(isArchiveFile('')).toBe(false)
    expect(archiveNameOf('a/b:c.json')).toBe('a-b-c.json')
    expect(archiveNameOf('')).toBe('memento-archive')
    expect(archiveNameOf('x'.repeat(100))).toHaveLength(80)
    expect(await readHandedFile(null as unknown as { text: () => Promise<string> })).toBeNull()
    expect(await readHandedFile({ name: undefined, text: async () => '{}' })).toBeNull()
    expect(await readHandedFile({ name: 'x.txt', text: async () => '{}' })).toBeNull()
    expect(await readHandedFile({ name: 'x.json', text: async () => '{"a":1}' })).toEqual({ name: 'x.json', text: '{"a":1}' })
    expect(await readHandedFile({ name: 'x.json', text: async () => { throw new Error('no') } })).toBeNull()
  })
  it('filters commands by label, hint and group', () => {
    const commands = [
      { id: 'a', label: 'Add object', hint: 'New', group: 'Library', run: () => {} },
      { id: 'b', label: 'Toggle theme', hint: 'Dark', group: 'View', run: () => {} },
    ]
    expect(filterCommands(commands, '')).toHaveLength(2)
    expect(filterCommands(commands, '   ')).toHaveLength(2)
    expect(filterCommands(commands, undefined as unknown as string)).toHaveLength(2)
    expect(filterCommands(commands, 'theme').map((c) => c.id)).toEqual(['b'])
    expect(filterCommands(commands, 'DARK').map((c) => c.id)).toEqual(['b'])
    expect(filterCommands(commands, 'library').map((c) => c.id)).toEqual(['a'])
  })
})

describe('encrypted backup and diff', () => {
  it('round-trips with a passphrase and rejects a wrong one', async () => {
    if (!globalThis.crypto?.subtle) return
    const box = await encryptBackup('{"app":"memento"}', 'secret')
    expect(box.v).toBe(1)
    expect(await decryptBackup(box, 'secret')).toBe('{"app":"memento"}')
    await expect(decryptBackup(box, 'wrong')).rejects.toBeTruthy()
    await expect(decryptBackup({} as never, 'secret')).rejects.toThrow()
  })
  it('diffs two archives', () => {
    const before = { items: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] }
    const after = { items: [{ id: 'b', title: 'B2' }, { id: 'c', title: 'C' }] }
    expect(diffArchives(before, after)).toEqual({ added: ['c'], removed: ['a'], changed: ['b'] })
    expect(diffArchives(null, null)).toEqual({ added: [], removed: [], changed: [] })
  })
})
