import type { Item } from '../types'
import { compareText } from './text'

export type SeriesGroup = {
  name: string
  key: string
  volumes: Item[]
  read: number
  missing: number[]
  next: Item | null
}

export const seriesKey = (name: string): string => name.trim().toLowerCase()

export function seriesName(item: Item): string | null {
  const name = item.series?.trim()
  return name ? name : null
}

export function volumeNumber(item: Item): number | null {
  const value = Number(item.volume)
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : null
}

/** volumes in reading order; anything without a number sits at the end, alphabetically */
export function sortVolumes(list: Item[]): Item[] {
  return [...list].sort((a, b) => {
    const av = volumeNumber(a)
    const bv = volumeNumber(b)
    if (av !== null && bv !== null && av !== bv) return av - bv
    if (av !== null && bv === null) return -1
    if (av === null && bv !== null) return 1
    return compareText(a.title, b.title)
  })
}

export function siblings(items: Item[], item: Item): Item[] {
  const name = seriesName(item)
  if (!name) return []
  return sortVolumes(items.filter((other) => seriesName(other) === name))
}

/** test-only: exposed so tests can reset caches and state */
export function nextVolume(items: Item[], item: Item): Item | null {
  const run = siblings(items, item)
  const index = run.findIndex((other) => other.id === item.id)
  return index >= 0 ? run[index + 1] || null : null
}

/** the next volume ahead of this one that is still unread — what to pick up next */
export function nextUnread(items: Item[], item: Item): Item | null {
  const here = volumeNumber(item) ?? 0
  return siblings(items, item).find((other) => (volumeNumber(other) ?? 0) > here && other.status !== 'Completed') || null
}

/** the volumes that come after this copy, read or not */
export function volumesAfter(items: Item[], item: Item): Item[] {
  const here = volumeNumber(item) ?? 0
  return siblings(items, item).filter((other) => (volumeNumber(other) ?? 0) > here)
}

export function missingVolumes(volumes: Item[]): number[] {
  const numbers = volumes.map(volumeNumber).filter((n): n is number => n !== null)
  if (!numbers.length) return []
  const top = Math.max(...numbers)
  if (top > 60) return []
  const held = new Set(numbers)
  const gaps: number[] = []
  for (let n = 1; n <= top; n += 1) if (!held.has(n)) gaps.push(n)
  return gaps
}

export function seriesGroups(items: Item[], minVolumes = 2): SeriesGroup[] {
  const byKey = new Map<string, Item[]>()
  items.forEach((item) => {
    const name = seriesName(item)
    if (!name) return
    const key = seriesKey(name)
    byKey.set(key, [...(byKey.get(key) || []), item])
  })
  return [...byKey.entries()]
    .map(([key, volumes]) => {
      const sorted = sortVolumes(volumes)
      return {
        name: seriesName(sorted[0]) || key,
        key,
        volumes: sorted,
        read: sorted.filter((item) => item.status === 'Completed').length,
        missing: missingVolumes(sorted),
        next: sorted.find((item) => item.status !== 'Completed') || null,
      }
    })
    .filter((group) => group.volumes.length >= minVolumes)
    .sort((a, b) => b.volumes.length - a.volumes.length || compareText(a.name, b.name))
}

export function seriesStats(items: Item[]): { series: number; volumes: number; finished: number } {
  const groups = seriesGroups(items, 1)
  return {
    series: groups.length,
    volumes: groups.reduce((total, group) => total + group.volumes.length, 0),
    finished: groups.reduce((total, group) => total + group.read, 0),
  }
}

/** test-only: exposed so tests can reset caches and state */
export function seriesLabel(item: Item): string {
  const name = seriesName(item)
  if (!name) return ''
  const volume = volumeNumber(item)
  return volume === null ? name : `${name} · Vol. ${volume}`
}
