import type { Kind } from '../types'
import { clearKeys, readEntry, writeEntry } from './jsonCache'
import { DEFAULT_TIMEOUT, fetchJson, netFetch, type FetchLike } from './http'
import { API, LIMITS } from '../config'
import { t } from './i18n'
import {
  PROVIDER_LABELS, anilistSearch, cheapsharkSearch, itunesSearch, tvmazeSearch, upgradeGoogleCover,
  wikipediaSearch, type ProviderId, type ProviderOptions, type ProviderWork,
} from './providers'

export type { FetchLike } from './http'
export { upgradeGoogleCover } from './providers'

/* covers, found rather than typed: a title goes out, a shelf of candidates comes back */

export type CoverSource = ProviderId

export type CoverCandidate = {
  /** stable per result, so the grid can remember which one failed to load */
  id: string
  /** the full-size image we save when this one is picked */
  url: string
  /** a small version for the picker itself */
  thumb: string
  title: string
  author: string
  year: string
  source: CoverSource
}

export type CoverQuery = { title?: string; author?: string; kind?: string }

/** every kind now has a free, keyless cover index behind it */
const COVER_KINDS: Kind[] = ['Book', 'Manga', 'Comic', 'Movie', 'TV Series', 'Anime', 'Game', 'Music Album']

export const canLookUp = (kind?: string): boolean => !!kind && COVER_KINDS.includes(kind as Kind)

export function coverSourcesLabel(kind?: string): string {
  switch (kind) {
    case 'Manga': return 'AniList, Open Library, Google Books'
    case 'Anime': return 'AniList'
    case 'TV Series': return 'Wikipedia, TVmaze'
    case 'Movie': return 'Wikipedia'
    case 'Game': return 'Wikipedia, CheapShark'
    case 'Music Album': return 'iTunes, Wikipedia'
    default: return 'Open Library, Google Books'
  }
}

export const coverSourceLabel = (source: CoverSource): string => PROVIDER_LABELS[source]

/** below this many hits from the first source we ask the second one too */
const ENOUGH = 3
export const MAX_RESULTS = 16
const CACHE_TTL = LIMITS.cacheTtlDays * 24 * 60 * 60 * 1000
const CACHE_PREFIX = 'memento.covers.'
const FIELDS = 'key,title,author_name,first_publish_year,cover_i'

/* ------------------------------- urls ------------------------------- */

export function openLibraryUrl({ title, author }: CoverQuery): string {
  const params = new URLSearchParams({ title: (title || '').trim(), limit: '20', fields: FIELDS })
  const by = (author || '').trim()
  if (by) params.set('author', by)
  return `${API.openLibrarySearch}?${params.toString()}`
}

export function googleBooksUrl({ title, author }: CoverQuery): string {
  const terms = [`intitle:${(title || '').trim()}`]
  const by = (author || '').trim()
  if (by) terms.push(`inauthor:${by}`)
  const q = terms.map((term) => encodeURIComponent(term).replace(/%20/g, '+')).join('+')
  return `${API.googleBooks}?q=${q}&maxResults=20&printType=books`
}

/* ------------------------------ parsers ------------------------------ */

export function parseOpenLibrary(payload: unknown): CoverCandidate[] {
  const docs = (payload as { docs?: unknown } | null)?.docs
  if (!Array.isArray(docs)) return []
  const seen = new Set<number>()
  const found: CoverCandidate[] = []

  for (const doc of docs) {
    if (!doc || typeof doc !== 'object') continue
    const row = doc as Record<string, unknown>
    const cover = typeof row.cover_i === 'number' ? row.cover_i : 0
    /* -1 is open library's way of saying "we have no picture" */
    if (cover <= 0 || seen.has(cover)) continue
    seen.add(cover)
    const authors = Array.isArray(row.author_name) ? row.author_name : []
    found.push({
      id: `ol-${cover}`,
      url: `${API.openLibraryCovers}/b/id/${cover}-L.jpg`,
      thumb: `${API.openLibraryCovers}/b/id/${cover}-M.jpg`,
      title: typeof row.title === 'string' ? row.title : t('Untitled'),
      author: typeof authors[0] === 'string' ? authors[0] : '',
      year: row.first_publish_year ? String(row.first_publish_year) : '',
      source: 'openlibrary',
    })
  }
  return found
}

export function parseGoogleBooks(payload: unknown): CoverCandidate[] {
  const items = (payload as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) return []
  const seen = new Set<string>()
  const found: CoverCandidate[] = []

  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const info = (row.volumeInfo || {}) as Record<string, unknown>
    const links = (info.imageLinks || {}) as Record<string, unknown>
    const raw = typeof links.thumbnail === 'string' ? links.thumbnail : typeof links.smallThumbnail === 'string' ? links.smallThumbnail : ''
    if (!raw) continue
    const url = upgradeGoogleCover(raw)
    if (seen.has(url)) continue
    seen.add(url)
    const id = typeof row.id === 'string' ? row.id : url
    found.push({
      id: `gb-${id}`,
      url,
      thumb: url,
      title: typeof info.title === 'string' ? info.title : t('Untitled'),
      author: Array.isArray(info.authors) && typeof info.authors[0] === 'string' ? info.authors[0] : '',
      year: typeof info.publishedDate === 'string' ? info.publishedDate.slice(0, 4) : '',
      source: 'google',
    })
  }
  return found
}

/* ------------------------------- cache ------------------------------- */

