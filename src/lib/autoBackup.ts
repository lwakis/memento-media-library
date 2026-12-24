import type { Shelf } from '../types'
import { KEYS } from './keys'
import { readJson, writeJson, removeRaw } from './storage'
import { normalizeShelves } from './schema'

/**
 * A browser cannot write a file on its own. What it can do is keep a few quiet
 * emergency copies next to the archive, refreshed at most once a day, so a
 * careless "Clear local data" has something to restore from. A real file
 * export is still the only protection against a wiped browser profile.
 */
export const SNAPSHOT_KEY = KEYS.snapshot
export const SNAPSHOT_PREFIX = 'memento-snapshot.'
export const SNAPSHOT_COUNT = 3
export const SNAPSHOT_DAYS = 1
const DAY = 86_400_000

export type Snapshot = { at: string; items: unknown[]; shelves: Shelf[]; room: unknown }

/** keys oldest-first; the un-suffixed key is the original v1 slot, kept readable */
export function snapshotKeys(): string[] {
  return [SNAPSHOT_KEY, ...Array.from({ length: SNAPSHOT_COUNT - 1 }, (_, i) => `${SNAPSHOT_PREFIX}${i + 1}`)]
}

export function readSnapshot(key: string = SNAPSHOT_KEY): Snapshot | null {
  const raw = readJson<unknown>(key, null)
  if (!raw || typeof raw !== 'object') return null
  const value = raw as Partial<Snapshot>
  if (typeof value.at !== 'string' || !Array.isArray(value.items) || !Array.isArray(value.shelves)) return null
  const items = value.items.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
  return { at: value.at, items, shelves: normalizeShelves(value.shelves), room: value.room }
}

/** every readable snapshot, newest first, with the key it lives under */
export function readSnapshots(): { key: string; snapshot: Snapshot }[] {
  return snapshotKeys()
    .map((key) => ({ key, snapshot: readSnapshot(key) }))
    .filter((entry): entry is { key: string; snapshot: Snapshot } => entry.snapshot !== null)
    .sort((a, b) => Date.parse(b.snapshot.at) - Date.parse(a.snapshot.at))
}

export function writeSnapshot(items: unknown[], shelves: Shelf[], room: unknown, at = new Date().toISOString()): boolean {
  /* read the old slots first — writing the newest would otherwise overwrite slot 0 */
  const previous = readSnapshots().map((entry) => entry.snapshot).slice(0, SNAPSHOT_COUNT - 1)
  if (!writeJson(SNAPSHOT_KEY, { at, items, shelves, room } satisfies Snapshot)) return false
  previous.forEach((snapshot, i) => writeJson(`${SNAPSHOT_PREFIX}${i + 1}`, snapshot))
  return true
}

export function clearSnapshots(): void {
  snapshotKeys().forEach(removeRaw)
}

export function snapshotAgeDays(now = Date.now()): number | null {
  const snapshot = readSnapshot()
  if (!snapshot) return null
  const time = Date.parse(snapshot.at)
  if (Number.isNaN(time)) return null
  return Math.floor((now - time) / DAY)
}

export function snapshotDue(now = Date.now()): boolean {
  const age = snapshotAgeDays(now)
  return age === null || age >= SNAPSHOT_DAYS
}
