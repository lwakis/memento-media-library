import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  PROVIDER_LABELS, anilistSearch, anilistVariables, cheapsharkSearch, cheapsharkUrl, cleanDescription,
  googleBooksSearch, googleBooksSearchUrl, itunesSearch, itunesUrl, mergeProviderWorks,
  parseAnilist, parseCheapshark, parseGoogleBooksWorks, parseItunes, parseTvmaze, parseWikipedia,
  providersFor, sentenceCase, tvmazeSearch, tvmazeUrl, upgradeGoogleCover, upgradeItunesArtwork, wikipediaSearch,
  wikipediaUrl, type ProviderWork,
} from '../lib/providers'
import type { FetchLike } from '../lib/http'

const reply = (body: unknown, ok = true) => ({ ok, json: async () => body })
const net = (respond: (url: string, init?: unknown) => unknown): FetchLike => vi.fn(async (url: string, init?: unknown) => respond(url, init) as never) as unknown as FetchLike

const work = (patch: Partial<ProviderWork> = {}): ProviderWork => ({
  key: 'x:1', title: 'Dune', author: 'Frank Herbert', year: '1965', pages: 412, genre: 'Science fiction',
  cover: 'https://x/cover.jpg', editions: 0, ratings: null, ...patch,
})

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('shared text helpers', () => {
  it('cleans html, markdown and long blurbs', () => {
    expect(sentenceCase('science fiction')).toBe('Science fiction')
    expect(cleanDescription('<p>Hello <b>world</b></p>')).toBe('Hello world')
    expect(cleanDescription('A &amp; B &quot;quoted&quot; &#39;x&#39;')).toBe('A & B "quoted" \'x\'')
    expect(cleanDescription('**Bold** and [link](https://x)')).toBe('Bold and link')
    expect(cleanDescription(undefined)).toBe('')
    expect(cleanDescription({ value: 'Value form' })).toBe('Value form')
    expect(cleanDescription('A sentence. '.repeat(40)).endsWith('.')).toBe(true)
    expect(cleanDescription('word '.repeat(120)).endsWith('…')).toBe(true)
  })

  it('upgrades google and itunes artwork urls', () => {
    expect(upgradeGoogleCover('http://books.google.com/x?id=1&zoom=1&edge=curl')).toBe('https://books.google.com/x?id=1&zoom=2')
    expect(upgradeItunesArtwork('https://x/100x100bb.jpg')).toBe('https://x/600x600bb.jpg')
    expect(upgradeItunesArtwork('https://x/100x100bb.jpg', 300)).toBe('https://x/300x300bb.jpg')
    expect(upgradeItunesArtwork('https://x/no-size.jpg')).toBe('https://x/no-size.jpg')
  })
})

describe('AniList', () => {
  const payload = {
    data: { Page: { media: [
      {
        id: 1, title: { english: 'Cowboy Bebop', romaji: 'Kaubōi Bibappu', native: 'カウボーイビバップ' },
        coverImage: { large: 'https://x/large.jpg', medium: 'https://x/medium.jpg' },
        description: 'Bounty hunters in space.', genres: ['Action', 'Sci-Fi'], startDate: { year: 1998 },
        episodes: 26, chapters: null, volumes: null, averageScore: 86,
        studios: { nodes: [{ name: 'Sunrise' }] }, staff: { edges: [{ role: 'Director', node: { name: { full: 'Shinichiro Watanabe' } } }] },
      },
      {
        id: 2, title: { romaji: 'Berserk' }, coverImage: { medium: 'https://x/berserk.jpg' },
        description: null, genres: 'nope', startDate: {}, chapters: 364, averageScore: null,
        studios: { nodes: [] }, staff: { edges: [{ role: 'Story & Art', node: { name: { full: 'Kentaro Miura' } } }] },
      },
      { id: 0, title: { english: 'No id' } },
      null,
    ] } },
  }

  it('builds variables for anime and manga', () => {
    expect(anilistVariables({ title: '  Berserk ', kind: 'Manga' })).toEqual({ search: 'Berserk', type: 'MANGA' })
    expect(anilistVariables({ title: 'Bebop' })).toEqual({ search: 'Bebop', type: 'ANIME' })
  })

  it('parses anime and manga candidates', () => {
    const anime = parseAnilist(payload, 'Anime')
    expect(anime).toHaveLength(2)
    expect(anime[0]).toMatchObject({
      key: 'anilist:1', title: 'Cowboy Bebop', author: 'Sunrise', year: '1998', pages: null,
      genre: 'Action', cover: 'https://x/large.jpg', thumb: 'https://x/medium.jpg', ratings: 4.3,
      description: 'Bounty hunters in space.', source: 'anilist', kind: 'Anime',
    })
    const manga = parseAnilist(payload, 'Manga')
    expect(manga[1]).toMatchObject({ title: 'Berserk', author: 'Kentaro Miura', pages: 364, cover: 'https://x/berserk.jpg', thumb: 'https://x/berserk.jpg', ratings: null })
    expect(manga[1].genre).toBe('')
    expect(manga[1].year).toBe('')
  })

  it('survives malformed payloads and missing fields', () => {
    expect(parseAnilist(null)).toEqual([])
    expect(parseAnilist({ data: { Page: { media: 'nope' } } })).toEqual([])
    const bare = parseAnilist({ data: { Page: { media: [{ id: 9 }] } } })
    expect(bare[0]).toMatchObject({ title: 'Untitled', author: '', cover: '', thumb: '', year: '', pages: null, genre: '', ratings: null })
  })

  it('posts the graphql query and skips empty titles', async () => {
    const fetchImpl = net(() => reply(payload))
    const found = await anilistSearch({ title: 'Bebop', kind: 'Anime' }, { fetchImpl, timeoutMs: 50 })
    expect(found).toHaveLength(2)
    const [url, init] = (fetchImpl as unknown as { mock: { calls: [string, { method: string; body: string }][] } }).mock.calls[0]
    expect(url).toContain('graphql.anilist.co')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body).variables).toEqual({ search: 'Bebop', type: 'ANIME' })
    expect(await anilistSearch({ title: '  ' }, { fetchImpl })).toEqual([])
  })
})