export function coverCacheKey({ title, author, kind }: CoverQuery): string {
  const clean = (value?: string) => (value || '').toLowerCase().replace(/\s+/g, ' ').trim()
  const prefix = kind && kind !== 'Book' ? `${kind.toLowerCase()}|` : ''
  return `${CACHE_PREFIX}${prefix}${clean(title)}|${clean(author)}`
}

export function readCoverCache(key: string, now = Date.now()): CoverCandidate[] | null {
  return readEntry<CoverCandidate[]>(key, CACHE_TTL, now)
}

export function writeCoverCache(key: string, items: CoverCandidate[], now = Date.now()): void {
  writeEntry(key, items, now)
}

/** test-only: exposed so tests can reset caches and state */
export function clearCoverCache(): void {
  clearKeys(CACHE_PREFIX)
}

/* ------------------------------- search ------------------------------- */

export type CoverOptions = {
  fetchImpl?: FetchLike
  timeoutMs?: number
  /** tests and the "try again" button want to skip what we stored a minute ago */
  skipCache?: boolean
}

async function printCovers(title: string, author: string | undefined, options: CoverOptions): Promise<CoverCandidate[]> {
  const net = options.fetchImpl || netFetch
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT
  /* fetchJson never rejects: a refused, broken or hanging request arrives as null */
  const [fromOpenLibrary, fromGoogle] = await Promise.all([
    fetchJson(net, openLibraryUrl({ title, author }), timeoutMs).then(parseOpenLibrary),
    fetchJson(net, googleBooksUrl({ title, author }), timeoutMs).then(parseGoogleBooks),
  ])

  let found = fromOpenLibrary
  if (found.length < ENOUGH && fromGoogle.length) {
    const seen = new Set(found.map((cover) => cover.url))
    found = [...found, ...fromGoogle.filter((cover) => !seen.has(cover.url))]
  }
  return found
}

function workToCover(work: ProviderWork): CoverCandidate | null {
  if (!work.cover) return null
  return {
    id: work.key,
    url: work.cover,
    thumb: work.thumb || work.cover,
    title: work.title,
    author: work.author,
    year: work.year,
    source: work.source || 'openlibrary',
  }
}

const coversFrom = (works: ProviderWork[]): CoverCandidate[] => works.map(workToCover).filter((cover): cover is CoverCandidate => cover !== null)

function mergeCovers(batches: CoverCandidate[][]): CoverCandidate[] {
  const seen = new Set<string>()
  const merged: CoverCandidate[] = []
  for (const batch of batches) {
    for (const cover of batch) {
      if (seen.has(cover.url)) continue
      seen.add(cover.url)
      merged.push(cover)
    }
  }
  return merged
}

async function providerCovers(id: ProviderId, query: CoverQuery, options: CoverOptions): Promise<CoverCandidate[]> {
  const opts: ProviderOptions = { fetchImpl: options.fetchImpl, timeoutMs: options.timeoutMs }
  switch (id) {
    case 'anilist': return coversFrom(await anilistSearch(query, opts))
    case 'tvmaze': return coversFrom(await tvmazeSearch(query, opts))
    case 'itunes': return coversFrom(await itunesSearch(query, opts))
    case 'wikipedia': return coversFrom(await wikipediaSearch(query, opts))
    case 'cheapshark': return coversFrom(await cheapsharkSearch(query, opts))
    default: return []
  }
}

/**
 * Ask the free indexes for the kind at hand and merge what came back. Print keeps
 * Open Library first and tops up with Google Books; the other kinds use their own
 * keyless catalogs. Never throws: a dead network means "no candidates".
 */
export async function findCovers(query: CoverQuery, options: CoverOptions = {}): Promise<CoverCandidate[]> {
  const title = (query.title || '').trim()
  if (!title) return []
  const kind = query.kind || 'Book'

  const key = coverCacheKey({ title, author: query.author, kind })
  if (!options.skipCache) {
    const cached = readCoverCache(key)
    if (cached) return cached
  }

  const ask = { ...query, title, kind }
  let found: CoverCandidate[] = []
  if (kind === 'Book' || kind === 'Comic') {
    found = await printCovers(title, query.author, options)
  } else if (kind === 'Manga') {
    const fromAni = await providerCovers('anilist', ask, options)
    found = fromAni.length >= ENOUGH ? fromAni : mergeCovers([fromAni, await printCovers(title, query.author, options)])
  } else if (kind === 'Anime') {
    found = await providerCovers('anilist', ask, options)
  } else if (kind === 'TV Series') {
    const [wiki, tv] = await Promise.all([
      providerCovers('wikipedia', ask, options),
      providerCovers('tvmaze', ask, options),
    ])
    found = mergeCovers([wiki, tv])
  } else if (kind === 'Movie') {
    found = await providerCovers('wikipedia', ask, options)
  } else if (kind === 'Game') {
    const [wiki, cheap] = await Promise.all([
      providerCovers('wikipedia', ask, options),
      providerCovers('cheapshark', ask, options),
    ])
    found = mergeCovers([wiki, cheap])
  } else if (kind === 'Music Album') {
    const [itunes, wiki] = await Promise.all([
      providerCovers('itunes', ask, options),
      providerCovers('wikipedia', ask, options),
    ])
    found = mergeCovers([itunes, wiki])
  } else {
    found = await printCovers(title, query.author, options)
  }

  const results = found.slice(0, MAX_RESULTS)
  if (results.length) writeCoverCache(key, results)
  return results
}
