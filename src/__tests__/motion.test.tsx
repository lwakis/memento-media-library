import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useReducedMotion } from '../lib/motion'

const originalMatchMedia = window.matchMedia

afterEach(() => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: originalMatchMedia })
  vi.restoreAllMocks()
})

describe('useReducedMotion', () => {
  it('follows the system setting and removes its listener', () => {
    const listeners = new Set<() => void>()
    const query = {
      matches: false,
      addEventListener: vi.fn((_type: string, fn: () => void) => listeners.add(fn)),
      removeEventListener: vi.fn((_type: string, fn: () => void) => listeners.delete(fn)),
    }
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: vi.fn(() => query) })

    const { result, unmount } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)

    act(() => {
      query.matches = true
      listeners.forEach((fn) => fn())
    })
    expect(result.current).toBe(true)

    unmount()
    expect(query.removeEventListener).toHaveBeenCalled()
  })

  it('supports the legacy addListener/removeListener pair', () => {
    const listeners = new Set<() => void>()
    const query = {
      matches: true,
      addListener: vi.fn((fn: () => void) => listeners.add(fn)),
      removeListener: vi.fn((fn: () => void) => listeners.delete(fn)),
    }
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: vi.fn(() => query) })

    const { result, unmount } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(true)

    act(() => {
      query.matches = false
      listeners.forEach((fn) => fn())
    })
    expect(result.current).toBe(false)

    unmount()
    expect(query.removeListener).toHaveBeenCalled()
  })

  it('falls back quietly when matchMedia throws', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn(() => { throw new Error('blocked') }),
    })
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)
  })

  it('does nothing when the browser has no matchMedia', () => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: undefined })
    const { result } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(false)
  })

  it('works when the media query has no listener methods', () => {
    const query = { matches: true }
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: vi.fn(() => query) })
    const { result, unmount } = renderHook(() => useReducedMotion())
    expect(result.current).toBe(true)
    unmount()
  })
})
