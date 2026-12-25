import { API } from '../config'
import { DEFAULT_TIMEOUT, fetchJson, netFetch, type FetchLike } from './http'
import { t } from './i18n'

/* Free, keyless catalogs behind the add/edit form. Each provider returns the same
   small candidate shape; details.ts ranks and fills, covers.ts turns them into
   pickable artwork. */

export type ProviderId = 'openlibrary' | 'google' | 'anilist' | 'tvmaze' | 'itunes' | 'wikipedia' | 'cheapshark'

export type ProviderQuery = { title?: string; author?: string; kind?: string }

export type ProviderOptions = {
  fetchImpl?: FetchLike
  timeoutMs?: number
}

export type ProviderWork = {
  key: string
  title: string
  author: string
  year: string
  pages: number | null
  genre: string
  cover: string
  /** a smaller version for the cover picker; falls back to cover */
  thumb?: string
  editions: number
  ratings: number | null
  publisher?: string
  description?: string
  language?: string
  source?: ProviderId
  kind?: string
}

/** the annotation under a title on the card is a sentence or three, not a blurb */
export const MAX_DESCRIPTION = 300

const tidy = (value: string) => value.replace(/\s+/g, ' ').trim()

export function sentenceCase(value: string): string {
  const lower = value.toLowerCase()
  return lower.replace(/^\p{L}/u, (letter) => letter.toUpperCase())
}

