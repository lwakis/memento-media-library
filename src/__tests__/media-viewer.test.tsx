import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Item, MediaAttachment } from '../types'
import { MediaViewer } from '../components/MediaViewer'
import { putMediaBlob, resetMediaStoreForTests } from '../lib/mediaStore'
import { KEYS } from '../lib/keys'
import { readingKey, saveReadingState } from '../lib/reader'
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

function mockScrollMetrics() {
  const sh = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollHeight')
  const ch = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => 1000 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 200 })
  return () => {
    if (sh) Object.defineProperty(HTMLElement.prototype, 'scrollHeight', sh)
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollHeight
    if (ch) Object.defineProperty(HTMLElement.prototype, 'clientHeight', ch)
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight
  }
}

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
    expect(screen.getByRole('button', { name: 'Night' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Night' }))
    expect(screen.getByRole('button', { name: 'Green' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Green' }))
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

  it('offers image notes only when the journal callback can save them', async () => {
    await putMediaBlob('p1', new Blob(['one']))
    const media = [attachment({ id: 'p1', name: '1.png', mime: 'image/png', role: 'image' })]
    const first = render(<MediaViewer item={itemWith(media, { kind: 'Comic' })} onClose={vi.fn()} onAddNote={vi.fn()} />)
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add a note' })).not.toBeInTheDocument()
    first.unmount()
    render(<MediaViewer item={itemWith(media, { kind: 'Comic' })} onClose={vi.fn()} onAddJournal={vi.fn()} />)
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add a note' })).toBeInTheDocument()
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

  it('restores the saved page for images and comic archives', async () => {
    for (let i = 1; i <= 4; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const images = Array.from({ length: 4 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    saveReadingState(readingKey('i1', 'p1'), { page: 2 })
    const first = renderViewer(itemWith(images, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 3.png/ })).toBeInTheDocument()
    expect(screen.getByText('3 / 4')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '75')
    first.unmount()

    const zip = await makeZip([
      { name: '1.png', data: 'one' },
      { name: '2.png', data: 'two' },
      { name: '3.png', data: 'three' },
    ])
    await putMediaBlob('c1', new Blob([zip]))
    const comic = [attachment({ id: 'c1', name: 'comic.cbz', mime: 'application/zip', role: 'comic' })]
    saveReadingState(readingKey('i1', 'c1'), { page: 1 })
    renderViewer(itemWith(comic, { kind: 'Comic' }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '67')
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

  it('offers to move an audio record into the room', async () => {
    await putMediaBlob('a1', new Blob(['one']))
    const onListenInRoom = vi.fn()
    const media = [attachment({ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', role: 'audio' })]
    render(<MediaViewer item={itemWith(media, { kind: 'Music Album' })} onClose={vi.fn()} onListenInRoom={onListenInRoom} />)
    expect(await screen.findAllByText('01.mp3')).not.toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Listen in the room' }))
    expect(onListenInRoom).toHaveBeenCalled()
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

  it('opens the contents panel, follows internal links and turns chapters from the keyboard and a swipe', async () => {
    const zip = await makeZip([
      { name: 'META-INF/container.xml', data: '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>' },
      { name: 'OEBPS/content.opf', data: '<?xml version="1.0"?><package><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Book</dc:title></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>' },
      { name: 'OEBPS/nav.xhtml', data: '<html><body><nav epub:type="toc"><ol><li><a href="a.xhtml">First</a></li><li><a href="b.xhtml">Second</a></li></ol></nav></body></html>' },
      { name: 'OEBPS/a.xhtml', data: '<html><body><h1>One</h1><p><a href="b.xhtml">jump</a></p></body></html>' },
      { name: 'OEBPS/b.xhtml', data: '<html><body><h1>Two</h1><p>Second chapter</p></body></html>' },
    ])
    await putMediaBlob('e1', new Blob([zip]))
    const media = [attachment({ id: 'e1', name: 'book.epub', mime: 'application/epub+zip', role: 'epub' })]
    renderViewer(itemWith(media))
    expect(await screen.findByText('One')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
    const panel = screen.getByRole('complementary', { name: 'Contents' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Second' }))
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
    fireEvent.click(within(screen.getByRole('complementary', { name: 'Contents' })).getByRole('button', { name: 'First' }))
    expect(await screen.findByText('jump')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: 'jump' }))
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(await screen.findByText('jump')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Home' })
    expect(await screen.findByText('jump')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'End' })
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'PageUp' })
    expect(await screen.findByText('jump')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'PageDown' })
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
    const reader = document.querySelector('.media-reader-scroll') as HTMLElement
    fireEvent.touchStart(reader, { touches: [{ clientX: 100 }] })
    fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 200 }] })
    expect(await screen.findByText('jump')).toBeInTheDocument()
    fireEvent.touchStart(reader, { touches: [{ clientX: 200 }] })
    fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 100 }] })
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
  })

  it('searches inside a book, highlights matches and clears the search', async () => {
    await putMediaBlob('e1', new Blob([await epubZip()]))
    const media = [attachment({ id: 'e1', name: 'book.epub', mime: 'application/epub+zip', role: 'epub' })]
    renderViewer(itemWith(media))
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Search in book' }))
    const panel = screen.getByRole('complementary', { name: 'Search in book' })
    const input = within(panel).getByLabelText('Search in book')
    fireEvent.change(input, { target: { value: 'chapter' } })
    expect(within(panel).getByText('2 matches')).toBeInTheDocument()
    fireEvent.click(within(panel).getByText('One'))
    await waitFor(() => expect(document.querySelectorAll('mark.reader-hit').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: 'Search in book' }))
    const again = screen.getByRole('complementary', { name: 'Search in book' })
    fireEvent.change(within(again).getByLabelText('Search in book'), { target: { value: 'zzz' } })
    expect(within(again).getByText('No matches.')).toBeInTheDocument()
    fireEvent.click(within(again).getByRole('button', { name: 'Clear search' }))
    expect(within(again).queryByText('No matches.')).not.toBeInTheDocument()
    fireEvent.click(within(again).getByRole('button', { name: 'Close panel' }))
    expect(screen.queryByRole('complementary', { name: 'Search in book' })).not.toBeInTheDocument()
  })

  it('adds, jumps to and removes bookmarks in a book', async () => {
    await putMediaBlob('e1', new Blob([await epubZip()]))
    const media = [attachment({ id: 'e1', name: 'book.epub', mime: 'application/epub+zip', role: 'epub' })]
    renderViewer(itemWith(media))
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
    const panel = screen.getByRole('complementary', { name: 'Bookmarks' })
    expect(within(panel).getByText('No bookmarks yet.')).toBeInTheDocument()
    fireEvent.click(within(panel).getByRole('button', { name: 'Add bookmark' }))
    expect(within(panel).getByRole('button', { name: 'One' })).toBeInTheDocument()
    fireEvent.click(within(panel).getByRole('button', { name: 'Close panel' }))
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
    const again = screen.getByRole('complementary', { name: 'Bookmarks' })
    fireEvent.click(within(again).getByRole('button', { name: 'One' }))
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
    const third = screen.getByRole('complementary', { name: 'Bookmarks' })
    fireEvent.click(within(third).getByRole('button', { name: 'Remove bookmark One' }))
    expect(within(third).getByText('No bookmarks yet.')).toBeInTheDocument()
  })

  it('applies typography settings and remembers them', async () => {
    await putMediaBlob('t1', new Blob(['Some text to read']))
    const media = [attachment({ id: 't1', name: 'notes.txt', role: 'text' })]
    renderViewer(itemWith(media))
    expect(await screen.findByText('Some text to read')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const panel = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.change(within(panel).getByLabelText(/Text size/), { target: { value: '120' } })
    fireEvent.change(within(panel).getByLabelText(/Line height/), { target: { value: '2' } })
    fireEvent.change(within(panel).getByLabelText('Font'), { target: { value: 'sans' } })
    fireEvent.change(within(panel).getByLabelText('Text width'), { target: { value: 'wide' } })
    fireEvent.click(within(panel).getByLabelText('Justify text'))
    fireEvent.click(within(panel).getByRole('button', { name: 'Right to left' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Dark' }))
    expect(JSON.parse(localStorage.getItem(KEYS.reader) || '{}')).toMatchObject({
      size: 120, lineHeight: 2, font: 'sans', width: 'wide', justify: true, direction: 'rtl', theme: 'dark',
    })
    fireEvent.click(within(panel).getByRole('button', { name: 'Close panel' }))
    expect(screen.queryByRole('complementary', { name: 'Reader settings' })).not.toBeInTheDocument()
  })

  it('offers extra book backgrounds and fonts and resets them', async () => {
    await putMediaBlob('t1', new Blob(['Some text to read']))
    const media = [attachment({ id: 't1', name: 'notes.txt', role: 'text' })]
    renderViewer(itemWith(media))
    expect(await screen.findByText('Some text to read')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const panel = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Night' }))
    fireEvent.change(within(panel).getByLabelText('Font'), { target: { value: 'literary' } })
    expect(JSON.parse(localStorage.getItem(KEYS.reader) || '{}')).toMatchObject({ theme: 'night', font: 'literary' })
    expect(document.querySelector('.media-viewer')).toHaveClass('reader-night')
    fireEvent.click(within(panel).getByRole('button', { name: 'Green' }))
    expect(document.querySelector('.media-viewer')).toHaveClass('reader-green')
    fireEvent.click(within(panel).getByRole('button', { name: 'Reset settings' }))
    expect(JSON.parse(localStorage.getItem(KEYS.reader) || '{}')).toMatchObject({ theme: 'paper', font: 'serif', size: 100 })
    expect(document.querySelector('.media-viewer')).toHaveClass('reader-paper')
  })

  it('lets a manga volume read left to right like a normal comic', async () => {
    for (let i = 1; i <= 4; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 4 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const settings = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(settings).getByLabelText('Manga mode'))
    fireEvent.click(within(settings).getByRole('button', { name: 'Close panel' }))
    expect(document.querySelector('.media-comic')).toHaveClass('spread', 'dir-rtl')
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const again = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(again).getByRole('button', { name: 'Left to right' }))
    fireEvent.click(within(again).getByRole('button', { name: 'Close panel' }))
    expect(document.querySelector('.media-comic')).not.toHaveClass('spread', 'dir-rtl')
    expect(document.querySelector('.media-comic')).toHaveClass('dir-ltr')
    expect(screen.getByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Dune — 2.png/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Dune — 3.png/ })).not.toBeInTheDocument()
  })

  it('renders markdown, searches text, reports scroll progress and restores the position', async () => {
    const restore = mockScrollMetrics()
    try {
      await putMediaBlob('t1', new Blob(['# Heading\n\nSome **bold** text and more text.']))
      const media = [attachment({ id: 't1', name: 'notes.md', mime: 'text/markdown', role: 'text' })]
      const onProgress = vi.fn()
      const first = renderViewer(itemWith(media), onProgress)
      expect(await screen.findByRole('heading', { name: 'Heading' })).toBeInTheDocument()
      expect(screen.getByText('bold').tagName).toBe('STRONG')
      expect(screen.getByText(/Reading time/)).toBeInTheDocument()
      const scroller = document.querySelector('.media-reader-scroll') as HTMLElement
      scroller.scrollTop = 400
      fireEvent.scroll(scroller)
      expect(onProgress).toHaveBeenCalledWith(50)
      expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')['i1:t1'].scroll).toBe(0.5)
      fireEvent.click(screen.getByRole('button', { name: 'Search in text' }))
      const panel = screen.getByRole('complementary', { name: 'Search in text' })
      fireEvent.change(within(panel).getByLabelText('Search in text'), { target: { value: 'text' } })
      expect(within(panel).getByText('2 matches')).toBeInTheDocument()
      fireEvent.click(within(panel).getAllByRole('button', { name: /text/ })[0])
      await waitFor(() => expect(document.querySelectorAll('mark.reader-hit').length).toBeGreaterThan(0))
      scroller.scrollTop = 400
      fireEvent.scroll(scroller)
      first.unmount()
      renderViewer(itemWith(media))
      expect(await screen.findByRole('heading', { name: 'Heading' })).toBeInTheDocument()
      await waitFor(() => expect((document.querySelector('.media-reader-scroll') as HTMLElement).scrollTop).toBe(400))
    } finally {
      restore()
    }
  })

  it('jumps to the chosen text search match and searches rendered markdown', async () => {
    const restore = mockScrollMetrics()
    const scrollDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
    const scrolled: Element[] = []
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(function (this: Element) { scrolled.push(this) }),
    })
    try {
      await putMediaBlob('t1', new Blob(['# Heading\n\n[link](https://example.com) first hit\n\nsecond hit and third hit']))
      const media = [attachment({ id: 't1', name: 'notes.md', mime: 'text/markdown', role: 'text' })]
      renderViewer(itemWith(media))
      expect(await screen.findByRole('heading', { name: 'Heading' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Search in text' }))
      const panel = screen.getByRole('complementary', { name: 'Search in text' })
      const input = within(panel).getByLabelText('Search in text')
      fireEvent.change(input, { target: { value: 'example' } })
      expect(within(panel).getByText('No matches.')).toBeInTheDocument()
      fireEvent.change(input, { target: { value: 'hit' } })
      expect(within(panel).getByText('3 matches')).toBeInTheDocument()
      const results = within(panel).getAllByRole('button', { name: /hit/ })
      scrolled.length = 0
      fireEvent.click(results[1])
      await waitFor(() => expect(document.querySelectorAll('mark.reader-hit').length).toBe(3))
      expect(scrolled[scrolled.length - 1]).toBe(document.querySelectorAll('mark.reader-hit')[1])
    } finally {
      if (scrollDesc) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDesc)
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollIntoView
      restore()
    }
  })

  it('offers comic page grid, slider, zoom, rotation, spread, direction and auto-advance', async () => {
    await putMediaBlob('p1', new Blob(['one']))
    await putMediaBlob('p2', new Blob(['two']))
    await putMediaBlob('p3', new Blob(['three']))
    const media = [
      attachment({ id: 'p1', name: '1.png', mime: 'image/png', role: 'image' }),
      attachment({ id: 'p2', name: '2.png', mime: 'image/png', role: 'image' }),
      attachment({ id: 'p3', name: '3.png', mime: 'image/png', role: 'image' }),
    ]
    renderViewer(itemWith(media, { kind: 'Comic' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }))
    const panel = screen.getByRole('complementary', { name: 'Pages' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Page 2' }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('slider', { name: 'Page' }), { target: { value: '3' } })
    expect(await screen.findByRole('img', { name: /Dune — 3.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('125%')
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }))
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('100%')
    fireEvent.click(screen.getByRole('button', { name: 'Rotate' }))
    expect(screen.getByRole('img', { name: /Dune — 3.png/ })).toHaveStyle({ transform: 'rotate(90deg) scale(1)' })
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const settings = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.change(within(settings).getByLabelText('Page fit'), { target: { value: 'original' } })
    fireEvent.click(within(settings).getByRole('button', { name: 'Two-page spread' }))
    fireEvent.click(within(settings).getByRole('button', { name: 'Single page' }))
    fireEvent.click(within(settings).getByRole('button', { name: 'Two-page spread' }))
    fireEvent.click(within(settings).getByRole('button', { name: 'Right to left' }))
    fireEvent.change(within(settings).getByLabelText('Auto-advance'), { target: { value: '3' } })
    fireEvent.click(within(settings).getByRole('button', { name: 'Close panel' }))
    expect(screen.getByRole('button', { name: 'Original size' })).toBeInTheDocument()
    expect(document.querySelector('.media-comic')).toHaveClass('spread', 'dir-rtl', 'fit-original')
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('download', '3.png')
    fireEvent.change(screen.getByRole('slider', { name: 'Page' }), { target: { value: '1' } })
    vi.useFakeTimers()
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      act(() => { vi.advanceTimersByTime(3000) })
      expect(screen.getByRole('img', { name: /Dune — 3.png/ })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('controls the player: play, seek, speed, volume, repeat, shuffle, filter and keyboard', async () => {
    const play = vi.fn().mockResolvedValue(undefined)
    const pause = vi.fn()
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: pause })
    const setActionHandler = vi.fn()
    Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: { metadata: null, setActionHandler } })
    vi.stubGlobal('MediaMetadata', class { constructor(public init: unknown) {} })
    try {
      for (let i = 1; i <= 6; i += 1) await putMediaBlob(`a${i}`, new Blob([`track ${i}`]))
      const media = Array.from({ length: 6 }, (_, i) => attachment({ id: `a${i + 1}`, name: `0${i + 1}.mp3`, mime: 'audio/mpeg', role: 'audio' }))
      renderViewer(itemWith(media, { kind: 'Music Album' }))
      expect(await screen.findAllByText('01.mp3')).not.toHaveLength(0)
      const player = document.querySelector('audio') as HTMLAudioElement
      Object.defineProperty(player, 'duration', { configurable: true, value: 100 })
      Object.defineProperty(player, 'currentTime', { configurable: true, writable: true, value: 20 })
      Object.defineProperty(player, 'paused', { configurable: true, value: true })
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      expect(play).toHaveBeenCalled()
      fireEvent(player, new Event('play'))
      Object.defineProperty(player, 'paused', { configurable: true, value: false })
      fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
      expect(pause).toHaveBeenCalled()
      Object.defineProperty(player, 'paused', { configurable: true, value: true })
      fireEvent.click(screen.getByRole('button', { name: 'Forward 10 seconds' }))
      expect(player.currentTime).toBe(30)
      fireEvent.click(screen.getByRole('button', { name: 'Back 10 seconds' }))
      expect(player.currentTime).toBe(20)
      fireEvent.change(screen.getByLabelText('Playback speed'), { target: { value: '1.5' } })
      expect(player.playbackRate).toBe(1.5)
      fireEvent.change(screen.getByLabelText('Sound volume'), { target: { value: '0.5' } })
      expect(player.volume).toBe(0.5)
      fireEvent.click(screen.getByRole('button', { name: 'Mute' }))
      expect(player.muted).toBe(true)
      fireEvent.click(screen.getByRole('button', { name: 'Unmute' }))
      expect(player.muted).toBe(false)
      fireEvent.click(screen.getByRole('button', { name: 'Repeat off' }))
      expect(screen.getByRole('button', { name: 'Repeat all' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Repeat all' }))
      expect(screen.getByRole('button', { name: 'Repeat one' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Repeat one' }))
      expect(screen.getByRole('button', { name: 'Repeat off' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
      expect(screen.getByRole('button', { name: 'Shuffle' })).toHaveAttribute('aria-pressed', 'true')
      const filter = screen.getByLabelText('Filter tracks')
      fireEvent.change(filter, { target: { value: '06' } })
      expect(screen.getByRole('button', { name: '06.mp3' })).toBeInTheDocument()
      fireEvent.change(filter, { target: { value: 'zzz' } })
      expect(screen.getByText('No tracks match.')).toBeInTheDocument()
      fireEvent.keyDown(window, { key: ' ' })
      expect(play).toHaveBeenCalled()
      fireEvent.keyDown(window, { key: 'ArrowRight' })
      expect(player.currentTime).toBe(30)
      fireEvent.keyDown(window, { key: 'm' })
      expect(player.muted).toBe(true)
      fireEvent.keyDown(window, { key: 'n' })
      fireEvent.keyDown(window, { key: 'p' })
      expect(setActionHandler).toHaveBeenCalledWith('play', expect.any(Function))
      expect(setActionHandler).toHaveBeenCalledWith('nexttrack', expect.any(Function))
    } finally {
      delete (navigator as unknown as { mediaSession?: unknown }).mediaSession
    }
  })

  it('resumes a track, starts it over and keeps the saved time', async () => {
    await putMediaBlob('a1', new Blob(['one']))
    saveReadingState(readingKey('i1', 'a1'), { time: 30 })
    const media = [attachment({ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', role: 'audio' })]
    renderViewer(itemWith(media, { kind: 'Music Album' }))
    expect(await screen.findAllByText('01.mp3')).not.toHaveLength(0)
    const player = document.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(player, 'duration', { configurable: true, value: 100 })
    Object.defineProperty(player, 'currentTime', { configurable: true, writable: true, value: 0 })
    fireEvent(player, new Event('loadedmetadata'))
    expect(player.currentTime).toBe(30)
    expect(screen.getByRole('button', { name: 'Start over' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(player.currentTime).toBe(0)
    expect(screen.queryByRole('button', { name: 'Start over' })).not.toBeInTheDocument()
  })

  it('restores the last track without overwriting other saved times', async () => {
    await putMediaBlob('a1', new Blob(['one']))
    await putMediaBlob('a2', new Blob(['two']))
    const media = [
      attachment({ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', role: 'audio' }),
      attachment({ id: 'a2', name: '02.mp3', mime: 'audio/mpeg', role: 'audio' }),
    ]
    localStorage.setItem(KEYS.reading, JSON.stringify({
      [readingKey('i1', 'a1')]: { time: 42, trackId: 'a1', updatedAt: '2026-01-01T00:00:00.000Z' },
      [readingKey('i1', 'a2')]: { time: 10, trackId: 'a2', updatedAt: '2026-01-02T00:00:00.000Z' },
    }))
    renderViewer(itemWith(media, { kind: 'Music Album', progress: 60 }))
    expect(await screen.findAllByText('02.mp3')).not.toHaveLength(0)
    await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('02.mp3'))
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '60')
    expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')[readingKey('i1', 'a1')].time).toBe(42)
    const player = document.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(player, 'currentTime', { configurable: true, writable: true, value: 33 })
    const visibility = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
    try {
      fireEvent(document, new Event('visibilitychange'))
      expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')[readingKey('i1', 'a2')].time).toBe(33)
      player.currentTime = 44
      fireEvent(window, new Event('pagehide'))
      expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')[readingKey('i1', 'a2')].time).toBe(44)
    } finally {
      if (visibility) Object.defineProperty(document, 'visibilityState', visibility)
      else delete (document as unknown as { visibilityState?: unknown }).visibilityState
    }
  })

  it('keeps playing when media session skips to the next track', async () => {
    const playDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')
    const pauseDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'pause')
    const play = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: vi.fn() })
    const handlers: Record<string, (() => void) | null> = {}
    Object.defineProperty(navigator, 'mediaSession', {
      configurable: true,
      value: { metadata: null, setActionHandler: vi.fn((action: string, handler: (() => void) | null) => { handlers[action] = handler }) },
    })
    vi.stubGlobal('MediaMetadata', class { constructor(public init: unknown) {} })
    try {
      await putMediaBlob('a1', new Blob(['one']))
      await putMediaBlob('a2', new Blob(['two']))
      const media = [
        attachment({ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', role: 'audio' }),
        attachment({ id: 'a2', name: '02.mp3', mime: 'audio/mpeg', role: 'audio' }),
      ]
      renderViewer(itemWith(media, { kind: 'Music Album' }))
      expect(await screen.findAllByText('01.mp3')).not.toHaveLength(0)
      const player = document.querySelector('audio') as HTMLAudioElement
      Object.defineProperty(player, 'paused', { configurable: true, value: true })
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      fireEvent(player, new Event('play'))
      handlers.nexttrack?.()
      await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('02.mp3'))
      const second = document.querySelector('audio') as HTMLAudioElement
      Object.defineProperty(second, 'duration', { configurable: true, value: 100 })
      fireEvent(second, new Event('loadedmetadata'))
      expect(play).toHaveBeenCalledTimes(2)
    } finally {
      delete (navigator as unknown as { mediaSession?: unknown }).mediaSession
      if (playDesc) Object.defineProperty(HTMLMediaElement.prototype, 'play', playDesc)
      else delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>).play
      if (pauseDesc) Object.defineProperty(HTMLMediaElement.prototype, 'pause', pauseDesc)
      else delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>).pause
    }
  })

  it('does not autoplay after pausing and switching tracks', async () => {
    const playDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')
    const pauseDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'pause')
    const play = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: vi.fn() })
    try {
      await putMediaBlob('a1', new Blob(['one']))
      await putMediaBlob('a2', new Blob(['two']))
      const media = [
        attachment({ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', role: 'audio' }),
        attachment({ id: 'a2', name: '02.mp3', mime: 'audio/mpeg', role: 'audio' }),
      ]
      renderViewer(itemWith(media, { kind: 'Music Album' }))
      expect(await screen.findAllByText('01.mp3')).not.toHaveLength(0)
      const player = document.querySelector('audio') as HTMLAudioElement
      Object.defineProperty(player, 'paused', { configurable: true, value: true })
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      fireEvent(player, new Event('play'))
      fireEvent.click(screen.getByRole('button', { name: '01.mp3' }))
      fireEvent(player, new Event('pause'))
      fireEvent.click(screen.getByRole('button', { name: /Next/ }))
      await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('02.mp3'))
      const second = document.querySelector('audio') as HTMLAudioElement
      Object.defineProperty(second, 'duration', { configurable: true, value: 100 })
      fireEvent(second, new Event('loadedmetadata'))
      expect(play).toHaveBeenCalledTimes(1)
      fireEvent.click(screen.getByRole('button', { name: 'Repeat off' }))
      fireEvent(second, new Event('pause'))
      fireEvent(second, new Event('ended'))
      await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('01.mp3'))
      const third = document.querySelector('audio') as HTMLAudioElement
      Object.defineProperty(third, 'duration', { configurable: true, value: 100 })
      fireEvent(third, new Event('loadedmetadata'))
      expect(play).toHaveBeenCalledTimes(2)
    } finally {
      if (playDesc) Object.defineProperty(HTMLMediaElement.prototype, 'play', playDesc)
      else delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>).play
      if (pauseDesc) Object.defineProperty(HTMLMediaElement.prototype, 'pause', pauseDesc)
      else delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>).pause
    }
  })

  it('toggles fullscreen and opens the shortcuts panel from the keyboard', async () => {
    const requestFullscreen = vi.fn().mockResolvedValue(undefined)
    const exitFullscreen = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', { configurable: true, value: requestFullscreen })
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen })
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null })
    try {
      await putMediaBlob('t1', new Blob(['Hello']))
      const media = [attachment({ id: 't1', name: 'notes.txt', role: 'text' })]
      renderViewer(itemWith(media))
      expect(await screen.findByText('Hello')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Fullscreen' }))
      expect(requestFullscreen).toHaveBeenCalled()
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: document.querySelector('.media-viewer') })
      fireEvent(document, new Event('fullscreenchange'))
      expect(screen.getByRole('button', { name: 'Exit fullscreen' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Exit fullscreen' }))
      expect(exitFullscreen).toHaveBeenCalled()
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null })
      fireEvent(document, new Event('fullscreenchange'))
      fireEvent.keyDown(window, { key: '?' })
      expect(screen.getByRole('complementary', { name: 'Reader shortcuts' })).toBeInTheDocument()
      fireEvent.keyDown(window, { key: '?' })
      expect(screen.queryByRole('complementary', { name: 'Reader shortcuts' })).not.toBeInTheDocument()
      fireEvent.keyDown(window, { key: 'f' })
      expect(requestFullscreen).toHaveBeenCalledTimes(2)
    } finally {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>).requestFullscreen
      delete (document as unknown as Record<string, unknown>).exitFullscreen
      delete (document as unknown as Record<string, unknown>).fullscreenElement
    }
  })

  it('offers a download for a PDF and keeps the browser viewer', async () => {
    await putMediaBlob('d1', new Blob(['%PDF-1.4']))
    const media = [attachment({ id: 'd1', name: 'paper.pdf', mime: 'application/pdf', role: 'pdf' })]
    renderViewer(itemWith(media))
    expect(await screen.findByTitle('paper.pdf')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute('download', 'paper.pdf')
    expect(screen.getByRole('link', { name: 'Download file' })).toHaveAttribute('download', 'paper.pdf')
  })

  it('covers EPUB scrolling, anchors, panel toggles and the shortcuts button', async () => {
    const restore = mockScrollMetrics()
    try {
      const zip = await makeZip([
        { name: 'META-INF/container.xml', data: '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>' },
        { name: 'OEBPS/content.opf', data: '<?xml version="1.0"?><package><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Book</dc:title></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>' },
        { name: 'OEBPS/a.xhtml', data: '<html><body><h1>One</h1><p id="top">Text <a href="#top">anchor</a> <a href="missing.xhtml">missing</a></p></body></html>' },
      ])
      await putMediaBlob('e1', new Blob([zip]))
      const media = [attachment({ id: 'e1', name: 'book.epub', mime: 'application/epub+zip', role: 'epub' })]
      renderViewer(itemWith(media))
      expect(await screen.findByText('anchor')).toBeInTheDocument()
      const scroller = document.querySelector('.media-reader-scroll') as HTMLElement
      scroller.scrollTop = 400
      fireEvent.scroll(scroller)
      expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')['i1:e1'].scroll).toBe(0.5)
      fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
      fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
      expect(screen.queryByRole('complementary', { name: 'Contents' })).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
      const panel = screen.getByRole('complementary', { name: 'Contents' })
      fireEvent.click(within(panel).getByRole('button', { name: 'One' }))
      fireEvent.click(screen.getByRole('button', { name: 'Contents' }))
      fireEvent.click(within(screen.getByRole('complementary', { name: 'Contents' })).getByRole('button', { name: 'Close panel' }))
      fireEvent.click(screen.getByRole('button', { name: 'Reader shortcuts' }))
      const shortcuts = screen.getByRole('complementary', { name: 'Reader shortcuts' })
      expect(within(shortcuts).getAllByText('Previous / Next').length).toBeGreaterThan(0)
      fireEvent.click(within(shortcuts).getByRole('button', { name: 'Close panel' }))
      fireEvent.click(screen.getByText('Text'))
      fireEvent.click(screen.getByRole('link', { name: 'anchor' }))
      fireEvent.click(screen.getByRole('link', { name: 'missing' }))
      const reader = document.querySelector('.media-reader-scroll') as HTMLElement
      fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 100 }] })
      fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
      const settings = screen.getByRole('complementary', { name: 'Reader settings' })
      fireEvent.click(within(settings).getByRole('button', { name: 'Right to left' }))
      fireEvent.click(within(settings).getByRole('button', { name: 'Close panel' }))
      fireEvent.touchStart(reader, { touches: [{ clientX: 100 }] })
      fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 200 }] })
      fireEvent.touchStart(reader, { touches: [{ clientX: 200 }] })
      fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 100 }] })
      fireEvent.keyDown(window, { key: 'ArrowLeft' })
      fireEvent.keyDown(window, { key: 'ArrowRight' })
    } finally {
      restore()
    }
  })

  it('ignores diagonal scrolls and text selection in EPUB swipes', async () => {
    await putMediaBlob('e1', new Blob([await epubZip()]))
    const media = [attachment({ id: 'e1', name: 'book.epub', mime: 'application/epub+zip', role: 'epub' })]
    renderViewer(itemWith(media))
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
    const reader = document.querySelector('.media-reader-scroll') as HTMLElement
    fireEvent.touchStart(reader, { touches: [{ clientX: 100, clientY: 100 }] })
    fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 220, clientY: 400 }] })
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
    const paragraph = screen.getByText('First chapter')
    const range = document.createRange()
    range.selectNodeContents(paragraph)
    fireEvent.touchStart(reader, { touches: [{ clientX: 100, clientY: 100 }] })
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 300, clientY: 100 }] })
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
    fireEvent.touchStart(reader, { touches: [{ clientX: 200, clientY: 100 }] })
    fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 100, clientY: 100 }] })
    expect(await screen.findByText('First chapter')).toBeInTheDocument()
    selection?.removeAllRanges()
    fireEvent.touchStart(reader, { touches: [{ clientX: 200, clientY: 100 }] })
    fireEvent.touchEnd(reader, { changedTouches: [{ clientX: 100, clientY: 100 }] })
    expect(await screen.findByText('Second chapter')).toBeInTheDocument()
  })

  it('follows an internal EPUB link to a section in another chapter', async () => {
    const zip = await makeZip([
      { name: 'META-INF/container.xml', data: '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>' },
      { name: 'OEBPS/content.opf', data: '<?xml version="1.0"?><package><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Book</dc:title></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>' },
      { name: 'OEBPS/a.xhtml', data: '<html><body><h1>One</h1><a href="b.xhtml#part">jump to part</a></body></html>' },
      { name: 'OEBPS/b.xhtml', data: '<html><body><h1>Two</h1><p id="part">Target section</p></body></html>' },
    ])
    await putMediaBlob('e2', new Blob([zip]))
    const media = [attachment({ id: 'e2', name: 'book.epub', mime: 'application/epub+zip', role: 'epub' })]
    const scrollDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView')
    const scrolled: Element[] = []
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: vi.fn(function (this: Element) { scrolled.push(this) }),
    })
    try {
      renderViewer(itemWith(media))
      expect(await screen.findByText('jump to part')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('link', { name: 'jump to part' }))
      const target = await screen.findByText('Target section')
      await waitFor(() => expect(scrolled[scrolled.length - 1]).toBe(target))
    } finally {
      if (scrollDesc) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDesc)
      else delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollIntoView
    }
  })

  it('covers text bookmarks, search clearing, broken text and a missing media list', async () => {
    const restore = mockScrollMetrics()
    try {
      await putMediaBlob('t1', new Blob(['Some text to search']))
      const media = [attachment({ id: 't1', name: 'notes.txt', role: 'text' })]
      const first = renderViewer(itemWith(media))
      expect(await screen.findByText('Some text to search')).toBeInTheDocument()
      const scroller = document.querySelector('.media-reader-scroll') as HTMLElement
      scroller.scrollTop = 400
      fireEvent.scroll(scroller)
      fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
      const bookmarks = screen.getByRole('complementary', { name: 'Bookmarks' })
      fireEvent.click(within(bookmarks).getByRole('button', { name: 'Add bookmark' }))
      expect(within(bookmarks).getByRole('button', { name: 'Text · 50%' })).toBeInTheDocument()
      fireEvent.click(within(bookmarks).getByRole('button', { name: 'Text · 50%' }))
      fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
      const again = screen.getByRole('complementary', { name: 'Bookmarks' })
      fireEvent.click(within(again).getByRole('button', { name: /Remove bookmark/ }))
      expect(within(again).getByText('No bookmarks yet.')).toBeInTheDocument()
      fireEvent.click(within(again).getByRole('button', { name: 'Close panel' }))
      fireEvent.click(screen.getByRole('button', { name: 'Search in text' }))
      const search = screen.getByRole('complementary', { name: 'Search in text' })
      const input = within(search).getByLabelText('Search in text')
      fireEvent.change(input, { target: { value: 'text' } })
      fireEvent.change(input, { target: { value: '' } })
      fireEvent.click(within(search).getByRole('button', { name: 'Close panel' }))
      first.unmount()

      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))
      const remote = [attachment({ id: 'r1', name: 'remote.txt', role: 'text', storage: 'url', url: 'https://example.com/remote.txt' })]
      const second = renderViewer(itemWith(remote))
      expect(await screen.findByRole('alert')).toHaveTextContent('network down')
      second.unmount()
      vi.unstubAllGlobals()

      await putMediaBlob('bad', new Blob(['not a zip']))
      const broken = [attachment({ id: 'bad', name: 'broken.cbz', role: 'comic' })]
      const third = renderViewer(itemWith(broken))
      expect(await screen.findByRole('alert')).toHaveTextContent('Not a ZIP archive')
      third.unmount()

      renderViewer(makeItem({ id: 'i1', title: 'Dune' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('No readable source is attached to this object.')
    } finally {
      restore()
    }
  })

  it('covers comic keyboard shortcuts, bookmarks, RTL swipes and the end of auto-advance', async () => {
    await putMediaBlob('p1', new Blob(['one']))
    await putMediaBlob('p2', new Blob(['two']))
    await putMediaBlob('p3', new Blob(['three']))
    const media = [
      attachment({ id: 'p1', name: '1.png', mime: 'image/png', role: 'image' }),
      attachment({ id: 'p2', name: '2.png', mime: 'image/png', role: 'image' }),
      attachment({ id: 'p3', name: '3.png', mime: 'image/png', role: 'image' }),
    ]
    renderViewer(itemWith(media, { kind: 'Comic' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }))
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('100%')
    fireEvent.keyDown(window, { key: '+' })
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('125%')
    fireEvent.keyDown(window, { key: '-' })
    fireEvent.keyDown(window, { key: 'r' })
    expect(screen.getByRole('img', { name: /Dune — 1.png/ })).toHaveStyle({ transform: 'rotate(90deg) scale(1)' })
    fireEvent.keyDown(window, { key: 'PageDown' })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'PageUp' })
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'End' })
    expect(await screen.findByRole('img', { name: /Dune — 3.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Home' })
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: ' ' })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    const comic = document.querySelector('.media-comic') as HTMLElement
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 100 }] })
    fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
    const bookmarks = screen.getByRole('complementary', { name: 'Bookmarks' })
    fireEvent.click(within(bookmarks).getByRole('button', { name: 'Add bookmark' }))
    expect(within(bookmarks).getByRole('button', { name: 'Page 2' })).toBeInTheDocument()
    fireEvent.click(within(bookmarks).getByRole('button', { name: 'Page 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
    const again = screen.getByRole('complementary', { name: 'Bookmarks' })
    fireEvent.click(within(again).getByRole('button', { name: /Remove bookmark/ }))
    fireEvent.click(within(again).getByRole('button', { name: 'Close panel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const settings = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(settings).getByRole('button', { name: 'Right to left' }))
    fireEvent.change(within(settings).getByLabelText('Auto-advance'), { target: { value: '3' } })
    fireEvent.click(within(settings).getByRole('button', { name: 'Close panel' }))
    fireEvent.change(screen.getByRole('slider', { name: 'Page' }), { target: { value: '1' } })
    fireEvent.touchStart(comic, { touches: [{ clientX: 100 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 200 }] })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.touchStart(comic, { touches: [{ clientX: 200 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 100 }] })
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.change(screen.getByRole('slider', { name: 'Page' }), { target: { value: '1' } })
    vi.useFakeTimers()
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      act(() => { vi.advanceTimersByTime(3000) })
      expect(screen.getByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(3000) })
      expect(screen.getByRole('img', { name: /Dune — 3.png/ })).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(3000) })
      expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('covers player time updates, repeat, shuffle, media session handlers and video events', async () => {
    const play = vi.fn().mockRejectedValue(new Error('blocked'))
    const pause = vi.fn()
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: pause })
    const handlers: Record<string, ((details?: { seekOffset?: number }) => void) | null> = {}
    const setActionHandler = vi.fn((action: string, handler: ((details?: { seekOffset?: number }) => void) | null) => { handlers[action] = handler })
    Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: { metadata: null, setActionHandler } })
    vi.stubGlobal('MediaMetadata', class { constructor(public init: unknown) {} })
    try {
      await putMediaBlob('a1', new Blob(['one']))
      await putMediaBlob('a2', new Blob(['two']))
      const media = [
        attachment({ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', role: 'audio' }),
        attachment({ id: 'a2', name: '02.mp3', mime: 'audio/mpeg', role: 'audio' }),
      ]
      const view = renderViewer(itemWith(media, { kind: 'Music Album' }))
      expect(await screen.findAllByText('01.mp3')).not.toHaveLength(0)
      const setup = (element: HTMLAudioElement, time = 12) => {
        Object.defineProperty(element, 'duration', { configurable: true, value: 100 })
        Object.defineProperty(element, 'currentTime', { configurable: true, writable: true, value: time })
        Object.defineProperty(element, 'paused', { configurable: true, value: true })
      }
      const player = document.querySelector('audio') as HTMLAudioElement
      setup(player)
      fireEvent(player, new Event('timeupdate'))
      expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')['i1:a1'].time).toBe(12)
      fireEvent(player, new Event('pause'))
      fireEvent(player, new Event('loadedmetadata'))
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      await Promise.resolve()
      fireEvent(player, new Event('play'))
      fireEvent.click(screen.getByRole('button', { name: 'Mute' }))
      fireEvent.change(screen.getByLabelText('Sound volume'), { target: { value: '0.5' } })
      expect(player.muted).toBe(false)
      handlers.play?.()
      await Promise.resolve()
      handlers.pause?.()
      handlers.previoustrack?.()
      handlers.nexttrack?.()
      handlers.seekbackward?.({ seekOffset: 5 })
      handlers.seekforward?.({ seekOffset: 5 })
      handlers.seekbackward?.()
      handlers.seekforward?.()
      fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
      handlers.nexttrack?.()
      fireEvent.click(screen.getByRole('button', { name: 'Repeat off' }))
      fireEvent.click(screen.getByRole('button', { name: 'Repeat all' }))
      expect(screen.getByRole('button', { name: 'Repeat one' })).toBeInTheDocument()
      const current = document.querySelector('audio') as HTMLAudioElement
      setup(current)
      fireEvent(current, new Event('ended'))
      await Promise.resolve()
      expect(current.currentTime).toBe(0)
      fireEvent.click(screen.getByRole('button', { name: 'Repeat one' }))
      fireEvent.click(screen.getByRole('button', { name: 'Repeat off' }))
      fireEvent.click(screen.getByRole('button', { name: /Next/ }))
      const last = document.querySelector('audio') as HTMLAudioElement
      setup(last)
      fireEvent(last, new Event('ended'))
      await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('01.mp3'))
      const shuffled = document.querySelector('audio') as HTMLAudioElement
      setup(shuffled)
      fireEvent(shuffled, new Event('ended'))
      fireEvent.click(screen.getByRole('button', { name: 'Repeat all' }))
      fireEvent.click(screen.getByRole('button', { name: 'Repeat one' }))
      fireEvent.click(screen.getByRole('button', { name: /Next/ }))
      const finalTrack = document.querySelector('audio') as HTMLAudioElement
      setup(finalTrack)
      fireEvent(finalTrack, new Event('ended'))
      fireEvent.keyDown(window, { key: 'ArrowLeft' })
      fireEvent.keyDown(window, { key: 'n' })
      fireEvent.keyDown(window, { key: 'p' })
      view.unmount()

      await putMediaBlob('v1', new Blob(['one']))
      const video = [attachment({ id: 'v1', name: 'film.mp4', mime: 'video/mp4', role: 'video' })]
      const second = renderViewer(itemWith(video, { kind: 'Movie' }))
      expect(await screen.findAllByText('film.mp4')).not.toHaveLength(0)
      const element = document.querySelector('video') as HTMLVideoElement
      fireEvent(element, new Event('play'))
      fireEvent(element, new Event('pause'))
      second.unmount()

      await putMediaBlob('s1', new Blob(['solo']))
      const solo = [attachment({ id: 's1', name: 'solo.mp3', mime: 'audio/mpeg', role: 'audio' })]
      const third = renderViewer(itemWith(solo, { kind: 'Music Album' }))
      expect(await screen.findAllByText('solo.mp3')).not.toHaveLength(0)
      fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
      fireEvent.keyDown(window, { key: 'n' })
      third.unmount()
    } finally {
      delete (navigator as unknown as { mediaSession?: unknown }).mediaSession
    }
  })


  it('turns manga right to left with a standalone cover and a two-page spread', async () => {
    for (let i = 1; i <= 5; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 5 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const settings = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(settings).getByLabelText('Manga mode'))
    fireEvent.click(within(settings).getByRole('button', { name: 'Close panel' }))
    expect(document.querySelector('.media-comic')).toHaveClass('spread', 'dir-rtl')
    expect(screen.getByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Dune — 2.png/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Dune — 3.png/ })).toBeInTheDocument()
    expect(screen.getByText('2–3 / 5')).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: 'Page' })).toHaveValue('2')
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('img', { name: /Dune — 4.png/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Dune — 5.png/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const again = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(again).getByLabelText('Manga mode'))
    fireEvent.click(within(again).getByRole('button', { name: 'Close panel' }))
    expect(document.querySelector('.media-comic')).not.toHaveClass('spread', 'dir-rtl')
  })

  it('scrolls a manga volume vertically and follows the visible page', async () => {
    for (let i = 1; i <= 5; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 5 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const settings = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(settings).getByLabelText('Vertical scroll'))
    fireEvent.click(within(settings).getByRole('button', { name: 'Close panel' }))
    expect(document.querySelector('.media-comic')).toHaveClass('vertical')
    expect(screen.getAllByRole('img')).toHaveLength(5)
    expect(screen.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rotate' })).not.toBeInTheDocument()
    const stage = document.querySelector('.media-comic-stage') as HTMLElement
    const images = Array.from(stage.querySelectorAll('img'))
    stage.getBoundingClientRect = () => ({ top: 0, bottom: 100, height: 100, left: 0, right: 100, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    images.forEach((image, i) => {
      image.getBoundingClientRect = () => ({ top: (i - 2) * 100, bottom: (i - 1) * 100, height: 100, left: 0, right: 100, width: 100, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    })
    fireEvent.scroll(stage)
    expect(screen.getByRole('slider', { name: 'Page' })).toHaveValue('3')
    expect(screen.getByText('3 / 5')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'ArrowDown' })
    expect(screen.getByRole('slider', { name: 'Page' })).toHaveValue('4')
    fireEvent.keyDown(window, { key: 'ArrowUp' })
    expect(screen.getByRole('slider', { name: 'Page' })).toHaveValue('3')
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }))
    const panel = screen.getByRole('complementary', { name: 'Pages' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Page 5' }))
    expect(screen.getByRole('slider', { name: 'Page' })).toHaveValue('5')
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('zooms, pans, pinches and turns pages from tap zones', async () => {
    for (let i = 1; i <= 5; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 5 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    const comic = document.querySelector('.media-comic') as HTMLElement
    fireEvent.doubleClick(comic)
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('200%')
    fireEvent.doubleClick(comic)
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('100%')
    fireEvent.wheel(comic, { ctrlKey: true, deltaY: -100 })
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('125%')
    fireEvent.wheel(comic, { deltaY: -100 })
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('125%')
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }))
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    fireEvent.touchStart(comic, { touches: [{ clientX: 100, clientY: 100 }] })
    fireEvent.touchMove(comic, { touches: [{ clientX: 140, clientY: 120 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 140, clientY: 120 }] })
    expect(screen.getByRole('img', { name: /Dune — 1.png/ })).toHaveStyle({ transform: 'translate(40px, 20px) rotate(0deg) scale(1.25)' })
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }))
    fireEvent.touchStart(comic, { touches: [{ clientX: 0, clientY: 0 }, { clientX: 100, clientY: 0 }] })
    fireEvent.touchMove(comic, { touches: [{ clientX: 0, clientY: 0 }, { clientX: 200, clientY: 0 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 0, clientY: 0 }] })
    expect(screen.getByRole('button', { name: 'Reset zoom' })).toHaveTextContent('200%')
    fireEvent.click(screen.getByRole('button', { name: 'Reset zoom' }))
    comic.getBoundingClientRect = () => ({ top: 0, bottom: 600, height: 600, left: 0, right: 300, width: 300, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect
    fireEvent.touchStart(comic, { touches: [{ clientX: 280, clientY: 300 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 280, clientY: 300 }] })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.touchStart(comic, { touches: [{ clientX: 20, clientY: 300 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 20, clientY: 300 }] })
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.touchStart(comic, { touches: [{ clientX: 150, clientY: 300 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 150, clientY: 300 }] })
    expect(document.querySelector('.media-viewer')).toHaveClass('chrome-hidden')
    fireEvent.touchStart(comic, { touches: [{ clientX: 150, clientY: 300 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 150, clientY: 300 }] })
    expect(document.querySelector('.media-viewer')).not.toHaveClass('chrome-hidden')
  })

  it('jumps to a page, marks bookmarks and handles manga keyboard shortcuts', async () => {
    for (let i = 1; i <= 5; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 5 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }))
    const pages = screen.getByRole('complementary', { name: 'Pages' })
    fireEvent.change(within(pages).getByLabelText('Go to page'), { target: { value: '4' } })
    fireEvent.click(within(pages).getByRole('button', { name: 'Go' }))
    expect(await screen.findByRole('img', { name: /Dune — 4.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
    const bookmarks = screen.getByRole('complementary', { name: 'Bookmarks' })
    fireEvent.click(within(bookmarks).getByRole('button', { name: 'Add bookmark' }))
    expect(within(bookmarks).getByRole('button', { name: 'Page 4' })).toBeInTheDocument()
    fireEvent.click(within(bookmarks).getByRole('button', { name: 'Close panel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Pages' }))
    const pagesAgain = screen.getByRole('complementary', { name: 'Pages' })
    expect(within(pagesAgain).getByRole('button', { name: 'Page 4' })).toHaveClass('bookmarked')
    fireEvent.click(within(pagesAgain).getByRole('button', { name: 'Close panel' }))
    fireEvent.keyDown(window, { key: 'g' })
    expect(screen.getByRole('complementary', { name: 'Pages' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'g' })
    expect(screen.queryByRole('complementary', { name: 'Pages' })).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 's' })
    expect(screen.getByRole('complementary', { name: 'Reader settings' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 's' })
    expect(screen.queryByRole('complementary', { name: 'Reader settings' })).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'm' })
    expect(document.querySelector('.media-comic')).toHaveClass('spread', 'dir-rtl')
    fireEvent.keyDown(window, { key: 'm' })
    expect(document.querySelector('.media-comic')).not.toHaveClass('spread', 'dir-rtl')
    fireEvent.keyDown(window, { key: 'v' })
    expect(document.querySelector('.media-comic')).toHaveClass('vertical')
    fireEvent.keyDown(window, { key: 'v' })
    expect(document.querySelector('.media-comic')).not.toHaveClass('vertical')
    fireEvent.keyDown(window, { key: 'h' })
    expect(document.querySelector('.media-viewer')).toHaveClass('chrome-hidden')
    fireEvent.keyDown(window, { key: 'h' })
    expect(document.querySelector('.media-viewer')).not.toHaveClass('chrome-hidden')
    fireEvent.keyDown(window, { key: 'p' })
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'p' })
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'b' })
    fireEvent.click(screen.getByRole('button', { name: 'Bookmarks' }))
    expect(within(screen.getByRole('complementary', { name: 'Bookmarks' })).getAllByRole('button', { name: 'Page 4' }).length).toBeGreaterThan(0)
  })

  it('auto-advances through a manga spread from the standalone cover', async () => {
    for (let i = 1; i <= 5; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 5 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const settings = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(settings).getByLabelText('Manga mode'))
    fireEvent.change(within(settings).getByLabelText('Auto-advance'), { target: { value: '3' } })
    fireEvent.click(within(settings).getByRole('button', { name: 'Close panel' }))
    vi.useFakeTimers()
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      act(() => { vi.advanceTimersByTime(3000) })
      expect(screen.getByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: /Dune — 3.png/ })).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(3000) })
      expect(screen.getByRole('img', { name: /Dune — 4.png/ })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: /Dune — 5.png/ })).toBeInTheDocument()
      act(() => { vi.advanceTimersByTime(3000) })
      expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })


  it('covers the standalone cover toggle, pointer panning and touch cancel', async () => {
    for (let i = 1; i <= 5; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 5 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    const settings = screen.getByRole('complementary', { name: 'Reader settings' })
    fireEvent.click(within(settings).getByLabelText('First page alone'))
    fireEvent.click(within(settings).getByRole('button', { name: 'Two-page spread' }))
    fireEvent.click(within(settings).getByRole('button', { name: 'Close panel' }))
    expect(document.querySelector('.media-comic')).toHaveClass('spread')
    expect(screen.getByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Dune — 2.png/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Dune — 3.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    const comic = document.querySelector('.media-comic') as HTMLElement
    fireEvent.pointerDown(comic, { pointerId: 1, pointerType: 'mouse', clientX: 100, clientY: 100 })
    fireEvent.pointerMove(comic, { pointerId: 1, pointerType: 'mouse', clientX: 130, clientY: 110 })
    fireEvent.pointerUp(comic, { pointerId: 1, pointerType: 'mouse', clientX: 130, clientY: 110 })
    expect(screen.getByRole('img', { name: /Dune — 2.png/ })).toHaveStyle({ transform: 'translate(30px, 10px) rotate(0deg) scale(1.25)' })
    fireEvent.touchCancel(comic)
  })

  it('covers comic archive shortcuts for pages, settings and chrome', async () => {
    const zip = await makeZip([
      { name: '2.png', data: 'two' },
      { name: '1.png', data: 'one' },
    ])
    await putMediaBlob('c1', new Blob([zip]))
    const media = [attachment({ id: 'c1', name: 'comic.cbz', mime: 'application/zip', role: 'comic' })]
    renderViewer(itemWith(media, { kind: 'Comic' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'g' })
    expect(screen.getByRole('complementary', { name: 'Pages' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'g' })
    expect(screen.queryByRole('complementary', { name: 'Pages' })).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 's' })
    expect(screen.getByRole('complementary', { name: 'Reader settings' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 's' })
    expect(screen.queryByRole('complementary', { name: 'Reader settings' })).not.toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'h' })
    expect(document.querySelector('.media-viewer')).toHaveClass('chrome-hidden')
    fireEvent.keyDown(window, { key: 'h' })
    expect(document.querySelector('.media-viewer')).not.toHaveClass('chrome-hidden')
  })

  it('covers rejected fullscreen requests, the shortcuts button and a PDF source picker', async () => {
    const requestFullscreen = vi.fn().mockRejectedValue(new Error('no fullscreen'))
    const exitFullscreen = vi.fn().mockRejectedValue(new Error('no exit'))
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', { configurable: true, value: requestFullscreen })
    Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen })
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: null })
    try {
      await putMediaBlob('d1', new Blob(['%PDF-1.4']))
      await putMediaBlob('d2', new Blob(['%PDF-1.7']))
      const media = [
        attachment({ id: 'd1', name: 'one.pdf', mime: 'application/pdf', role: 'pdf' }),
        attachment({ id: 'd2', name: 'two.pdf', mime: 'application/pdf', role: 'pdf' }),
      ]
      renderViewer(itemWith(media))
      expect(await screen.findByTitle('one.pdf')).toBeInTheDocument()
      fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'd2' } })
      expect(await screen.findByTitle('two.pdf')).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Fullscreen' }))
      await Promise.resolve()
      Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: document.querySelector('.media-viewer') })
      fireEvent(document, new Event('fullscreenchange'))
      fireEvent.click(screen.getByRole('button', { name: 'Exit fullscreen' }))
      await Promise.resolve()
      fireEvent.click(screen.getByRole('button', { name: 'Reader shortcuts' }))
      const panel = screen.getByRole('complementary', { name: 'Reader shortcuts' })
      fireEvent.click(within(panel).getByRole('button', { name: 'Close panel' }))
      expect(screen.queryByRole('complementary', { name: 'Reader shortcuts' })).not.toBeInTheDocument()
    } finally {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>).requestFullscreen
      delete (document as unknown as Record<string, unknown>).exitFullscreen
      delete (document as unknown as Record<string, unknown>).fullscreenElement
    }
  })

  it('closes an open reader panel with Escape before closing the viewer', async () => {
    await putMediaBlob('t1', new Blob(['Hello from a local file']))
    const media = [attachment({ id: 't1', name: 'notes.txt', role: 'text' })]
    const view = renderViewer(itemWith(media))
    expect(await screen.findByText('Hello from a local file')).toBeInTheDocument()
    const settingsButton = screen.getByRole('button', { name: 'Reader settings' })
    settingsButton.focus()
    fireEvent.click(settingsButton)
    const panel = screen.getByRole('complementary', { name: 'Reader settings' })
    expect(panel).toHaveFocus()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('complementary', { name: 'Reader settings' })).not.toBeInTheDocument()
    expect(settingsButton).toHaveFocus()
    expect(view.onClose).not.toHaveBeenCalled()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(view.onClose).toHaveBeenCalled()
  })

  it('pauses reader shortcuts while a panel is open', async () => {
    await putMediaBlob('p1', new Blob(['one']))
    await putMediaBlob('p2', new Blob(['two']))
    const media = [
      attachment({ id: 'p1', name: '1.png', mime: 'image/png', role: 'image' }),
      attachment({ id: 'p2', name: '2.png', mime: 'image/png', role: 'image' }),
    ]
    renderViewer(itemWith(media, { kind: 'Comic' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    const settingsButton = screen.getByRole('button', { name: 'Reader settings' })
    settingsButton.focus()
    fireEvent.click(settingsButton)
    expect(screen.getByRole('complementary', { name: 'Reader settings' })).toHaveFocus()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    fireEvent.keyDown(window, { key: 'b' })
    expect(screen.getByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')['i1:p1']?.bookmarks).toBeUndefined()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(settingsButton).toHaveFocus())
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
  })

  it('toggles controls with a tap in vertical manga mode', async () => {
    for (let i = 1; i <= 2; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 2 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    fireEvent.click(screen.getByLabelText('Vertical scroll'))
    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))
    const comic = document.querySelector('.media-comic') as HTMLElement
    fireEvent.touchStart(comic, { touches: [{ clientX: 100, clientY: 100 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 102, clientY: 102 }] })
    expect(document.querySelector('.media-viewer')).toHaveClass('chrome-hidden')
    fireEvent.touchStart(comic, { touches: [{ clientX: 100, clientY: 100 }] })
    fireEvent.touchEnd(comic, { changedTouches: [{ clientX: 102, clientY: 102 }] })
    expect(document.querySelector('.media-viewer')).not.toHaveClass('chrome-hidden')
  })

  it('keeps the earlier page first in a right-to-left manga spread', async () => {
    for (let i = 1; i <= 3; i += 1) await putMediaBlob(`p${i}`, new Blob([`page ${i}`]))
    const media = Array.from({ length: 3 }, (_, i) => attachment({ id: `p${i + 1}`, name: `${i + 1}.png`, mime: 'image/png', role: 'image' }))
    renderViewer(itemWith(media, { kind: 'Manga' }))
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    fireEvent.click(screen.getByLabelText('Manga mode'))
    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    expect(screen.getAllByRole('img').map((image) => image.getAttribute('alt'))).toEqual(['Dune — 2.png', 'Dune — 3.png'])
  })

  it('continues playback across tracks and remembers the last one', async () => {
    const playDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')
    const pauseDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'pause')
    const play = vi.fn().mockResolvedValue(undefined)
    const pause = vi.fn()
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: pause })
    try {
      await putMediaBlob('a1', new Blob(['one']))
      await putMediaBlob('a2', new Blob(['two']))
      const media = [
        attachment({ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', role: 'audio' }),
        attachment({ id: 'a2', name: '02.mp3', mime: 'audio/mpeg', role: 'audio' }),
      ]
      const first = renderViewer(itemWith(media, { kind: 'Music Album' }))
      expect(await screen.findAllByText('01.mp3')).not.toHaveLength(0)
      const player = document.querySelector('audio') as HTMLAudioElement
      Object.defineProperty(player, 'paused', { configurable: true, value: true })
      fireEvent.click(screen.getByRole('button', { name: 'Play' }))
      expect(play).toHaveBeenCalledTimes(1)
      fireEvent(player, new Event('play'))
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
      await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('02.mp3'))
      const second = document.querySelector('audio') as HTMLAudioElement
      Object.defineProperty(second, 'duration', { configurable: true, value: 100 })
      Object.defineProperty(second, 'currentTime', { configurable: true, writable: true, value: 0 })
      fireEvent(second, new Event('loadedmetadata'))
      expect(play).toHaveBeenCalledTimes(2)
      Object.defineProperty(second, 'currentTime', { configurable: true, writable: true, value: 12 })
      await new Promise((resolve) => setTimeout(resolve, 5))
      first.unmount()
      renderViewer(itemWith(media, { kind: 'Music Album' }))
      await waitFor(() => expect(document.querySelector('.media-now-playing b')).toHaveTextContent('02.mp3'))
    } finally {
      if (playDesc) Object.defineProperty(HTMLMediaElement.prototype, 'play', playDesc)
      else delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>).play
      if (pauseDesc) Object.defineProperty(HTMLMediaElement.prototype, 'pause', pauseDesc)
      else delete (HTMLMediaElement.prototype as unknown as Record<string, unknown>).pause
    }
  })
})
