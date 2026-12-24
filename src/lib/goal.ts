import type { Item } from '../types'
import { pagesProgress, readingsOf } from './dates'
import { KEYS } from './keys'
import { readJson, writeJson } from './storage'

export type Goal = {
  year: number
  books: number
  /** optional targets: a year can be about more than one kind of object */
  pages?: number
  minutes?: number
  series?: number
  kinds?: string[]
}

export const GOAL_KEY = KEYS.goal
export const DEFAULT_BOOKS = 12
/** the reader who counts manga as reading should not see a permanent zero */
export const READING_KINDS = ['Book', 'Manga', 'Comic']

export function readGoal(now = new Date()): Goal {
  const stored = readJson<Partial<Goal> | null>(GOAL_KEY, null)
  const year = now.getFullYear()
  const books = Number(stored?.books)
  if (stored && stored.year === year && books > 0) return {
    year,
    books: Math.min(999, Math.round(books)),
    pages: Math.max(0, Math.min(1_000_000, Math.round(Number(stored.pages) || 0))),
    minutes: Math.max(0, Math.min(1_000_000, Math.round(Number(stored.minutes) || 0))),
    series: Math.max(0, Math.min(999, Math.round(Number(stored.series) || 0))),
    kinds: Array.isArray(stored.kinds) && stored.kinds.length
      ? stored.kinds.filter((kind): kind is string => typeof kind === 'string')
      : READING_KINDS,
  }
  return { year, books: DEFAULT_BOOKS, pages: 0, minutes: 0, series: 0, kinds: READING_KINDS }
}

export function saveGoal(goal: Goal): boolean {
  return writeJson(GOAL_KEY, goal)
}

export function countedKinds(goal: Goal): string[] {
  return goal.kinds?.length ? goal.kinds : READING_KINDS
}

function finishedPasses(item: Item, year: number): string[] {
  const prefix = `${year}-`
  const passes = readingsOf(item)
  if (passes.length === 0) return (item.finished ?? '').startsWith(prefix) ? [item.finished!] : []
  return passes.map((pass) => pass.finished ?? '').filter((day) => day.startsWith(prefix))
}

/** every pass finished inside the year, counted once per pass */
export function finishedIn(items: Item[], year: number, kinds: string[] = ['Book']): number {
  let count = 0
  for (const item of items) {
    if (!kinds.includes(item.kind)) continue
    count += finishedPasses(item, year).length
  }
  return count
}

/** pages finished in the year, from the reading log or from the page counter */
export function pagesFinishedIn(items: Item[], year: number): number {
  let pages = 0
  for (const item of items) {
    for (const day of finishedPasses(item, year)) {
      const pass = readingsOf(item).find((entry) => entry.finished === day)
      if (pass?.pages) pages += pass.pages
      else {
        const counted = pagesProgress(item.pages)
        if (counted) pages += counted.total
      }
    }
  }
  return pages
}

/** a series counts once, however many of its volumes were closed this year */
export function seriesFinishedIn(items: Item[], year: number): number {
  const series = new Set<string>()
  for (const item of items) {
    if (!item.series || finishedPasses(item, year).length === 0) continue
    series.add(item.series)
  }
  return series.size
}

export type GoalProgress = {
  done: number
  target: number
  pct: number
  met: boolean
  pages: number
  pagesTarget: number
  pagesPct: number
  pagesMet: boolean
  minutes: number
  minutesTarget: number
  minutesPct: number
  minutesMet: boolean
  series: number
  seriesTarget: number
  seriesPct: number
  seriesMet: boolean
}

export function goalProgress(items: Item[], goal: Goal, focusedMinutes = 0): GoalProgress {
  const kinds = countedKinds(goal)
  const done = finishedIn(items, goal.year, kinds)
  const target = Math.max(1, goal.books)
  const pagesTarget = Math.max(0, goal.pages ?? 0)
  const minutesTarget = Math.max(0, goal.minutes ?? 0)
  const seriesTarget = Math.max(0, goal.series ?? 0)
  const pages = pagesFinishedIn(items, goal.year)
  const minutes = Math.max(0, Math.round(focusedMinutes))
  const series = seriesFinishedIn(items, goal.year)
  const pct = Math.min(100, Math.round((done / target) * 100))
  return {
    done, target, pct, met: done >= target,
    pages, pagesTarget, pagesPct: pagesTarget ? Math.min(100, Math.round((pages / pagesTarget) * 100)) : 0, pagesMet: pagesTarget > 0 && pages >= pagesTarget,
    minutes, minutesTarget, minutesPct: minutesTarget ? Math.min(100, Math.round((minutes / minutesTarget) * 100)) : 0, minutesMet: minutesTarget > 0 && minutes >= minutesTarget,
    series, seriesTarget, seriesPct: seriesTarget ? Math.min(100, Math.round((series / seriesTarget) * 100)) : 0, seriesMet: seriesTarget > 0 && series >= seriesTarget,
  }
}