/** catalogs ship markdown, html, windows newlines and the occasional link */
export function cleanDescription(raw: unknown): string {
  const value = typeof raw === 'string' ? raw : (raw as { value?: unknown } | null)?.value
  if (typeof value !== 'string') return ''

  const plain = tidy(
    value
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\*\*|__/g, '')
      .replace(/[*`>#]/g, '')
      .replace(/_{2,}/g, ''),
  )
  if (plain.length <= MAX_DESCRIPTION) return plain

  const cut = plain.slice(0, MAX_DESCRIPTION)
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '))
  if (stop > MAX_DESCRIPTION * 0.5) return cut.slice(0, stop + 1)
  const space = cut.lastIndexOf(' ')
  return `${cut.slice(0, space > 0 ? space : MAX_DESCRIPTION).replace(/[,;:—-]$/, '')}…`
}

export function upgradeGoogleCover(raw: string): string {
  return raw.replace(/^http:/, 'https:').replace(/[?&]edge=curl/, '').replace(/&zoom=\d/, '&zoom=2')
}

const options = (query: ProviderQuery, opts: ProviderOptions) => ({
  net: opts.fetchImpl || netFetch,
  timeout: opts.timeoutMs ?? DEFAULT_TIMEOUT,
  title: (query.title || '').trim(),
  author: (query.author || '').trim(),
  kind: query.kind || 'Book',
})

const term = (title: string, author: string) => [title, author].filter(Boolean).join(' ')

/* ------------------------------- AniList ------------------------------- */

const ANILIST_QUERY = `query ($search: String, $type: MediaType) {
  Page(perPage: 8) {
    media(search: $search, type: $type) {
      id
      title { romaji english native }
      coverImage { large medium }
      description(asHtml: false)
      genres
      startDate { year }
      episodes
      chapters
      volumes
      averageScore
      studios(isMain: true) { nodes { name } }
      staff(perPage: 3) { edges { role node { name { full } } } }
    }
  }
}`

export function anilistVariables(query: ProviderQuery): { search: string; type: 'ANIME' | 'MANGA' } {
  return { search: (query.title || '').trim(), type: query.kind === 'Manga' ? 'MANGA' : 'ANIME' }
}

export function parseAnilist(payload: unknown, kind = 'Anime'): ProviderWork[] {
  const media = (payload as { data?: { Page?: { media?: unknown } } } | null)?.data?.Page?.media
  if (!Array.isArray(media)) return []
  const found: ProviderWork[] = []
  for (const item of media) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const id = typeof row.id === 'number' ? row.id : 0
    if (!id) continue
    const titles = (row.title || {}) as Record<string, unknown>
    const title = [titles.english, titles.romaji, titles.native].find((value): value is string => typeof value === 'string' && value.trim() !== '') || t('Untitled')
    const cover = (row.coverImage || {}) as Record<string, unknown>
    const studios = ((row.studios || {}) as { nodes?: unknown }).nodes
    const studio = Array.isArray(studios) && studios[0] && typeof studios[0] === 'object'
      ? String((studios[0] as { name?: unknown }).name || '')
      : ''
    const edges = ((row.staff || {}) as { edges?: unknown }).edges
    const staff = Array.isArray(edges)
      ? edges
        .filter((edge): edge is { role?: string; node?: { name?: { full?: string } } } => !!edge && typeof edge === 'object')
        .map((edge) => ({ role: edge.role || '', name: edge.node?.name?.full || '' }))
        .filter((edge) => edge.name)
      : []
    const writer = kind === 'Manga'
      ? (staff.find((edge) => /story|art/i.test(edge.role)) || staff[0])?.name || ''
      : studio
    const genres = Array.isArray(row.genres) ? row.genres.filter((genre): genre is string => typeof genre === 'string') : []
    const start = (row.startDate || {}) as { year?: unknown }
    const chapters = typeof row.chapters === 'number' && row.chapters > 0 ? row.chapters : null
    const score = typeof row.averageScore === 'number' ? Math.round((row.averageScore / 20) * 10) / 10 : null
    found.push({
      key: `anilist:${id}`,
      title,
      author: writer,
      year: typeof start.year === 'number' ? String(start.year) : '',
      pages: kind === 'Manga' ? chapters : null,
      genre: genres[0] || '',
      cover: typeof cover.large === 'string' ? cover.large : typeof cover.medium === 'string' ? cover.medium : '',
      thumb: typeof cover.medium === 'string' ? cover.medium : typeof cover.large === 'string' ? cover.large : '',
      editions: 0,
      ratings: score,
      description: cleanDescription(row.description),
      source: 'anilist',
      kind,
    })
  }
  return found
}

export async function anilistSearch(query: ProviderQuery, opts: ProviderOptions = {}): Promise<ProviderWork[]> {
  const { net, timeout, title, kind } = options(query, opts)
  if (!title) return []
  const payload = await fetchJson(net, API.anilist, timeout, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: ANILIST_QUERY, variables: anilistVariables({ title, kind }) }),
  })
  return parseAnilist(payload, kind)
}

/* ------------------------------- TVmaze ------------------------------- */

export function tvmazeUrl(title: string): string {
  return `${API.tvmaze}/search/shows?q=${encodeURIComponent(title)}`
}

export function parseTvmaze(payload: unknown): ProviderWork[] {
  if (!Array.isArray(payload)) return []
  const found: ProviderWork[] = []
  for (const entry of payload) {
    if (!entry || typeof entry !== 'object') continue
    const show = (entry as { show?: unknown }).show
    if (!show || typeof show !== 'object') continue
    const row = show as Record<string, unknown>
    const id = typeof row.id === 'number' ? row.id : 0
    const name = typeof row.name === 'string' ? row.name.trim() : ''
    if (!id || !name) continue
    const image = (row.image || {}) as Record<string, unknown>
    const network = (row.network || {}) as { name?: unknown }
    const web = (row.webChannel || {}) as { name?: unknown }
    const rating = (row.rating || {}) as { average?: unknown }
    const genres = Array.isArray(row.genres) ? row.genres.filter((genre): genre is string => typeof genre === 'string') : []
    const channel = typeof network.name === 'string' ? network.name : typeof web.name === 'string' ? web.name : ''
    found.push({
      key: `tvmaze:${id}`,
      title: name,
      author: channel,
      year: typeof row.premiered === 'string' ? row.premiered.slice(0, 4) : '',
      pages: null,
      genre: genres[0] || '',
      cover: typeof image.original === 'string' ? image.original : typeof image.medium === 'string' ? image.medium : '',
      thumb: typeof image.medium === 'string' ? image.medium : typeof image.original === 'string' ? image.original : '',
      editions: 0,
      ratings: typeof rating.average === 'number' ? rating.average : null,
      publisher: channel || undefined,
      description: cleanDescription(row.summary),
      language: typeof row.language === 'string' ? row.language : undefined,
      source: 'tvmaze',
      kind: 'TV Series',
    })
  }
  return found
}

export async function tvmazeSearch(query: ProviderQuery, opts: ProviderOptions = {}): Promise<ProviderWork[]> {
  const { net, timeout, title } = options(query, opts)
  if (!title) return []
  return parseTvmaze(await fetchJson(net, tvmazeUrl(title), timeout))
}

/* ------------------------------- iTunes ------------------------------- */

export function itunesUrl(title: string, author: string): string {
  return `${API.itunes}/search?term=${encodeURIComponent(term(title, author))}&media=music&entity=album&limit=8&country=US`
}

export function upgradeItunesArtwork(raw: string, size = 600): string {
  return raw.replace(/\/\d+x\d+bb\./, `/${size}x${size}bb.`)
}

export function parseItunes(payload: unknown): ProviderWork[] {
  const results = (payload as { results?: unknown } | null)?.results
  if (!Array.isArray(results)) return []
  const found: ProviderWork[] = []
  for (const item of results) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const title = typeof row.collectionName === 'string' ? row.collectionName : typeof row.trackName === 'string' ? row.trackName : ''
    if (!title.trim()) continue
    const id = row.collectionId ?? row.trackId ?? title
    const art = typeof row.artworkUrl100 === 'string' ? row.artworkUrl100 : ''
    found.push({
      key: `itunes:${String(id)}`,
      title: title.trim(),
      author: typeof row.artistName === 'string' ? row.artistName : '',
      year: typeof row.releaseDate === 'string' ? row.releaseDate.slice(0, 4) : '',
      pages: null,
      genre: typeof row.primaryGenreName === 'string' ? row.primaryGenreName : '',
      cover: art ? upgradeItunesArtwork(art, 600) : '',
      thumb: art,
      editions: 0,
      ratings: null,
      source: 'itunes',
      kind: 'Music Album',
    })
  }
  return found
}

export async function itunesSearch(query: ProviderQuery, opts: ProviderOptions = {}): Promise<ProviderWork[]> {
  const { net, timeout, title, author } = options(query, opts)
  if (!title) return []
  return parseItunes(await fetchJson(net, itunesUrl(title, author), timeout))
}

/* ------------------------------ Wikipedia ------------------------------ */

const KIND_HINTS: Record<string, string> = {
  Movie: 'film',
  'TV Series': 'television series',
  Game: 'video game',
  'Music Album': 'album',
  Book: 'novel',
  Manga: 'manga',
  Comic: 'comic',
  Anime: 'anime',
}

export function wikipediaUrl(query: ProviderQuery): string {
  const { title, author, kind } = options(query, {})
  const hint = KIND_HINTS[kind] || ''
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: [title, author, hint].filter(Boolean).join(' '),
    gsrlimit: '6',
    prop: 'pageimages|extracts|pageprops',
    exintro: '1',
    explaintext: '1',
    exsentences: '3',
    piprop: 'thumbnail',
    pithumbsize: '600',
    format: 'json',
    origin: '*',
  })
  return `${API.wikipedia}?${params.toString()}`
}

const WIKI_FILTERS: Record<string, { match: RegExp; reject?: RegExp }> = {
  Movie: { match: /\b(film|movie)\b/i, reject: /festival|soundtrack|album/i },
  Game: { match: /\b(video game|computer game)\b/i },
  'TV Series': { match: /\b(tv series|television series|television drama|tv drama)\b/i, reject: /episodes|list of/i },
  'Music Album': { match: /\balbum\b/i, reject: /song|single|film|video game/i },
}

function stripDisambiguation(title: string): string {
  return title.replace(/\s*\([^)]*\)\s*$/, '').trim()
}

function wikiCreator(extract: string, kind: string): string {
  const patterns: Record<string, RegExp> = {
    Movie: /(?:written and directed by|directed by|written by)\s+([^.;]+)/i,
    Game: /developed by\s+([^.;]+)/i,
    'TV Series': /created by\s+([^.;]+)/i,
  }
  const match = extract.match(patterns[kind] || /(?:created|written|directed|developed) by\s+([^.;]+)/i)
  if (!match) return ''
  return match[1]
    .split(/,|\s+and\s+(?:published|produced|written|directed|developed)\b|\s+for\s+/i)[0]
    .replace(/^independent studio\s+/i, '')
    .trim()
}

function wikiPublisher(extract: string): string {
  const match = extract.match(/published by\s+([^.;]+)/i)
  if (!match) return ''
  return match[1].split(/,|\s+for\s+|\s+in\s+\d{4}/i)[0].trim()
}

function wikiGenre(extract: string, kind: string): string {
  const patterns: Record<string, RegExp> = {
    Movie: /\bis an? (?:\d{4}\s+)?(.+?)\s+film\b/i,
    Game: /\bis an? (?:\d{4}\s+)?(.+?)\s+video game\b/i,
    'TV Series': /\bis an? (?:\d{4}\s+)?(.+?)\s+(?:television series|TV series)\b/i,
  }
  const match = extract.match(patterns[kind] || /$^/)
  if (!match) return ''
  return sentenceCase(tidy(match[1]))
}

export function parseWikipedia(payload: unknown, kind = 'Movie'): ProviderWork[] {
  const pages = (payload as { query?: { pages?: unknown } } | null)?.query?.pages
  if (!pages || typeof pages !== 'object') return []
  const rows = Object.values(pages as Record<string, unknown>)
    .filter((page): page is Record<string, unknown> => !!page && typeof page === 'object')
    .sort((a, b) => Number(a.index || 0) - Number(b.index || 0))
  const filter = WIKI_FILTERS[kind]
  const found: ProviderWork[] = []
  for (const page of rows) {
    const rawTitle = typeof page.title === 'string' ? page.title : ''
    const title = stripDisambiguation(rawTitle)
    const extract = typeof page.extract === 'string' ? page.extract : ''
    const props = (page.pageprops || {}) as Record<string, unknown>
    const short = typeof props['wikibase-shortdesc'] === 'string' ? props['wikibase-shortdesc'] : ''
    if (!title || !extract) continue
    if (filter) {
      const probe = short || extract
      if (!filter.match.test(probe)) continue
      if (filter.reject && filter.reject.test(short)) continue
    }
    const year = extract.match(/\b(?:19|20)\d{2}\b/)?.[0] || short.match(/\b(?:19|20)\d{2}\b/)?.[0] || ''
    const thumb = (page.thumbnail || {}) as { source?: unknown }
    const cover = typeof thumb.source === 'string' ? thumb.source.replace(/\?utm_.*$/, '') : ''
    const key = page.pageid ?? props.wikibase_item ?? title
    found.push({
      key: `wiki:${String(key)}`,
      title,
      author: wikiCreator(extract, kind),
      year,
      pages: null,
      genre: wikiGenre(extract, kind),
      cover,
      thumb: cover,
      editions: 0,
      ratings: null,
      publisher: wikiPublisher(extract) || undefined,
      description: cleanDescription(extract),
      source: 'wikipedia',
      kind,
    })
  }
  return found
}

export async function wikipediaSearch(query: ProviderQuery, opts: ProviderOptions = {}): Promise<ProviderWork[]> {
  const { net, timeout, title, kind } = options(query, opts)
  if (!title) return []
  return parseWikipedia(await fetchJson(net, wikipediaUrl(query), timeout), kind)
}

/* ------------------------------ CheapShark ------------------------------ */

export function cheapsharkUrl(title: string): string {
  return `${API.cheapshark}/games?title=${encodeURIComponent(title)}&limit=8`
}

export function parseCheapshark(payload: unknown): ProviderWork[] {
  if (!Array.isArray(payload)) return []
  const found: ProviderWork[] = []
  for (const item of payload) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const title = typeof row.external === 'string' ? row.external.trim() : ''
    if (!title) continue
    const id = row.gameID ?? row.steamAppID ?? title
    const thumb = typeof row.thumb === 'string' ? row.thumb : ''
    found.push({
      key: `cheapshark:${String(id)}`,
      title,
      author: '',
      year: '',
      pages: null,
      genre: '',
      cover: thumb,
      thumb,
      editions: 0,
      ratings: null,
      source: 'cheapshark',
      kind: 'Game',
    })
  }
  return found
}

export async function cheapsharkSearch(query: ProviderQuery, opts: ProviderOptions = {}): Promise<ProviderWork[]> {
  const { net, timeout, title } = options(query, opts)
  if (!title) return []
  return parseCheapshark(await fetchJson(net, cheapsharkUrl(title), timeout))
}

/* ------------------------------ Google Books ------------------------------ */

export function googleBooksSearchUrl(query: ProviderQuery): string {
  const { title, author } = options(query, {})
  const terms = [`intitle:${title}`]
  if (author) terms.push(`inauthor:${author}`)
  const q = terms.map((part) => encodeURIComponent(part).replace(/%20/g, '+')).join('+')
  return `${API.googleBooks}?q=${q}&maxResults=8&printType=books`
}

export function parseGoogleBooksWorks(payload: unknown, kind = 'Book'): ProviderWork[] {
  const items = (payload as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) return []
  const found: ProviderWork[] = []
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const info = (row.volumeInfo || {}) as Record<string, unknown>
    const title = typeof info.title === 'string' ? info.title.trim() : ''
    if (!title) continue
    const authors = Array.isArray(info.authors) ? info.authors : []
    const links = (info.imageLinks || {}) as Record<string, unknown>
    const raw = typeof links.thumbnail === 'string' ? links.thumbnail : typeof links.smallThumbnail === 'string' ? links.smallThumbnail : ''
    const categories = Array.isArray(info.categories) ? info.categories : []
    const id = row.id ?? title
    found.push({
      key: `google:${String(id)}`,
      title,
      author: typeof authors[0] === 'string' ? authors[0] : '',
      year: typeof info.publishedDate === 'string' ? info.publishedDate.slice(0, 4) : '',
      pages: typeof info.pageCount === 'number' && info.pageCount > 0 ? info.pageCount : null,
      genre: typeof categories[0] === 'string' ? categories[0] : '',
      cover: raw ? upgradeGoogleCover(raw) : '',
      thumb: raw ? upgradeGoogleCover(raw) : '',
      editions: 0,
      ratings: typeof info.averageRating === 'number' ? info.averageRating : null,
      publisher: typeof info.publisher === 'string' ? info.publisher : undefined,
      description: cleanDescription(info.description),
      source: 'google',
      kind,
    })
  }
  return found
}

export async function googleBooksSearch(query: ProviderQuery, opts: ProviderOptions = {}): Promise<ProviderWork[]> {
  const { net, timeout, title, kind } = options(query, opts)
  if (!title) return []
  return parseGoogleBooksWorks(await fetchJson(net, googleBooksSearchUrl(query), timeout), kind)
}

/* ------------------------------ registry ------------------------------ */

export function providersFor(kind?: string): ProviderId[] {
  switch (kind) {
    case 'Manga': return ['anilist', 'openlibrary', 'google']
    case 'Anime': return ['anilist']
    case 'TV Series': return ['wikipedia', 'tvmaze']
    case 'Movie': return ['wikipedia']
    case 'Game': return ['wikipedia', 'cheapshark']
    case 'Music Album': return ['itunes', 'wikipedia']
    case 'Book':
    case 'Comic':
    default: return ['openlibrary', 'google']
  }
}

const norm = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()

function mergeInto(primary: ProviderWork, secondary: ProviderWork): ProviderWork {
  return {
    ...primary,
    author: primary.author || secondary.author,
    year: primary.year || secondary.year,
    pages: primary.pages ?? secondary.pages,
    genre: primary.genre || secondary.genre,
    cover: primary.cover || secondary.cover,
    thumb: primary.thumb || secondary.thumb,
    publisher: primary.publisher || secondary.publisher,
    description: primary.description || secondary.description,
    language: primary.language || secondary.language,
    ratings: primary.ratings ?? secondary.ratings,
  }
}

/** merge parallel providers, keeping the first source's order and filling its gaps */
export function mergeProviderWorks(batches: ProviderWork[][], byTitleOnly = false): ProviderWork[] {
  const merged: ProviderWork[] = []
  const index = new Map<string, number>()
  for (const batch of batches) {
    for (const work of batch) {
      const key = byTitleOnly ? norm(work.title) : `${norm(work.title)}|${norm(work.author)}`
      const at = index.get(key)
      if (at === undefined) {
        index.set(key, merged.length)
        merged.push(work)
      } else {
        merged[at] = mergeInto(merged[at], work)
      }
    }
  }
  return merged
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openlibrary: 'Open Library',
  google: 'Google Books',
  anilist: 'AniList',
  tvmaze: 'TVmaze',
  itunes: 'iTunes',
  wikipedia: 'Wikipedia',
  cheapshark: 'CheapShark',
}
