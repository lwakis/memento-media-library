import type { Item, Shelf } from '../types'
import { KEYS } from './keys'
import { readJson, writeJson } from './storage'
import { normalizeItems } from './dates'
import { normalizeShelves } from './schema'

/**
 * A short-lived second chance. An Undo toast lasts seconds; a shelf can be
 * emptied by accident on a Tuesday and noticed on Thursday. The trash keeps the
 * last few removals with everything they belonged to, so a restore puts the
 * object and its shelves back together.
 */
export const TRASH_KEY = KEYS.trash
export const TRASH_LIMIT = 10
/** entries older than 30 days are dropped on read — the tray is a grace period, not a second archive */
export const TRASH_TTL_DAYS = 30
const DAY = 86_400_000

export function pruneTrash(entries: TrashEntry[], now = Date.now()): TrashEntry[] {
  /* an entry with no readable date has unknown age — keep it rather than delete user data */
  return entries.filter((entry) => {
    const at = Date.parse(entry.at)
    return !Number.isFinite(at) || now - at <= TRASH_TTL_DAYS * DAY
  })
}

export type TrashEntry = {
  id: string
  at: string
  label: string
  items: Item[]
  shelves: Shelf[]
}

export function readTrash(now = Date.now()): TrashEntry[] {
  const raw = readJson<unknown>(TRASH_KEY, [])
  if (!Array.isArray(raw)) return []
  const entries = raw
    .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object' && !Array.isArray(entry))
    .filter((entry) => typeof entry.id === 'string' && Array.isArray(entry.items) && Array.isArray(entry.shelves))
    .map((entry) => ({
      id: entry.id as string,
      at: typeof entry.at === 'string' ? entry.at : '',
      label: typeof entry.label === 'string' ? entry.label : '',
      items: normalizeItems(entry.items),
      shelves: normalizeShelves(entry.shelves),
    }))
  return pruneTrash(entries, now).slice(0, TRASH_LIMIT)
}

export function saveTrash(entries: TrashEntry[]): boolean {
  return writeJson(TRASH_KEY, entries.slice(0, TRASH_LIMIT))
}

export function pushTrash(entries: TrashEntry[], items: Item[], shelves: Shelf[], label: string, at = new Date().toISOString()): TrashEntry[] {
  if (items.length === 0) return entries
  return [{ id: `trash-${at}-${items.length}`, at, label, items, shelves }, ...entries].slice(0, TRASH_LIMIT)
}

/** the day an entry leaves the tray for good, as an ISO day */
export function expiresAt(at: string): string {
  const time = Date.parse(at)
  if (!Number.isFinite(time)) return ''
  return new Date(time + TRASH_TTL_DAYS * DAY).toISOString().slice(0, 10)
}

export function findTrash(entries: TrashEntry[], id: string): TrashEntry | null {
  return entries.find((entry) => entry.id === id) ?? null
}

export function dropTrash(entries: TrashEntry[], id: string): TrashEntry[] {
  return entries.filter((entry) => entry.id !== id)
}

export function clearTrash(): boolean {
  return writeJson(TRASH_KEY, [])
}
