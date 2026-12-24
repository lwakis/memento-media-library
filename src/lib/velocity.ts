/** How fast is this archive actually moving? */
import type { Item } from '../types'
import { pagesProgress, readingsOf } from './dates'

export type Pace = { finished: number; pages: number; days: number; perDay: number; etaDays: number | null }

export function readingVelocity(items: Item[], now = new Date()): Pace {
  const since = now.getTime() - 30 * 86400000
  let finished = 0
  let pages = 0
  for (const item of items) {
    for (const read of readingsOf(item)) {
      /* only a pass that was actually finished counts: a book opened yesterday has not been read yet */
      const at = Date.parse(read.finished ?? '')
      if (!Number.isFinite(at) || at < since || at > now.getTime()) continue
      finished += 1
      const counted = pagesProgress(item.pages)
      if (counted) pages += counted.total
    }
  }
  const days = 30
  const perDay = pages / days
  const open = items.filter((item) => item.status === 'Reading' || item.status === 'Watching' || item.status === 'Playing')
  const left = open.reduce((sum, item) => {
    const counted = pagesProgress(item.pages)
    return sum + (counted ? Math.max(0, counted.total - Math.round(counted.total * (item.progress ?? 0) / 100)) : 0)
  }, 0)
  return { finished, pages, days, perDay, etaDays: perDay > 0 && left > 0 ? Math.ceil(left / perDay) : null }
}
