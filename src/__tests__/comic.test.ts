import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseComicArchive } from '../lib/comic'
import { makeZip } from '../test/zip'

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('the comic archive reader', () => {
  it('turns image entries into naturally ordered pages', async () => {
    const create = vi.fn((_blob: Blob) => `blob:page-${create.mock.calls.length}`)
    const revoke = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    const zip = await makeZip([
      { name: 'pages/page10.png', data: 'ten' },
      { name: 'pages/page2.jpg', data: 'two' },
      { name: 'pages/page1.webp', data: 'one' },
      { name: '__MACOSX/._page1.webp', data: 'junk' },
      { name: '.hidden.png', data: 'hidden' },
      { name: 'notes.txt', data: 'not an image' },
    ])
    const book = await parseComicArchive(zip)
    expect(book.pages.map((page) => page.name)).toEqual(['page1.webp', 'page2.jpg', 'page10.png'])
    expect(book.pages.map((page) => page.url)).toEqual(['blob:page-1', 'blob:page-2', 'blob:page-3'])
    expect(book.urls).toHaveLength(3)
    expect(revoke).not.toHaveBeenCalled()
  })

  it('refuses an archive with no images', async () => {
    const zip = await makeZip([{ name: 'notes.txt', data: 'words' }])
    await expect(parseComicArchive(zip)).rejects.toThrow('No images found in this archive')
  })

  it('revokes pages it already made when a later page fails', async () => {
    const create = vi.fn()
      .mockReturnValueOnce('blob:first')
      .mockImplementationOnce(() => { throw new Error('no blob url') })
    const revoke = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    const zip = await makeZip([
      { name: '1.png', data: 'one' },
      { name: '2.png', data: 'two' },
    ])
    await expect(parseComicArchive(zip)).rejects.toThrow('no blob url')
    expect(revoke).toHaveBeenCalledWith('blob:first')
  })
})
