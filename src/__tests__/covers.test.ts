import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_RESULTS, canLookUp, clearCoverCache, coverCacheKey, coverSourceLabel, coverSourcesLabel, findCovers,
  googleBooksUrl, openLibraryUrl, parseGoogleBooks, parseOpenLibrary, readCoverCache, upgradeGoogleCover,
  writeCoverCache, type CoverCandidate, type FetchLike,
} from '../lib/covers'

const ok = (body: unknown) => ({ ok: true, json: async () => body })
const dead = () => ({ ok: false, json: async () => ({}) })

const olDoc = (cover: number, title = 'Dune', author = 'Frank Herbert') => ({
  title, author_name: author ? [author] : [], first_publish_year: 1965, cover_i: cover,
})

const net = (respond: (url: string) => unknown): FetchLike => vi.fn(async (url: string) => respond(url) as never) as unknown as FetchLike

const sample: CoverCandidate[] = [{
  id: 'ol-1', url: 'https://covers.openlibrary.org/b/id/1-L.jpg', thumb: 'https://covers.openlibrary.org/b/id/1-M.jpg',
  title: 'Dune', author: 'Frank Herbert', year: '1965', source: 'openlibrary',
}]

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('which kinds get a lookup', () => {
  it('covers every kind in the archive', () => {
    for (const kind of ['Book', 'Manga', 'Comic', 'Movie', 'TV Series', 'Anime', 'Game', 'Music Album']) {
      expect(canLookUp(kind)).toBe(true)
    }
    expect(canLookUp(undefined)).toBe(false)
    expect(canLookUp('Unknown')).toBe(false)
  })
})

describe('the search urls', () => {
  it('asks open library by title, with the author when we have one', () => {
    const url = openLibraryUrl({ title: '  Dune ', author: 'Frank Herbert' })
    expect(url.startsWith('https://openlibrary.org/search.json?')).toBe(true)
    expect(url).toContain('title=Dune')
    expect(url).toContain('author=Frank+Herbert')
    expect(url).toContain('cover_i')
  })

  it('leaves the author out when the field is empty', () => {
    expect(openLibraryUrl({ title: 'Solaris', author: '   ' })).not.toContain('author=')
  })

  it('builds a google query with intitle and inauthor', () => {
    const url = googleBooksUrl({ title: 'The Hobbit', author: 'Tolkien' })
    expect(url).toContain('q=intitle%3AThe+Hobbit+inauthor%3ATolkien')
    expect(url).toContain('printType=books')
  })

  it('asks google about the title alone when there is no author', () => {
    expect(googleBooksUrl({ title: 'Piranesi' })).toContain('q=intitle%3APiranesi&')
  })

  it('upgrades a google thumbnail into something worth keeping', () => {
    const raw = 'http://books.google.com/books/content?id=abc&printsec=frontcover&img=1&zoom=1&edge=curl&source=gbs_api'
    const up = upgradeGoogleCover(raw)
    expect(up.startsWith('https://')).toBe(true)
    expect(up).not.toContain('edge=curl')
    expect(up).toContain('zoom=2')
  })
})

describe('reading what open library sends back', () => {
  it('keeps one candidate per cover and names the sizes', () => {
    const found = parseOpenLibrary({ docs: [olDoc(14627509), olDoc(14627509), olDoc(8406766, 'The Hobbit', '')] })
    expect(found).toHaveLength(2)
    expect(found[0]).toMatchObject({
      id: 'ol-14627509',
      url: 'https://covers.openlibrary.org/b/id/14627509-L.jpg',
      thumb: 'https://covers.openlibrary.org/b/id/14627509-M.jpg',
      title: 'Dune',
      author: 'Frank Herbert',
      year: '1965',
      source: 'openlibrary',
    })
    expect(found[1].author).toBe('')
  })

  it('drops the -1 that means "no picture"', () => {
    expect(parseOpenLibrary({ docs: [olDoc(-1), { title: 'No cover field' }] })).toEqual([])
  })

  it('survives a payload that is not a search result at all', () => {
    expect(parseOpenLibrary(null)).toEqual([])
    expect(parseOpenLibrary({})).toEqual([])
    expect(parseOpenLibrary({ docs: 'nope' })).toEqual([])
    expect(parseOpenLibrary({ docs: [null, 7, 'x'] })).toEqual([])
  })

  it('falls back to a placeholder title when the doc has none', () => {
    const found = parseOpenLibrary({ docs: [{ cover_i: 5, author_name: 'Someone' }] })
    expect(found[0].title).toBe('Untitled')
    expect(found[0].year).toBe('')
  })
})

