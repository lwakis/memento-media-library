import { afterEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import { clearList, readList, saveList } from '../lib/listStore'
import { downloadBlob, downloadText } from '../lib/download'
import { readFileText } from '../lib/files'
import { DATA_KEYS, KEYS } from '../lib/keys'
import { compareBy, SORTS } from '../lib/sorting'
import { makeItem } from '../test/factories'

const isId = (value: unknown): value is { id: string } =>
  !!value && typeof value === 'object' && typeof (value as { id?: unknown }).id === 'string'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('stored lists', () => {
  it('keeps only entries the guard accepts', () => {
    localStorage.setItem('memento-test-list', JSON.stringify([{ id: 'a' }, { id: 2 }, null, 'x']))
    expect(readList('memento-test-list', isId)).toEqual([{ id: 'a' }])
    expect(saveList('memento-test-list', [{ id: 'b' }])).toBe(true)
    expect(readList('memento-test-list', isId)).toEqual([{ id: 'b' }])
    clearList('memento-test-list')
    expect(localStorage.getItem('memento-test-list')).toBeNull()
  })

  it('treats a non-array value as an empty list', () => {
    localStorage.setItem('memento-test-list', '{"a":1}')
    expect(readList('memento-test-list', isId)).toEqual([])
  })
})

describe('downloads', () => {
  it('hands text to the browser under a name and releases the url', async () => {
    const blobs: Blob[] = []
    const create = vi.fn((blob: Blob) => { blobs.push(blob); return 'blob:test' })
    const revoke = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    let name = ''
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download
    })

    downloadText('shelf.json', '{"ok":true}', 'application/json')

    expect(name).toBe('shelf.json')
    expect(blobs[0].type).toBe('application/json')
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:test'), { timeout: 2000 })
    expect(click).toHaveBeenCalled()
  })

  it('downloads a ready blob as is', () => {
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: () => 'blob:raw' })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    downloadBlob('raw.bin', new Blob(['x'], { type: 'application/octet-stream' }))
    expect(click).toHaveBeenCalled()
  })
})

describe('reading a picked file', () => {
  it('resolves the text of the file', async () => {
    await expect(readFileText(new File(['hello'], 'a.txt', { type: 'text/plain' }))).resolves.toBe('hello')
  })

  it('rejects when the browser cannot read the file', async () => {
    class FailingReader {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      error: DOMException | null = null
      result: string | null = null
      readAsText() {
        this.error = new DOMException('nope', 'NotReadableError')
        this.onerror?.()
      }
    }
    vi.stubGlobal('FileReader', FailingReader)
    await expect(readFileText(new File(['x'], 'x.txt'))).rejects.toThrow('nope')
  })

  it('falls back to an empty string and a plain error when the reader gives neither', async () => {
    class EmptyReader {
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      error: DOMException | null = null
      result: string | null = null
      readAsText() {
        this.onload?.()
      }
    }
    vi.stubGlobal('FileReader', EmptyReader)
    await expect(readFileText(new File(['x'], 'x.txt'))).resolves.toBe('')

    class ErrorReader extends EmptyReader {
      override readAsText() {
        this.onerror?.()
      }
    }
    vi.stubGlobal('FileReader', ErrorReader)
    await expect(readFileText(new File(['x'], 'x.txt'))).rejects.toThrow('Could not read the file')
  })
})

describe('sorting', () => {
  it('offers every sort and compares by each field', () => {
    const a = makeItem({ id: 'a', title: 'Alpha', creator: 'Zed', rating: 3, year: '2000', addedAt: '2020-01-01' })
    const b = makeItem({ id: 'b', title: 'Beta', creator: 'Amy', rating: 5, year: '2010', addedAt: '2021-01-01' })
    expect(SORTS).toHaveLength(8)
    expect(compareBy('Title A–Z')(a, b)).toBeLessThan(0)
    expect(compareBy('Title Z–A')(a, b)).toBeGreaterThan(0)
    expect(compareBy('Author A–Z')(a, b)).toBeGreaterThan(0)
    expect(compareBy('Rating high')(a, b)).toBeGreaterThan(0)
    expect(compareBy('Rating low')(a, b)).toBeLessThan(0)
    expect(compareBy('Year new')(a, b)).toBeGreaterThan(0)
    expect(compareBy('Year old')(a, b)).toBeLessThan(0)
    expect(compareBy('Recently added')(a, b)).toBeGreaterThan(0)
    expect(compareBy('Recently added')(a, a)).toBe(0)
    expect(compareBy('Year new')(makeItem({ id: 'c', year: '' }), b)).toBeGreaterThan(0)
    expect(compareBy('Year old')(makeItem({ id: 'c', year: '' }), b)).toBeLessThan(0)
  })
})

describe('storage key registry', () => {
  it('owns every key once and clears all data keys except the guide and snapshots', () => {
    const all = Object.values(KEYS)
    expect(new Set(all).size).toBe(all.length)
    for (const key of all) expect(key.startsWith('memento-')).toBe(true)
    const kept: string[] = [KEYS.onboarding, KEYS.snapshot]
    for (const key of all) expect(DATA_KEYS.includes(key) || kept.includes(key)).toBe(true)
    for (const key of DATA_KEYS) expect(all).toContain(key)
  })
})
