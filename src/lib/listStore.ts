/** A stored list, read defensively: anything that is not an array or not this shape is dropped. */
import { readJson, removeRaw, writeJson } from './storage'

export function readList<T>(key: string, guard: (entry: unknown) => entry is T): T[] {
  const raw = readJson<unknown>(key, [])
  return Array.isArray(raw) ? raw.filter(guard) : []
}

export function saveList<T>(key: string, list: T[]): boolean {
  return writeJson(key, list)
}

export function clearList(key: string): void {
  removeRaw(key)
}
