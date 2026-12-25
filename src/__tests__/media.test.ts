import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MediaAttachment } from '../types'
import {
  MEDIA_ACCEPT, MEDIA_ROLES, attachmentFromFile, attachmentFromUrl, extensionOf, isDuplicateAttachment,
  isImageName, mimeForName, naturalCompare, normalizeMedia, readSourceBytes, readSourceText, roleForFile,
  roleForUrl, roleLabel, viewerActionLabel, viewerModeFor,
} from '../lib/media'

const attachment = (patch: Partial<MediaAttachment> = {}): MediaAttachment => ({
  id: 'm1', name: 'book.epub', mime: 'application/epub+zip', size: 10, role: 'epub', storage: 'local', addedAt: '2026-01-01', ...patch,
})

afterEach(() => { vi.unstubAllGlobals() })

describe('media roles and names', () => {
  it('labels every role and falls back for an unknown one', () => {
    expect(MEDIA_ROLES.map(roleLabel)).toEqual(['EPUB', 'PDF', 'Comic', 'Text', 'Image', 'Audio', 'Video', 'Link', 'File'])
    expect(roleLabel('bogus' as never)).toBe('File')
    expect(MEDIA_ACCEPT).toContain('.epub')
  })

  it('reads extensions and mime types from names and urls', () => {
    expect(extensionOf('book.epub?x=1#top')).toBe('epub')
    expect(extensionOf('https://example.com/a/b.PDF')).toBe('pdf')
    expect(extensionOf('no-extension')).toBe('')
    expect(mimeForName('track.mp3')).toBe('audio/mpeg')
    expect(mimeForName('unknown.xyz')).toBe('')
    expect(isImageName('page-01.JPG')).toBe(true)
    expect(isImageName('page-01.cbz')).toBe(false)
  })

  it('classifies files by extension, mime and kind', () => {
    expect(roleForFile('a.epub')).toBe('epub')
    expect(roleForFile('a.bin', 'application/epub+zip')).toBe('epub')
    expect(roleForFile('a.pdf')).toBe('pdf')
    expect(roleForFile('a.bin', 'application/pdf')).toBe('pdf')
    expect(roleForFile('a.cbz')).toBe('comic')
    expect(roleForFile('a.zip')).toBe('comic')
    expect(roleForFile('a.cbr')).toBe('comic')
    expect(roleForFile('a.bin', 'application/vnd.comicbook-rar')).toBe('comic')
    expect(roleForFile('a.png')).toBe('image')
    expect(roleForFile('a.bin', 'image/webp')).toBe('image')
    expect(roleForFile('a.flac')).toBe('audio')
    expect(roleForFile('a.bin', 'audio/ogg')).toBe('audio')
    expect(roleForFile('a.mkv')).toBe('video')
    expect(roleForFile('a.bin', 'video/mp4')).toBe('video')
    expect(roleForFile('a.md')).toBe('text')
    expect(roleForFile('a.bin', 'text/plain')).toBe('text')
    expect(roleForFile('a.bin', '', 'Game')).toBe('link')
    expect(roleForFile('a.bin', '', 'Book')).toBe('other')
  })

  it('classifies urls and falls back to the object kind', () => {
    expect(roleForUrl('https://example.com/book.epub')).toBe('epub')
    expect(roleForUrl('https://example.com/watch', 'Movie')).toBe('video')
    expect(roleForUrl('https://example.com/watch', 'TV Series')).toBe('video')
    expect(roleForUrl('https://example.com/watch', 'Anime')).toBe('video')
    expect(roleForUrl('https://example.com/listen', 'Music Album')).toBe('audio')
    expect(roleForUrl('https://example.com/read', 'Book')).toBe('link')
    expect(roleForUrl('https://example.com/play', 'Game')).toBe('link')
  })
})

