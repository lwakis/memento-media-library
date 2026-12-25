import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Item, MediaAttachment } from '../types'
import { MediaViewer } from '../components/MediaViewer'
import { putMediaBlob, resetMediaStoreForTests } from '../lib/mediaStore'
import { KEYS } from '../lib/keys'
import { makeItem } from '../test/factories'
import { makeZip } from '../test/zip'

let blobCount = 0
const create = vi.fn((_blob: Blob) => `blob:test-${++blobCount}`)
const revoke = vi.fn()

beforeEach(() => {
  blobCount = 0
  create.mockClear()
  revoke.mockClear()
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
})

afterEach(async () => {
  await resetMediaStoreForTests()
  localStorage.clear()
  vi.unstubAllGlobals()
})

const attachment = (patch: Partial<MediaAttachment> = {}): MediaAttachment => ({
  id: 'm1', name: 'file.txt', mime: 'text/plain', size: 5, role: 'text', storage: 'local', addedAt: '2026-01-01', ...patch,
})

const itemWith = (media: MediaAttachment[], patch: Partial<Item> = {}): Item => makeItem({ id: 'i1', title: 'Dune', kind: 'Book', media, ...patch })

const renderViewer = (item: Item, onProgress?: (percent: number) => void) => {
  const onClose = vi.fn()
  const view = render(<MediaViewer item={item} onClose={onClose} onProgress={onProgress} />)
  return { ...view, onClose }
}

const epubZip = async () => makeZip([
  { name: 'META-INF/container.xml', data: '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>' },
  { name: 'OEBPS/content.opf', data: '<?xml version="1.0"?><package><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Book</dc:title></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>' },
  { name: 'OEBPS/a.xhtml', data: '<html><body><h1>One</h1><p>First chapter</p><a href="https://example.com">link</a><img src="pic.png"/></body></html>' },
  { name: 'OEBPS/b.xhtml', data: '<html><body><h1>Two</h1><p>Second chapter</p></body></html>' },
  { name: 'OEBPS/pic.png', data: 'png' },
])

