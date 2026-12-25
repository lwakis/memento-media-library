import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Item } from '../types'
import { coverFallback } from '../data/collection'
import {
  MAX_DESCRIPTION, cleanDescription, cleanGenre, clearDetailCache, describeCandidate, describeWork, fillFrom, findWorks,
  parseWorks, scoreWork, sentenceCase, workSearchUrl, workUrl, worksCacheKey,
  normalizeIsbn, isbnUrl, parseIsbnPayload, findByIsbn,
  type WorkCandidate,
} from '../lib/details'
import type { FetchLike } from '../lib/http'

const reply = (body: unknown, ok = true) => ({ ok, json: async () => body })

const doc = (patch: Record<string, unknown> = {}) => ({
  key: '/works/OL20893680W',
  title: 'Piranesi',
  author_name: ['Susanna Clarke'],
  first_publish_year: 2020,
  cover_i: 10226290,
  number_of_pages_median: 272,
  subject: ['form:novel', 'genre:fantasy', 'Fiction'],
  edition_count: 23,
  ratings_average: 4.33,
  ...patch,
})

const net = (respond: (url: string) => unknown): FetchLike => vi.fn(async (url: string) => respond(url) as never) as unknown as FetchLike

const draft = (patch: Partial<Item> = {}): Partial<Item> => ({ title: 'Piranesi', kind: 'Book', ...patch })

const work: WorkCandidate = {
  key: '/works/OL20893680W', title: 'Piranesi', author: 'Susanna Clarke', year: '2020', pages: 272,
  genre: 'Fantasy', cover: 'https://covers.openlibrary.org/b/id/10226290-L.jpg', editions: 23, ratings: 4.33, score: 0,
}

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('the work urls', () => {
  it('asks the search index for the fields the form needs', () => {
    const url = workSearchUrl({ title: ' Piranesi ', author: 'Susanna Clarke' })
    expect(url.startsWith('https://openlibrary.org/search.json?')).toBe(true)
    expect(url).toContain('title=Piranesi')
    expect(url).toContain('author=Susanna+Clarke')
    expect(url).toContain('number_of_pages_median')
    expect(url).toContain('subject')
  })

  it('leaves the author out when it is blank', () => {
    expect(workSearchUrl({ title: 'Solaris', author: '  ' })).not.toContain('author=')
  })

  it('builds a work url from a key, with or without the leading slash', () => {
    expect(workUrl('/works/OL1W')).toBe('https://openlibrary.org/works/OL1W.json')
    expect(workUrl('works/OL1W')).toBe('https://openlibrary.org/works/OL1W.json')
  })
})

describe('turning subjects into a genre', () => {
  it('prefers the one subject open library labels as a genre', () => {
    expect(cleanGenre(['Fiction', 'genre:fantasy', 'Labyrinths'])).toBe('Fantasy')
  })

  it('skips the noise and keeps the first real subject', () => {
    expect(cleanGenre(['nyt:combined-print-and-e-book-fiction=2020-10-04', 'New York Times bestseller', 'Labyrinths'])).toBe('Labyrinths')
    expect(cleanGenre(['form:novel', 'award:hugo', 'reading level:9', 'Space warfare'])).toBe('Space warfare')
  })

  it('recognises a genre hiding inside a longer subject', () => {
    expect(cleanGenre(['science fiction'])).toBe('Science fiction')
    expect(cleanGenre(['Fiction, science fiction, general'])).toBe('Science fiction')
    expect(cleanGenre(['historical fiction'])).toBe('Historical')
    expect(cleanGenre(['juvenile fantasy'])).toBe('Fantasy')
    expect(cleanGenre(['Detective and mystery stories'])).toBe('Mystery')
    expect(cleanGenre(['Ciencia-ficción'])).toBe('Science fiction')
    expect(cleanGenre(['Space Warfare'])).toBe('Space warfare')
  })

  it('ignores a place or a plot point when it looks for a genre', () => {
    expect(cleanGenre(['Dune (Imaginary place)', 'Fiction', 'Labyrinths'])).toBe('Labyrinths')
    expect(cleanGenre(['Dune (Imaginary place)', 'Fiction', 'Science fiction'])).toBe('Science fiction')
  })

  it('refuses values that are not subjects at all', () => {
    expect(cleanGenre(['=2020', '1999', 'a'])).toBe('')
    expect(cleanGenre('nope')).toBe('')
    expect(cleanGenre(undefined)).toBe('')
    expect(cleanGenre([])).toBe('')
    expect(cleanGenre(['Fiction', 'Large type books'])).toBe('')
  })

  it('writes a genre the way the sample archive does, unicode included', () => {
    expect(sentenceCase('magical realism')).toBe('Magical realism')
    expect(sentenceCase('SPACE WARFARE')).toBe('Space warfare')
    expect(sentenceCase('научная фантастика')).toBe('Научная фантастика')
  })
})

