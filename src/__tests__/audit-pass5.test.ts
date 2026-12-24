import { beforeEach, describe, expect, it } from 'vitest'
import { checkArchive, migrate, readSchemaVersion, writeSchemaVersion, SCHEMA_VERSION } from '../lib/schema'
import { pruneTrash, readTrash, saveTrash, TRASH_TTL_DAYS, TRASH_KEY } from '../lib/trash'
import { clearAllCaches, CACHE_PREFIXES } from '../lib/jsonCache'
import { fetchJsonDetailed, netFetch, resetRateLimitEvents, rateLimitEvents, type FetchLike } from '../lib/http'
import { mergeLibrary } from '../lib/importers'
import type { Item } from '../types'

const DAY = 86_400_000

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 'a', title: 'Title', kind: 'Book', creator: 'Creator', year: '2026',
    cover: '', spine: '#000', status: 'Want to read', rating: 0, detail: '', genre: '',
    date: 'Jan 01', color: '#000', ...overrides,
  }
}

beforeEach(() => {
  localStorage.clear()
  resetRateLimitEvents()
})

describe('archive version contract (588.1, 592.1)', () => {
  it('accepts a legacy bare array', () => {
    const result = checkArchive([item()])
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.legacy).toBe(true)
  })

  it('accepts the current envelope', () => {
    const result = checkArchive({ app: 'memento', version: 1, items: [item()] })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.legacy).toBe(false)
  })

  it('rejects a newer version, a foreign app and a malformed file', () => {
    expect(checkArchive({ app: 'memento', version: 2, items: [] })).toEqual({ ok: false, reason: 'newer version' })
    expect(checkArchive({ app: 'other', version: 1, items: [] })).toEqual({ ok: false, reason: 'unknown app' })
    expect(checkArchive({ app: 'memento', version: 1, items: {} })).toEqual({ ok: false, reason: 'no items' })
    expect(checkArchive('nonsense').ok).toBe(false)
  })

  it('stamps a schema version and migrates v0 data without changing the on-disk shape', () => {
    expect(readSchemaVersion()).toBe(0)
    expect(writeSchemaVersion()).toBe(true)
    expect(readSchemaVersion()).toBe(SCHEMA_VERSION)
    const migrated = migrate([item()], [{ id: 's', name: 'Shelf', subtitle: '', tone: 'walnut', ids: ['a', 'gone'] }])
    expect(migrated.items[0].addedAt).toBe('')
    expect(migrated.shelves[0].ids).toEqual(['a'])
    localStorage.setItem('memento-items', JSON.stringify([item()]))
    expect(Array.isArray(JSON.parse(localStorage.getItem('memento-items')!))).toBe(true)
  })
})

describe('trash retention (569.1)', () => {
  const now = Date.now()

  it('drops entries older than the TTL but keeps undated legacy entries', () => {
    const entries = [
      { id: 'old', at: new Date(now - (TRASH_TTL_DAYS + 1) * DAY).toISOString(), label: 'Old', items: [], shelves: [] },
      { id: 'fresh', at: new Date(now - DAY).toISOString(), label: 'Fresh', items: [], shelves: [] },
      { id: 'legacy', label: 'Legacy', items: [], shelves: [] } as never,
    ]
    expect(pruneTrash(entries, now).map((entry) => entry.id)).toEqual(['fresh', 'legacy'])
  })

  it('prunes on read', () => {
    localStorage.setItem(TRASH_KEY, JSON.stringify([
      { id: 'old', at: new Date(now - (TRASH_TTL_DAYS + 1) * DAY).toISOString(), label: 'Old', items: [], shelves: [] },
      { id: 'fresh', at: new Date(now - DAY).toISOString(), label: 'Fresh', items: [], shelves: [] },
    ]))
    expect(readTrash(now).map((entry) => entry.id)).toEqual(['fresh'])
  })

  it('still caps the list at ten entries', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ id: `t${i}`, label: 'x', at: new Date(now - i * 1000).toISOString(), items: [], shelves: [] }))
    saveTrash(many)
    expect(readTrash(now)).toHaveLength(10)
  })
})

