import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useFocusTrap } from '../lib/useFocusTrap'
import { useIncremental } from '../lib/useIncremental'
import { useMedia } from '../lib/useMedia'
import { useCardWindow } from '../hooks/useCardWindow'
import { MockIntersectionObserver } from '../test/intersection'

function Dialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref, open)
  if (!open) return null
  return (
    <div ref={ref} role="dialog" aria-label="Test dialog">
      <button onClick={onClose}>First</button>
      <input aria-label="Middle" />
      <button onClick={onClose}>Last</button>
    </div>
  )
}

describe('useFocusTrap', () => {
  it('moves focus to the first control when a dialog opens', () => {
    const { rerender } = render(<Dialog open={false} onClose={() => {}} />)
    rerender(<Dialog open onClose={() => {}} />)
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus()
  })

  it('can open straight into a named field', () => {
    function Search() {
      const ref = useRef<HTMLDivElement>(null)
      const input = useRef<HTMLInputElement>(null)
      useFocusTrap(ref, true, input)
      return (
        <div ref={ref} role="dialog" aria-label="Search dialog">
          <button>Close</button>
          <input ref={input} aria-label="Query" />
        </div>
      )
    }
    render(<Search />)
    expect(screen.getByLabelText('Query')).toHaveFocus()
  })

  it('wraps Tab from the last control back to the first', async () => {
    const user = userEvent.setup()
    render(<Dialog open onClose={() => {}} />)
    screen.getByRole('button', { name: 'Last' }).focus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus()
  })

  it('wraps Shift+Tab from the first control to the last', async () => {
    const user = userEvent.setup()
    render(<Dialog open onClose={() => {}} />)
    screen.getByRole('button', { name: 'First' }).focus()
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus()
  })

  it('pulls focus back in when it has escaped the dialog', () => {
    render(
      <>
        <button>Outside</button>
        <Dialog open onClose={() => {}} />
      </>,
    )
    screen.getByRole('button', { name: 'Outside' }).focus()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab' })
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus()
  })

  it('gives focus back to whatever opened it', async () => {
    const user = userEvent.setup()
    function Page() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <Dialog open={open} onClose={() => setOpen(false)} />
        </>
      )
    }
    render(<Page />)
    const opener = screen.getByRole('button', { name: 'Open' })
    await user.click(opener)
    await user.click(screen.getByRole('button', { name: 'Last' }))
    expect(opener).toHaveFocus()
  })

  it('does nothing while the dialog is closed', () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    render(<Dialog open={false} onClose={() => {}} />)
    expect(focus).not.toHaveBeenCalled()
  })

  it('does nothing when the dialog has no node yet', () => {
    function NoNode() {
      const ref = useRef<HTMLDivElement>(null)
      useFocusTrap(ref, true)
      return null
    }
    expect(() => render(<NoNode />)).not.toThrow()
  })

  it('holds Tab when there is nothing to focus', () => {
    function Empty() {
      const ref = useRef<HTMLDivElement>(null)
      useFocusTrap(ref, true)
      return <div ref={ref} tabIndex={-1} aria-label="empty" />
    }
    render(<Empty />)
    const node = screen.getByLabelText('empty')
    fireEvent.keyDown(node, { key: 'Tab' })
    expect(node).toHaveFocus()
  })

  it('falls back to the first control when the named field is outside the dialog', () => {
    function Outside() {
      const ref = useRef<HTMLDivElement>(null)
      const outside = useRef<HTMLInputElement>(null)
      useFocusTrap(ref, true, outside)
      return (
        <>
          <input ref={outside} aria-label="Outside field" />
          <div ref={ref} role="dialog" aria-label="Test dialog"><button>Inside</button></div>
        </>
      )
    }
    render(<Outside />)
    expect(screen.getByRole('button', { name: 'Inside' })).toHaveFocus()
  })

  it('wraps Shift+Tab from outside the dialog to the last control', () => {
    render(
      <>
        <button>Outside</button>
        <Dialog open onClose={() => {}} />
      </>,
    )
    screen.getByRole('button', { name: 'Outside' }).focus()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus()
  })

  it('keeps the focused control in the tab order even when it reports no size', () => {
    render(<Dialog open onClose={() => {}} />)
    const first = screen.getByRole('button', { name: 'First' })
    Object.defineProperty(first, 'offsetWidth', { configurable: true, value: 0 })
    Object.defineProperty(first, 'offsetHeight', { configurable: true, value: 0 })
    first.focus()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Tab', shiftKey: true })
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus()
  })
})

