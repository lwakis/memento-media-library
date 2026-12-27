import type { Item, Shelf } from '../types'
import { KEYS } from './keys'
import { readRaw, writeJson } from './storage'

/**
 * A version stamp without changing the on-disk shape.
 *
 * Older Memento profiles store a bare Item[] under `memento-items`. Wrapping every
 * read/write in a versioned envelope now would break those profiles and every
 * export file. Instead the version travels beside the data in a small sidecar key,
 * and migration is an explicit step that a reader can run before normalising.
 * A missing sidecar means version 0 — the pre-versioned archive.
 */
export const SCHEMA_VERSION = 1
export const SCHEMA_KEY = KEYS.schema
export const ARCHIVE_VERSION = 1
export const ARCHIVE_APP = 'memento'

export type Archive = {
  app: string
  version: number
  exportedAt?: string
  items: unknown
  shelves?: unknown
  room?: unknown
  preferences?: unknown
}

export type ArchiveCheck =
  | { ok: true; archive: Archive; legacy: boolean }
  | { ok: false; reason: string }

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

/** keep only shelves with a usable identity and a list of item ids */
export function normalizeShelves(raw: unknown): Shelf[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(isRecord)
    .filter((shelf) => typeof shelf.id === 'string' && typeof shelf.name === 'string')
    .map((shelf) => ({
      id: shelf.id as string,
      name: shelf.name as string,
      subtitle: typeof shelf.subtitle === 'string' ? shelf.subtitle : '',
      ids: Array.isArray(shelf.ids) ? shelf.ids.filter((id): id is string => typeof id === 'string') : [],
      tone: typeof shelf.tone === 'string' ? shelf.tone : 'walnut',
    }))
}

export function readSchemaVersion(): number {
  const raw = readRaw(SCHEMA_KEY)
  if (raw === null) return 0
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0
}

export function writeSchemaVersion(version = SCHEMA_VERSION): boolean {
  return writeJson(SCHEMA_KEY, version)
}

/**
 * Accept both the legacy bare array and a versioned envelope. A future version is
 * rejected rather than silently misread; a legacy array is migrated to v1.
 */
export function checkArchive(raw: unknown): ArchiveCheck {
  if (Array.isArray(raw)) {
    return { ok: true, archive: { app: ARCHIVE_APP, version: 0, items: raw }, legacy: true }
  }
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'not an archive' }
  const archive = raw as Partial<Archive>
  if (archive.app !== undefined && archive.app !== ARCHIVE_APP) return { ok: false, reason: 'unknown app' }
  if (!Array.isArray(archive.items)) return { ok: false, reason: 'no items' }
  const version = Number(archive.version ?? 0)
  if (!Number.isFinite(version) || version < 0) return { ok: false, reason: 'invalid version' }
  if (version > ARCHIVE_VERSION) return { ok: false, reason: 'newer version' }
  return { ok: true, archive: archive as Archive, legacy: version === 0 }
}

/** The v0 → v1 migration: normalise items and repair shelf references. */
export function migrate(items: Item[], shelves: Shelf[]): { items: Item[]; shelves: Shelf[] } {
  const cleanItems = Array.isArray(items) ? items.filter(isRecord) as Item[] : []
  const ids = new Set(cleanItems.map((item) => item.id))
  return {
    items: cleanItems.map((item) => ({ ...item, addedAt: item.addedAt ?? '' })),
    shelves: normalizeShelves(shelves).map((shelf) => ({ ...shelf, ids: shelf.ids.filter((id) => ids.has(id)) })),
  }
}
