import { API } from '../config'
import type { Item } from '../types'
import { coverFallback } from '../data/collection'
import { clearKeys, readEntry, writeEntry } from './jsonCache'
import { DEFAULT_TIMEOUT, fetchJson, netFetch, type FetchLike } from './http'
import { t } from './i18n'
import {
  MAX_DESCRIPTION, anilistSearch, cheapsharkSearch, cleanDescription, googleBooksSearch,
  itunesSearch, mergeProviderWorks, providersFor, sentenceCase, tvmazeSearch, wikipediaSearch,
  type ProviderId, type ProviderOptions, type ProviderQuery, type ProviderWork,
} from './providers'

export { MAX_DESCRIPTION, cleanDescription, sentenceCase }

/* what a work knows about itself, so the form does not have to be typed by hand */

export type WorkQuery = ProviderQuery

export type WorkCandidate = ProviderWork & {
  /** how well it answers the question that was asked */
  score: number
}

const WORKS_PREFIX = 'memento.works.'
const DESC_PREFIX = 'memento.desc.'
const ISBN_PREFIX = 'memento.isbn.'
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000
const LIMIT = 8
const FIELDS = 'key,title,author_name,first_publish_year,cover_i,number_of_pages_median,subject,edition_count,ratings_average'
const PRINT_KINDS = ['Book', 'Manga', 'Comic']

/* subjects that say nothing about what kind of book it is */
const NOISE = new Set([
  'fiction', 'novel', 'novels', 'literature', 'english literature', 'american literature',
  'large type books', 'juvenile fiction', 'juvenile literature', 'new york times bestseller',
  'protected daisy', 'in library', 'accessible book', 'open library staff picks', 'reading level',
])
const NOISE_PREFIXES = ['nyt:', 'form:', 'award:', 'reading level:', 'series:', 'staff pick']

/* ------------------------------- urls ------------------------------- */

export function workSearchUrl({ title, author }: WorkQuery): string {
  const params = new URLSearchParams({ title: (title || '').trim(), limit: String(LIMIT), fields: FIELDS })
  const by = (author || '').trim()
  if (by) params.set('author', by)
  return `${API.openLibrarySearch}?${params.toString()}`
}

export function workUrl(key: string): string {
  return `${API.openLibraryWork}${key.startsWith('/') ? key : `/${key}`}.json`
}

/* ------------------------------ cleaning ------------------------------ */

const tidy = (value: string) => value.replace(/\s+/g, ' ').trim()

/** the vocabulary the sample archive already speaks, matched loosely against open library's subjects */
const GENRE_WORDS: [RegExp, string][] = [
  [/ciencia[- ]?ficci[oó]n|science[- ]?fiction|sci[- ]?fi/, 'Science fiction'],
  [/fantas/, 'Fantasy'],
  [/distop/, 'Dystopian'],
  [/cyberpunk/, 'Cyberpunk'],
  [/magic(al)? realism/, 'Magical realism'],
  [/detective|mystery/, 'Mystery'],
  [/thriller|suspense/, 'Thriller'],
  [/horror/, 'Horror'],
  [/romance/, 'Romance'],
  [/poetry|poems/, 'Poetry'],
  [/satire/, 'Satire'],
  [/western/, 'Western'],
  [/historical/, 'Historical'],
  [/biograph/, 'Biography'],
  [/autobiograph|memoir/, 'Memoir'],
  [/philosoph/, 'Philosophy'],
  [/short stories/, 'Short stories'],
  [/comics?|graphic novel/, 'Comics'],
  [/manga/, 'Manga'],
  [/adventure/, 'Adventure'],
  [/crime/, 'Crime'],
  [/humou?r|comedy/, 'Comedy'],
  [/history/, 'History'],
]

