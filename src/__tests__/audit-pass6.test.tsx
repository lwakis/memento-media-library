import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchJson, fetchJsonDetailed, latencyStats, rateLimitEvents, resetRateLimitEvents, type FetchLike } from '../lib/http'
import { formatLong, formatMonth, formatShort, getDateLocale, setDateLocale } from '../lib/dates'
import { lowPowerDevice, needsLiteImages, networkInfo } from '../lib/device'
import { BookShelf, coverThumb } from '../components/shelf'
import type { Item } from '../types'

const item = (id: string): Item => ({
  id,
  title: `Title ${id}`,
  kind: 'Book',
  creator: 'Someone',
  year: '2020',
  cover: `https://example.com/${id}.jpg`,
  spine: '#8a6fa8',
  status: 'Completed',
  rating: 4,
  detail: 'A note',
  genre: 'Test',
  date: 'Jan 01',
  color: '#8a6fa8',
})

const reply = (status: number, body: unknown = {}, headers?: Record<string, string>): Awaited<ReturnType<FetchLike>> => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
  headers: { get: (name) => headers?.[name] ?? null },
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  resetRateLimitEvents()
  setDateLocale('en')
})

describe('http retry and latency', () => {
  it('retries once when the server asks with Retry-After', async () => {
    resetRateLimitEvents()
    let calls = 0
    const net: FetchLike = async () => {
      calls += 1
      return calls === 1 ? reply(429, {}, { 'Retry-After': '0.01' }) : reply(200, { ok: true })
    }
    const result = await fetchJsonDetailed(net, 'https://example.test')
    expect(calls).toBe(2)
    expect(result.value).toEqual({ ok: true })
    expect(result.rateLimited).toBe(false)
    expect(rateLimitEvents()).toBe(1)
  })

  it('does not retry a 429 without Retry-After', async () => {
    resetRateLimitEvents()
    let calls = 0
    const net: FetchLike = async () => {
      calls += 1
      return reply(429)
    }
    const result = await fetchJsonDetailed(net, 'https://example.test')
    expect(calls).toBe(1)
    expect(result).toMatchObject({ value: null, rateLimited: true })
  })

  it('accepts a future HTTP-date and ignores a malformed one', async () => {
    resetRateLimitEvents()
    let calls = 0
    const dated: FetchLike = async () => {
      calls += 1
      return calls === 1
        ? reply(429, {}, { 'Retry-After': new Date(Date.now() + 1200).toUTCString() })
        : reply(200, { ok: 1 })
    }
    expect((await fetchJsonDetailed(dated, 'https://example.test')).value).toEqual({ ok: 1 })
    expect(calls).toBe(2)

    calls = 0
    const past: FetchLike = async () => {
      calls += 1
      return reply(429, {}, { 'Retry-After': new Date(Date.now() - 5000).toUTCString() })
    }
    expect((await fetchJsonDetailed(past, 'https://example.test')).rateLimited).toBe(true)
    expect(calls).toBe(1)

    calls = 0
    const malformed: FetchLike = async () => {
      calls += 1
      return reply(429, {}, { 'Retry-After': 'soon' })
    }
    expect((await fetchJsonDetailed(malformed, 'https://example.test')).rateLimited).toBe(true)
    expect(calls).toBe(1)
  })

  it('keeps one request id for the result without sending a custom header', async () => {
    resetRateLimitEvents()
    vi.stubGlobal('crypto', {})
    const headers: (Record<string, string> | undefined)[] = []
    let calls = 0
    const net: FetchLike = async (_url, init) => {
      calls += 1
      headers.push(init?.headers)
      return calls === 1 ? reply(429, {}, { 'Retry-After': '0.01' }) : reply(200, {})
    }
    const result = await fetchJsonDetailed(net, 'https://example.test')
    expect(headers).toEqual([undefined, undefined])
    expect(result.requestId.startsWith('req-')).toBe(true)
  })

  it('records slow calls and reports percentiles', async () => {
    resetRateLimitEvents()
    expect(latencyStats()).toEqual({ count: 0, p50: 0, p95: 0, slow: 0 })
    const net: FetchLike = async () => reply(200, {})
    vi.spyOn(Date, 'now').mockReturnValueOnce(1000).mockReturnValueOnce(3500)
    const slow = await fetchJsonDetailed(net, 'https://example.test')
    expect(slow.elapsedMs).toBe(2500)
    expect(slow.slow).toBe(true)
    await fetchJson(net, 'https://example.test')
    const stats = latencyStats()
    expect(stats.count).toBe(2)
    expect(stats.slow).toBe(1)
    expect(stats.p95).toBeGreaterThanOrEqual(stats.p50)
  })

  it('returns null from the plain helper when the body is not json', async () => {
    resetRateLimitEvents()
    const net: FetchLike = async () => ({ ok: true, status: 200, json: async () => { throw new Error('bad') } })
    expect(await fetchJson(net, 'https://example.test')).toBeNull()
  })
})

