import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_ROOM, normalizeRoom } from '../room/config'
import { readAmbience } from '../lib/ambience'
import { normalizeItems } from '../lib/dates'
import { migrate, normalizeShelves } from '../lib/schema'
import { readProfiles } from '../lib/profiles'
import { readTrash } from '../lib/trash'
import { readRoomPresets } from '../lib/roomPresets'
import { readSnapshots } from '../lib/autoBackup'
import { readViews } from '../lib/views'
import { readWishlist } from '../lib/wishlist'
import { readChallenges } from '../lib/challenges'
import { csvCell } from '../lib/exportCsv'
import { mergeLibrary, parseCsv, stripHtml, MAX_CSV_CHARS } from '../lib/importers'
import { isWeakDevice } from '../lib/comfort'
import { emergencyPayload, EMERGENCY_KEYS } from '../lib/emergency'
import { readRaw, resetStorageState, writeRaw } from '../lib/storage'
import { makeItem } from '../test/factories'

afterEach(() => {
  resetStorageState()
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('review fixes: stored data validation', () => {
  it('rejects invalid and inherited room enum values', () => {
    const room = normalizeRoom({ wall: 'nope', light: 'nope', arrangement: 'nope', scene: 'nope' })
    expect(room).toMatchObject({
      wall: DEFAULT_ROOM.wall,
      light: DEFAULT_ROOM.light,
      arrangement: DEFAULT_ROOM.arrangement,
      scene: DEFAULT_ROOM.scene,
    })
    const cabinet = normalizeRoom({
      caseA: { ...DEFAULT_ROOM.caseA, style: 'toString', finish: '__proto__', board: 'constructor' },
      shelves: ['__proto__', 'toString'],
    })
    expect(cabinet.caseA).toMatchObject({
      style: DEFAULT_ROOM.caseA.style,
      finish: DEFAULT_ROOM.caseA.finish,
      board: DEFAULT_ROOM.caseA.board,
    })
    expect(cabinet.shelves).toEqual(DEFAULT_ROOM.shelves)
  })

  it('falls back to quiet ambience for inherited keys', () => {
    localStorage.setItem('memento-ambience', '__proto__')
    expect(readAmbience()).toBe('off')
    localStorage.setItem('memento-ambience', 'rain')
    expect(readAmbience()).toBe('rain')
  })

  it('drops broken items and shelves instead of crashing', () => {
    const good = makeItem({ id: 'good', title: 'Good' })
    expect(normalizeItems([null, 'x', { id: 'missing-title' }, good])).toHaveLength(1)
    expect(normalizeShelves([null, { id: 's' }, { id: 'ok', name: 'Shelf', ids: ['a', 7] }])).toEqual([
      { id: 'ok', name: 'Shelf', subtitle: '', ids: ['a'], tone: 'walnut' },
    ])
    expect(migrate([good], [{ id: 's', name: 'Shelf' } as never]).shelves[0].ids).toEqual([])
  })

  it('repairs profiles, trash, presets, snapshots, views, wishes and challenges', () => {
    localStorage.setItem('memento-profiles', JSON.stringify([{ id: 'p', name: 'P', items: [null, makeItem()] }]))
    expect(readProfiles()[0].shelves).toEqual([])
    expect(readProfiles()[0].items).toHaveLength(1)

    localStorage.setItem('memento-trash', JSON.stringify([{ id: 't', items: [null, makeItem()], shelves: [] }]))
    expect(readTrash()[0].at).toBe('')
    expect(readTrash()[0].items).toHaveLength(1)

    localStorage.setItem('memento-room-presets', JSON.stringify([{ id: 'r', name: 'R' }]))
    expect(readRoomPresets()[0].config).toEqual(DEFAULT_ROOM)

    localStorage.setItem('memento-snapshot', JSON.stringify({ at: '2026-01-01', items: [null, makeItem()], shelves: [null] }))
    expect(readSnapshots()[0].snapshot.items).toHaveLength(1)
    expect(readSnapshots()[0].snapshot.shelves).toEqual([])

    localStorage.setItem('memento-views', JSON.stringify([{ id: 'v', name: 'V' }]))
    expect(readViews()).toEqual([])
    localStorage.setItem('memento-wishlist', JSON.stringify([{ id: 'w', title: 'W' }]))
    expect(readWishlist()).toEqual([])
    localStorage.setItem('memento-challenges', JSON.stringify([{ id: 'c', title: 'C' }]))
    expect(readChallenges()).toEqual([])
  })
})

describe('review fixes: exports and imports', () => {
  it('neutralizes spreadsheet formulas in CSV cells', () => {
    for (const value of ['=1+1', '+cmd', '-2', '@SUM(A1)', '\ttext', '\rtext']) {
      expect(csvCell(value).replace(/^"/, '').startsWith("'")).toBe(true)
    }
    expect(csvCell(42)).toBe('42')
    expect(csvCell('a,b')).toBe('"a,b"')
  })

  it('decodes HTML entities in one pass', () => {
    expect(stripHtml('&amp;lt;b&amp;gt;')).toBe('&lt;b&gt;')
  })

  it('does not duplicate notes when the same import is merged twice', () => {
    const note = { id: 'n1', text: 'A line', added: '2026-01-01' }
    const current = makeItem({ id: 'a', title: 'Dune', notes: [note] })
    const incoming = makeItem({ id: 'b', title: 'Dune', notes: [note] })
    expect(mergeLibrary([current], [incoming]).items[0].notes).toHaveLength(1)
  })

  it('refuses an oversized CSV', () => {
    expect(() => parseCsv('x'.repeat(MAX_CSV_CHARS + 1))).toThrow('too large')
  })

  it('reads the emergency copy from the memory fallback when storage is full', () => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = () => { throw new Error('full') }
    try {
      writeRaw(EMERGENCY_KEYS.items, JSON.stringify([{ id: 'x', title: 'X' }]))
      expect(JSON.parse(emergencyPayload() || '{}').items).toHaveLength(1)
      expect(readRaw(EMERGENCY_KEYS.items)).toContain('X')
    } finally {
      Storage.prototype.setItem = original
    }
  })
})

describe('review fixes: device hints', () => {
  it('does not crash when a navigator getter throws', () => {
    vi.stubGlobal('navigator', {
      get hardwareConcurrency() { throw new Error('blocked') },
      get deviceMemory() { throw new Error('blocked') },
    })
    expect(isWeakDevice()).toBe(false)
  })
})
