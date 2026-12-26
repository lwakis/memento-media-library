import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Item, MediaAttachment } from '../types'
import { RoomPlayer } from '../components/RoomPlayer'
import { putMediaBlob, resetMediaStoreForTests } from '../lib/mediaStore'
import { readingKey, saveReadingState } from '../lib/reader'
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
})

const attachment = (patch: Partial<MediaAttachment> = {}): MediaAttachment => ({
  id: 'a1', name: '01.mp3', mime: 'audio/mpeg', size: 5, role: 'audio', storage: 'local', addedAt: '2026-01-01', ...patch,
})

const itemWith = (media: MediaAttachment[], patch: Partial<Item> = {}): Item => makeItem({
  id: 'i1', title: 'Random Access Memories', kind: 'Music Album', cover: 'https://example.com/cover.jpg', media, ...patch,
})

describe('the room player', () => {
  it('plays a record, moves through tracks and exposes the controls', async () => {
    const play = vi.fn().mockResolvedValue(undefined)
    const pause = vi.fn()
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    Object.defineProperty(HTMLMediaElement.prototype, 'pause', { configurable: true, value: pause })
    await putMediaBlob('a1', new Blob(['one']))
    await putMediaBlob('a2', new Blob(['two']))
    const onClose = vi.fn()
    const onOpenViewer = vi.fn()
    const onProgress = vi.fn()
    const media = [
      attachment({ id: 'a1', name: '01 Touch.mp3' }),
      attachment({ id: 'a2', name: '02 Get Lucky.mp3' }),
    ]
    render(<RoomPlayer item={itemWith(media)} autoPlay onClose={onClose} onOpenViewer={onOpenViewer} onProgress={onProgress} />)
    expect(await screen.findByText('01 Touch.mp3')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Room player' })).toBeInTheDocument()
    expect(screen.getByText('Random Access Memories')).toBeInTheDocument()
    expect(screen.getByText('ON THE TURNTABLE')).toBeInTheDocument()
    await waitFor(() => expect(play).toHaveBeenCalled())
    const player = document.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(player, 'duration', { configurable: true, value: 100 })
    Object.defineProperty(player, 'currentTime', { configurable: true, writable: true, value: 20 })
    Object.defineProperty(player, 'paused', { configurable: true, value: true })
    fireEvent(player, new Event('loadedmetadata'))
    fireEvent(player, new Event('play'))
    Object.defineProperty(player, 'paused', { configurable: true, value: false })
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    expect(pause).toHaveBeenCalled()
    fireEvent(player, new Event('pause'))
    Object.defineProperty(player, 'paused', { configurable: true, value: true })
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(play).toHaveBeenCalledTimes(2)
    fireEvent.change(screen.getByLabelText('Track position'), { target: { value: '30' } })
    expect(player.currentTime).toBe(30)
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
    fireEvent.click(screen.getByRole('button', { name: 'Next track' }))
    expect(await screen.findByText('02 Get Lucky.mp3')).toBeInTheDocument()
    expect(onProgress).toHaveBeenCalledWith(100)
    fireEvent.click(screen.getByRole('button', { name: 'Previous track' }))
    expect(await screen.findByText('01 Touch.mp3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open full player' }))
    expect(onOpenViewer).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Close room player' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('resumes a saved position and starts over when a track ends', async () => {
    const play = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    await putMediaBlob('a1', new Blob(['one']))
    saveReadingState(readingKey('i1', 'a1'), { time: 30 })
    const onProgress = vi.fn()
    render(<RoomPlayer item={itemWith([attachment({ id: 'a1', name: '01.mp3' })])} onClose={vi.fn()} onProgress={onProgress} />)
    expect(await screen.findByText('01.mp3')).toBeInTheDocument()
    const player = document.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(player, 'duration', { configurable: true, value: 100 })
    Object.defineProperty(player, 'currentTime', { configurable: true, writable: true, value: 0 })
    fireEvent(player, new Event('loadedmetadata'))
    expect(player.currentTime).toBe(30)
    fireEvent(player, new Event('timeupdate'))
    fireEvent(player, new Event('ended'))
    expect(onProgress).toHaveBeenCalledWith(100)
  })

  it('handles refused playback, repeat-one and shuffle on track end', async () => {
    const play = vi.fn().mockRejectedValue(new Error('blocked'))
    Object.defineProperty(HTMLMediaElement.prototype, 'play', { configurable: true, value: play })
    await putMediaBlob('a1', new Blob(['one']))
    await putMediaBlob('a2', new Blob(['two']))
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.9)
    const media = [
      attachment({ id: 'a1', name: '01 Touch.mp3' }),
      attachment({ id: 'a2', name: '02 Get Lucky.mp3' }),
    ]
    render(<RoomPlayer item={itemWith(media)} autoPlay onClose={vi.fn()} />)
    expect(await screen.findByText('01 Touch.mp3')).toBeInTheDocument()
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1))
    await Promise.resolve()
    const player = document.querySelector('audio') as HTMLAudioElement
    Object.defineProperty(player, 'paused', { configurable: true, value: true })
    fireEvent.click(screen.getByRole('button', { name: 'Play' }))
    expect(play).toHaveBeenCalledTimes(2)
    await Promise.resolve()
    fireEvent.click(screen.getByRole('button', { name: 'Repeat off' }))
    fireEvent.click(screen.getByRole('button', { name: 'Repeat all' }))
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }))
    fireEvent(player, new Event('ended'))
    expect(play).toHaveBeenCalledTimes(3)
    await Promise.resolve()
    fireEvent.click(screen.getByRole('button', { name: 'Repeat one' }))
    fireEvent.click(screen.getByRole('button', { name: 'Repeat off' }))
    fireEvent(player, new Event('ended'))
    expect(await screen.findByText('02 Get Lucky.mp3')).toBeInTheDocument()
    expect(random).toHaveBeenCalled()
  })

  it('revokes a blob URL when the player closes before the track loads', async () => {
    await putMediaBlob('a1', new Blob(['one']))
    const view = render(<RoomPlayer item={itemWith([attachment({ id: 'a1', name: '01.mp3' })])} onClose={vi.fn()} />)
    view.unmount()
    await waitFor(() => expect(revoke).toHaveBeenCalled())
  })

  it('loads a direct URL track and explains when nothing is attached', async () => {
    const media = [attachment({ id: 'u1', name: 'stream.mp3', storage: 'url', url: 'https://example.com/stream.mp3' })]
    const view = render(<RoomPlayer item={itemWith(media)} onClose={vi.fn()} />)
    expect(await screen.findByText('stream.mp3')).toBeInTheDocument()
    expect(document.querySelector('audio')).toHaveAttribute('src', 'https://example.com/stream.mp3')
    view.unmount()
    render(<RoomPlayer item={itemWith([])} onClose={vi.fn()} />)
    expect(await screen.findByText('No playable source is attached.')).toBeInTheDocument()
  })
})
