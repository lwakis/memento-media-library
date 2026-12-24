/** A year in review, computed from the archive you already keep. */
import type { Item } from '../types'
import { finishedIn, pagesFinishedIn, seriesFinishedIn, countedKinds, type Goal } from './goal'
import { readingsOf } from './dates'

export type Review = {
  year: number
  finished: number
  pages: number
  series: number
  topGenres: [string, number][]
  topCreators: [string, number][]
  fiveStars: number
  notes: number
}

export function yearReview(items: Item[], year: number, goal?: Goal): Review {
  const kinds = goal ? countedKinds(goal) : ['Book', 'Manga', 'Comic']
  /* any pass finished that year, not just the latest one: a reread in 2026 still belongs to 2024 */
  const inYear = items.filter((item) => finishedYears(item).includes(String(year)))
  const genres = new Map<string, number>()
  const creators = new Map<string, number>()
  for (const item of inYear) {
    for (const genre of [item.genre, ...(item.genres ?? [])]) {
      if (genre) genres.set(genre, (genres.get(genre) ?? 0) + 1)
    }
    if (item.creator) creators.set(item.creator, (creators.get(item.creator) ?? 0) + 1)
  }
  return {
    year,
    finished: finishedIn(items, year, kinds),
    pages: pagesFinishedIn(items, year),
    series: seriesFinishedIn(items, year),
    topGenres: [...genres.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
    topCreators: [...creators.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3),
    fiveStars: inYear.filter((item) => item.rating === 5).length,
    notes: inYear.reduce((sum, item) => sum + (item.notes?.length ?? 0), 0),
  }
}

/** the years an object was finished in — every pass, not only the last one */
function finishedYears(item: Item): string[] {
  return readingsOf(item)
    .map((read) => (read.finished ?? '').slice(0, 4))
    .filter((year) => /^\d{4}$/.test(year))
}

export function reviewYears(items: Item[]): number[] {
  const years = items
    .flatMap(finishedYears)
    .map(Number)
    .filter((year) => year >= 1900 && year <= 2100)
  return [...new Set(years)].sort((a, b) => b - a)
}
