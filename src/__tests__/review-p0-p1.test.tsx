import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Item, Kind, MediaAttachment } from '../types'
import { MediaViewer } from '../components/MediaViewer'
import { RoomPlayer } from '../components/RoomPlayer'
import { AmbiencePlayer } from '../components/AmbiencePlayer'
import { activeStatusForKind, applyProgress } from '../lib/progress'
import { addJournalEntry, addReadingMinutes, readingsOf } from '../lib/dates'
import { clearReaderOverride, clearReadingState, readReaderSettings, readerOverrideKey, resolveReaderSettings, saveReaderOverride } from '../lib/reader'
import { clearPreferences, mergeReadingStates, readPreferences, writePreferences } from '../lib/preferences'
import { viewerContinueLabel } from '../lib/media'
import { KEYS } from '../lib/keys'
import { putMediaBlob, resetMediaStoreForTests } from '../lib/mediaStore'
import { makeItem } from '../test/factories'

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
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const attachment = (patch: Partial<MediaAttachment> = {}): MediaAttachment => ({
  id: 'm1', name: 'file.txt', mime: 'text/plain', size: 5, role: 'text', storage: 'local', addedAt: '2026-01-01', ...patch,
})

const itemWith = (media: MediaAttachment[], patch: Partial<Item> = {}): Item => makeItem({ id: 'i1', title: 'Dune', kind: 'Book', media, ...patch })

describe('progress and reading passes', () => {
  it('moves progress, pages, status and the reading pass together', () => {
    const start = makeItem({ id: 'p1', kind: 'Book', status: 'Want to read', progress: 0, pages: '10 / 100' })
    const half = applyProgress(start, 50, '2026-05-01T10:00:00.000Z')
    expect(half.progress).toBe(50)
    expect(half.pages).toBe('50 / 100')
    expect(half.status).toBe('Reading')
    expect(readingsOf(half)).toHaveLength(1)
    expect(readingsOf(half)[0].started).toBe('2026-05-01')

    const done = applyProgress(half, 100, '2026-05-02T10:00:00.000Z')
    expect(done.progress).toBe(100)
    expect(done.status).toBe('Completed')
    expect(readingsOf(done)[0].finished).toBe('2026-05-02')
  })

  it('clamps out-of-range values and leaves an unchanged item alone', () => {
    const item = makeItem({ id: 'p2', progress: 25, status: 'Reading' })
    expect(applyProgress(item, 25)).toBe(item)
    expect(applyProgress(item, 200).progress).toBe(100)
    expect(applyProgress(item, -5).progress).toBe(0)
  })

  it('starts an existing pass that had no start date yet', () => {
    const item = makeItem({ id: 'p3', progress: 0, status: 'Reading', reads: [{ id: 'r1' }] })
    const next = applyProgress(item, 40, '2026-05-01T10:00:00.000Z')
    expect(readingsOf(next)[0].started).toBe('2026-05-01')
  })

  it('handles missing progress, finished passes and older reads', () => {
    expect(activeStatusForKind('Unknown' as Kind)).toBe('Reading')
    const noProgress = makeItem({ id: 'p4', status: 'Reading' })
    delete noProgress.progress
    expect(applyProgress(noProgress, 0)).toBe(noProgress)
    const finished = makeItem({ id: 'p5', progress: 100, status: 'Completed', reads: [{ id: 'r', started: '2026-01-01', finished: '2026-01-02' }] })
    expect(readingsOf(applyProgress(finished, 100))[0].finished).toBe('2026-01-02')
    const missingStart = makeItem({ id: 'p6', progress: 100, status: 'Reading', reads: [{ id: 'r', finished: '2026-01-02' }] })
    expect(readingsOf(applyProgress(missingStart, 100))[0].started).toBeTruthy()
    const twoReads = makeItem({ id: 'p7', progress: 0, status: 'Reading', reads: [{ id: 'r1', started: '2026-01-01', finished: '2026-01-02' }, { id: 'r2' }] })
    const next = applyProgress(twoReads, 50, '2026-05-01T10:00:00.000Z')
    expect(readingsOf(next)[0].started).toBe('2026-01-01')
    expect(readingsOf(next)[1].started).toBe('2026-05-01')
  })
})

