import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearKeys, readEntry, writeEntry } from '../lib/jsonCache'

describe('the small answer shelf', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('keeps a value for its whole ttl and drops it after', () => {
    writeEntry('k', { a: 1 }, 1000)
    expect(readEntry('k', 500, 1200)).toEqual({ a: 1 })
    expect(readEntry('k', 500, 1501)).toBeNull()
  })

  it('ignores a missing, broken or half-written entry', () => {
    expect(readEntry('missing', 500)).toBeNull()
    localStorage.setItem('broken', '{not json')
    expect(readEntry('broken', 500)).toBeNull()
    localStorage.setItem('empty', JSON.stringify({ at: 1000 }))
    expect(readEntry('empty', 500, 1100)).toBeNull()
  })

  it('clears only the keys it was asked for', () => {
    writeEntry('memento-a:1', 'x')
    writeEntry('memento-b:1', 'y')
    localStorage.setItem('other', 'z')

    clearKeys('memento-a')

    expect(localStorage.getItem('memento-a:1')).toBeNull()
    expect(localStorage.getItem('memento-b:1')).not.toBeNull()
    expect(localStorage.getItem('other')).toBe('z')
  })

  it('stays quiet when the store refuses to write or clear', () => {
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
    expect(() => writeEntry('k', 1)).not.toThrow()
    set.mockRestore()

    writeEntry('memento-c:1', 'z')
    const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked') })
    expect(() => clearKeys('memento')).not.toThrow()
    remove.mockRestore()
  })
})