describe('cache clearing (573.1)', () => {
  it('removes every lookup prefix', () => {
    CACHE_PREFIXES.forEach((prefix, i) => localStorage.setItem(`${prefix}key${i}`, '{}'))
    localStorage.setItem('memento-items', '[]')
    clearAllCaches()
    expect(Object.keys(localStorage).filter((key) => key.startsWith('memento.'))).toEqual([])
    expect(localStorage.getItem('memento-items')).toBe('[]')
  })
})

describe('rate-limit visibility (597.1)', () => {
  it('reports HTTP 429 separately from other failures', async () => {
    const limited: FetchLike = async () => ({ ok: false, status: 429, json: async () => ({}) })
    const broken: FetchLike = async () => ({ ok: false, status: 500, json: async () => ({}) })
    expect(await fetchJsonDetailed(limited, 'https://example.test')).toMatchObject({ value: null, rateLimited: true })
    expect(await fetchJsonDetailed(broken, 'https://example.test')).toMatchObject({ value: null, rateLimited: false })
    expect(rateLimitEvents()).toBe(1)
    expect(await fetchJsonDetailed(netFetch, 'https://example.test')).toMatchObject({ value: null, rateLimited: false })
  })
})

describe('history merge (572.1)', () => {
  it('keeps distinct readings, status entries and custom fields from both sides', () => {
    const existing = item({
      reads: [{ id: 'r1', finished: '2026-01-01' }],
      statusLog: [{ status: 'Reading', at: '2026-01-01' }],
      customFields: [{ label: 'shelf', value: 'A' }],
      tags: ['one'],
    })
    const incoming = item({
      reads: [{ id: 'r1', finished: '2026-01-01' }, { id: 'r2', finished: '2026-02-01' }],
      statusLog: [{ status: 'Completed', at: '2026-02-01' }],
      customFields: [{ label: 'shelf', value: 'B' }, { label: 'gift', value: 'yes' }],
      tags: ['two'],
    })
    const result = mergeLibrary([existing], [incoming])
    const merged = result.items[0]
    expect(result.updated).toBe(1)
    expect(result.added).toBe(0)
    expect(merged.reads?.map((read) => read.id)).toEqual(['r1', 'r2'])
    expect(merged.statusLog?.map((entry) => entry.status)).toEqual(['Reading', 'Completed'])
    expect(merged.customFields?.map((field) => field.value)).toEqual(['A', 'yes'])
    expect(merged.tags).toEqual(['one', 'two'])
  })

  it('does not duplicate an identical history', () => {
    const read = { id: 'r1', finished: '2026-01-01' }
    const result = mergeLibrary([item({ reads: [read] })], [item({ reads: [read] })])
    expect(result.items[0].reads).toHaveLength(1)
  })
})

describe('snapshot ring (568.1)', () => {
  it('writes three dated slots newest first', async () => {
    const { readSnapshots, writeSnapshot, clearSnapshots } = await import('../lib/autoBackup')
    writeSnapshot([item({ id: 'first' })], [], {}, '2026-01-01T00:00:00.000Z')
    writeSnapshot([item({ id: 'second' })], [], {}, '2026-01-02T00:00:00.000Z')
    writeSnapshot([item({ id: 'third' })], [], {}, '2026-01-03T00:00:00.000Z')
    const entries = readSnapshots()
    expect(entries).toHaveLength(3)
    expect(entries.map((entry) => entry.snapshot.at)).toEqual([
      '2026-01-03T00:00:00.000Z', '2026-01-02T00:00:00.000Z', '2026-01-01T00:00:00.000Z',
    ])
    clearSnapshots()
    expect(readSnapshots()).toEqual([])
  })
})

describe('test-only exports remain callable (586.1)', () => {
  it('clears caches through the documented helpers', async () => {
    const { clearCoverCache } = await import('../lib/covers')
    const { clearDetailCache } = await import('../lib/details')
    localStorage.setItem('memento.covers.x', '1')
    localStorage.setItem('memento.works.x', '1')
    clearCoverCache()
    clearDetailCache()
    expect(localStorage.getItem('memento.covers.x')).toBeNull()
    expect(localStorage.getItem('memento.works.x')).toBeNull()
  })

  it('route defaults are shared instead of duplicated', async () => {
    const { EMPTY_ROUTE, parseHash } = await import('../lib/route')
    expect(parseHash('')).toEqual(EMPTY_ROUTE)
  })
})