describe('TVmaze', () => {
  const payload = [
    { show: {
      id: 169, name: 'Breaking Bad', premiered: '2008-01-20', genres: ['Drama', 'Crime'],
      summary: '<p>A chemistry teacher.</p>', image: { original: 'https://x/orig.jpg', medium: 'https://x/med.jpg' },
      rating: { average: 9.2 }, network: { name: 'AMC' }, language: 'English',
    } },
    { show: { id: 2, name: 'Web Show', webChannel: { name: 'Netflix' }, image: { medium: 'https://x/web.jpg' }, genres: null, rating: {} } },
    { show: { id: 0, name: 'No id' } },
    { show: { id: 3, name: '  ' } },
    { show: null },
    null,
  ]

  it('builds the search url', () => {
    expect(tvmazeUrl('Breaking Bad')).toBe('https://api.tvmaze.com/search/shows?q=Breaking%20Bad')
  })

  it('parses shows with network or web channel', () => {
    const found = parseTvmaze(payload)
    expect(found).toHaveLength(2)
    expect(found[0]).toMatchObject({
      key: 'tvmaze:169', title: 'Breaking Bad', author: 'AMC', year: '2008', genre: 'Drama',
      cover: 'https://x/orig.jpg', thumb: 'https://x/med.jpg', ratings: 9.2, publisher: 'AMC',
      description: 'A chemistry teacher.', language: 'English', source: 'tvmaze', kind: 'TV Series',
    })
    expect(found[1]).toMatchObject({ author: 'Netflix', cover: 'https://x/web.jpg', thumb: 'https://x/web.jpg', ratings: null, year: '', genre: '' })
    expect(found[1].language).toBeUndefined()
  })

  it('survives malformed payloads', () => {
    expect(parseTvmaze(null)).toEqual([])
    expect(parseTvmaze('nope')).toEqual([])
  })

  it('fetches shows and skips empty titles', async () => {
    const fetchImpl = net(() => reply(payload))
    expect(await tvmazeSearch({ title: 'Breaking Bad' }, { fetchImpl })).toHaveLength(2)
    expect(await tvmazeSearch({ title: '' }, { fetchImpl })).toEqual([])
  })
})

