/**
 * What the library shows: the filters, the sort and the address that remembers them.
 *
 * The controls, the hash and a saved view are three views of one state, so they
 * live in one place — the page reads the result, never the pieces.
 */
import { useEffect, useMemo, useState } from 'react'
import type { Item, Shelf } from '../types'
import { STATUS_GROUPS, statusGroupOf } from '../lib/dates'
import { hashFor, type Route, type RouteOpts } from '../lib/route'
import { compareBy, SORTS } from '../lib/sorting'
import { readRaw, writeRaw } from '../lib/storage'
import { KEYS } from '../lib/keys'
import type { ViewState } from '../lib/views'

const BOOKS = ['Book', 'Manga', 'Comic']
const FILMS = ['Movie', 'TV Series', 'Anime']

export type Navigate = (label: string, opts?: RouteOpts) => void

type Options = { items: Item[]; shelves: Shelf[]; route: Route; page: string; navigate: Navigate }

export function useLibraryFilters({ items, shelves, route, page, navigate }: Options) {
  const [kindFilter, setKindFilter] = useState(route.kind)
  const [statusFilter, setStatusFilter] = useState(route.status)
  const [tagFilter, setTagFilter] = useState(route.tag)
  const [yearFilter, setYearFilter] = useState(route.year)
  const [genreFilter, setGenreFilter] = useState(route.genre)
  const [shelfFilter, setShelfFilter] = useState(route.shelf)
  const [starsOnly, setStarsOnly] = useState(route.stars)
  const [sort, setSort] = useState(() => {
    const saved = route.sort || readRaw(KEYS.sort)
    return saved && SORTS.includes(saved) ? saved : 'Recently added'
  })
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [showAll, setShowAll] = useState(false)

  /* the address and the controls are two views of one state; the hash wins on load and Back */
  useEffect(() => {
    if (page !== 'Library') return
    setKindFilter(route.kind); setStatusFilter(route.status); setTagFilter(route.tag)
    setYearFilter(route.year); setGenreFilter(route.genre); setShelfFilter(route.shelf)
    setStarsOnly(route.stars)
    if (route.sort && SORTS.includes(route.sort)) setSort(route.sort)
  }, [page, route.kind, route.status, route.tag, route.year, route.genre, route.shelf, route.stars, route.sort])

  useEffect(() => { writeRaw(KEYS.sort, sort) }, [sort])

  const activeFilters = (kindFilter !== 'All' ? 1 : 0) + (statusFilter !== 'All' ? 1 : 0) + (tagFilter !== 'All' ? 1 : 0) + (starsOnly ? 1 : 0) + (yearFilter !== 'All' ? 1 : 0) + (genreFilter !== 'All' ? 1 : 0) + (shelfFilter !== 'All' ? 1 : 0)
  const viewState = useMemo<ViewState>(() => ({ kind: kindFilter, status: statusFilter, tag: tagFilter, year: yearFilter, genre: genreFilter, shelf: shelfFilter, stars: starsOnly, sort }), [kindFilter, statusFilter, tagFilter, yearFilter, genreFilter, shelfFilter, starsOnly, sort])

  useEffect(() => {
    if (page !== 'Library') return
    const hash = hashFor(page, viewState)
    if (typeof window !== 'undefined' && window.location.hash !== hash) navigate(page, { ...viewState, replace: true })
  }, [page, viewState, navigate])

  /* everything the page, the search and the labels allow, before the status chips narrow it */
  const inKind = (kind: string) => kindFilter === 'All' || (kindFilter === 'Books' ? BOOKS.includes(kind) : kindFilter === 'Films' ? FILMS.includes(kind) : kindFilter === 'Games' ? kind === 'Game' : kindFilter === 'Music' ? kind === 'Music Album' : kind === kindFilter)
  const scope = useMemo(() => items.filter(i => inKind(i.kind)
    && (tagFilter === 'All' || (i.tags || []).includes(tagFilter))
    && (yearFilter === 'All' || i.year === yearFilter)
    && (genreFilter === 'All' || i.genre === genreFilter || (i.genres ?? []).includes(genreFilter))
    && (shelfFilter === 'All' || shelves.some(s => s.id === shelfFilter && s.ids.includes(i.id)))), [items, kindFilter, tagFilter, yearFilter, genreFilter, shelfFilter, shelves])
  /* a one-click answer to “what am I in the middle of right now” */
  const statusCounts = useMemo(() => Object.fromEntries(STATUS_GROUPS.map(group => [group.id, scope.filter(i => statusGroupOf(i.status) === group.id).length])), [scope])
  const filtered = useMemo(() => {
    const list = scope.filter(i => (statusFilter === 'All' || statusGroupOf(i.status) === statusFilter) && (!starsOnly || i.rating >= 5))
    return [...list].sort(compareBy(sort))
  }, [scope, statusFilter, sort, starsOnly])

  return {
    kindFilter, setKindFilter, statusFilter, setStatusFilter, tagFilter, setTagFilter,
    yearFilter, setYearFilter, genreFilter, setGenreFilter, shelfFilter, setShelfFilter,
    starsOnly, setStarsOnly, sort, setSort, filtersOpen, setFiltersOpen, showAll, setShowAll,
    activeFilters, viewState, scope, filtered, statusCounts,
  }
}
