import type { Kind } from '../types'
import { clearKeys, readEntry, writeEntry } from './jsonCache'
import { DEFAULT_TIMEOUT, fetchJson, netFetch, type FetchLike } from './http'
import { API, LIMITS } from '../config'
import { t } from './i18n'

export type { FetchLike } from './http'

/* covers, found rather than typed: a title goes out, a shelf of candidates comes back */

export type CoverSource = 'openlibrary' | 'google'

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

export type CoverQuery = { title?: string; author?: string }

/** the only kinds with a free, keyless cover index behind them */
const PRINT_KINDS: Kind[] = ['Book', 'Manga', 'Comic']

export const canLookUp = (kind?: string): boolean => !!kind && PRINT_KINDS.includes(kind as Kind)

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

/** google hands back a 128px thumbnail; nudging zoom and dropping the page-curl gives a usable cover */
export function upgradeGoogleCover(raw: string): string {
  return raw.replace(/^http:/, 'https:').replace(/[?&]edge=curl/, '').replace(/&zoom=\d/, '&zoom=2')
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

export function coverCacheKey({ title, author }: CoverQuery): string {
  const clean = (value?: string) => (value || '').toLowerCase().replace(/\s+/g, ' ').trim()
  return `${CACHE_PREFIX}${clean(title)}|${clean(author)}`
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

/**
 * Ask both indexes at once and merge what came back. Open Library stays first in the
 * result order, so the ranking the tests expect is unchanged — only the wait is shorter.
 * Never throws: a dead network means "no candidates" and the URL field still works.
 */
export async function findCovers(query: CoverQuery, options: CoverOptions = {}): Promise<CoverCandidate[]> {
  const title = (query.title || '').trim()
  if (!title) return []

  const key = coverCacheKey({ title, author: query.author })
  if (!options.skipCache) {
    const cached = readCoverCache(key)
    if (cached) return cached
  }

  const net = options.fetchImpl || netFetch
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT
  const author = query.author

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

  const results = found.slice(0, MAX_RESULTS)
  if (results.length) writeCoverCache(key, results)
  return results
}