describe('the media viewer', () => {
  it('reads a local text file and remembers reader settings', async () => {
    const media = [attachment({ id: 't1', name: 'notes.txt', role: 'text' })]
    await putMediaBlob('t1', new Blob(['Hello from a local file']))
    const { onClose } = renderViewer(itemWith(media))
    expect(await screen.findByText('Hello from a local file')).toBeInTheDocument()
    expect(screen.getByText('Read')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Larger text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Smaller text' }))
    fireEvent.click(screen.getByRole('button', { name: 'Paper' }))
    expect(screen.getByRole('button', { name: 'Sepia' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sepia' }))
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(screen.getByRole('button', { name: 'Paper' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(KEYS.reader) || '{}')).toMatchObject({ theme: 'paper', size: 100 })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('lets the visitor pick between two text sources', async () => {
    await putMediaBlob('t1', new Blob(['First text']))
    await putMediaBlob('t2', new Blob(['Second text']))
    const media = [
      attachment({ id: 't1', name: 'first.txt', role: 'text' }),
      attachment({ id: 't2', name: 'second.txt', role: 'text' }),
    ]
    renderViewer(itemWith(media))
    expect(await screen.findByText('First text')).toBeInTheDocument()
    const picker = screen.getByLabelText('Source') as HTMLSelectElement
    fireEvent.change(picker, { target: { value: 't2' } })
    expect(await screen.findByText('Second text')).toBeInTheDocument()
  })

  it('turns image files into pages with buttons, keys, swipes and fit', async () => {
    await putMediaBlob('p1', new Blob(['one']))
    await putMediaBlob('p2', new Blob(['two']))
    const onProgress = vi.fn()
    const media = [
      attachment({ id: 'p1', name: '1.png', mime: 'image/png', role: 'image' }),
      attachment({ id: 'p2', name: '2.png', mime: 'image/png', role: 'image' }),
    ]
    renderViewer(itemWith(media, { kind: 'Comic' }), onProgress)
    const image = await screen.findByRole('img', { name: /Dune — 1.png/ })
    expect(image).toHaveAttribute('src', 'blob:test-1')
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toHaveAttribute('src', 'blob:test-2')
    expect(onProgress).toHaveBeenCalledWith(100)
    fireEvent.click(screen.getByRole('button', { name: /Previous/ }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.touchStart(screen.getByRole('img'), { touches: [{ clientX: 100 }] })
    fireEvent.touchEnd(screen.getByRole('img'), { changedTouches: [{ clientX: 200 }] })
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.touchStart(screen.getByRole('img'), { touches: [{ clientX: 200 }] })
    fireEvent.touchEnd(screen.getByRole('img'), { changedTouches: [{ clientX: 100 }] })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fit width' }))
    expect(screen.getByRole('button', { name: 'Fit page' })).toBeInTheDocument()
  })

  it('opens a CBZ archive as ordered pages', async () => {
    const zip = await makeZip([
      { name: '2.png', data: 'two' },
      { name: '1.png', data: 'one' },
    ])
    await putMediaBlob('c1', new Blob([zip]))
    const media = [attachment({ id: 'c1', name: 'comic.cbz', mime: 'application/zip', role: 'comic' })]
    renderViewer(itemWith(media, { kind: 'Comic' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
  })

  it('reads an EPUB chapter by chapter and keeps links inside the reader', async () => {
    await putMediaBlob('e1', new Blob([await epubZip()]))
    const onProgress = vi.fn()
    const media = [attachment({ id: 'e1', name: 'book.epub', mime: 'application/epub+zip', role: 'epub' })]
    renderViewer(itemWith(media), onProgress)
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
    expect(screen.getByText(/One.*1 \/ 2/)).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'link' })
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    link.dispatchEvent(click)
    expect(click.defaultPrevented).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
    expect(onProgress).toHaveBeenCalledWith(100)
    fireEvent.click(screen.getByRole('button', { name: /Previous/ }))
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
  })

  it('shows a PDF in the browser viewer and offers a new tab', async () => {
    await putMediaBlob('d1', new Blob(['%PDF-1.4']))
    const media = [attachment({ id: 'd1', name: 'paper.pdf', mime: 'application/pdf', role: 'pdf' })]
    renderViewer(itemWith(media))
    const frame = await screen.findByTitle('paper.pdf')
    expect(frame).toHaveAttribute('src', 'blob:test-1')
    expect(screen.getByRole('link', { name: /Open in a new tab/ })).toHaveAttribute('href', 'blob:test-1')
  })

  it('plays an audio playlist and advances when a track ends', async () => {
    await putMediaBlob('a1', new Blob(['one']))
    await putMediaBlob('a2', new Blob(['two']))
    const onProgress = vi.fn()
    const media = [
      attachment({ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', role: 'audio' }),
      attachment({ id: 'a2', name: '02.mp3', mime: 'audio/mpeg', role: 'audio' }),
    ]
    renderViewer(itemWith(media, { kind: 'Music Album' }), onProgress)
    expect(await screen.findAllByText('01.mp3')).not.toHaveLength(0)
    expect(screen.getByText('Listen')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('02.mp3'))
    fireEvent.click(screen.getByRole('button', { name: /Previous/ }))
    await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('01.mp3'))
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('02.mp3'))
    const player = document.querySelector('audio') as HTMLAudioElement
    fireEvent(player, new Event('ended'))
    expect(onProgress).toHaveBeenCalledWith(100)
    fireEvent.click(screen.getByRole('button', { name: '01.mp3' }))
    await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('01.mp3'))
  })

  it('plays a video playlist and advances when an episode ends', async () => {
    await putMediaBlob('v1', new Blob(['one']))
    await putMediaBlob('v2', new Blob(['two']))
    const onProgress = vi.fn()
    const media = [
      attachment({ id: 'v1', name: 's01e01.mp4', mime: 'video/mp4', role: 'video' }),
      attachment({ id: 'v2', name: 's01e02.mp4', mime: 'video/mp4', role: 'video' }),
    ]
    renderViewer(itemWith(media, { kind: 'TV Series' }), onProgress)
    expect(await screen.findAllByText('s01e01.mp4')).not.toHaveLength(0)
    expect(screen.getByText('Watch')).toBeInTheDocument()
    const video = document.querySelector('video') as HTMLVideoElement
    fireEvent(video, new Event('ended'))
    await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('s01e02.mp4'))
    expect(onProgress).toHaveBeenCalledWith(100)
  })

  it('opens a direct link and downloads an unknown local file', async () => {
    const media = [
      attachment({ id: 'l1', name: 'store', mime: 'text/uri-list', role: 'link', storage: 'url', url: 'https://example.com/store' }),
    ]
    const { unmount } = renderViewer(itemWith(media, { kind: 'Game' }))
    expect(await screen.findByRole('link', { name: /Open/ })).toHaveAttribute('href', 'https://example.com/store')
    unmount()

    await putMediaBlob('o1', new Blob(['mystery']))
    const other = [attachment({ id: 'o1', name: 'save.dat', mime: '', role: 'other' })]
    renderViewer(itemWith(other, { kind: 'Game' }))
    expect(await screen.findByRole('link', { name: /Download/ })).toHaveAttribute('download', 'save.dat')
  })

  it('explains missing files, broken archives and an empty source', async () => {
    const missing = [attachment({ id: 'gone', name: 'gone.txt', role: 'text' })]
    const { unmount } = renderViewer(itemWith(missing))
    expect(await screen.findByRole('alert')).toHaveTextContent('No readable source is attached to this object.')
    unmount()

    await putMediaBlob('bad', new Blob(['not a zip']))
    const broken = [attachment({ id: 'bad', name: 'broken.epub', role: 'epub' })]
    const second = renderViewer(itemWith(broken))
    expect(await screen.findByRole('alert')).toHaveTextContent('Not a ZIP archive')
    const closes = screen.getAllByRole('button', { name: 'Close' })
    fireEvent.click(closes[closes.length - 1])
    expect(second.onClose).toHaveBeenCalled()
    second.unmount()

    const third = renderViewer(itemWith([]))
    expect(await screen.findByRole('alert')).toHaveTextContent('No readable source is attached to this object.')
    third.unmount()

    const invalid = [attachment({ id: 'x', name: 'x', role: 'bogus' as never, storage: 'url', url: 'https://example.com/x' })]
    renderViewer(itemWith(invalid))
    expect(await screen.findByRole('alert')).toHaveTextContent('This source cannot be opened here.')
  })

  it('revokes object urls when closed before loading finishes', async () => {
    await putMediaBlob('late', new Blob(['late']))
    const media = [attachment({ id: 'late', name: 'late.txt', role: 'text' })]
    const { unmount } = renderViewer(itemWith(media))
    unmount()
    await waitFor(() => expect(revoke).toHaveBeenCalled())
  })

  it('revokes epub images when closed while the book is still opening', async () => {
    let resolveFetch!: (value: unknown) => void
    const pending = new Promise((resolve) => { resolveFetch = resolve })
    vi.stubGlobal('fetch', vi.fn(() => pending))
    const media = [attachment({ id: 'e1', name: 'book.epub', role: 'epub', storage: 'url', url: 'https://example.com/book.epub' })]
    const { unmount } = renderViewer(itemWith(media))
    expect(await screen.findByText('Opening…')).toBeInTheDocument()
    unmount()
    resolveFetch({ ok: true, arrayBuffer: async () => epubZip() })
    await waitFor(() => expect(revoke).toHaveBeenCalled())
  })

  it('revokes comic pages when closed while the archive is still opening', async () => {
    let resolveFetch!: (value: unknown) => void
    const pending = new Promise((resolve) => { resolveFetch = resolve })
    vi.stubGlobal('fetch', vi.fn(() => pending))
    const media = [attachment({ id: 'c1', name: 'comic.cbz', role: 'comic', storage: 'url', url: 'https://example.com/comic.cbz' })]
    const { unmount } = renderViewer(itemWith(media))
    expect(await screen.findByText('Opening…')).toBeInTheDocument()
    unmount()
    resolveFetch({ ok: true, arrayBuffer: async () => makeZip([{ name: '1.png', data: 'one' }]) })
    await waitFor(() => expect(revoke).toHaveBeenCalled())
  })

  it('shows a missing-file note when only some sources are gone', async () => {
    const media = [
      attachment({ id: 'l1', name: 'store', role: 'link', storage: 'url', url: 'https://example.com/store' }),
      attachment({ id: 'gone', name: 'gone.txt', role: 'text' }),
    ]
    renderViewer(itemWith(media, { kind: 'Game' }))
    expect(await screen.findByText(/Some files are not in this browser:/)).toHaveTextContent('gone.txt')
    expect(screen.getByRole('link', { name: /Open/ })).toBeInTheDocument()
  })
})