const deaccent = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** "genre:fantasy" is the only subject open library labels honestly — take it first */
export function cleanGenre(subjects: unknown): string {
  if (!Array.isArray(subjects)) return ''
  const rows = subjects.filter((row): row is string => typeof row === 'string').map((row) => row.trim())

  const labelled = rows.find((row) => row.toLowerCase().startsWith('genre:'))
  if (labelled) return sentenceCase(labelled.slice(6))

  /* "Fiction, science fiction, general" is a genre in hiding; "Dune (imaginary place)" is not */
  for (const row of rows) {
    const probe = deaccent(row.toLowerCase())
    for (const [pattern, name] of GENRE_WORDS) if (pattern.test(probe)) return name
  }

  for (const row of rows) {
    const lower = row.toLowerCase()
    if (!row || NOISE.has(lower) || lower.includes('(')) continue
    if (NOISE_PREFIXES.some((prefix) => lower.startsWith(prefix))) continue
    if (lower.includes('=') || /^\d/.test(lower)) continue
    const trimmed = lower.replace(/\s+(fiction|novel|novels)$/, '')
    if (trimmed.length < 2 || NOISE.has(trimmed)) continue
    return sentenceCase(trimmed)
  }
  return ''
}

/* ------------------------------ ranking ------------------------------ */

const norm = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()

/** the title we were given and the title that came back are the same book, probably */
export const sameTitle = (a: string, b: string): boolean => !!norm(a) && norm(a) === norm(b)

/** how much this work looks like the one on the title line */
export function scoreWork(work: Omit<WorkCandidate, 'score'>, query: WorkQuery): number {
  const wanted = norm(query.title || '')
  const got = norm(work.title)
  let score = 0

  if (wanted && got === wanted) score += 100
  else if (wanted && got.startsWith(wanted)) score += 60
  else if (wanted && got.includes(wanted)) score += 40
  else if (wanted && wanted.includes(got)) score += 30

  /* a work whose title does not answer the question gets nothing for its other merits */
  if (!score) return 0

  const by = norm(query.author || '')
  const wrote = norm(work.author)
  if (by && wrote) {
    if (wrote === by) score += 45
    else if (wrote.includes(by) || by.includes(wrote)) score += 25
    else if (by.split(' ').some((part) => part.length > 2 && wrote.includes(part))) score += 12
  }

  if (work.cover) score += 4
  if (work.pages) score += 4
  if (work.genre) score += 2
  score += Math.min(work.editions, 20) / 5
  return Math.round(score * 10) / 10
}

export function parseWorks(payload: unknown, query: WorkQuery = {}): WorkCandidate[] {
  const docs = (payload as { docs?: unknown } | null)?.docs
  if (!Array.isArray(docs)) return []

  const found: WorkCandidate[] = []
  const seen = new Set<string>()

  for (const doc of docs) {
    if (!doc || typeof doc !== 'object') continue
    const row = doc as Record<string, unknown>
    const key = typeof row.key === 'string' ? row.key : ''
    if (!key || seen.has(key)) continue
    seen.add(key)

    const authors = Array.isArray(row.author_name) ? row.author_name : []
    const cover = typeof row.cover_i === 'number' && row.cover_i > 0 ? row.cover_i : 0
    const base = {
      key,
      title: typeof row.title === 'string' ? row.title : t('Untitled'),
      author: typeof authors[0] === 'string' ? authors[0] : '',
      year: row.first_publish_year ? String(row.first_publish_year) : '',
      pages: typeof row.number_of_pages_median === 'number' && row.number_of_pages_median > 0 ? row.number_of_pages_median : null,
      genre: cleanGenre(row.subject),
      cover: cover ? `${API.openLibraryCovers}/b/id/${cover}-L.jpg` : '',
      editions: typeof row.edition_count === 'number' ? row.edition_count : 0,
      ratings: typeof row.ratings_average === 'number' ? row.ratings_average : null,
      source: 'openlibrary' as const,
      kind: query.kind || 'Book',
    }
    found.push({ ...base, score: scoreWork(base, query) })
  }

  return found.sort((a, b) => b.score - a.score)
}

/* ------------------------------ requests ------------------------------ */

export function worksCacheKey({ title, author, kind }: WorkQuery): string {
  const prefix = kind && kind !== 'Book' ? `${kind.toLowerCase()}|` : ''
  return `${WORKS_PREFIX}${prefix}${norm(title || '')}|${norm(author || '')}`
}