describe('reader journal and minutes', () => {
  it('adds a journal entry to the current pass or starts one', () => {
    const fresh = addJournalEntry(makeItem({ id: 'j1' }), 4, '  A thought  ', '2026-05-03')
    expect(readingsOf(fresh)[0].journal).toEqual([{ at: '2026-05-03', page: 4, text: 'A thought' }])
    const again = addJournalEntry(fresh, 9, 'Another', '2026-05-04')
    expect(readingsOf(again)[0].journal).toHaveLength(2)
    expect(addJournalEntry(again, 1, '   ')).toBe(again)
  })

  it('adds reading minutes to the current pass', () => {
    const fresh = addReadingMinutes(makeItem({ id: 'j2' }), 12, '2026-05-03')
    expect(readingsOf(fresh)[0].minutes).toBe(12)
    const again = addReadingMinutes(fresh, 8)
    expect(readingsOf(again)[0].minutes).toBe(20)
  })
})

describe('reader settings per series', () => {
  it('remembers and forgets an override for a series', () => {
    const first = makeItem({ id: 'v1', series: 'Saga', volume: 1 })
    const second = makeItem({ id: 'v2', series: 'Saga', volume: 2 })
    const base = readReaderSettings()
    const saved = saveReaderOverride(base, first, { direction: 'rtl', spread: false })
    expect(readerOverrideKey(first)).toBe('series:saga')
    expect(resolveReaderSettings(saved, second)).toMatchObject({ direction: 'rtl', spread: false })
    const cleared = clearReaderOverride(saved, second)
    expect(cleared.overrides).toBeUndefined()
    expect(resolveReaderSettings(cleared, second).direction).toBe(base.direction)
  })

  it('normalizes stored overrides and drops invalid ones', () => {
    localStorage.setItem(KEYS.reader, JSON.stringify({
      overrides: {
        'series:saga': { direction: 'rtl', size: 120, theme: 'dark', bogus: true },
        'item:x': { direction: 'bad' },
        bad: null,
      },
    }))
    const settings = readReaderSettings()
    expect(settings.overrides?.['series:saga']).toMatchObject({ direction: 'rtl', size: 120, theme: 'dark' })
    expect(settings.overrides?.['item:x']).toBeUndefined()
    expect(settings.overrides?.bad).toBeUndefined()
  })

  it('keeps every valid override field and clears only the asked key', () => {
    localStorage.setItem(KEYS.reader, JSON.stringify({
      overrides: {
        'series:full': { theme: 'sepia', size: 130, fit: 'page', lineHeight: 1.9, font: 'sans', width: 'wide', justify: true, direction: 'rtl', spread: true, coverOffset: true, vertical: true, autoAdvance: 5 },
        'series:bad': { theme: 'neon', size: 'x', fit: 'x', lineHeight: 'x', font: 'x', width: 'x', justify: 'x', direction: 'x', spread: 'x', coverOffset: 'x', vertical: 'x', autoAdvance: 'x' },
      },
    }))
    const settings = readReaderSettings()
    expect(settings.overrides?.['series:full']).toMatchObject({ theme: 'sepia', size: 130, fit: 'page', lineHeight: 1.9, font: 'sans', width: 'wide', justify: true, direction: 'rtl', spread: true, coverOffset: true, vertical: true, autoAdvance: 5 })
    expect(settings.overrides?.['series:bad']).toBeUndefined()
    const first = makeItem({ id: 'v1', series: 'Saga' })
    const other = makeItem({ id: 'v3', series: 'Other' })
    const base = readReaderSettings()
    expect(clearReaderOverride(base, makeItem({ id: 'plain' }))).toBe(base)
    const saved = saveReaderOverride(saveReaderOverride(base, first, { direction: 'rtl' }), other, { spread: false })
    const cleared = clearReaderOverride(saved, first)
    expect(cleared.overrides).toHaveProperty('series:other')
    expect(clearReadingState('')).toBe(false)
  })
})