function List({ total, resetKey, step }: { total: number; resetKey: string; step?: number }) {
  const { shown, sentinel } = useIncremental(total, resetKey, step)
  return (
    <div>
      <span data-testid="count">{shown}</span>
      <div ref={sentinel} data-testid="sentinel" />
    </div>
  )
}

const count = () => Number(screen.getByTestId('count').textContent)

describe('useIncremental', () => {
  it('starts with one screenful and hands back a sentinel', () => {
    render(<List total={163} resetKey="library" />)
    expect(count()).toBe(36)
    expect(screen.getByTestId('sentinel')).toBeInTheDocument()
  })

  it('adds another screenful when the sentinel scrolls into view', () => {
    render(<List total={163} resetKey="library" />)
    act(() => MockIntersectionObserver.latest().enter())
    expect(count()).toBe(72)
  })

  it('ignores an intersection that is not visible', () => {
    render(<List total={163} resetKey="library" />)
    const observer = MockIntersectionObserver.latest()
    act(() => observer.callback([{ isIntersecting: false } as IntersectionObserverEntry], observer as unknown as IntersectionObserver))
    expect(count()).toBe(36)
  })

  it('never shows more than there is', () => {
    render(<List total={40} resetKey="library" />)
    act(() => MockIntersectionObserver.latest().enter())
    expect(count()).toBe(40)
  })

  it('starts over when the filter changes', () => {
    const { rerender } = render(<List total={163} resetKey="all" />)
    act(() => MockIntersectionObserver.latest().enter())
    expect(count()).toBe(72)
    rerender(<List total={163} resetKey="manga" />)
    expect(count()).toBe(36)
  })

  it('takes a custom step', () => {
    render(<List total={100} resetKey="x" step={10} />)
    expect(count()).toBe(10)
    act(() => MockIntersectionObserver.latest().enter())
    expect(count()).toBe(20)
  })

  it('shows everything when the browser has no IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<List total={163} resetKey="library" />)
    expect(count()).toBe(163)
    vi.unstubAllGlobals()
  })

  it('does nothing when there is no sentinel node', () => {
    function NoSentinel() {
      const { shown } = useIncremental(100, 'x')
      return <span data-testid="count">{shown}</span>
    }
    render(<NoSentinel />)
    expect(count()).toBe(36)
  })
})

describe('useMedia', () => {
  const original = window.matchMedia
  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: original })
    vi.restoreAllMocks()
  })

  it('reads a breakpoint and follows changes', () => {
    const listeners = new Set<() => void>()
    const query = {
      matches: true,
      addEventListener: vi.fn((_type: string, fn: () => void) => listeners.add(fn)),
      removeEventListener: vi.fn((_type: string, fn: () => void) => listeners.delete(fn)),
    }
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: vi.fn(() => query) })
    const { result, unmount } = renderHook(() => useMedia('(max-width: 760px)'))
    expect(result.current).toBe(true)
    act(() => {
      query.matches = false
      listeners.forEach((fn) => fn())
    })
    expect(result.current).toBe(false)
    unmount()
    expect(query.removeEventListener).toHaveBeenCalled()
  })

  it('falls back to false when matchMedia throws', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn(() => { throw new Error('blocked') }),
    })
    const { result } = renderHook(() => useMedia('(max-width: 760px)'))
    expect(result.current).toBe(false)
  })

  it('tolerates a media query without listener methods', () => {
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: vi.fn(() => ({ matches: true })) })
    const { result, unmount } = renderHook(() => useMedia('(max-width: 760px)'))
    expect(result.current).toBe(true)
    unmount()
  })
})