describe('turning a blurb into an annotation', () => {
  it('takes the string form and the value form alike', () => {
    expect(cleanDescription('A short one.')).toBe('A short one.')
    expect(cleanDescription({ type: '/type/text', value: 'A short one.' })).toBe('A short one.')
  })

  it('strips markdown and windows newlines', () => {
    expect(cleanDescription('**From the author.**\r\n\r\nA *house* of statues.')).toBe('From the author. A house of statues.')
    expect(cleanDescription('See [the review](https://example.com) for more.')).toBe('See the review for more.')
  })

  it('has nothing to say about anything else', () => {
    expect(cleanDescription(undefined)).toBe('')
    expect(cleanDescription(null)).toBe('')
    expect(cleanDescription(42)).toBe('')
    expect(cleanDescription({})).toBe('')
  })

  it('cuts at a sentence when there is one near the end', () => {
    const long = `${'A sentence about the house. '.repeat(20)}`
    const cut = cleanDescription(long)
    expect(cut.length).toBeLessThanOrEqual(MAX_DESCRIPTION)
    expect(cut.endsWith('.')).toBe(true)
  })

  it('falls back to a word boundary with an ellipsis', () => {
    const long = 'word '.repeat(120)
    const cut = cleanDescription(long)
    expect(cut.length).toBeLessThanOrEqual(MAX_DESCRIPTION + 1)
    expect(cut.endsWith('…')).toBe(true)
    expect(cut).not.toContain('  ')
  })
})

describe('ranking the matches', () => {
  it('puts an exact title first and rewards the author', () => {
    const exact = scoreWork({ ...work, title: 'Piranesi', author: 'Susanna Clarke' }, { title: 'Piranesi', author: 'Susanna Clarke' })
    const partial = scoreWork({ ...work, title: 'Piranesi: a novel', author: 'Someone Else' }, { title: 'Piranesi', author: 'Susanna Clarke' })
    expect(exact).toBeGreaterThan(partial)
  })

  it('still scores a work that only contains the title', () => {
    expect(scoreWork({ ...work, title: 'The Piranesi Notebooks', author: '' }, { title: 'Piranesi' })).toBeGreaterThan(0)
    expect(scoreWork({ ...work, title: 'Something Else', author: '' }, { title: 'Piranesi' })).toBe(0)
  })

  it('rewards a shared surname over a stranger', () => {
    const shared = scoreWork({ ...work, author: 'Clarke, Susanna' }, { title: 'Piranesi', author: 'Susanna Clarke' })
    const stranger = scoreWork({ ...work, author: 'Fred Saberhagen' }, { title: 'Piranesi', author: 'Susanna Clarke' })
    expect(shared).toBeGreaterThan(stranger)
  })

  it('reads a search answer into candidates, best first', () => {
    const found = parseWorks({ docs: [doc({ key: '/works/B', title: 'Piranesi: a novel' }), doc()] }, { title: 'Piranesi' })
    expect(found.map((row) => row.key)).toEqual(['/works/OL20893680W', '/works/B'])
    expect(found[0]).toMatchObject({ title: 'Piranesi', author: 'Susanna Clarke', year: '2020', pages: 272, genre: 'Fantasy', editions: 23 })
    expect(found[0].cover).toContain('/b/id/10226290-L.jpg')
  })

  it('drops rows with no key and repeats of the same work', () => {
    const found = parseWorks({ docs: [{ title: 'No key' }, doc(), doc()] })
    expect(found).toHaveLength(1)
  })

  it('fills the gaps of a thin record', () => {
    const found = parseWorks({ docs: [{ key: '/works/X', title: 'Bare' }] })
    expect(found[0]).toMatchObject({ author: '', year: '', pages: null, genre: '', cover: '', editions: 0, ratings: null })
  })

  it('survives an answer that is not a search result', () => {
    expect(parseWorks(null)).toEqual([])
    expect(parseWorks({ docs: 'nope' })).toEqual([])
    expect(parseWorks({ docs: [null, 3] })).toEqual([])
  })

  it('ignores a cover id of -1, which means "no picture"', () => {
    expect(parseWorks({ docs: [doc({ cover_i: -1 })] })[0].cover).toBe('')
    expect(parseWorks({ docs: [doc({ number_of_pages_median: 0 })] })[0].pages).toBeNull()
  })
})

