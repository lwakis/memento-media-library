import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AppBoundary } from '../components/AppBoundary'
import { Confirm } from '../components/Confirm'
import { GoalCard } from '../components/GoalCard'
import { MobileNav } from '../components/MobileNav'
import { SearchPage } from '../components/SearchPage'
import { Shortcuts } from '../components/Shortcuts'
import { normalizeItem } from '../lib/dates'
import type { Item } from '../types'

const item = (patch: Partial<Item> = {}): Item => normalizeItem({
  id: 'x', title: 'A book', kind: 'Book', creator: 'Someone', year: '2001', cover: '', spine: '#000',
  status: 'Completed', rating: 4, detail: '', genre: 'Fiction', date: 'Jan 1', color: '#000', ...patch,
})

function Bomb(): JSX.Element {
  throw new Error('kaboom')
}

afterEach(() => vi.restoreAllMocks())

describe('the last line of defence', () => {
  it('keeps the archive visible and offers a reload when a child crashes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const reload = vi.fn()
    const original = Object.getOwnPropertyDescriptor(window, 'location')
    Object.defineProperty(window, 'location', { configurable: true, value: { reload } })
    render(<AppBoundary><Bomb/></AppBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong.')
    expect(warn).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Reload the archive/ }))
    expect(reload).toHaveBeenCalled()
    if (original) Object.defineProperty(window, 'location', original)
  })

  it('lets healthy children through', () => {
    render(<AppBoundary><p>fine</p></AppBoundary>)
    expect(screen.getByText('fine')).toBeInTheDocument()
  })
})