describe('iTunes', () => {
  const payload = { results: [
    {
      collectionId: 1097862870, collectionName: 'Kid A', artistName: 'Radiohead', releaseDate: '2000-10-02T07:00:00Z',
      primaryGenreName: 'Alternative', artworkUrl100: 'https://x/100x100bb.jpg', trackCount: 11,
    },
    { trackId: 5, trackName: 'Single', artistName: 'Artist', artworkUrl100: 'https://x/100x100bb.jpg' },
    { collectionName: '  ' },
    null,
  ] }

  it('builds the album search url with and without an author', () => {
    expect(itunesUrl('Kid A', 'Radiohead')).toContain('term=Kid%20A%20Radiohead')
    expect(itunesUrl('Kid A', '')).toContain('term=Kid%20A&')
  })

  it('parses albums and singles', () => {
    const found = parseItunes(payload)
    expect(found).toHaveLength(2)
    expect(found[0]).toMatchObject({
      key: 'itunes:1097862870', title: 'Kid A', author: 'Radiohead', year: '2000', genre: 'Alternative',
      cover: 'https://x/600x600bb.jpg', thumb: 'https://x/100x100bb.jpg', source: 'itunes', kind: 'Music Album',
    })
    expect(found[1]).toMatchObject({ key: 'itunes:5', title: 'Single', year: '', genre: '', cover: 'https://x/600x600bb.jpg' })
  })

  it('survives malformed payloads and missing artwork', () => {
    expect(parseItunes(null)).toEqual([])
    expect(parseItunes({ results: 'nope' })).toEqual([])
    expect(parseItunes({ results: [{ collectionId: 1, collectionName: 'No art' }] })[0]).toMatchObject({ cover: '', thumb: '', author: '', year: '', genre: '' })
  })

  it('fetches albums and skips empty titles', async () => {
    const fetchImpl = net(() => reply(payload))
    expect(await itunesSearch({ title: 'Kid A', author: 'Radiohead' }, { fetchImpl })).toHaveLength(2)
    expect(await itunesSearch({ title: '  ' }, { fetchImpl })).toEqual([])
  })
})

describe('Wikipedia', () => {
  const page = (patch: Record<string, unknown> = {}) => ({
    pageid: 1, index: 1, title: 'Inception',
    extract: 'Inception is a 2010 science fiction heist film written and directed by Christopher Nolan.',
    pageprops: { 'wikibase-shortdesc': '2010 film by Christopher Nolan' },
    thumbnail: { source: 'https://upload.wikimedia.org/inception.jpg?utm_source=x' },
    ...patch,
  })

  it('builds a search url with the kind hint and author', () => {
    const url = wikipediaUrl({ title: 'Inception', kind: 'Movie' })
    expect(url).toContain('en.wikipedia.org')
    expect(url).toContain('Inception+film')
    expect(url).toContain('origin=*')
    expect(wikipediaUrl({ title: 'Dune', author: 'Frank Herbert', kind: 'Book' })).toContain('Dune+Frank+Herbert+novel')
    expect(wikipediaUrl({ title: 'X', kind: 'Unknown' })).toContain('gsrsearch=X&')
  })

  it('parses films and strips disambiguation', () => {
    const found = parseWikipedia({ query: { pages: { 1: page(), 2: page({ pageid: 2, index: 2, title: 'Inception (soundtrack)', pageprops: { 'wikibase-shortdesc': '2010 soundtrack album' } }) } } }, 'Movie')
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({
      key: 'wiki:1', title: 'Inception', author: 'Christopher Nolan', year: '2010',
      genre: 'Science fiction heist', cover: 'https://upload.wikimedia.org/inception.jpg',
      description: expect.stringContaining('Inception is a 2010'), source: 'wikipedia', kind: 'Movie',
    })
  })

  it('parses games and TV series with their creators and publishers', () => {
    const game = parseWikipedia({ query: { pages: { 1: page({
      title: 'Rain World', extract: 'Rain World is a survival-platform video game developed by independent studio Videocult and published by Adult Swim Games in 2017.',
      pageprops: { 'wikibase-shortdesc': '2017 video game' }, thumbnail: undefined,
    }) } } }, 'Game')
    expect(game[0]).toMatchObject({ title: 'Rain World', author: 'Videocult', publisher: 'Adult Swim Games', year: '2017', genre: 'Survival-platform', cover: '' })

    const tv = parseWikipedia({ query: { pages: { 1: page({
      title: 'Breaking Bad', extract: 'Breaking Bad is an American neo-Western crime drama television series created by Vince Gilligan for AMC.',
      pageprops: { 'wikibase-shortdesc': 'American crime drama TV series (2008–2013)' },
    }) } } }, 'TV Series')
    expect(tv[0]).toMatchObject({ title: 'Breaking Bad', author: 'Vince Gilligan', year: '2008', genre: 'American neo-western crime drama' })
  })

  it('filters out episode lists and unrelated pages', () => {
    const tv = parseWikipedia({ query: { pages: {
      1: page({ title: 'List of Breaking Bad episodes', extract: 'Episodes of a television drama.', pageprops: { 'wikibase-shortdesc': 'Episodes of American television drama' } }),
      2: page({ title: 'Breaking Bad', extract: 'Breaking Bad is an American crime drama television series created by Vince Gilligan.', pageprops: { 'wikibase-shortdesc': 'American crime drama TV series' } }),
    } } }, 'TV Series')
    expect(tv.map((row) => row.title)).toEqual(['Breaking Bad'])
  })

  it('handles missing fields and unknown kinds', () => {
    expect(parseWikipedia(null)).toEqual([])
    expect(parseWikipedia({ query: { pages: 'nope' } })).toEqual([])
    expect(parseWikipedia({ query: { pages: { 1: { title: 'No extract' }, 2: null } } })).toEqual([])
    const bare = parseWikipedia({ query: { pages: { 1: { pageid: 7, title: 'Bare', extract: 'Bare is a thing.' } } } }, 'Unknown')
    expect(bare[0]).toMatchObject({ key: 'wiki:7', author: '', year: '', genre: '', cover: '', publisher: undefined })
    const noPageId = parseWikipedia({ query: { pages: { 1: { title: 'No id', extract: 'No id is a thing.', pageprops: { wikibase_item: 'Q1' } } } } }, 'Unknown')
    expect(noPageId[0].key).toBe('wiki:Q1')
    const noKey = parseWikipedia({ query: { pages: { 1: { title: 'Only title', extract: 'Only title is a thing.' } } } }, 'Unknown')
    expect(noKey[0].key).toBe('wiki:Only title')
  })

  it('fetches pages and skips empty titles', async () => {
    const fetchImpl = net(() => reply({ query: { pages: { 1: page() } } }))
    expect(await wikipediaSearch({ title: 'Inception', kind: 'Movie' }, { fetchImpl })).toHaveLength(1)
    expect(await wikipediaSearch({ title: '' }, { fetchImpl })).toEqual([])
  })
})

