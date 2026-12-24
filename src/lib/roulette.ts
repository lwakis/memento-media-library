/** One honest answer to “what now?” — no ranking, no repeats inside a spin. */
import type { Item } from '../types'

export function spin<T>(list: T[], random: () => number = Math.random): T | null {
  if (!list.length) return null
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))]
}

export function rouletteOptions(items: Item[], status: 'next' | 'reading' = 'next'): Item[] {
  const statuses = status === 'next'
    ? ['Want to read', 'Want to watch', 'Backlog', 'In rotation']
    : ['Reading', 'Watching', 'Playing']
  return items.filter((item) => statuses.includes(item.status))
}