describe('asking for a work', () => {
  it('does not ask without a title', async () => {
    const fetchImpl = net(() => reply({ docs: [] }))
    expect(await findWorks({ title: '  ' }, { fetchImpl })).toEqual([])
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('keeps the answer for a week', async () => {
    const fetchImpl = net(() => reply({ docs: [doc()] }))
    const first = await findWorks({ title: 'Piranesi' }, { fetchImpl })
    const second = await findWorks({ title: 'piranesi' }, { fetchImpl })
    expect(second).toEqual(first)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('looks again when told to skip the cache', async () => {
    const fetchImpl = net(() => reply({ docs: [doc()] }))
    await findWorks({ title: 'Piranesi' }, { fetchImpl })
    await findWorks({ title: 'Piranesi' }, { fetchImpl, skipCache: true })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('returns nothing, and stores nothing, when the index is down', async () => {
    expect(await findWorks({ title: 'Piranesi' }, { fetchImpl: net(() => reply({}, false)) })).toEqual([])
    expect(localStorage.getItem(worksCacheKey({ title: 'Piranesi' }))).toBeNull()
  })

  it('survives a thrown request', async () => {
    const fetchImpl = vi.fn(async () => { throw new Error('offline') }) as unknown as FetchLike
    expect(await findWorks({ title: 'Piranesi' }, { fetchImpl })).toEqual([])
  })
})

describe('asking for the blurb', () => {
  it('reads the description off the work and remembers it', async () => {
    const fetchImpl = net(() => reply({ description: { type: '/type/text', value: 'A house of statues.' } }))
    expect(await describeWork('/works/OL1W', { fetchImpl })).toBe('A house of statues.')
    expect(await describeWork('/works/OL1W', { fetchImpl })).toBe('A house of statues.')
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('asks nothing when there is no key', async () => {
    const fetchImpl = net(() => reply({}))
    expect(await describeWork('', { fetchImpl })).toBe('')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('says nothing when the work has no description, and does not cache the silence', async () => {
    const fetchImpl = net(() => reply({ key: '/works/OL1W' }))
    expect(await describeWork('/works/OL1W', { fetchImpl })).toBe('')
    expect(await describeWork('/works/OL1W', { fetchImpl })).toBe('')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('says nothing when the work is gone', async () => {
    expect(await describeWork('/works/OL9W', { fetchImpl: net(() => reply({}, false)) })).toBe('')
  })

  it('clears both kinds of answer', async () => {
    const fetchImpl = net(() => reply({ docs: [doc()], description: 'A house.' }))
    await findWorks({ title: 'Piranesi' }, { fetchImpl })
    await describeWork('/works/OL1W', { fetchImpl })
    clearDetailCache()
    expect(localStorage.length).toBe(0)
  })
})

describe('filling the form', () => {
  it('fills every empty seat', () => {
    const { patch, filled, fields } = fillFrom(draft(), work, 'A house of statues.')
    expect(patch).toEqual({
      creator: 'Susanna Clarke', year: '2020', pages: '0 / 272', genre: 'Fantasy', detail: 'A house of statues.',
      cover: 'https://covers.openlibrary.org/b/id/10226290-L.jpg',
    })
    expect(filled).toEqual(['author', 'year', 'pages', 'genre', 'description', 'cover'])
    expect(fields).toEqual(['creator', 'year', 'pages', 'genre', 'detail', 'cover'])
  })

  it('never overwrites what was typed', () => {
    const mine = draft({ creator: 'Me', year: '1999', pages: '12 / 40', genre: 'My shelf', detail: 'My note.', cover: 'https://x/y.jpg' })
    const { patch, filled } = fillFrom(mine, work, 'A house of statues.')
    expect(patch).toEqual({})
    expect(filled).toEqual([])
  })

  it('treats the placeholder values as empty', () => {
    const fresh = draft({ creator: 'Unknown creator', year: 'n.d.', genre: 'Unsorted', cover: coverFallback })
    const { patch } = fillFrom(fresh, work)
    expect(patch).toMatchObject({ creator: 'Susanna Clarke', year: '2020', genre: 'Fantasy', cover: work.cover })
  })

  it('leaves a seat alone when the work has nothing for it', () => {
    const bare: WorkCandidate = { ...work, author: '', year: '', pages: null, genre: '', cover: '' }
    expect(fillFrom(draft(), bare).patch).toEqual({})
  })

  it('writes pages in the read / total shape the card understands', () => {
    expect(fillFrom(draft(), work).patch.pages).toBe('0 / 272')
  })
})

describe('the barcode shortcut', () => {
  it('accepts ten or thirteen digits and forgives spaces and dashes', () => {
    expect(normalizeIsbn(' 978-0-14-312779-6 ')).toBe('9780143127796')
    expect(normalizeIsbn('0-8044-2957-X')).toBe('080442957X')
    expect(normalizeIsbn('12')).toBe('')
    expect(normalizeIsbn()).toBe('')
    expect(isbnUrl('9780143127796')).toContain('ISBN:9780143127796')
  })

  it('reads one keyed record from the books endpoint', async () => {
    const payload = { 'ISBN:9780143127796': {
      title: 'The Name of the Wind ',
      authors: [{ name: 'Patrick Rothfuss' }],
      publish_date: 'March 2007',
      number_of_pages: 272,
      publishers: [{ name: 'DAW' }],
      subjects: [{ name: 'Fiction' }, { name: 'Fantasy' }],
      cover: { large: 'https://covers.openlibrary.org/b/id/1-L.jpg' },
    } }
    const found = parseIsbnPayload(payload, '9780143127796')
    expect(found).toMatchObject({ key: '/isbn/9780143127796', title: 'The Name of the Wind', author: 'Patrick Rothfuss', year: '2007', pages: 272, publisher: 'DAW', score: 100 })
    expect(parseIsbnPayload(null, 'x')).toBeNull()
    expect(parseIsbnPayload({}, 'x')).toBeNull()
    expect(parseIsbnPayload({ 'ISBN:x': { title: '  ' } }, 'x')).toBeNull()
    expect(parseIsbnPayload({ 'ISBN:x': { title: 'Tiny', number_of_pages: 0 } }, 'x')?.pages).toBeNull()

    const fetchMock = vi.fn(async () => reply(payload))
    const fromNet = await findByIsbn('978-0-14-312779-6', { fetchImpl: fetchMock as unknown as FetchLike })
    expect(fromNet?.title).toBe('The Name of the Wind')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    /* the second call comes from the week-long cache */
    const fromCache = await findByIsbn('9780143127796', { fetchImpl: fetchMock as unknown as FetchLike })
    expect(fromCache?.publisher).toBe('DAW')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(await findByIsbn('nonsense', { fetchImpl: fetchMock as unknown as FetchLike })).toBeNull()
    const missing = vi.fn(async () => reply({}))
    expect(await findByIsbn('9780143127797', { fetchImpl: missing as unknown as FetchLike })).toBeNull()
  })

  it('fills the publisher from an ISBN record', () => {
    const isbnWork = { ...work, publisher: 'DAW Books', key: '/isbn/9780143127796' }
    const { patch, fields } = fillFrom(draft(), isbnWork)
    expect(patch.publisher).toBe('DAW Books')
    expect(fields).toContain('publisher')
  })

  it('clears the ISBN cache along with the other lookups', () => {
    clearDetailCache()
    expect(localStorage.getItem('memento.isbn.9780143127796')).toBeNull()
  })
})

describe('free catalogs for the other kinds', () => {
  const anilist = (title = 'Cowboy Bebop') => ({ data: { Page: { media: [{
    id: 1, title: { english: title }, coverImage: { large: 'https://x/bebop.jpg', medium: 'https://x/bebop-m.jpg' },
    description: 'Bounty hunters in space.', genres: ['Action'], startDate: { year: 1998 },
    studios: { nodes: [{ name: 'Sunrise' }] },
  }] } } })
  const wiki = (patch: Record<string, unknown> = {}) => ({ query: { pages: { 1: {
    pageid: 1, index: 1, title: 'Breaking Bad',
    extract: 'Breaking Bad is an American crime drama television series created by Vince Gilligan for AMC.',
    pageprops: { 'wikibase-shortdesc': 'American crime drama TV series' },
    thumbnail: { source: 'https://x/wiki.jpg' }, ...patch,
  } } } })
  const tvmaze = [{ show: {
    id: 169, name: 'Breaking Bad', premiered: '2008-01-20', genres: ['Drama'], summary: '<p>Chemistry.</p>',
    image: { original: 'https://x/tv.jpg', medium: 'https://x/tv-m.jpg' }, rating: { average: 9.2 },
    network: { name: 'AMC' }, language: 'English',
  } }]
  const cheap = [{ gameID: '1', external: 'Rain World', thumb: 'https://x/rain.jpg' }]
  const itunes = { results: [{
    collectionId: 1, collectionName: 'Kid A', artistName: 'Radiohead', releaseDate: '2000-10-02T07:00:00Z',
    primaryGenreName: 'Alternative', artworkUrl100: 'https://x/100x100bb.jpg',
  }] }

  it('asks AniList for anime', async () => {
    const fetchImpl = net(() => reply(anilist()))
    const found = await findWorks({ title: 'Cowboy Bebop', kind: 'Anime' }, { fetchImpl })
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ key: 'anilist:1', title: 'Cowboy Bebop', author: 'Sunrise', year: '1998', genre: 'Action', source: 'anilist' })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it('asks AniList for manga and falls back to print indexes when it is empty', async () => {
    const rich = net(() => reply(anilist('Berserk')))
    expect(await findWorks({ title: 'Berserk', kind: 'Manga' }, { fetchImpl: rich })).toHaveLength(1)
    expect(rich).toHaveBeenCalledTimes(1)

    const fallback = net((url) => (url.includes('anilist') ? reply({ data: { Page: { media: [] } } }) : reply({ docs: [doc({ title: 'Berserk' })] })))
    const found = await findWorks({ title: 'Berserk', kind: 'Manga' }, { fetchImpl: fallback, skipCache: true })
    expect(found[0]).toMatchObject({ title: 'Berserk', source: 'openlibrary' })
    expect(fallback).toHaveBeenCalledTimes(2)
  })

  it('merges Wikipedia and TVmaze for a series', async () => {
    const fetchImpl = net((url) => (url.includes('wikipedia') ? reply(wiki()) : reply(tvmaze)))
    const found = await findWorks({ title: 'Breaking Bad', kind: 'TV Series' }, { fetchImpl })
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({
      title: 'Breaking Bad', author: 'Vince Gilligan', year: '2008', publisher: 'AMC', language: 'English',
      ratings: 9.2, cover: 'https://x/wiki.jpg', source: 'wikipedia', kind: 'TV Series',
    })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('asks Wikipedia for a film', async () => {
    const fetchImpl = net(() => reply(wiki({
      title: 'Inception', extract: 'Inception is a 2010 science fiction heist film written and directed by Christopher Nolan.',
      pageprops: { 'wikibase-shortdesc': '2010 film by Christopher Nolan' },
    })))
    const found = await findWorks({ title: 'Inception', kind: 'Movie' }, { fetchImpl })
    expect(found[0]).toMatchObject({ title: 'Inception', author: 'Christopher Nolan', year: '2010', genre: 'Science fiction heist', source: 'wikipedia' })
  })

  it('merges Wikipedia and CheapShark for a game', async () => {
    const fetchImpl = net((url) => (url.includes('wikipedia')
      ? reply(wiki({
        title: 'Rain World', extract: 'Rain World is a survival-platform video game developed by independent studio Videocult and published by Adult Swim Games in 2017.',
        pageprops: { 'wikibase-shortdesc': '2017 video game' }, thumbnail: { source: 'https://x/rain-wiki.jpg' },
      }))
      : reply(cheap)))
    const found = await findWorks({ title: 'Rain World', kind: 'Game' }, { fetchImpl })
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ title: 'Rain World', author: 'Videocult', publisher: 'Adult Swim Games', year: '2017', cover: 'https://x/rain-wiki.jpg', source: 'wikipedia' })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('merges iTunes and Wikipedia for an album', async () => {
    const albumPage = wiki({
      title: 'Kid A', extract: 'Kid A is the fourth studio album by the English rock band Radiohead, released on 2 October 2000 by Parlophone.',
      pageprops: { 'wikibase-shortdesc': '2000 studio album by Radiohead' }, thumbnail: { source: 'https://x/album.jpg' },
    })
    const fetchImpl = net((url) => (url.includes('itunes') ? reply(itunes) : reply(albumPage)))
    const found = await findWorks({ title: 'Kid A', kind: 'Music Album' }, { fetchImpl })
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({
      title: 'Kid A', author: 'Radiohead', year: '2000', genre: 'Alternative', cover: 'https://x/600x600bb.jpg',
      thumb: 'https://x/100x100bb.jpg', source: 'itunes', kind: 'Music Album',
    })
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('keeps provider caches separate by kind', () => {
    expect(worksCacheKey({ title: 'Dune', kind: 'Book' })).toBe('memento.works.dune|')
    expect(worksCacheKey({ title: 'Dune', kind: 'Movie' })).toBe('memento.works.movie|dune|')
  })
})

describe('descriptions and fills from any catalog', () => {
  it('uses the description that came with the candidate', async () => {
    const fetchImpl = net(() => reply({}))
    const candidate = { ...work, source: 'wikipedia' as const, description: 'A film about dreams.' }
    expect(await describeCandidate(candidate, { fetchImpl })).toBe('A film about dreams.')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('does not ask Open Library for a provider that has no description', async () => {
    const fetchImpl = net(() => reply({}))
    const candidate = { ...work, source: 'cheapshark' as const, description: undefined }
    expect(await describeCandidate(candidate, { fetchImpl })).toBe('')
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('fills the edition language and leaves pages alone for non-print kinds', () => {
    const withLanguage = { ...work, language: 'English' }
    expect(fillFrom(draft(), withLanguage).patch.language).toBe('English')
    const film = fillFrom({ title: 'Inception', kind: 'Movie' }, work)
    expect(film.patch.pages).toBeUndefined()
  })
})
