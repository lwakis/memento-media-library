import { afterEach, describe, expect, it } from 'vitest'
import { KEYS } from '../lib/keys'
import {
  READER_DEFAULT, addReaderBookmark, clearReadingState, comicRange, comicStep, countWords, findTextMatches, formatClock, markdownToHtml,
  nextReaderFit, nextReaderTheme, normalizeComicIndex, plainTextFromHtml, plainTextToHtml, readReaderSettings, readReadingState,
  readReadingStates, readingKey, readingMinutes, removeReaderBookmark, saveReaderSettings, saveReadingState,
  stepReaderLineHeight, stepReaderSize,
} from '../lib/reader'

afterEach(() => { localStorage.clear() })

describe('reader settings', () => {
  it('starts with paper, 100% and fit width', () => {
    expect(readReaderSettings()).toEqual(READER_DEFAULT)
    expect(readReaderSettings()).toEqual({
      theme: 'paper', size: 100, fit: 'width', lineHeight: 1.75, font: 'serif', width: 'narrow',
      justify: false, direction: 'ltr', spread: false, coverOffset: false, vertical: false, autoAdvance: 0,
    })
  })

  it('saves and reads a valid choice', () => {
    const settings = {
      theme: 'dark' as const, size: 120, fit: 'page' as const, lineHeight: 2, font: 'sans' as const,
      width: 'wide' as const, justify: true, direction: 'rtl' as const, spread: true, coverOffset: true, vertical: false, autoAdvance: 5,
    }
    expect(saveReaderSettings(settings)).toBe(true)
    expect(readReaderSettings()).toEqual(settings)
  })

  it('keeps the extra backgrounds and fonts', () => {
    const settings = {
      ...READER_DEFAULT, theme: 'night' as const, font: 'literary' as const,
    }
    expect(saveReaderSettings(settings)).toBe(true)
    expect(readReaderSettings()).toEqual(settings)
    expect(readReaderSettings().font).toBe('literary')
    localStorage.setItem(KEYS.reader, JSON.stringify({ theme: 'green', font: 'mono' }))
    expect(readReaderSettings()).toMatchObject({ theme: 'green', font: 'mono' })
  })

  it('repairs a broken or out-of-range saved choice', () => {
    localStorage.setItem(KEYS.reader, JSON.stringify({ theme: 'neon', size: 999, fit: 'weird', lineHeight: 9, font: 'comic', width: 'huge', justify: 'yes', direction: 'up', spread: 1, autoAdvance: 99 }))
    expect(readReaderSettings()).toEqual({ ...READER_DEFAULT, size: 160, lineHeight: 2.2, autoAdvance: 30 })
    localStorage.setItem(KEYS.reader, JSON.stringify({ theme: 'sepia', size: 10, fit: 'page', lineHeight: 0.2, autoAdvance: -4 }))
    expect(readReaderSettings()).toEqual({ ...READER_DEFAULT, theme: 'sepia', size: 80, fit: 'page', lineHeight: 1.4, autoAdvance: 0 })
    localStorage.setItem(KEYS.reader, JSON.stringify({ theme: 'sepia', size: 'big', fit: 'original', lineHeight: 'tall', autoAdvance: 'fast' }))
    expect(readReaderSettings()).toEqual({ ...READER_DEFAULT, theme: 'sepia', fit: 'original' })
    localStorage.setItem(KEYS.reader, 'null')
    expect(readReaderSettings()).toEqual(READER_DEFAULT)
  })

  it('cycles themes, fits and clamps text size and line height', () => {
    expect(nextReaderTheme('paper')).toBe('sepia')
    expect(nextReaderTheme('sepia')).toBe('dark')
    expect(nextReaderTheme('dark')).toBe('night')
    expect(nextReaderTheme('night')).toBe('green')
    expect(nextReaderTheme('green')).toBe('paper')
    expect(nextReaderFit('width')).toBe('page')
    expect(nextReaderFit('page')).toBe('original')
    expect(nextReaderFit('original')).toBe('width')
    expect(stepReaderSize(100, 10)).toBe(110)
    expect(stepReaderSize(155, 10)).toBe(160)
    expect(stepReaderSize(85, -10)).toBe(80)
    expect(stepReaderLineHeight(1.75, 0.1)).toBe(1.85)
    expect(stepReaderLineHeight(2.2, 0.1)).toBe(2.2)
    expect(stepReaderLineHeight(1.4, -0.1)).toBe(1.4)
  })

  it('keeps manga spreads aligned and lets the cover stand alone', () => {
    expect(comicStep(0, false, false)).toBe(1)
    expect(comicStep(0, true, false)).toBe(2)
    expect(comicStep(0, true, true)).toBe(1)
    expect(comicStep(1, true, true)).toBe(2)
    expect(normalizeComicIndex(0, true, true)).toBe(0)
    expect(normalizeComicIndex(2, true, true)).toBe(1)
    expect(normalizeComicIndex(3, true, true)).toBe(3)
    expect(normalizeComicIndex(2, true, false)).toBe(2)
    expect(normalizeComicIndex(-4, true, true)).toBe(0)
    expect(comicRange(0, true, true, 5)).toEqual({ start: 0, count: 1, step: 1 })
    expect(comicRange(1, true, true, 5)).toEqual({ start: 1, count: 2, step: 2 })
    expect(comicRange(4, true, true, 5)).toEqual({ start: 3, count: 2, step: 2 })
    expect(comicRange(2, false, true, 5)).toEqual({ start: 2, count: 1, step: 1 })
    expect(comicRange(0, true, false, 0)).toEqual({ start: 0, count: 0, step: 1 })
  })
})

