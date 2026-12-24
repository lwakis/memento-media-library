import { describe, expect, it, vi } from 'vitest'
import { API, BUILD, LIMITS, secureContext } from '../config'
import { announceUpdate, applyUpdate, onControllerChange, onUpdate, setWaitingWorker } from '../lib/updates'
import { makeFullItem, makeItem, makeShelf, minimalItems, shelfFixtures } from '../test/factories'
import { parseIsbnList } from '../lib/validate'
import { parseOpenLibrary, parseGoogleBooks, openLibraryUrl, googleBooksUrl } from '../lib/covers'
import olResponse from '../test/fixtures/api/openlibrary.json'
import googleResponse from '../test/fixtures/api/google-books.json'

describe('central configuration (774.1)', () => {
  it('keeps usable defaults without an env file', () => {
    expect(API.openLibrarySearch).toBe('https://openlibrary.org/search.json')
    expect(API.googleBooks).toBe('https://www.googleapis.com/books/v1/volumes')
    expect(LIMITS.requestTimeoutMs).toBe(9000)
    expect(LIMITS.cacheTtlDays).toBe(7)
    expect(LIMITS.backupEveryDays).toBe(30)
    expect(LIMITS.maxTags).toBe(12)
    expect(BUILD.version).toMatch(/^\d+\.\d+\.\d+/)
  })

  it('treats https and localhost as safe contexts', () => {
    expect(secureContext('https:', 'example.com')).toBe(true)
    expect(secureContext('http:', 'localhost')).toBe(true)
    expect(secureContext('http:', '127.0.0.1')).toBe(true)
    expect(secureContext('http:', 'app.localhost')).toBe(true)
    expect(secureContext('http:', 'example.com')).toBe(false)
  })
})

describe('update bridge', () => {
  it('notifies subscribers and lets them unsubscribe', () => {
    const first = vi.fn()
    const second = vi.fn()
    const off = onUpdate(first)
    onUpdate(second)
    announceUpdate()
    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()
    off()
    announceUpdate()
    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledTimes(2)
  })

  it('asks a waiting worker to skip waiting and reloads on controllerchange', () => {
    const postMessage = vi.fn()
    onControllerChange()
    setWaitingWorker({ postMessage } as unknown as ServiceWorker)
    applyUpdate()
    expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    setWaitingWorker(null)
  })

  it('reloads directly when no worker is waiting, and after a controller change', async () => {
    vi.resetModules()
    const updates = await import('../lib/updates')
    const reload = vi.fn()
    vi.stubGlobal('location', { reload })
    try {
      updates.applyUpdate()
      expect(reload).toHaveBeenCalledTimes(1)
      const postMessage = vi.fn()
      updates.setWaitingWorker({ postMessage } as unknown as ServiceWorker)
      updates.applyUpdate()
      updates.onControllerChange()
      expect(reload).toHaveBeenCalledTimes(2)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('typed test fixtures (779.1)', () => {
  it('makes the small and complete objects from one source', () => {
    expect(makeItem({ title: 'X' }).title).toBe('X')
    expect(makeItem().kind).toBe('Book')
    expect(makeFullItem().isbn).toBe('9780143127796')
    expect(makeShelf({ name: 'Y' }).name).toBe('Y')
    expect(minimalItems).toHaveLength(2)
    expect(shelfFixtures).toHaveLength(2)
  })

  it('parses the shared API fixtures', () => {
    expect(parseOpenLibrary(olResponse)).toHaveLength(2)
    expect(parseGoogleBooks(googleResponse)).toHaveLength(1)
    expect(openLibraryUrl({ title: 'A Work' })).toContain('openlibrary.org/search.json')
    expect(googleBooksUrl({ title: 'A Work' })).toContain('books/v1/volumes')
  })

  it('keeps the ISBN checksum rule intact', () => {
    expect(parseIsbnList('9780143127796, 123')).toEqual({ valid: ['9780143127796'], invalid: ['123'] })
  })
})