describe('archive preferences', () => {
  it('exports, writes, clears and merges preferences', () => {
    localStorage.setItem(KEYS.theme, 'dark')
    localStorage.setItem(KEYS.language, 'ru')
    localStorage.setItem(KEYS.goal, JSON.stringify({ year: 2026, books: 12 }))
    const prefs = readPreferences()
    expect(prefs).toMatchObject({ theme: 'dark', language: 'ru', goal: { year: 2026, books: 12 } })

    clearPreferences()
    expect(localStorage.getItem(KEYS.theme)).toBeNull()
    expect(localStorage.getItem(KEYS.goal)).toBeNull()

    expect(writePreferences({ theme: 'light', wishlist: [{ id: 'w1' }] })).toBe(true)
    expect(localStorage.getItem(KEYS.theme)).toBe('light')
    expect(JSON.parse(localStorage.getItem(KEYS.wishlist) || '[]')).toEqual([{ id: 'w1' }])

    localStorage.setItem(KEYS.reading, JSON.stringify({ a: { page: 1 } }))
    expect(mergeReadingStates({ b: { page: 2 } })).toBe(true)
    expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')).toEqual({ a: { page: 1 }, b: { page: 2 } })
  })

  it('reads every preference key and handles empty or invalid input', () => {
    localStorage.setItem(KEYS.theme, 'dark')
    localStorage.setItem(KEYS.language, 'ru')
    localStorage.setItem(KEYS.fontScale, '110')
    localStorage.setItem(KEYS.ambience, 'rain')
    localStorage.setItem(KEYS.ambienceVolume, '0.4')
    localStorage.setItem(KEYS.goal, JSON.stringify({ year: 2026, books: 5 }))
    localStorage.setItem(KEYS.wishlist, JSON.stringify([{ id: 'w' }]))
    localStorage.setItem(KEYS.views, JSON.stringify([{ id: 'v' }]))
    localStorage.setItem(KEYS.roomPresets, JSON.stringify([{ id: 'r' }]))
    localStorage.setItem(KEYS.a11y, JSON.stringify({ contrast: true }))
    localStorage.setItem(KEYS.searchHistory, JSON.stringify(['dune']))
    localStorage.setItem(KEYS.focusLog, JSON.stringify([{ at: '2026-01-01', minutes: 5 }]))
    localStorage.setItem(KEYS.reader, JSON.stringify({ theme: 'sepia' }))
    localStorage.setItem(KEYS.reading, JSON.stringify({ k: { page: 2 } }))
    expect(readPreferences()).toMatchObject({
      theme: 'dark', language: 'ru', fontScale: '110', ambience: 'rain', ambienceVolume: '0.4',
      goal: { year: 2026, books: 5 }, wishlist: [{ id: 'w' }], views: [{ id: 'v' }], roomLooks: [{ id: 'r' }],
      a11y: { contrast: true }, searchHistory: ['dune'], focusLog: [{ at: '2026-01-01', minutes: 5 }],
      reader: { theme: 'sepia' }, reading: { k: { page: 2 } },
    })
    clearPreferences()
    expect(readPreferences()).toEqual({})
    expect(writePreferences(null)).toBe(false)
    expect(mergeReadingStates(null)).toBe(false)
    expect(mergeReadingStates({ c: { page: 3 } })).toBe(true)
    expect(JSON.parse(localStorage.getItem(KEYS.reading) || '{}')).toEqual({ c: { page: 3 } })
  })

  it('names the continue action for each media kind', () => {
    expect(viewerContinueLabel('epub')).toBe('Continue reading')
    expect(viewerContinueLabel('video')).toBe('Continue watching')
    expect(viewerContinueLabel('audio')).toBe('Continue listening')
    expect(viewerContinueLabel('link')).toBe('Continue')
  })
})