describe('reading positions and bookmarks', () => {
  it('saves, merges and clears a position per item and source', () => {
    const key = readingKey('item-1', 'file-1')
    expect(key).toBe('item-1:file-1')
    expect(readReadingState('')).toBeNull()
    expect(readReadingState(key)).toBeNull()
    expect(saveReadingState('', { page: 2 })).toBe(false)
    expect(saveReadingState(key, { chapter: 2, scroll: 0.4 })).toBe(true)
    expect(readReadingState(key)).toMatchObject({ chapter: 2, scroll: 0.4 })
    expect(saveReadingState(key, { page: 7 })).toBe(true)
    expect(readReadingState(key)).toMatchObject({ chapter: 2, scroll: 0.4, page: 7 })
    expect(Object.keys(readReadingStates())).toEqual([key])
    expect(clearReadingState(key)).toBe(true)
    expect(clearReadingState(key)).toBe(false)
    expect(readReadingState(key)).toBeNull()
  })

  it('repairs broken stored positions and bookmarks', () => {
    localStorage.setItem(KEYS.reading, JSON.stringify({
      good: { chapter: 1.4, scroll: 2, page: -3, time: 42, trackId: 't1', bookmarks: [{ id: 'b1', label: ' One ', chapter: 1, scroll: 0.5, page: 2, time: 3, createdAt: '2026-01-01' }, null, { id: 'bad' }], updatedAt: '2026-01-02' },
      bad: 'nope',
    }))
    expect(readReadingStates()).toEqual({
      good: {
        chapter: 1, scroll: 1, page: 0, time: 42, trackId: 't1', updatedAt: '2026-01-02',
        bookmarks: [{ id: 'b1', label: 'One', chapter: 1, scroll: 0.5, page: 2, time: 3, createdAt: '2026-01-01' }],
      },
    })
    localStorage.setItem(KEYS.reading, '[]')
    expect(readReadingStates()).toEqual({})
  })

  it('adds and removes bookmarks', () => {
    const key = readingKey('item', 'file')
    expect(addReaderBookmark('', { label: 'x' })).toBeNull()
    expect(addReaderBookmark(key, { label: '   ' })).toBeNull()
    const first = addReaderBookmark(key, { label: ' Chapter 1 ', chapter: 0, scroll: 0.2 })
    expect(first).toMatchObject({ label: 'Chapter 1', chapter: 0, scroll: 0.2 })
    expect(first?.id).toMatch(/^bookmark-/)
    const second = addReaderBookmark(key, { label: 'Page 4', page: 3, id: 'fixed', createdAt: '2026-01-01' })
    expect(second).toMatchObject({ id: 'fixed', createdAt: '2026-01-01' })
    expect(readReadingState(key)?.bookmarks).toHaveLength(2)
    expect(removeReaderBookmark('', 'x')).toBe(false)
    expect(removeReaderBookmark(key, 'missing')).toBe(true)
    expect(removeReaderBookmark(key, 'fixed')).toBe(true)
    expect(readReadingState(key)?.bookmarks?.map((entry) => entry.id)).toEqual([first?.id])
    expect(removeReaderBookmark('other', 'x')).toBe(false)
  })
})