export type LookupOptions = {
  fetchImpl?: FetchLike
  timeoutMs?: number
  skipCache?: boolean
}

async function runProvider(id: ProviderId, query: WorkQuery, options: LookupOptions): Promise<ProviderWork[]> {
  const opts: ProviderOptions = { fetchImpl: options.fetchImpl, timeoutMs: options.timeoutMs }
  switch (id) {
    case 'openlibrary': {
      const payload = await fetchJson(options.fetchImpl || netFetch, workSearchUrl(query), options.timeoutMs ?? DEFAULT_TIMEOUT)
      return parseWorks(payload, query)
    }
    case 'google': return googleBooksSearch(query, opts)
    case 'anilist': return anilistSearch(query, opts)
    case 'tvmaze': return tvmazeSearch(query, opts)
    case 'itunes': return itunesSearch(query, opts)
    case 'wikipedia': return wikipediaSearch(query, opts)
    case 'cheapshark': return cheapsharkSearch(query, opts)
  }
}

export async function findWorks(query: WorkQuery, options: LookupOptions = {}): Promise<WorkCandidate[]> {
  const title = (query.title || '').trim()
  if (!title) return []
  const kind = query.kind || 'Book'
  const key = worksCacheKey({ title, author: query.author, kind })
  if (!options.skipCache) {
    const cached = readEntry<WorkCandidate[]>(key, CACHE_TTL)
    if (cached) return cached
  }

  const rank = (works: ProviderWork[]): WorkCandidate[] => works
    .map((work) => ({ ...work, score: scoreWork(work, { title, author: query.author, kind }) }))
    .filter((work) => work.score > 0)
    .sort((a, b) => b.score - a.score)

  const providers = providersFor(kind)
  const ask = { ...query, title, kind }
  let works: WorkCandidate[] = []
  if (providers.length === 1) {
    works = rank(await runProvider(providers[0], ask, options))
  } else if (kind === 'Book' || kind === 'Comic' || kind === 'Manga') {
    for (const id of providers) {
      works = rank(await runProvider(id, ask, options))
      if (works.length) break
    }
  } else {
    const batches = await Promise.all(providers.map((id) => runProvider(id, ask, options)))
    works = rank(mergeProviderWorks(batches, kind === 'TV Series' || kind === 'Game' || kind === 'Music Album'))
  }
  if (works.length) writeEntry(key, works)
  return works
}

/** the blurb lives on the work, not in the search answer, so it costs one more request */
export async function describeWork(key: string, options: LookupOptions = {}): Promise<string> {
  if (!key) return ''
  const cacheKey = `${DESC_PREFIX}${key}`
  if (!options.skipCache) {
    const cached = readEntry<string>(cacheKey, CACHE_TTL)
    if (cached !== null) return cached
  }

  const payload = await fetchJson(options.fetchImpl || netFetch, workUrl(key), options.timeoutMs ?? DEFAULT_TIMEOUT)
  const text = cleanDescription((payload as { description?: unknown } | null)?.description)
  if (text) writeEntry(cacheKey, text)
  return text
}

/** providers that ship a description with the search answer need no second request */
export async function describeCandidate(work: WorkCandidate, options: LookupOptions = {}): Promise<string> {
  if (work.description) return work.description
  if (work.source && work.source !== 'openlibrary') return ''
  return describeWork(work.key, options)
}

/** test-only: exposed so tests can reset caches and state */
export function clearDetailCache(): void {
  clearKeys(WORKS_PREFIX)
  clearKeys(DESC_PREFIX)
  clearKeys(ISBN_PREFIX)
}

/* -------------------------------- isbn -------------------------------- */

/** ten or thirteen digits, dashes and spaces forgiven */
export function normalizeIsbn(value?: string): string {
  const digits = (value || '').replace(/[^0-9Xx]/g, '').toUpperCase()
  return digits.length === 10 || digits.length === 13 ? digits : ''
}

export function isbnUrl(isbn: string): string {
  return `${API.openLibraryIsbn}?bibkeys=ISBN:${isbn}&format=json&jscmd=data`
}

