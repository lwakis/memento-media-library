/* a small localStorage shelf for answers we do not want to ask for twice */
import { keysWithPrefix, readRaw, removeRaw, writeRaw } from './storage'

export type CacheEntry<T> = { at: number; value: T }

export function readEntry<T>(key: string, ttl: number, now = Date.now()): T | null {
  try {
    const raw = readRaw(key)
    if (!raw) return null
    const entry = JSON.parse(raw) as Partial<CacheEntry<T>>
    if (!entry?.at || entry.value === undefined || now - entry.at > ttl) return null
    return entry.value
  } catch {
    return null
  }
}

export function writeEntry<T>(key: string, value: T, now = Date.now()): void {
  /* a full or blocked store just means we ask again next time — do not keep it in memory */
  if (!writeRaw(key, JSON.stringify({ at: now, value } satisfies CacheEntry<T>))) removeRaw(key)
}

export function clearKeys(prefix: string): void {
  keysWithPrefix(prefix).forEach(removeRaw)
}

/** every lookup cache prefix in one place, so "clear everything" really clears everything */
export const CACHE_PREFIXES = ['memento.covers.', 'memento.works.', 'memento.desc.', 'memento.isbn.'] as const

export function clearAllCaches(): void {
  CACHE_PREFIXES.forEach(clearKeys)
}