describe('CheapShark', () => {
  const payload = [
    { gameID: '167405', steamAppID: '312520', external: 'Rain World', thumb: 'https://x/rain.jpg' },
    { steamAppID: '2', external: 'No game id', thumb: '' },
    { external: 'No ids' },
    { external: '  ' },
    null,
  ]

  it('builds the search url', () => {
    expect(cheapsharkUrl('Rain World')).toBe('https://www.cheapshark.com/api/1.0/games?title=Rain%20World&limit=8')
  })

  it('parses games with id and cover fallbacks', () => {
    const found = parseCheapshark(payload)
    expect(found).toHaveLength(3)
    expect(found[0]).toMatchObject({ key: 'cheapshark:167405', title: 'Rain World', cover: 'https://x/rain.jpg', thumb: 'https://x/rain.jpg', source: 'cheapshark', kind: 'Game' })
    expect(found[1]).toMatchObject({ key: 'cheapshark:2', cover: '' })
    expect(found[2].key).toBe('cheapshark:No ids')
  })

  it('survives malformed payloads', () => {
    expect(parseCheapshark(null)).toEqual([])
    expect(parseCheapshark({})).toEqual([])
  })

  it('fetches games and skips empty titles', async () => {
    const fetchImpl = net(() => reply(payload))
    expect(await cheapsharkSearch({ title: 'Rain World' }, { fetchImpl })).toHaveLength(3)
    expect(await cheapsharkSearch({ title: '' }, { fetchImpl })).toEqual([])
  })
})

