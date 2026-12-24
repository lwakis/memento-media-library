/**
 * localStorage, without the drama.
 *
 * Reading a broken or refused store should never take the archive down, and a
 * failed write has to be visible: the visitor needs to know their last edit is
 * living in memory only, before they close the tab.
 */
const memory = new Map<string, string>()
const dirty = new Set<string>()
let healthy = true

function store(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export function readRaw(key: string): string | null {
  /* a failed write lives in memory until the browser accepts it */
  if (dirty.has(key)) return memory.get(key) ?? null
  const s = store()
  if (!s) return memory.get(key) ?? null
  try {
    return s.getItem(key)
  } catch {
    return memory.get(key) ?? null
  }
}

export function writeRaw(key: string, value: string): boolean {
  memory.set(key, value)
  const s = store()
  if (!s) return false
  try {
    s.setItem(key, value)
    dirty.delete(key)
    healthy = true
    return true
  } catch {
    dirty.add(key)
    healthy = false
    return false
  }
}

export function readJson<T>(key: string, fallback: T): T {
  const raw = readRaw(key)
  if (raw === null) return fallback
  try {
    const parsed = JSON.parse(raw)
    return parsed === null || parsed === undefined ? fallback : (parsed as T)
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    return writeRaw(key, JSON.stringify(value))
  } catch {
    healthy = false
    return false
  }
}

/** keys in the browser store and the memory fallback that start with a prefix */
export function keysWithPrefix(prefix: string): string[] {
  const keys = new Set<string>()
  const s = store()
  if (!s) {
    for (const key of memory.keys()) if (key.startsWith(prefix)) keys.add(key)
    return Array.from(keys)
  }
  try {
    for (let i = 0; i < s.length; i++) {
      const key = s.key(i)
      if (key?.startsWith(prefix)) keys.add(key)
    }
  } catch {
    /* a store that refuses to list still has the memory copy */
    for (const key of memory.keys()) if (key.startsWith(prefix)) keys.add(key)
  }
  for (const key of dirty) if (key.startsWith(prefix)) keys.add(key)
  return Array.from(keys)
}

export function removeRaw(key: string): void {
  memory.delete(key)
  dirty.delete(key)
  try {
    store()?.removeItem(key)
  } catch {
    /* a refused store has nothing to remove */
  }
}

/** the store answered its last write — false means edits are only in memory */
/** test-only: exposed so tests can reset caches and state */
export function storageHealthy(): boolean {
  return healthy
}

/** used by tests and by "clear local data" */
/** test-only: exposed so tests can reset caches and state */
export function resetStorageState(): void {
  memory.clear()
  dirty.clear()
  healthy = true
}