describe('one question before the point of no return', () => {
  it('cancels without acting, and confirms once', async () => {
    const yes = vi.fn()
    const cancel = vi.fn()
    const spec = { title: 'Clear it?', body: 'All gone.', confirmLabel: 'Clear', danger: true, onConfirm: yes }
    const { rerender } = render(<Confirm spec={null} onCancel={cancel}/>)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    rerender(<Confirm spec={spec} onCancel={() => { cancel(); rerender(<Confirm spec={null} onCancel={cancel}/>) }}/>)
    expect(screen.getByRole('alertdialog', { name: 'Clear it?' })).toHaveTextContent('All gone.')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(cancel).toHaveBeenCalled()
    rerender(<Confirm spec={spec} onCancel={() => { cancel(); rerender(<Confirm spec={null} onCancel={cancel}/>) }}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(yes).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  })

  it('uses the default cancel label and a normal button when not dangerous', () => {
    render(<Confirm spec={{ title: 'Tidy?', body: 'Sure.', confirmLabel: 'Tidy', onConfirm: vi.fn() }} onCancel={vi.fn()}/>)
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tidy' }).className).not.toContain('danger')
  })
})

describe('a year of reading, on Home', () => {
  it('shows progress and lets you change the goal', () => {
    const save = vi.fn()
    const goal = { year: 2026, books: 12 }
    const books = Array.from({ length: 3 }, (_, i) => item({ id: `b${i}`, reads: [{ id: `r${i}`, finished: '2026-02-01' }] }))
    render(<GoalCard items={books} goal={goal} onSave={save}/>)
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3')
    expect(screen.getByText(/9 to go in 2026/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Change goal' }))
    const input = screen.getByLabelText('Books this year')
    fireEvent.change(input, { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ year: 2026, books: 2 }))
  })

  it('clamps bad input, saves on Enter and celebrates a met goal', () => {
    const save = vi.fn()
    render(<GoalCard items={[item({ reads: [{ id: 'r', finished: '2026-01-01' }] })]} goal={{ year: 2026, books: 1 }} onSave={save}/>)
    expect(screen.getByText(/Met — 1 finished in 2026/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Change goal' }))
    const input = screen.getByLabelText('Books this year')
    fireEvent.change(input, { target: { value: '0' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(save).not.toHaveBeenCalled()
    /* invalid input closes the editor; open it again for the large value */
    fireEvent.click(screen.getByRole('button', { name: 'Change goal' }))
    fireEvent.change(screen.getByLabelText('Books this year'), { target: { value: '4000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ year: 2026, books: 999 }))
  })
})

describe('the phone bar', () => {
  it('marks the current tab and opens the rest in a sheet', () => {
    const go = vi.fn()
    render(<MobileNav page="Library" onGo={go}/>)
    expect(screen.getByRole('button', { name: /Library/ })).toHaveAttribute('aria-current', 'page')
    fireEvent.click(screen.getByRole('button', { name: 'Shelves' }))
    expect(go).toHaveBeenCalledWith('My Shelves')
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    expect(screen.getByRole('dialog', { name: 'More screens' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Timeline' }))
    expect(go).toHaveBeenCalledWith('Timeline')
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    fireEvent.click(screen.getByRole('button', { name: 'Notes' }))
    expect(go).toHaveBeenCalledWith('Notes')
  })

  it('closes the sheet without navigating', () => {
    render(<MobileNav page="The Room" onGo={vi.fn()}/>)
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'More screens' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'More' }))
    fireEvent.click(document.querySelector('.mobile-more-backdrop') as HTMLElement)
    expect(screen.queryByRole('dialog', { name: 'More screens' })).not.toBeInTheDocument()
  })
})

describe('one search screen', () => {
  it('invites a query, then lists objects and the lines you kept', () => {
    const open = vi.fn()
    const clear = vi.fn()
    const library = [item({ notes: [{ id: 'n', text: 'a remembered dune line', added: '2026-01-01' }] })]
    const { rerender } = render(<SearchPage items={library} query="" onOpen={open} renderCard={(entry) => <b key={entry.id}>{entry.title}</b>} onClear={clear}/>)
    expect(screen.getByText(/Start typing at the top/)).toBeInTheDocument()
    rerender(<SearchPage items={library} query="dune" onOpen={open} renderCard={(entry) => <b key={entry.id}>{entry.title}</b>} onClear={clear}/>)
    expect(screen.getByRole('heading', { name: /Results for/ })).toBeInTheDocument()
    expect(screen.getByText('a remembered dune line')).toBeInTheDocument()
    fireEvent.click(document.querySelector('.note-row') as HTMLElement)
    expect(open).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /Open/ }))
    expect(open).toHaveBeenCalledTimes(2)
  })

  it('renders kept lines with their formatting and a small cover', () => {
    const open = vi.fn()
    const library = [item({ title: 'Dune', notes: [{ id: 'n', text: 'A **desert** planet, see [[Dune]]', added: '2026-01-01' }] })]
    render(<SearchPage items={library} query="dune" onOpen={open} renderCard={(entry) => <b key={entry.id}>{entry.title}</b>} onClear={vi.fn()}/>)
    expect(document.querySelector('.search-notes strong')?.textContent).toBe('desert')
    expect(document.querySelector('.search-notes .note-cover')).toBeTruthy()
    fireEvent.click(document.querySelector('.search-notes .rich-ref') as HTMLElement)
    expect(open).toHaveBeenCalled()
  })

  it('offers a way out when nothing matched', () => {
    const clear = vi.fn()
    render(<SearchPage items={[item()]} query="nothinglikeit" onOpen={vi.fn()} renderCard={(entry) => <b key={entry.id}>{entry.title}</b>} onClear={clear}/>)
    expect(screen.getByRole('heading', { name: /Nothing matched/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(clear).toHaveBeenCalled()
  })
})

describe('the shortcut sheet', () => {
  it('lists the keys and closes', async () => {
    const close = vi.fn()
    const { rerender } = render(<Shortcuts open={false} onClose={close}/>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    rerender(<Shortcuts open onClose={() => { close(); rerender(<Shortcuts open={false} onClose={close}/>) }}/>)
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toHaveTextContent('⌘K')
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.click(document.querySelector('.modal-backdrop') as HTMLElement)
    expect(close).toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