describe('device hints', () => {
  const stubNavigator = (value: Record<string, unknown>) => {
    Object.defineProperty(window.navigator, 'connection', { configurable: true, value })
  }

  afterEach(() => {
    // remove the stub so later suites see the real jsdom navigator again
    delete (window.navigator as unknown as { connection?: unknown }).connection
  })

  it('switches to lite images for Save-Data and 2G links', () => {
    stubNavigator({ saveData: true, effectiveType: '4g' })
    expect(networkInfo()).toEqual({ saveData: true, effectiveType: '4g' })
    expect(needsLiteImages()).toBe(true)
    stubNavigator({ saveData: false, effectiveType: '2g' })
    expect(needsLiteImages()).toBe(true)
    stubNavigator({ saveData: false, effectiveType: '4g' })
    expect(needsLiteImages()).toBe(false)
  })

  it('survives a connection object that throws', () => {
    Object.defineProperty(window.navigator, 'connection', { configurable: true, get() { throw new Error('nope') } })
    expect(networkInfo()).toEqual({ saveData: false, effectiveType: 'unknown' })
  })

  it('flags weak devices by cores or memory', () => {
    vi.stubGlobal('navigator', { hardwareConcurrency: 2, deviceMemory: 8 })
    expect(lowPowerDevice()).toBe(true)
    vi.stubGlobal('navigator', { hardwareConcurrency: 8, deviceMemory: 4 })
    expect(lowPowerDevice()).toBe(true)
    vi.stubGlobal('navigator', { hardwareConcurrency: 8, deviceMemory: 8 })
    expect(lowPowerDevice()).toBe(false)
  })

  it('treats a throwing hardware probe as a normal device', () => {
    vi.stubGlobal('navigator', { get hardwareConcurrency() { throw new Error('blocked') } })
    expect(lowPowerDevice()).toBe(false)
  })
})

describe('date locale', () => {
  it('formats Russian labels and switches back', () => {
    setDateLocale('ru')
    expect(getDateLocale()).toBe('ru')
    expect(formatShort('2026-11-28')).toBe('28 Ноя')
    expect(formatLong('2026-11-28')).toBe('28 ноября 2026 г.')
    expect(formatMonth('2026-11-01')).toBe('Ноябрь 2026')
    setDateLocale('en')
    expect(formatShort('2026-11-28')).toBe('Nov 28')
  })
})

describe('cover thumbnails', () => {
  it('steps Open Library and TMDB covers down to small files', () => {
    expect(coverThumb('https://covers.openlibrary.org/b/id/7-L.jpg')).toBe('https://covers.openlibrary.org/b/id/7-M.jpg')
    expect(coverThumb('https://image.tmdb.org/t/p/w500/abc.jpg')).toBe('https://image.tmdb.org/t/p/w185/abc.jpg')
    expect(coverThumb('https://example.com/x.jpg')).toBe('https://example.com/x.jpg')
    expect(coverThumb()).toMatch(/^data:image\/svg\+xml,/)
  })
})

describe('touch reorder', () => {
  const press = (el: Element) => {
    const event = new Event('pointerdown', { bubbles: true })
    Object.assign(event, { pointerType: 'touch' })
    fireEvent(el, event)
  }

  it('long-press picks a book and arrows move it', async () => {
    const onReorder = vi.fn()
    render(<BookShelf items={[item('a'), item('b'), item('c')]} onOpen={() => {}} onReorder={onReorder} />)
    const books = document.querySelectorAll('.book-object')
    press(books[0])
    const toolbar = await screen.findByRole('toolbar', { name: 'Reorder on touch' }, { timeout: 4000 })
    expect(toolbar).toHaveTextContent('Title a')
    expect(screen.getByRole('button', { name: 'Move left' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Move right' }))
    expect(onReorder).toHaveBeenCalledWith(['b', 'a', 'c'])
    expect(toolbar).toHaveTextContent('Title b')

    fireEvent.click(screen.getByRole('button', { name: 'Move left' }))
    expect(onReorder).toHaveBeenCalledTimes(2)
    expect(onReorder).toHaveBeenLastCalledWith(['b', 'a', 'c'])

    fireEvent.click(screen.getByRole('button', { name: 'Done reordering' }))
    await waitFor(() => expect(screen.queryByRole('toolbar')).not.toBeInTheDocument())
  })

  it('cancels the pick when the finger lifts early', async () => {
    render(<BookShelf items={[item('a'), item('b')]} onOpen={() => {}} onReorder={() => {}} />)
    const books = document.querySelectorAll('.book-object')
    press(books[0])
    fireEvent.pointerUp(books[0])
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 550)) })
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument()
  })
})