describe('attachments', () => {
  it('builds a local attachment and fills missing names and sizes', () => {
    const file = attachmentFromFile({ name: '  ', type: '', size: 0 }, 'Book')
    expect(file.name).toBe('Untitled')
    expect(file.size).toBe(0)
    expect(file.storage).toBe('local')
    expect(file.role).toBe('other')
    const typed = attachmentFromFile({ name: 'page.png', type: 'image/png', size: 42 }, 'Comic')
    expect(typed).toMatchObject({ name: 'page.png', mime: 'image/png', size: 42, role: 'image' })
  })

  it('builds a url attachment, validates it and honours an explicit role', () => {
    expect(attachmentFromUrl('not a url')).toBeNull()
    expect(attachmentFromUrl('ftp://example.com/a.mp3')).toBeNull()
    expect(attachmentFromUrl('https://example.com/%E0%A4%A')).toMatchObject({ name: '%E0%A4%A', role: 'link' })
    const direct = attachmentFromUrl('https://example.com/a.mp3?x=1', 'Music Album')
    expect(direct).toMatchObject({ name: 'a.mp3', role: 'audio', storage: 'url', url: 'https://example.com/a.mp3?x=1' })
    const explicit = attachmentFromUrl('https://example.com/stream', 'Movie', 'video', 'My film')
    expect(explicit).toMatchObject({ name: 'My film', role: 'video', mime: '' })
    const link = attachmentFromUrl('https://example.com/page', 'Book')
    expect(link).toMatchObject({ role: 'link', mime: 'text/uri-list' })
  })

  it('detects duplicate local files and links', () => {
    const list = [attachment(), attachment({ id: 'm2', storage: 'url', url: 'https://example.com/a.mp3', role: 'audio' })]
    expect(isDuplicateAttachment(list, attachment({ id: 'm3' }))).toBe(true)
    expect(isDuplicateAttachment(list, attachment({ id: 'm4', name: 'other.epub' }))).toBe(false)
    expect(isDuplicateAttachment(list, attachment({ id: 'm5', storage: 'url', url: 'https://example.com/a.mp3', role: 'audio' }))).toBe(true)
    expect(isDuplicateAttachment(list, attachment({ id: 'm6', storage: 'url', url: 'https://example.com/b.mp3', role: 'audio' }))).toBe(false)
  })

  it('normalises saved media and drops broken entries', () => {
    expect(normalizeMedia(undefined)).toBeUndefined()
    expect(normalizeMedia('nope')).toBeUndefined()
    expect(normalizeMedia([])).toBeUndefined()
    expect(normalizeMedia([null, 3, { id: 'x' }, { id: 'y', name: 'y', storage: 'url' }])).toBeUndefined()
    const clean = normalizeMedia([
      { id: 'a', name: 'a.epub', mime: 'application/epub+zip', size: 12, role: 'epub', storage: 'local', addedAt: '2026-01-01' },
      { id: 'b', name: 'b', storage: 'url', url: 'https://example.com/b', role: 'bogus', size: -1 },
      { id: 'c', name: 'c', storage: 'local', url: 'https://ignored.test', role: 'image' },
    ])
    expect(clean).toHaveLength(3)
    expect(clean?.[1]).toMatchObject({ role: 'other', size: 0, mime: '', addedAt: '' })
    expect(clean?.[2]).not.toHaveProperty('url')
  })
})

describe('viewer selection', () => {
  it('picks the reader or player mode by priority', () => {
    expect(viewerModeFor(undefined)).toBeNull()
    expect(viewerModeFor([])).toBeNull()
    expect(viewerModeFor([attachment({ role: 'epub' }), attachment({ role: 'pdf' })])).toBe('epub')
    expect(viewerModeFor([attachment({ role: 'pdf' }), attachment({ role: 'comic' })])).toBe('pdf')
    expect(viewerModeFor([attachment({ role: 'comic' }), attachment({ role: 'video' })])).toBe('comic')
    expect(viewerModeFor([attachment({ role: 'video' }), attachment({ role: 'audio' })])).toBe('video')
    expect(viewerModeFor([attachment({ role: 'audio' }), attachment({ role: 'image' })])).toBe('audio')
    expect(viewerModeFor([attachment({ role: 'image' }), attachment({ role: 'text' })])).toBe('image')
    expect(viewerModeFor([attachment({ role: 'text' }), attachment({ role: 'link' })])).toBe('text')
    expect(viewerModeFor([attachment({ role: 'link' })])).toBe('link')
    expect(viewerModeFor([attachment({ role: 'other' })])).toBe('link')
    expect(viewerModeFor([attachment({ role: 'bogus' as never })])).toBeNull()
  })

  it('names the action for each mode', () => {
    expect(viewerActionLabel('epub')).toBe('Read')
    expect(viewerActionLabel('pdf')).toBe('Read')
    expect(viewerActionLabel('comic')).toBe('Read')
    expect(viewerActionLabel('text')).toBe('Read')
    expect(viewerActionLabel('video')).toBe('Watch')
    expect(viewerActionLabel('audio')).toBe('Listen')
    expect(viewerActionLabel('image')).toBe('Open')
    expect(viewerActionLabel('link')).toBe('Open')
    expect(viewerActionLabel(null)).toBe('Open')
  })
})

describe('reading a source', () => {
  it('reads bytes and text from a local blob', async () => {
    const blob = new Blob(['hello'])
    expect(new TextDecoder().decode(await readSourceBytes({ blob, url: 'blob:x' }))).toBe('hello')
    expect(await readSourceText({ blob, url: 'blob:x' })).toBe('hello')
  })

  it('fetches a url source and reports an http failure', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, arrayBuffer: async () => new TextEncoder().encode('bytes').buffer })
      .mockResolvedValueOnce({ ok: true, text: async () => 'words' })
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: false, status: 500 })
    vi.stubGlobal('fetch', fetchMock)
    expect(new TextDecoder().decode(await readSourceBytes({ url: 'https://example.com/a' }))).toBe('bytes')
    expect(await readSourceText({ url: 'https://example.com/a' })).toBe('words')
    await expect(readSourceBytes({ url: 'https://example.com/missing' })).rejects.toThrow('HTTP 404')
    await expect(readSourceText({ url: 'https://example.com/broken' })).rejects.toThrow('HTTP 500')
  })

  it('sorts page names naturally', () => {
    expect(['page10.png', 'page2.png', 'page1.png'].sort(naturalCompare)).toEqual(['page1.png', 'page2.png', 'page10.png'])
  })
})