describe('reading what google sends back', () => {
  const volume = (id: string, patch: Record<string, unknown> = {}) => ({
    id,
    volumeInfo: {
      title: 'Klara and the Sun',
      authors: ['Kazuo Ishiguro'],
      publishedDate: '2021-03-02',
      imageLinks: { thumbnail: 'http://books.google.com/books/content?id=abc&zoom=1&edge=curl' },
      ...patch,
    },
  })

  it('maps a volume into a candidate and dedupes on the image', () => {
    const found = parseGoogleBooks({ items: [volume('abc'), volume('abc')] })
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ id: 'gb-abc', title: 'Klara and the Sun', author: 'Kazuo Ishiguro', year: '2021', source: 'google' })
    expect(found[0].url).toBe(found[0].thumb)
    expect(found[0].url.startsWith('https://')).toBe(true)
  })

  it('takes a small thumbnail when that is all there is', () => {
    const found = parseGoogleBooks({ items: [volume('abc', { imageLinks: { smallThumbnail: 'http://x/t.jpg' } })] })
    expect(found[0].url).toBe('https://x/t.jpg')
  })

  it('skips volumes with no picture and no metadata', () => {
    expect(parseGoogleBooks({ items: [volume('abc', { imageLinks: {} })] })).toEqual([])
    expect(parseGoogleBooks({ items: [{ id: 'no-info' }, null] })).toEqual([])
    expect(parseGoogleBooks({})).toEqual([])
    expect(parseGoogleBooks({ items: 'nope' })).toEqual([])
  })

  it('copes with a volume that has no authors or date', () => {
    const found = parseGoogleBooks({ items: [{ id: 'z', volumeInfo: { title: 'X', imageLinks: { thumbnail: 'https://x/z.jpg' } } }] })
    expect(found[0]).toMatchObject({ author: '', year: '' })
  })
})

describe('the cover cache', () => {
  it('keys on the cleaned title and author', () => {
    expect(coverCacheKey({ title: '  The   Hobbit ', author: 'Tolkien' })).toBe('memento.covers.the hobbit|tolkien')
    expect(coverCacheKey({})).toBe('memento.covers.|')
  })

  it('hands back what was written', () => {
    const key = coverCacheKey({ title: 'Dune' })
    writeCoverCache(key, sample)
    expect(readCoverCache(key)).toEqual(sample)
  })

  it('forgets an entry older than a week', () => {
    const key = coverCacheKey({ title: 'Dune' })
    writeCoverCache(key, sample, Date.now() - 8 * 24 * 60 * 60 * 1000)
    expect(readCoverCache(key)).toBeNull()
  })

  it('treats broken or missing entries as nothing', () => {
    const key = coverCacheKey({ title: 'Dune' })
    expect(readCoverCache(key)).toBeNull()
    localStorage.setItem(key, 'not json at all')
    expect(readCoverCache(key)).toBeNull()
    localStorage.setItem(key, JSON.stringify({ items: sample }))
    expect(readCoverCache(key)).toBeNull()
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), items: 'nope' }))
    expect(readCoverCache(key)).toBeNull()
  })

  it('stays quiet when the store refuses to work', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    expect(() => writeCoverCache('memento.covers.x', sample)).not.toThrow()
    set.mockRestore()

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readCoverCache('memento.covers.x')).toBeNull()
  })

  it('clears only its own keys', () => {
    localStorage.setItem('memento.library', 'keep me')
    writeCoverCache(coverCacheKey({ title: 'Dune' }), sample)
    clearCoverCache()
    expect(localStorage.getItem('memento.library')).toBe('keep me')
    expect(localStorage.length).toBe(1)
  })

  it('does not fall over when there is nothing to clear', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('nope') })
    expect(() => clearCoverCache()).not.toThrow()
  })
})