describe('ambience preferences', () => {
  it('syncs the sound and volume when preferences are replaced', () => {
    localStorage.setItem(KEYS.ambience, 'rain')
    localStorage.setItem(KEYS.ambienceVolume, '0.25')
    render(<AmbiencePlayer />)
    fireEvent.click(screen.getByRole('button', { name: 'Ambient sound' }))
    expect(screen.getByLabelText('Ambient volume')).toHaveValue('0.25')
    localStorage.setItem(KEYS.ambience, 'fire')
    localStorage.setItem(KEYS.ambienceVolume, '0.8')
    act(() => { window.dispatchEvent(new Event('memento-preferences')) })
    expect(screen.getByLabelText('Ambient volume')).toHaveValue('0.8')
  })
})

describe('room player media session', () => {
  it('publishes metadata and handles play, pause and track changes', async () => {
    const play = vi.fn().mockResolvedValue(undefined)
    const pause = vi.fn()
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: pause })
    const handlers: Record<string, (() => void) | null> = {}
    const setActionHandler = vi.fn((name: string, handler: (() => void) | null) => { handlers[name] = handler })
    const session = { metadata: null as unknown, playbackState: 'none', setActionHandler }
    Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: session })
    vi.stubGlobal('MediaMetadata', class { title: string; constructor(init: { title: string }) { this.title = init.title } })
    await putMediaBlob('a1', new Blob(['one']))
    await putMediaBlob('a2', new Blob(['two']))
    const media = [
      attachment({ id: 'a1', name: '01 Touch.mp3', mime: 'audio/mpeg', role: 'audio' }),
      attachment({ id: 'a2', name: '02 Get Lucky.mp3', mime: 'audio/mpeg', role: 'audio' }),
    ]
    render(<RoomPlayer item={itemWith(media, { kind: 'Music Album', title: 'Random Access Memories' })} autoPlay onClose={vi.fn()} />)
    expect(await screen.findByText('01 Touch.mp3')).toBeInTheDocument()
    await waitFor(() => expect(setActionHandler).toHaveBeenCalledWith('nexttrack', expect.any(Function)))
    expect((session.metadata as { title: string }).title).toBe('01 Touch.mp3')
    act(() => { handlers.nexttrack?.() })
    expect(await screen.findByText('02 Get Lucky.mp3')).toBeInTheDocument()
    act(() => { handlers.pause?.() })
    expect(pause).toHaveBeenCalled()
    act(() => { handlers.play?.() })
    expect(play).toHaveBeenCalled()

    const player = document.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(player, 'duration', { configurable: true, value: 100 })
    Object.defineProperty(player, 'currentTime', { configurable: true, writable: true, value: 20 })
    act(() => { handlers.seekbackward?.() })
    expect(player.currentTime).toBe(10)
    act(() => { handlers.seekforward?.() })
    expect(player.currentTime).toBe(20)
    act(() => { handlers.previoustrack?.() })
    expect(await screen.findByText('01 Touch.mp3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
    act(() => { handlers.nexttrack?.() })
    expect(await screen.findByText('02 Get Lucky.mp3')).toBeInTheDocument()

    play.mockRejectedValueOnce(new Error('blocked'))
    act(() => { handlers.play?.() })
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  it('publishes paused state and stays put on a single track', async () => {
    const play = vi.fn().mockReturnValue(undefined)
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    const handlers: Record<string, (() => void) | null> = {}
    const setActionHandler = vi.fn((name: string, handler: (() => void) | null) => { handlers[name] = handler })
    const session = { metadata: null as unknown, playbackState: 'none', setActionHandler }
    Object.defineProperty(navigator, 'mediaSession', { configurable: true, value: session })
    vi.stubGlobal('MediaMetadata', class { title: string; constructor(init: { title: string }) { this.title = init.title } })
    await putMediaBlob('a1', new Blob(['one']))
    render(<RoomPlayer item={itemWith([attachment({ id: 'a1', name: '01 Only.mp3', mime: 'audio/mpeg', role: 'audio' })], { kind: 'Music Album' })} onClose={vi.fn()} />)
    expect(await screen.findByText('01 Only.mp3')).toBeInTheDocument()
    await waitFor(() => expect(setActionHandler).toHaveBeenCalledWith('nexttrack', expect.any(Function)))
    expect(session.playbackState).toBe('paused')
    act(() => { handlers.nexttrack?.() })
    act(() => { handlers.previoustrack?.() })
    expect(screen.getByText('01 Only.mp3')).toBeInTheDocument()
    const player = document.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(player, 'currentTime', { configurable: true, writable: true, value: 0 })
    Object.defineProperty(player, 'duration', { configurable: true, value: 0 })
    act(() => { handlers.seekbackward?.() })
    expect(player.currentTime).toBe(0)
    act(() => { handlers.seekforward?.() })
    expect(player.currentTime).toBe(10)
    act(() => { handlers.play?.() })
    expect(play).toHaveBeenCalled()
  })
})

