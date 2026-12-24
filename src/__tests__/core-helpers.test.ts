import { afterEach, describe, expect, it, vi } from 'vitest'
import { waitFor } from '@testing-library/react'
import { clearList, readList, saveList } from '../lib/listStore'
import { downloadBlob, downloadText } from '../lib/download'
import { readFileText } from '../lib/files'
import { DATA_KEYS, KEYS } from '../lib/keys'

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
