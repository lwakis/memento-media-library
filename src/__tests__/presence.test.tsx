import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EXIT_MS, usePresence } from '../lib/usePresence'

describe('usePresence', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the live value at once and never lags behind it', () => {
    const { result, rerender } = renderHook(({ value }) => usePresence(value), { initialProps: { value: 'a' as string | null } })
    expect(result.current).toEqual({ shown: 'a', leaving: false })

    rerender({ value: 'b' })
    expect(result.current).toEqual({ shown: 'b', leaving: false })
  })

  it('holds a closed value for one beat so it can fade out, then lets it go', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ value }) => usePresence(value, 200), { initialProps: { value: 'a' as string | null } })
    rerender({ value: null })

    expect(result.current).toEqual({ shown: 'a', leaving: true })

    act(() => { vi.advanceTimersByTime(150) })
    expect(result.current).toEqual({ shown: 'a', leaving: true })

    act(() => { vi.advanceTimersByTime(60) })
    expect(result.current).toEqual({ shown: null, leaving: false })
  })

  it('does nothing when it was never open', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => usePresence(null))
    act(() => { vi.advanceTimersByTime(EXIT_MS * 2) })
    expect(result.current).toEqual({ shown: null, leaving: false })
  })

  it('comes back mid-fade without being unmounted', () => {
    vi.useFakeTimers()
    const { result, rerender } = renderHook(({ value }) => usePresence(value, 200), { initialProps: { value: 'a' as string | null } })
    rerender({ value: null })
    expect(result.current.leaving).toBe(true)

    act(() => { vi.advanceTimersByTime(100) })
    rerender({ value: 'a' })
    expect(result.current).toEqual({ shown: 'a', leaving: false })

    act(() => { vi.advanceTimersByTime(300) })
    expect(result.current).toEqual({ shown: 'a', leaving: false })
  })
})
