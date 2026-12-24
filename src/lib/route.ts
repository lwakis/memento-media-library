/**
 * The address of every screen.
 *
 * The archive lives in the browser, but the screen you are on should still have a
 * name: a hash route costs nothing, survives a reload, works with the back button
 * and can be pasted into a message. The whole view — not just the screen — belongs
 * in the address, so a link really shows what the other person saw.
 */
export type Route = {
  page: string
  q: string
  kind: string
  status: string
  tag: string
  year: string
  genre: string
  shelf: string
  stars: boolean
  sort: string
}

/** the one place that knows which label belongs to which slug */
const TABLE: [string, string][] = [
  ['room', 'The Room'],
  ['home', 'Home'],
  ['shelves', 'My Shelves'],
  ['library', 'Library'],
  ['collections', 'Smart lists'],
  ['timeline', 'Timeline'],
  ['notes', 'Notes'],
  ['stats', 'Statistics'],
  ['settings', 'Settings'],
  ['search', 'Search'],
  ['about', 'About'],
]

export const DEFAULT_PAGE = 'The Room'

export const PAGES = TABLE.map(([, label]) => label)

export const EMPTY_ROUTE: Route = {
  page: DEFAULT_PAGE, q: '', kind: 'All', status: 'All', tag: 'All', year: 'All',
  genre: 'All', shelf: 'All', stars: false, sort: '',
}

export function slugFor(page: string): string {
  return TABLE.find(([, label]) => label === page)?.[0] ?? 'room'
}

export type RouteOpts = Partial<Omit<Route, 'page'>> & { replace?: boolean }

export function hashFor(page: string, opts: RouteOpts = {}): string {
  const params = new URLSearchParams()
  const put = (key: string, value: string | undefined, skip = 'All') => {
    const clean = (value ?? '').trim()
    if (clean && clean !== skip) params.set(key, clean)
  }
  put('q', opts.q, '')
  put('kind', opts.kind)
  put('status', opts.status)
  put('tag', opts.tag)
  put('year', opts.year)
  put('genre', opts.genre)
  put('shelf', opts.shelf)
  if (opts.stars) params.set('stars', '1')
  put('sort', opts.sort)
  const query = params.toString()
  return `#/${slugFor(page)}${query ? `?${query}` : ''}`
}

export function parseHash(hash: string): Route {
  const raw = (hash || '').replace(/^#\/?/, '')
  const cut = raw.indexOf('?')
  const path = (cut < 0 ? raw : raw.slice(0, cut)).replace(/\/+$/, '').toLowerCase()
  const query = cut < 0 ? '' : raw.slice(cut + 1)
  const params = new URLSearchParams(query)
  const hit = TABLE.find(([slug]) => slug === path)
  return {
    ...EMPTY_ROUTE,
    page: hit ? hit[1] : DEFAULT_PAGE,
    q: params.get('q') ?? '',
    kind: params.get('kind') ?? 'All',
    status: params.get('status') ?? 'All',
    tag: params.get('tag') ?? 'All',
    year: params.get('year') ?? 'All',
    genre: params.get('genre') ?? 'All',
    shelf: params.get('shelf') ?? 'All',
    stars: params.get('stars') === '1',
    sort: params.get('sort') ?? '',
  }
}

/** the browser tab says where you are, so a dozen open tabs stay tellable apart */
export function titleFor(page: string, q = '', label = page): string {
  if (page === 'Search') return q.trim() ? `“${q.trim()}” — Memento` : `${label} — Memento`
  if (page === 'The Room') return 'Memento — Your little universe'
  return `${label} — Memento`
}
