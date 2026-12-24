import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EXIT_MS, usePresence } from '../lib/usePresence'
import { FocusPill } from '../components/FocusPill'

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

describe('FocusPill', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('counts down a session on its own', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'))
    const until = Date.now() + 125_000
    render(<FocusPill phase="work" until={until} sessions={2} onStop={() => {}} />)
    expect(screen.getByText(/Focusing · 02:05/)).toBeInTheDocument()
    expect(screen.getByText('2 sessions today')).toBeInTheDocument()

    act(() => { vi.advanceTimersByTime(65_000) })
    expect(screen.getByText(/Focusing · 01:00/)).toBeInTheDocument()
  })

  it('says when it is a break, and stops counting at zero', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T10:00:00Z'))
    const until = Date.now() + 2_000
    render(<FocusPill phase="rest" until={until} sessions={1} onStop={() => {}} />)
    expect(screen.getByText(/A short break · 00:02/)).toBeInTheDocument()

    act(() => { vi.advanceTimersByTime(5_000) })
    expect(screen.getByText(/A short break · 00:00/)).toBeInTheDocument()
  })

  it('passes the stop click up and cleans its interval up', () => {
    vi.useFakeTimers()
    const onStop = vi.fn()
    const { unmount } = render(<FocusPill phase="work" until={Date.now() + 60_000} sessions={0} onStop={onStop} />)
    expect(vi.getTimerCount()).toBe(1)

    act(() => { screen.getByRole('button', { name: 'Stop' }).click() })
    expect(onStop).toHaveBeenCalledOnce()

    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