function Window({ total, resetKey, overscan }: { total: number; resetKey: string; overscan?: number }) {
  const { start, end, top, bottom, gridRef } = useCardWindow(total, resetKey, overscan)
  return (
    <div ref={gridRef} className="library-grid" data-testid="grid">
      <span data-testid="window">{start}:{end}:{Math.round(top)}:{Math.round(bottom)}</span>
      {Array.from({ length: end - start }, (_, i) => <div className="media-card" key={start + i}>{start + i}</div>)}
    </div>
  )
}

const windowText = () => screen.getByTestId('window').textContent

describe('useCardWindow', () => {
  it('mounts only the first screenful of a very long grid', () => {
    render(<Window total={5000} resetKey="library" />)
    const [start, end, , bottom] = windowText()!.split(':').map(Number)
    expect(start).toBe(0)
    expect(end).toBeGreaterThan(0)
    expect(end).toBeLessThan(200)
    expect(bottom).toBeGreaterThan(0)
    expect(document.querySelectorAll('.media-card').length).toBe(end - start)
  })

  it('moves the window down when the grid scrolls out of view', async () => {
    render(<Window total={5000} resetKey="library" />)
    const before = windowText()
    const grid = screen.getByTestId('grid')
    vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({ top: -4000, bottom: -3000, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) })
    act(() => { window.dispatchEvent(new Event('scroll')) })
    await waitFor(() => expect(windowText()).not.toBe(before))
    expect(Number(windowText()!.split(':')[0])).toBeGreaterThan(0)
  })

  it('coalesces scroll events into one measurement per frame', async () => {
    render(<Window total={5000} resetKey="library" />)
    const grid = screen.getByTestId('grid')
    const rect = vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({ top: -4000, bottom: -3000, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) })
    act(() => {
      window.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('scroll'))
    })
    await waitFor(() => expect(Number(windowText()!.split(':')[0])).toBeGreaterThan(0))
    expect(rect).toHaveBeenCalledTimes(1)
  })

  it('re-reads the grid layout after a resize', async () => {
    render(<Window total={5000} resetKey="library" />)
    const style = vi.spyOn(window, 'getComputedStyle')
    act(() => { window.dispatchEvent(new Event('resize')) })
    await waitFor(() => expect(style).toHaveBeenCalled())
  })

  it('cancels a pending measurement when it unmounts', () => {
    const { unmount } = render(<Window total={5000} resetKey="library" />)
    act(() => { window.dispatchEvent(new Event('scroll')) })
    unmount()
  })

  it('re-measures when the filter changes', async () => {
    const { rerender } = render(<Window total={5000} resetKey="all" />)
    const grid = screen.getByTestId('grid')
    const rect = vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({ top: -4000, bottom: -3000, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) })
    act(() => { window.dispatchEvent(new Event('scroll')) })
    await waitFor(() => expect(Number(windowText()!.split(':')[0])).toBeGreaterThan(0))
    /* a new filter re-measures from the grid's current position */
    rect.mockReturnValue({ top: 0, bottom: 1000, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) })
    rerender(<Window total={5000} resetKey="manga" />)
    expect(Number(windowText()!.split(':')[0])).toBe(0)
  })

  it('takes an overscan in rows', async () => {
    const { rerender } = render(<Window total={5000} resetKey="short" overscan={0} />)
    const grid = screen.getByTestId('grid')
    vi.spyOn(grid, 'getBoundingClientRect').mockReturnValue({ top: -3000, bottom: -2000, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) })
    act(() => { window.dispatchEvent(new Event('scroll')) })
    await waitFor(() => expect(Number(windowText()!.split(':')[0])).toBeGreaterThan(0))
    const tight = Number(windowText()!.split(':')[0])
    rerender(<Window total={5000} resetKey="short" overscan={4} />)
    const loose = Number(windowText()!.split(':')[0])
    expect(loose).toBeLessThan(tight)
  })
})