describe('media viewer reading flow', () => {
  it('saves a note from the reader panel', async () => {
    await putMediaBlob('t1', new Blob(['Hello from a local file']))
    const onAddNote = vi.fn()
    render(<MediaViewer item={itemWith([attachment({ id: 't1', name: 'notes.txt', role: 'text' })])} onClose={vi.fn()} onAddNote={onAddNote} />)
    expect(await screen.findByText('Hello from a local file')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add a note' }))
    fireEvent.change(screen.getByLabelText('A note or a quote'), { target: { value: 'A line worth keeping' } })
    fireEvent.change(screen.getByLabelText('Where it is'), { target: { value: 'Chapter 2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Quote' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    expect(onAddNote).toHaveBeenCalledWith('A line worth keeping', expect.objectContaining({ quote: false, at: 'Chapter 2' }))
  })

  it('closes the note panel without saving', async () => {
    await putMediaBlob('t1', new Blob(['Hello from a local file']))
    render(<MediaViewer item={itemWith([attachment({ id: 't1', name: 'notes.txt', role: 'text' })])} onClose={vi.fn()} onAddNote={vi.fn()} />)
    expect(await screen.findByText('Hello from a local file')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add a note' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }))
    expect(screen.queryByLabelText('A note or a quote')).toBeNull()
  })

  it('saves a selected quote from the text reader', async () => {
    await putMediaBlob('t1', new Blob(['Hello from a local file']))
    const onAddNote = vi.fn()
    render(<MediaViewer item={itemWith([attachment({ id: 't1', name: 'notes.txt', role: 'text' })])} onClose={vi.fn()} onAddNote={onAddNote} />)
    expect(await screen.findByText('Hello from a local file')).toBeInTheDocument()
    const body = document.querySelector('.media-viewer-body') as HTMLElement
    const spy = vi.spyOn(window, 'getSelection')
    spy.mockReturnValue({ toString: () => '', anchorNode: null, removeAllRanges: vi.fn() } as unknown as Selection)
    act(() => { document.dispatchEvent(new Event('selectionchange')) })
    const outside = document.createElement('div')
    document.body.appendChild(outside)
    spy.mockReturnValue({ toString: () => 'Outside', anchorNode: outside, removeAllRanges: vi.fn() } as unknown as Selection)
    act(() => { document.dispatchEvent(new Event('selectionchange')) })
    expect(screen.queryByRole('button', { name: 'Save quote' })).toBeNull()
    spy.mockReturnValue({ toString: () => 'Hello from a local file', anchorNode: body, removeAllRanges: vi.fn() } as unknown as Selection)
    act(() => { document.dispatchEvent(new Event('selectionchange')) })
    fireEvent.click(await screen.findByRole('button', { name: 'Save quote' }))
    expect(onAddNote).toHaveBeenCalledWith('Hello from a local file', expect.objectContaining({ quote: true }))
    spy.mockRestore()
    outside.remove()
  })

  it('writes a page journal entry from a comic note', async () => {
    await putMediaBlob('p1', new Blob(['one']))
    const onAddJournal = vi.fn()
    render(<MediaViewer item={itemWith([attachment({ id: 'p1', name: '1.png', mime: 'image/png', role: 'image' })], { kind: 'Comic' })} onClose={vi.fn()} onAddJournal={onAddJournal} />)
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add a note' }))
    fireEvent.change(screen.getByLabelText('A note or a quote'), { target: { value: 'Page note' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save note' }))
    expect(onAddJournal).toHaveBeenCalledWith(0, 'Page note')
  })

  it('remembers direction and layout for a series', async () => {
    await putMediaBlob('t1', new Blob(['Hello from a local file']))
    render(<MediaViewer item={itemWith([attachment({ id: 't1', name: 'notes.txt', role: 'text' })], { series: 'Saga' })} onClose={vi.fn()} />)
    expect(await screen.findByText('Hello from a local file')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reader settings' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remember for this series' }))
    expect(JSON.parse(localStorage.getItem(KEYS.reader) || '{}').overrides).toHaveProperty('series:saga')
    fireEvent.click(screen.getByRole('button', { name: 'Use the default settings' }))
    expect(JSON.parse(localStorage.getItem(KEYS.reader) || '{}').overrides).toBeUndefined()
  })

  it('offers to mark the last page finished', async () => {
    await putMediaBlob('p1', new Blob(['one']))
    await putMediaBlob('p2', new Blob(['two']))
    const onFinished = vi.fn()
    const media = [
      attachment({ id: 'p1', name: '1.png', mime: 'image/png', role: 'image' }),
      attachment({ id: 'p2', name: '2.png', mime: 'image/png', role: 'image' }),
    ]
    render(<MediaViewer item={itemWith(media, { kind: 'Comic' })} onClose={vi.fn()} onFinished={onFinished} />)
    expect(await screen.findByRole('img', { name: /Dune — 1.png/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mark finished/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(await screen.findByRole('img', { name: /Dune — 2.png/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Mark finished/ }))
    expect(onFinished).toHaveBeenCalled()
  })

  it('reports minutes spent reading when the reader closes', async () => {
    await putMediaBlob('t1', new Blob(['Hello from a local file']))
    let now = 1_000_000
    const spy = vi.spyOn(Date, 'now').mockImplementation(() => now)
    const onReadingSession = vi.fn()
    const { unmount } = render(<MediaViewer item={itemWith([attachment({ id: 't1', name: 'notes.txt', role: 'text' })])} onClose={vi.fn()} onReadingSession={onReadingSession} />)
    expect(await screen.findByText('Hello from a local file')).toBeInTheDocument()
    now += 120_000
    unmount()
    expect(onReadingSession).toHaveBeenCalledWith(2)
    spy.mockRestore()
  })

  it('does not count time while the tab is hidden', async () => {
    await putMediaBlob('t1', new Blob(['Hello from a local file']))
    let now = 1_000_000
    const spy = vi.spyOn(Date, 'now').mockImplementation(() => now)
    const onReadingSession = vi.fn()
    const { unmount } = render(<MediaViewer item={itemWith([attachment({ id: 't1', name: 'notes.txt', role: 'text' })])} onClose={vi.fn()} onReadingSession={onReadingSession} />)
    expect(await screen.findByText('Hello from a local file')).toBeInTheDocument()
    let state: DocumentVisibilityState = 'hidden'
    const desc = Object.getOwnPropertyDescriptor(document, 'visibilityState')
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    now += 120_000
    state = 'visible'
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    now += 60_000
    unmount()
    expect(onReadingSession).toHaveBeenCalledWith(1)
    if (desc) Object.defineProperty(document, 'visibilityState', desc)
    else delete (document as unknown as Record<string, unknown>).visibilityState
    spy.mockRestore()
  })
})
