import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MAX_RESULTS, canLookUp, clearCoverCache, coverCacheKey, findCovers, googleBooksUrl, openLibraryUrl,
  parseGoogleBooks, parseOpenLibrary, readCoverCache, upgradeGoogleCover, writeCoverCache,
  type CoverCandidate, type FetchLike,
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
  it('covers print, and only print', () => {
    expect(canLookUp('Book')).toBe(true)
    expect(canLookUp('Manga')).toBe(true)
    expect(canLookUp('Comic')).toBe(true)
    expect(canLookUp('Movie')).toBe(false)
    expect(canLookUp('Game')).toBe(false)
    expect(canLookUp('Music Album')).toBe(false)
    expect(canLookUp(undefined)).toBe(false)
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
