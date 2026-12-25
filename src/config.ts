/**
 * The one place that knows the numbers and addresses the app can be tuned with.
 *
 * Every value has a default, so the archive runs with no .env file at all.
 * Tests rely on those defaults: a VITE_* override changes behaviour only in a
 * real build, never in jsdom.
 */
type Env = Record<string, string | undefined>

const env: Env = ((import.meta as unknown as { env?: Env }).env ?? {}) satisfies Env

function text(key: string, fallback: string): string {
  const value = env[key]
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function number(key: string, fallback: number, min: number, max: number): number {
  const raw = Number(env[key])
  return Number.isFinite(raw) && raw >= min && raw <= max ? raw : fallback
}

/** without a trailing slash, so `${API.openLibrarySearch}?...` stays valid */
export const API = {
  openLibrarySearch: text('VITE_OPENLIBRARY_SEARCH', 'https://openlibrary.org/search.json'),
  openLibraryWork: text('VITE_OPENLIBRARY_WORK', 'https://openlibrary.org'),
  openLibraryIsbn: text('VITE_OPENLIBRARY_ISBN', 'https://openlibrary.org/api/books'),
  openLibraryCovers: text('VITE_OPENLIBRARY_COVERS', 'https://covers.openlibrary.org'),
  googleBooks: text('VITE_GOOGLE_BOOKS', 'https://www.googleapis.com/books/v1/volumes'),
  anilist: text('VITE_ANILIST', 'https://graphql.anilist.co'),
  tvmaze: text('VITE_TVMAZE', 'https://api.tvmaze.com'),
  itunes: text('VITE_ITUNES', 'https://itunes.apple.com'),
  wikipedia: text('VITE_WIKIPEDIA', 'https://en.wikipedia.org/w/api.php'),
  cheapshark: text('VITE_CHEAPSHARK', 'https://www.cheapshark.com/api/1.0'),
} as const

export const LIMITS = {
  requestTimeoutMs: number('VITE_REQUEST_TIMEOUT', 9000, 500, 60000),
  cacheTtlDays: number('VITE_CACHE_TTL_DAYS', 7, 1, 365),
  backupEveryDays: number('VITE_BACKUP_EVERY_DAYS', 30, 1, 365),
  maxTags: number('VITE_MAX_TAGS', 12, 1, 100),
} as const

export const BUILD = {
  version: text('VITE_APP_VERSION', '1.1.0'),
  date: text('VITE_BUILD_DATE', '') || (typeof __BUILD_DATE__ === 'string' ? __BUILD_DATE__.slice(0, 10) : ''),
  mode: text('VITE_APP_MODE', 'development'),
  base: text('VITE_BASE', '/'),
} as const

/** a safe context is https or a localhost host; used by the service worker gate */
export function secureContext(protocol: string, hostname: string): boolean {
  return protocol === 'https:' || hostname === 'localhost' || hostname === '127.0.0.1' || hostname.endsWith('.localhost')
}
