/**
 * Local media blobs live in IndexedDB, not in localStorage.
 *
 * A film or a manga volume is megabytes, and localStorage is a few megabytes
 * shared with the archive. IndexedDB keeps the archive JSON small and stores
 * the visitor's own files on their device. When IndexedDB is unavailable
 * (private windows, tests) an in-memory map keeps the reader working for the
 * current session and says nothing was persisted.
 */
const DB_NAME = 'memento-media'
const STORE = 'files'

const memory = new Map<string, Blob>()
let dbPromise: Promise<IDBDatabase | null> | null = null

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, 1)
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE)
        }
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => resolve(null)
        request.onblocked = () => resolve(null)
      } catch {
        resolve(null)
      }
    })
  }
  return dbPromise
}

export async function putMediaBlob(key: string, blob: Blob): Promise<boolean> {
  const db = await openDb()
  if (!db) {
    memory.set(key, blob)
    return true
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(blob, key)
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
      tx.onabort = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

export async function getMediaBlob(key: string): Promise<Blob | null> {
  if (memory.has(key)) return memory.get(key) ?? null
  const db = await openDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(key)
      request.onsuccess = () => {
        const result = request.result as Blob | undefined
        resolve(result && typeof result.arrayBuffer === 'function' ? result : null)
      }
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function deleteMediaBlob(key: string): Promise<void> {
  memory.delete(key)
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
      tx.onabort = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function clearMediaBlobs(): Promise<void> {
  memory.clear()
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).clear()
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
      tx.onabort = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function listMediaKeys(): Promise<string[]> {
  const keys = new Set(memory.keys())
  const db = await openDb()
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAllKeys()
        request.onsuccess = () => {
          for (const key of request.result) if (typeof key === 'string') keys.add(key)
          resolve()
        }
        request.onerror = () => resolve()
      } catch {
        resolve()
      }
    })
  }
  return Array.from(keys)
}

export async function deleteMediaForItems(attachmentIds: string[]): Promise<void> {
  await Promise.all(attachmentIds.map((id) => deleteMediaBlob(id)))
}

export async function cleanupOrphanMedia(validIds: Set<string>): Promise<void> {
  const keys = await listMediaKeys()
  await deleteMediaForItems(keys.filter((key) => !validIds.has(key)))
}

/** test-only: close the connection, clear the fallback and drop the test database */
export async function resetMediaStoreForTests(): Promise<void> {
  memory.clear()
  const pending = dbPromise
  dbPromise = null
  if (pending) {
    const db = await pending
    if (typeof db?.close === 'function') db.close()
  }
  if (typeof indexedDB !== 'undefined') {
    await new Promise<void>((resolve) => {
      try {
        const request = indexedDB.deleteDatabase(DB_NAME)
        request.onsuccess = () => resolve()
        request.onerror = () => resolve()
        request.onblocked = () => resolve()
      } catch {
        resolve()
      }
    })
  }
}