describe('Google Books metadata', () => {
  const payload = { items: [
    {
      id: 'abc', volumeInfo: {
        title: 'Dune', authors: ['Frank Herbert'], publishedDate: '1965-08-01', pageCount: 412,
        categories: ['Fiction'], imageLinks: { thumbnail: 'http://books.google.com/x?id=1&zoom=1&edge=curl' },
        averageRating: 4.2, publisher: 'Chilton', description: 'A desert planet.',
      },
    },
    { id: 'small', volumeInfo: { title: 'Small', imageLinks: { smallThumbnail: 'http://x/s.jpg' } } },
    { id: 'bare', volumeInfo: { title: 'Bare' } },
    { id: 'no-title', volumeInfo: {} },
    null,
  ] }

  it('builds the search url with and without an author', () => {
    expect(googleBooksSearchUrl({ title: 'Dune', author: 'Frank Herbert' })).toContain('intitle%3ADune+inauthor%3AFrank+Herbert')
    expect(googleBooksSearchUrl({ title: 'Dune' })).toContain('q=intitle%3ADune&')
  })

  it('parses volumes with field fallbacks', () => {
    const found = parseGoogleBooksWorks(payload, 'Book')
    expect(found).toHaveLength(3)
    expect(found[0]).toMatchObject({
      key: 'google:abc', title: 'Dune', author: 'Frank Herbert', year: '1965', pages: 412, genre: 'Fiction',
      cover: 'https://books.google.com/x?id=1&zoom=2', ratings: 4.2, publisher: 'Chilton', description: 'A desert planet.', source: 'google', kind: 'Book',
    })
    expect(found[1]).toMatchObject({ cover: 'https://x/s.jpg', author: '', year: '', pages: null, genre: '', ratings: null })
    expect(found[2]).toMatchObject({ cover: '', thumb: '', publisher: undefined, description: '' })
  })

  it('survives malformed payloads', () => {
    expect(parseGoogleBooksWorks(null)).toEqual([])
    expect(parseGoogleBooksWorks({ items: 'nope' })).toEqual([])
  })

  it('fetches volumes and skips empty titles', async () => {
    const fetchImpl = net(() => reply(payload))
    expect(await googleBooksSearch({ title: 'Dune', author: 'Frank Herbert' }, { fetchImpl })).toHaveLength(3)
    expect(await googleBooksSearch({ title: '' }, { fetchImpl })).toEqual([])
  })
})

describe('provider registry and merging', () => {
  it('maps every kind to its free catalogs', () => {
    expect(providersFor('Book')).toEqual(['openlibrary', 'google'])
    expect(providersFor('Comic')).toEqual(['openlibrary', 'google'])
    expect(providersFor('Manga')).toEqual(['anilist', 'openlibrary', 'google'])
    expect(providersFor('Anime')).toEqual(['anilist'])
    expect(providersFor('TV Series')).toEqual(['wikipedia', 'tvmaze'])
    expect(providersFor('Movie')).toEqual(['wikipedia'])
    expect(providersFor('Game')).toEqual(['wikipedia', 'cheapshark'])
    expect(providersFor('Music Album')).toEqual(['itunes', 'wikipedia'])
    expect(providersFor(undefined)).toEqual(['openlibrary', 'google'])
    expect(providersFor('Unknown')).toEqual(['openlibrary', 'google'])
  })

  it('merges parallel batches and fills gaps from the second source', () => {
    const first = work({ key: 'wiki:1', author: 'Vince Gilligan', cover: '', language: undefined, ratings: null, publisher: undefined })
    const second = work({ key: 'tvmaze:1', author: 'AMC', cover: 'https://x/tv.jpg', language: 'English', ratings: 9.2, publisher: 'AMC' })
    const merged = mergeProviderWorks([[first], [second]], true)
    expect(merged).toHaveLength(1)
    expect(merged[0]).toMatchObject({
      key: 'wiki:1', author: 'Vince Gilligan', cover: 'https://x/tv.jpg', language: 'English', ratings: 9.2, publisher: 'AMC',
    })
  })

  it('keeps same-title albums by different artists apart', () => {
    const a = work({ key: 'itunes:1', title: 'Greatest Hits', author: 'Queen' })
    const b = work({ key: 'itunes:2', title: 'Greatest Hits', author: 'ABBA' })
    expect(mergeProviderWorks([[a], [b]])).toHaveLength(2)
  })

  it('keeps the first source when both sides are complete', () => {
    const first = work({ key: 'a', author: 'A', year: '2000', pages: 10, genre: 'G', cover: 'c', thumb: 't', publisher: 'P', description: 'D', language: 'L', ratings: 4 })
    const second = work({ key: 'b', author: 'B', year: '2001', pages: 20, genre: 'H', cover: 'c2', thumb: 't2', publisher: 'P2', description: 'D2', language: 'L2', ratings: 5 })
    expect(mergeProviderWorks([[first], [second]], true)[0]).toMatchObject({ key: 'a', author: 'A', year: '2000', pages: 10, genre: 'G', cover: 'c', thumb: 't', publisher: 'P', description: 'D', language: 'L', ratings: 4 })
  })

  it('has a readable label for every provider', () => {
    expect(PROVIDER_LABELS).toEqual({
      openlibrary: 'Open Library', google: 'Google Books', anilist: 'AniList', tvmaze: 'TVmaze',
      itunes: 'iTunes', wikipedia: 'Wikipedia', cheapshark: 'CheapShark',
    })
  })
})