describe('finding covers', () => {
  it('says nothing when there is no title yet', async () => {
    const fetchImpl = net(() => ok({ docs: [] }))
    expect(await findCovers({ title: '   ' }, { fetchImpl })).toEqual([])
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('queries both indexes in parallel and keeps open library results first', async () => {
    const fetchImpl = net(() => ok({ docs: [olDoc(1), olDoc(2), olDoc(3), olDoc(4)] }))
    const found = await findCovers({ title: 'Dune', author: 'Herbert' }, { fetchImpl })
    expect(found).toHaveLength(4)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
    expect(String((fetchImpl as unknown as { mock: { calls: string[][] } }).mock.calls[0][0])).toContain('openlibrary.org')
  })

  it('tops up with google when open library comes back thin, without duplicating', async () => {
    const shared = 'https://covers.openlibrary.org/b/id/1-L.jpg'
    const fetchImpl = net((url) => (url.includes('openlibrary')
      ? ok({ docs: [olDoc(1)] })
      : ok({ items: [
        { id: 'a', volumeInfo: { title: 'Dune', imageLinks: { thumbnail: shared } } },
        { id: 'b', volumeInfo: { title: 'Dune', imageLinks: { thumbnail: 'https://g/b.jpg' } } },
      ] })))
    const found = await findCovers({ title: 'Dune' }, { fetchImpl })
    expect(found).toHaveLength(2)
    expect(found.map((cover) => cover.source)).toEqual(['openlibrary', 'google'])
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('uses the cache on the second ask', async () => {
    const fetchImpl = net(() => ok({ docs: [olDoc(1), olDoc(2), olDoc(3)] }))
    const first = await findCovers({ title: 'Dune', author: 'Herbert' }, { fetchImpl })
    const second = await findCovers({ title: 'dune', author: 'herbert' }, { fetchImpl })
    expect(second).toEqual(first)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('ignores the cache when asked to look again', async () => {
    const fetchImpl = net(() => ok({ docs: [olDoc(1), olDoc(2), olDoc(3)] }))
    await findCovers({ title: 'Dune' }, { fetchImpl })
    await findCovers({ title: 'Dune' }, { fetchImpl, skipCache: true })
    expect(fetchImpl).toHaveBeenCalledTimes(4)
  })

  it('returns nothing, and stores nothing, when both indexes fail', async () => {
    const fetchImpl = net(() => dead())
    expect(await findCovers({ title: 'Nothing At All' }, { fetchImpl })).toEqual([])
    expect(localStorage.getItem(coverCacheKey({ title: 'Nothing At All' }))).toBeNull()
  })

  it('survives a thrown request', async () => {
    const fetchImpl = vi.fn(async () => { throw new Error('offline') }) as unknown as FetchLike
    expect(await findCovers({ title: 'Dune' }, { fetchImpl })).toEqual([])
  })

  it('gives up on a request that hangs', async () => {
    const fetchImpl: FetchLike = (_url, init) => new Promise((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
    })
    expect(await findCovers({ title: 'Dune' }, { fetchImpl, timeoutMs: 5 })).toEqual([])
  })

  it('keeps the shelf at a readable length', async () => {
    const docs = Array.from({ length: MAX_RESULTS + 6 }, (_, i) => olDoc(1000 + i))
    const found = await findCovers({ title: 'Dune' }, { fetchImpl: net(() => ok({ docs })) })
    expect(found).toHaveLength(MAX_RESULTS)
  })
})

describe('cover catalogs for every kind', () => {
  const anilist = (count: number) => ({ data: { Page: { media: Array.from({ length: count }, (_, i) => ({
    id: i + 1, title: { english: `Manga ${i + 1}` }, coverImage: { large: `https://x/ani-${i}.jpg`, medium: `https://x/ani-${i}-m.jpg` },
  })) } } })
  const wiki = (patch: Record<string, unknown> = {}) => ({ query: { pages: { 1: {
    pageid: 1, index: 1, title: 'Inception',
    extract: 'Inception is a 2010 science fiction heist film written and directed by Christopher Nolan.',
    pageprops: { 'wikibase-shortdesc': '2010 film by Christopher Nolan' },
    thumbnail: { source: 'https://x/wiki.jpg' },
    ...patch,
  } } } })
  const tvmaze = (cover = 'https://x/tv.jpg') => [{ show: { id: 1, name: 'Breaking Bad', image: { original: cover, medium: cover } } }]
  const cheap = (cover = 'https://x/cheap.jpg') => [{ gameID: '1', external: 'Rain World', thumb: cover }]
  const itunes = (cover = 'https://x/100x100bb.jpg') => ({ results: [{ collectionId: 1, collectionName: 'Kid A', artistName: 'Radiohead', artworkUrl100: cover }] })

  it('names the catalogs behind each kind', () => {
    expect(coverSourcesLabel('Book')).toBe('Open Library, Google Books')
    expect(coverSourcesLabel('Manga')).toBe('AniList, Open Library, Google Books')
    expect(coverSourcesLabel('Anime')).toBe('AniList')
    expect(coverSourcesLabel('TV Series')).toBe('Wikipedia, TVmaze')
    expect(coverSourcesLabel('Movie')).toBe('Wikipedia')
    expect(coverSourcesLabel('Game')).toBe('Wikipedia, CheapShark')
    expect(coverSourcesLabel('Music Album')).toBe('iTunes, Wikipedia')
    expect(coverSourceLabel('anilist')).toBe('AniList')
    expect(coverSourceLabel('google')).toBe('Google Books')
  })

  it('uses AniList for manga and tops up with print indexes when thin', async () => {
    const fetchImpl = net((url) => {
      if (url.includes('anilist')) return ok(anilist(3))
      if (url.includes('openlibrary')) return ok({ docs: [olDoc(1)] })
      return ok({ items: [] })
    })
    const rich = await findCovers({ title: 'Berserk', kind: 'Manga' }, { fetchImpl })
    expect(rich).toHaveLength(3)
    expect(rich.every((cover) => cover.source === 'anilist')).toBe(true)
    expect(fetchImpl).toHaveBeenCalledTimes(1)

    const thin = net((url) => {
      if (url.includes('anilist')) return ok(anilist(1))
      if (url.includes('openlibrary')) return ok({ docs: [olDoc(1)] })
      return ok({ items: [] })
    })
    const mixed = await findCovers({ title: 'Berserk', kind: 'Manga' }, { fetchImpl: thin, skipCache: true })
    expect(mixed.map((cover) => cover.source)).toEqual(['anilist', 'openlibrary'])
    expect(thin).toHaveBeenCalledTimes(3)
  })

  it('uses AniList for anime', async () => {
    const found = await findCovers({ title: 'Bebop', kind: 'Anime' }, { fetchImpl: net(() => ok(anilist(2))) })
    expect(found).toHaveLength(2)
    expect(found[0]).toMatchObject({ source: 'anilist', url: 'https://x/ani-0.jpg', thumb: 'https://x/ani-0-m.jpg' })
  })

  it('merges Wikipedia and TVmaze for TV series', async () => {
    const tvPage = wiki({
      title: 'Breaking Bad', extract: 'Breaking Bad is an American crime drama television series created by Vince Gilligan for AMC.',
      pageprops: { 'wikibase-shortdesc': 'American crime drama TV series' },
    })
    const fetchImpl = net((url) => (url.includes('wikipedia') ? ok(tvPage) : ok(tvmaze())))
    const found = await findCovers({ title: 'Breaking Bad', kind: 'TV Series' }, { fetchImpl })
    expect(found.map((cover) => cover.source)).toEqual(['wikipedia', 'tvmaze'])
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('uses Wikipedia for films and skips pages without artwork', async () => {
    const found = await findCovers({ title: 'Inception', kind: 'Movie' }, { fetchImpl: net(() => ok(wiki())) })
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ source: 'wikipedia', url: 'https://x/wiki.jpg' })
    const empty = await findCovers({ title: 'No Poster', kind: 'Movie' }, { fetchImpl: net(() => ok(wiki({ thumbnail: undefined }))) })
    expect(empty).toEqual([])
  })

  it('merges Wikipedia and CheapShark for games without duplicate artwork', async () => {
    const gamePage = wiki({
      title: 'Rain World', extract: 'Rain World is a survival-platform video game developed by independent studio Videocult and published by Adult Swim Games in 2017.',
      pageprops: { 'wikibase-shortdesc': '2017 video game' }, thumbnail: { source: 'https://x/same.jpg' },
    })
    const fetchImpl = net((url) => (url.includes('wikipedia') ? ok(gamePage) : ok(cheap('https://x/same.jpg'))))
    const found = await findCovers({ title: 'Rain World', kind: 'Game' }, { fetchImpl })
    expect(found).toHaveLength(1)
    expect(found[0].source).toBe('wikipedia')
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })

  it('merges iTunes and Wikipedia for music albums', async () => {
    const albumPage = wiki({
      title: 'Kid A', extract: 'Kid A is the fourth studio album by the English rock band Radiohead, released on 2 October 2000 by Parlophone.',
      pageprops: { 'wikibase-shortdesc': '2000 studio album by Radiohead' }, thumbnail: { source: 'https://x/album.jpg' },
    })
    const fetchImpl = net((url) => (url.includes('itunes') ? ok(itunes()) : ok(albumPage)))
    const found = await findCovers({ title: 'Kid A', kind: 'Music Album' }, { fetchImpl })
    expect(found.map((cover) => cover.source)).toEqual(['itunes', 'wikipedia'])
    expect(found[0]).toMatchObject({ url: 'https://x/600x600bb.jpg', thumb: 'https://x/100x100bb.jpg' })
  })

  it('falls back to print indexes for an unknown kind', async () => {
    const fetchImpl = net((url) => (url.includes('openlibrary') ? ok({ docs: [olDoc(1)] }) : ok({ items: [] })))
    const found = await findCovers({ title: 'Dune', kind: 'Unknown' }, { fetchImpl })
    expect(found).toHaveLength(1)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  })
})
