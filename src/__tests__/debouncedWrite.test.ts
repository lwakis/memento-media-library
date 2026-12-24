import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDebouncedWriter, flushAllWriters, setWriteDelay } from '../lib/debouncedWrite'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe('debounced archive writes', () => {
  beforeEach(() => setWriteDelay(40))
  afterEach(() => setWriteDelay(0))

  it('collapses a burst of edits into one write', async () => {
    const write = vi.fn()
    const writer = createDebouncedWriter(write)
    writer.schedule()
    writer.schedule()
    writer.schedule()
    expect(write).not.toHaveBeenCalled()
    await wait(80)
    expect(write).toHaveBeenCalledOnce()
  })

  it('flushes the last edit on demand', async () => {
    const write = vi.fn()
    const writer = createDebouncedWriter(write)
    writer.schedule()
    writer.flush()
    expect(write).toHaveBeenCalledOnce()
    await wait(80)
    expect(write).toHaveBeenCalledOnce()
  })

  it('writes straight away when the delay is zero, as in tests', () => {
    setWriteDelay(0)
    const write = vi.fn()
    const writer = createDebouncedWriter(write)
    writer.schedule()
    expect(write).toHaveBeenCalledOnce()
  })

  it('flushes everything when the page is put away', () => {
    const write = vi.fn()
    createDebouncedWriter(write).schedule()
    window.dispatchEvent(new Event('pagehide'))
    expect(write).toHaveBeenCalledOnce()
  })

  it('flushes when the tab becomes hidden', () => {
    const write = vi.fn()
    createDebouncedWriter(write).schedule()
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    document.dispatchEvent(new Event('visibilitychange'))
    expect(write).toHaveBeenCalledOnce()
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })
  })

  it('stops listening after dispose', () => {
    const write = vi.fn()
    const writer = createDebouncedWriter(write)
    writer.schedule()
    writer.dispose()
    expect(write).toHaveBeenCalledOnce()
    window.dispatchEvent(new Event('pagehide'))
    expect(write).toHaveBeenCalledOnce()
  })

  it('a direct flush is harmless when nothing is pending', () => {
    const write = vi.fn()
    const writer = createDebouncedWriter(write)
    writer.flush()
    flushAllWriters()
    expect(write).not.toHaveBeenCalled()
  })
})
