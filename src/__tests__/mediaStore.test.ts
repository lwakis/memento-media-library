import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
// @ts-expect-error node types are not part of the app tsconfig
import { Blob as NodeBlob } from 'node:buffer'
import {
  cleanupOrphanMedia, clearMediaBlobs, deleteMediaBlob, deleteMediaForItems, getMediaBlob, listMediaKeys,
  putMediaBlob, resetMediaStoreForTests,
} from '../lib/mediaStore'

const blob = async (text: string) => new NodeBlob([text]) as Blob

beforeAll(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
})

afterEach(async () => {
  await resetMediaStoreForTests()
})

afterAll(() => {
  vi.unstubAllGlobals()
})

describe('the media blob store', () => {
  it('stores, reads, lists and deletes blobs in IndexedDB', async () => {
    expect(await putMediaBlob('a', await blob('alpha'))).toBe(true)
    expect(await putMediaBlob('b', await blob('beta'))).toBe(true)
    expect(await (await getMediaBlob('a'))?.text()).toBe('alpha')
    expect((await listMediaKeys()).sort()).toEqual(['a', 'b'])
    await deleteMediaBlob('a')
    expect(await getMediaBlob('a')).toBeNull()
    await deleteMediaForItems(['b'])
    expect(await listMediaKeys()).toEqual([])
  })

  it('cleans up blobs whose attachment is no longer referenced', async () => {
    await putMediaBlob('keep', await blob('keep'))
    await putMediaBlob('drop', await blob('drop'))
    await cleanupOrphanMedia(new Set(['keep']))
    expect(await listMediaKeys()).toEqual(['keep'])
    await clearMediaBlobs()
    expect(await listMediaKeys()).toEqual([])
  })

  it('falls back to memory when IndexedDB is unavailable', async () => {
    vi.stubGlobal('indexedDB', undefined)
    expect(await putMediaBlob('mem', await blob('memory'))).toBe(true)
    expect(await (await getMediaBlob('mem'))?.text()).toBe('memory')
    expect(await listMediaKeys()).toEqual(['mem'])
    await deleteMediaBlob('mem')
    expect(await getMediaBlob('mem')).toBeNull()
    await putMediaBlob('mem2', await blob('two'))
    await clearMediaBlobs()
    expect(await listMediaKeys()).toEqual([])
    await deleteMediaBlob('missing')
    await deleteMediaForItems(['missing'])
    await cleanupOrphanMedia(new Set())
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('reports a refused open and a refused transaction without throwing', async () => {
    const open = vi.fn(() => {
      const request: Record<string, unknown> = {}
      setTimeout(() => (request.onerror as (() => void) | undefined)?.(), 0)
      return request
    })
    vi.stubGlobal('indexedDB', { open })
    expect(await putMediaBlob('x', await blob('x'))).toBe(true)
    expect(await getMediaBlob('x')).not.toBeNull()
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('returns null when a stored value is not a blob', async () => {
    const db = {
      transaction: () => ({
        objectStore: () => ({
          get: () => {
            const request: Record<string, unknown> = { result: 'not a blob' }
            setTimeout(() => (request.onsuccess as (() => void) | undefined)?.(), 0)
            return request
          },
        }),
      }),
    }
    vi.stubGlobal('indexedDB', {
      open: () => {
        const request: Record<string, unknown> = {}
        setTimeout(() => {
          request.result = db
          ;(request.onsuccess as (() => void) | undefined)?.()
        }, 0)
        return request
      },
    })
    expect(await getMediaBlob('x')).toBeNull()
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('survives an open that throws and an open that is blocked', async () => {
    vi.stubGlobal('indexedDB', { open: () => { throw new Error('no idb') } })
    expect(await putMediaBlob('thrown', await blob('thrown'))).toBe(true)
    expect(await getMediaBlob('thrown')).not.toBeNull()
    await deleteMediaBlob('thrown')
    await clearMediaBlobs()
    expect(await listMediaKeys()).toEqual([])
    vi.stubGlobal('indexedDB', new IDBFactory())
    await resetMediaStoreForTests()

    vi.stubGlobal('indexedDB', {
      open: () => {
        const request: Record<string, unknown> = {}
        setTimeout(() => (request.onblocked as (() => void) | undefined)?.(), 0)
        return request
      },
    })
    expect(await putMediaBlob('blocked', await blob('blocked'))).toBe(true)
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('handles transaction and request errors without throwing', async () => {
    const failingDb = () => {
      const tx = {
        onerror: null as null | (() => void),
        onabort: null as null | (() => void),
        oncomplete: null as null | (() => void),
        objectStore: () => ({
          put: () => ({}),
          get: () => {
            const request: Record<string, unknown> = {}
            setTimeout(() => (request.onerror as (() => void) | undefined)?.(), 0)
            return request
          },
          delete: () => ({}),
          clear: () => ({}),
          getAllKeys: () => {
            const request: Record<string, unknown> = {}
            setTimeout(() => (request.onerror as (() => void) | undefined)?.(), 0)
            return request
          },
        }),
      }
      return {
        transaction: () => {
          setTimeout(() => { tx.onerror?.(); tx.onabort?.() }, 0)
          return tx
        },
        close: () => {},
      }
    }
    vi.stubGlobal('indexedDB', {
      open: () => {
        const request: Record<string, unknown> = {}
        setTimeout(() => {
          request.result = failingDb()
          ;(request.onsuccess as (() => void) | undefined)?.()
        }, 0)
        return request
      },
    })
    expect(await putMediaBlob('x', await blob('x'))).toBe(false)
    expect(await getMediaBlob('x')).toBeNull()
    await deleteMediaBlob('x')
    await clearMediaBlobs()
    expect(await listMediaKeys()).toEqual([])
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('handles a transaction that throws', async () => {
    const db = { transaction: () => { throw new Error('tx') }, close: () => {} }
    vi.stubGlobal('indexedDB', {
      open: () => {
        const request: Record<string, unknown> = {}
        setTimeout(() => {
          request.result = db
          ;(request.onsuccess as (() => void) | undefined)?.()
        }, 0)
        return request
      },
    })
    expect(await putMediaBlob('x', await blob('x'))).toBe(false)
    expect(await getMediaBlob('x')).toBeNull()
    await deleteMediaBlob('x')
    await clearMediaBlobs()
    expect(await listMediaKeys()).toEqual([])
    vi.stubGlobal('indexedDB', new IDBFactory())
  })

  it('handles a refused or blocked database delete during reset', async () => {
    vi.stubGlobal('indexedDB', {
      deleteDatabase: () => {
        const request: Record<string, unknown> = {}
        setTimeout(() => {
          ;(request.onerror as (() => void) | undefined)?.()
          ;(request.onblocked as (() => void) | undefined)?.()
        }, 0)
        return request
      },
    })
    await resetMediaStoreForTests()
    vi.stubGlobal('indexedDB', { deleteDatabase: () => { throw new Error('no delete') } })
    await resetMediaStoreForTests()
    vi.stubGlobal('indexedDB', new IDBFactory())
  })
})
