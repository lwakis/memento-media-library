import { readingsOf, today as localToday } from './dates'
import type { Item } from '../types'

const DAY = 86_400_000

/** the ISO day a moment belongs to, in local time */
function dayOf(iso?: string): number | null {
  if (!iso) return null
  const time = Date.parse(`${iso.slice(0, 10)}T12:00:00`)
  return Number.isNaN(time) ? null : Math.floor(time / DAY)
}

/** count back from today (or yesterday) through consecutive days with a finish */
export function finishStreak(items: Item[], now = new Date()): number {
  const days = new Set<number>()
  for (const item of items) {
    for (const read of readingsOf(item)) {
      const day = dayOf(read.finished)
      if (day !== null) days.add(day)
    }
    const day = dayOf(item.finished)
    if (day !== null) days.add(day)
  }
  if (days.size === 0) return 0
  const today = dayOf(localToday(now)) ?? 0
  let cursor = days.has(today) ? today : days.has(today - 1) ? today - 1 : null
  if (cursor === null) return 0
  let streak = 0
  while (cursor !== null && days.has(cursor)) {
    streak += 1
    cursor -= 1
  }
  return streak
}
