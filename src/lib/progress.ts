import type { Item, Kind } from '../types'
import { makeReading, pageFromProgress, pagesProgress, readingsOf, today, withReadings } from './dates'
import { withStatus } from './statusLog'

const ACTIVE_STATUS: Record<Kind, string> = {
  Book: 'Reading',
  Manga: 'Reading',
  Comic: 'Reading',
  Movie: 'Watching',
  'TV Series': 'Watching',
  Anime: 'Watching',
  Game: 'Playing',
  'Music Album': 'In rotation',
}

const WANT_STATUSES = new Set(['Want to read', 'Want to watch', 'Backlog'])

export function activeStatusForKind(kind: Kind): string {
  return ACTIVE_STATUS[kind] ?? 'Reading'
}

/** keep the archive's status, page count and reading passes in step with the reader/player */
export function applyProgress(item: Item, percent: number, at = new Date().toISOString()): Item {
  const next = Math.max(0, Math.min(100, Math.round(percent)))
  if ((item.progress ?? 0) === next && next < 100) return item
  let updated: Item = { ...item, progress: next }
  const counted = pagesProgress(item.pages)
  if (counted && item.pages) {
    updated = { ...updated, pages: item.pages.replace(/\d+/, String(pageFromProgress(next, counted.total))) }
  }
  const status = next >= 100 ? 'Completed' : next > 0 && WANT_STATUSES.has(item.status) ? activeStatusForKind(item.kind) : item.status
  if (status && status !== updated.status) updated = withStatus(updated, status, at)
  if (next > 0) {
    const reads = readingsOf(updated)
    const last = reads[reads.length - 1]
    const day = today(new Date(at))
    if (!last) {
      const reading = makeReading(day)
      updated = withReadings(updated, [...reads, next >= 100 ? { ...reading, finished: day } : reading])
    } else if (next >= 100) {
      if (!last.finished || !last.started) {
        updated = withReadings(updated, reads.map((read, index) => index === reads.length - 1
          ? { ...read, started: read.started ?? day, finished: read.finished ?? day }
          : read))
      }
    } else if (!last.started) {
      updated = withReadings(updated, reads.map((read, index) => index === reads.length - 1 ? { ...read, started: day } : read))
    }
  }
  return updated
}