describe('reader text helpers', () => {
  it('finds matches with snippets and ignores empty queries', () => {
    expect(findTextMatches('Hello world', '')).toEqual([])
    expect(findTextMatches('', 'hello')).toEqual([])
    const text = 'The spice must flow. ' + 'x'.repeat(80) + ' Spice is life. Spice.'
    const matches = findTextMatches(text, 'spice')
    expect(matches).toHaveLength(3)
    expect(matches[0]).toMatchObject({ index: 4, length: 5 })
    expect(matches[0].snippet).toContain('spice')
    expect(matches[2].snippet.startsWith('…')).toBe(true)
  })

  it('converts html and plain text safely', () => {
    expect(plainTextFromHtml('<p>Hello <b>world</b></p>')).toBe('Hello world')
    expect(plainTextFromHtml('')).toBe('')
    expect(plainTextToHtml('One <two>\nline\n\nNext')).toBe('<p>One &lt;two&gt;<br/>line</p>\n<p>Next</p>')
  })

  it('renders safe markdown blocks and inline formatting', () => {
    const html = markdownToHtml([
      '# Title',
      '',
      'A **bold** and *italic* and ~~gone~~ and `code` and [link](https://example.com).',
      '',
      '> quoted',
      '',
      '- one',
      '- two',
      '',
      '1. first',
      '2. second',
      '',
      '---',
      '',
      '```',
      '<script>alert(1)</script>',
      '```',
      '',
      'Raw <b>html</b> stays text.',
    ].join('\n'))
    expect(html).toContain('<h1>Title</h1>')
    expect(html).toContain('<strong>bold</strong>')
    expect(html).toContain('<em>italic</em>')
    expect(html).toContain('<del>gone</del>')
    expect(html).toContain('<code>code</code>')
    expect(html).toContain('<a href="https://example.com" target="_blank" rel="noopener noreferrer">link</a>')
    expect(html).toContain('<blockquote><p>quoted</p></blockquote>')
    expect(html).toContain('<ul><li>one</li><li>two</li></ul>')
    expect(html).toContain('<ol><li>first</li><li>second</li></ol>')
    expect(html).toContain('<hr/>')
    expect(html).toContain('<pre><code>&lt;script&gt;alert(1)&lt;/script&gt;</code></pre>')
    expect(html).toContain('Raw &lt;b&gt;html&lt;/b&gt; stays text.')
    expect(html).not.toContain('<script>')
  })

  it('counts words, estimates reading time and formats clocks', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('one two three')).toBe(3)
    expect(readingMinutes('')).toBe(0)
    expect(readingMinutes('one two three')).toBe(1)
    expect(readingMinutes('word '.repeat(401))).toBe(3)
    expect(formatClock(-1)).toBe('0:00')
    expect(formatClock(Number.NaN)).toBe('0:00')
    expect(formatClock(65)).toBe('1:05')
    expect(formatClock(3661)).toBe('1:01:01')
  })
})
