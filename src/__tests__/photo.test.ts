import { afterEach, describe, expect, it, vi } from 'vitest'
import { composePhoto, photoFileName, savePhoto } from '../lib/photo'

/** a 2D context stub, so the caption maths can be exercised without a real canvas */
const fakeContext = () => {
  const texts: { text: string; font: string }[] = []
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0,
    font: '',
    textBaseline: '',
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    drawImage: vi.fn(),
    fillText: vi.fn((text: string) => texts.push({ text, font: ctx.font })),
    measureText: (text: string) => ({ width: text.length * 26 }),
  }
  return { ctx, texts }
}

const source = (width: number, height: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('composing a photo', () => {
  it('draws the room, then a kicker and a title', () => {
    const { ctx, texts } = fakeContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)

    const out = composePhoto(source(900, 500), { title: 'The reading room', sub: 'Daylight · December 2026' })
    expect(out).not.toBeNull()
    expect(ctx.drawImage).toHaveBeenCalledOnce()
    expect(texts.map((t) => t.text)).toEqual(['The reading room', 'DAYLIGHT · DECEMBER 2026'])
    expect(out!.height).toBeGreaterThan(500)
  })

  it('spaces the kicker out when the canvas understands letterSpacing', () => {
    const { ctx, texts } = fakeContext()
    Object.assign(ctx, { letterSpacing: '0px' })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)

    composePhoto(source(600, 300), { title: 'Dune', sub: 'Candlelight' })

    expect((ctx as unknown as { letterSpacing: string }).letterSpacing).toBe('3px')
    expect(texts.map((t) => t.text)).toContain('CANDLELIGHT')
  })

  it('shrinks a long title instead of letting it run off the print', () => {
    const { ctx, texts } = fakeContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)

    const long = 'A very long shelf name that would never fit across the bottom of a print'
    composePhoto(source(300, 200), { title: long, sub: 'Candlelight' })

    const title = texts.find((t) => t.text === long)!
    const size = Number(/italic (\d+)px/.exec(title.font)?.[1])
    expect(size).toBeLessThan(Math.round(300 * 0.05))
    expect(size).toBeGreaterThanOrEqual(10)
  })

  it('survives a canvas with no size and a browser with no 2D context', () => {
    expect(composePhoto(source(0, 0), { title: 'x', sub: 'y' })).toBeNull()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null as never)
    expect(composePhoto(source(20, 20), { title: 'x', sub: 'y' })).toBeNull()
  })
})

describe('saving a photo', () => {
  const fakeCanvas = (overrides: Partial<HTMLCanvasElement> = {}) => ({
    toBlob: (cb: (b: Blob | null) => void) => cb(new Blob(['x'], { type: 'image/png' })),
    toDataURL: () => 'data:image/png;base64,abc',
    ...overrides,
  }) as unknown as HTMLCanvasElement

  it('downloads when the browser has no share sheet', async () => {
    const click = vi.fn()
    vi.spyOn(document, 'createElement').mockImplementation(((tag: string) => {
      const el = document.createElementNS('http://www.w3.org/1999/xhtml', tag) as HTMLElement
      if (tag === 'a') (el as HTMLAnchorElement).click = click
      return el
    }) as typeof document.createElement)

    expect(await savePhoto(fakeCanvas(), 'room.png')).toBe('saved')
    expect(click).toHaveBeenCalled()
  })

  it('hands the file to the share sheet when there is one', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { value: share, configurable: true })
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })

    expect(await savePhoto(fakeCanvas(), 'room.png')).toBe('shared')
    expect(share).toHaveBeenCalled()

    delete (navigator as unknown as Record<string, unknown>).share
    delete (navigator as unknown as Record<string, unknown>).canShare
  })

  it('falls back to a download when the share sheet is dismissed', async () => {
    Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new Error('dismissed')), configurable: true })
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })

    expect(await savePhoto(fakeCanvas(), 'room.png')).toBe('saved')

    delete (navigator as unknown as Record<string, unknown>).share
    delete (navigator as unknown as Record<string, unknown>).canShare
  })

  it('reports failure when the canvas cannot produce a picture', async () => {
    const noBlob = fakeCanvas({ toBlob: undefined as never, toDataURL: () => 'data:,' })
    expect(await savePhoto(noBlob, 'room.png')).toBe('failed')

    const throwing = fakeCanvas({ toDataURL: () => { throw new Error('tainted') } })
    expect(await savePhoto(throwing, 'room.png')).toBe('failed')
  })

  it('names files safely', () => {
    expect(photoFileName('The listening room!')).toBe('memento-the-listening-room.png')
    expect(photoFileName('')).toBe('memento-room.png')
  })
})
