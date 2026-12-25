import { afterEach, describe, expect, it } from 'vitest'
import { KEYS } from '../lib/keys'
import { READER_DEFAULT, nextReaderTheme, readReaderSettings, saveReaderSettings, stepReaderSize } from '../lib/reader'

afterEach(() => { localStorage.clear() })

describe('reader settings', () => {
  it('starts with paper, 100% and fit width', () => {
    expect(readReaderSettings()).toEqual(READER_DEFAULT)
    expect(readReaderSettings()).toEqual({ theme: 'paper', size: 100, fit: 'width' })
  })

  it('saves and reads a valid choice', () => {
    expect(saveReaderSettings({ theme: 'dark', size: 120, fit: 'page' })).toBe(true)
    expect(readReaderSettings()).toEqual({ theme: 'dark', size: 120, fit: 'page' })
  })

  it('repairs a broken or out-of-range saved choice', () => {
    localStorage.setItem(KEYS.reader, JSON.stringify({ theme: 'neon', size: 999, fit: 'weird' }))
    expect(readReaderSettings()).toEqual({ theme: 'paper', size: 160, fit: 'width' })
    localStorage.setItem(KEYS.reader, JSON.stringify({ theme: 'sepia', size: 10, fit: 'page' }))
    expect(readReaderSettings()).toEqual({ theme: 'sepia', size: 80, fit: 'page' })
    localStorage.setItem(KEYS.reader, JSON.stringify({ theme: 'sepia', size: 'big' }))
    expect(readReaderSettings()).toEqual({ theme: 'sepia', size: 100, fit: 'width' })
    localStorage.setItem(KEYS.reader, 'null')
    expect(readReaderSettings()).toEqual(READER_DEFAULT)
  })

  it('cycles themes and clamps text size', () => {
    expect(nextReaderTheme('paper')).toBe('sepia')
    expect(nextReaderTheme('sepia')).toBe('dark')
    expect(nextReaderTheme('dark')).toBe('paper')
    expect(stepReaderSize(100, 10)).toBe(110)
    expect(stepReaderSize(155, 10)).toBe(160)
    expect(stepReaderSize(85, -10)).toBe(80)
  })
})