/** the books endpoint answers with one keyed record rather than a list of works */
export function parseIsbnPayload(payload: unknown, isbn: string): WorkCandidate | null {
  if (!payload || typeof payload !== 'object') return null
  const record = (payload as Record<string, unknown>)[`ISBN:${isbn}`]
  if (!record || typeof record !== 'object') return null
  const book = record as {
    title?: string
    authors?: { name?: string }[]
    publish_date?: string
    number_of_pages?: number
    publishers?: { name?: string }[]
    subjects?: { name?: string }[]
    cover?: { large?: string; medium?: string; small?: string }
  }
  const title = tidy(book.title || '')
  if (!title) return null
  const year = (book.publish_date || '').match(/\d{4}/)?.[0] ?? ''
  const subjects = (book.subjects || []).map((entry) => entry?.name || '')
  return {
    key: `/isbn/${isbn}`,
    title,
    author: tidy(book.authors?.[0]?.name || ''),
    year,
    pages: typeof book.number_of_pages === 'number' && book.number_of_pages > 0 ? book.number_of_pages : null,
    genre: cleanGenre(subjects),
    cover: book.cover?.large || book.cover?.medium || book.cover?.small || '',
    editions: 0,
    ratings: null,
    score: 100,
    publisher: tidy(book.publishers?.[0]?.name || ''),
    source: 'openlibrary',
    kind: 'Book',
  }
}

export async function findByIsbn(isbn: string, options: LookupOptions = {}): Promise<WorkCandidate | null> {
  const clean = normalizeIsbn(isbn)
  if (!clean) return null
  const key = `${ISBN_PREFIX}${clean}`
  if (!options.skipCache) {
    const cached = readEntry<WorkCandidate | null>(key, CACHE_TTL)
    if (cached) return cached
  }
  const payload = await fetchJson(options.fetchImpl || netFetch, isbnUrl(clean), options.timeoutMs ?? DEFAULT_TIMEOUT)
  const work = parseIsbnPayload(payload, clean)
  if (work) writeEntry(key, work)
  return work
}

/* ------------------------------- filling ------------------------------- */

const blank = (value?: string) => !value || !value.trim()

/** the fields a lookup is allowed to touch, in the order they appear on the form */
export const FILL_LABELS: Record<string, string> = {
  creator: 'author', year: 'year', pages: 'pages', genre: 'genre', detail: 'description', cover: 'cover', publisher: 'publisher', language: 'language',
}

/**
 * Only the empty seats get filled. A typed title, a rating you chose, a description
 * you wrote yourself — none of it is a lookup's business.
 */
export function fillFrom(draft: Partial<Item>, work: WorkCandidate, description = ''): { patch: Partial<Item>; filled: string[]; fields: string[] } {
  const patch: Partial<Item> = {}
  /* labels read well in a sentence; fields are what the form and the undo need */
  const filled: string[] = []
  const fields: string[] = []

  const take = (field: keyof Item, value: unknown, label: string) => {
    if (value === undefined || value === null || value === '') return
    ;(patch as Record<string, unknown>)[field] = value
    filled.push(label)
    fields.push(field)
  }

  const print = PRINT_KINDS.includes(draft.kind || 'Book')
  if (blank(draft.creator) || draft.creator === 'Unknown creator') take('creator', work.author, FILL_LABELS.creator)
  if (blank(draft.year) || draft.year === 'n.d.') take('year', work.year, FILL_LABELS.year)
  if (print && blank(draft.pages) && work.pages) take('pages', `0 / ${work.pages}`, FILL_LABELS.pages)
  if (blank(draft.genre) || draft.genre === 'Unsorted') take('genre', work.genre, FILL_LABELS.genre)
  if (blank(draft.publisher) && work.publisher) take('publisher', work.publisher, FILL_LABELS.publisher)
  if (blank(draft.language) && work.language) take('language', work.language, FILL_LABELS.language)
  if (blank(draft.detail) && description) take('detail', description, FILL_LABELS.detail)
  if ((blank(draft.cover) || draft.cover === coverFallback) && work.cover) take('cover', work.cover, FILL_LABELS.cover)

  return { patch, filled, fields }
}
