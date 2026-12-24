import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { GoalCard } from '../components/GoalCard'
import { Readings } from '../components/Readings'
import { DetailFacts } from '../components/DetailFacts'
import { AboutPage } from '../components/AboutPage'
import { normalizeItem } from '../lib/dates'
import { saveLang } from '../lib/i18n'
import type { Item } from '../types'

const item = (patch: Partial<Item> = {}): Item => normalizeItem({
  id: 'x', title: 'A book', kind: 'Book', creator: 'Someone', year: '2024', cover: '', spine: '#000',
  status: 'Completed', rating: 4, detail: '', genre: 'Fiction', date: 'Jan 1', color: '#000', ...patch,
})

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  saveLang('en')
})

describe('a goal with more than one measure', () => {
  it('shows page and series goals and saves all of them', () => {
    const save = vi.fn()
    const books = [item({ id: 'm', kind: 'Manga', finished: '2026-01-01', pages: '100 / 200' })]
    render(<GoalCard items={books} goal={{ year: 2026, books: 2, pages: 400, minutes: 600, series: 2 }} onSave={save} focusedMinutes={300}/>)
    expect(screen.getByRole('progressbar', { name: 'Page goal' })).toHaveAttribute('aria-valuenow', '200')
    expect(screen.getByRole('progressbar', { name: 'Minutes goal' })).toHaveAttribute('aria-valuenow', '300')
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThanOrEqual(4)
    fireEvent.click(screen.getByRole('button', { name: 'Change goal' }))
    fireEvent.change(screen.getByLabelText('Books this year'), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText('Pages goal'), { target: { value: '500' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Minutes goal' }), { target: { value: '700' } })
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Series goal' }), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Book' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ year: 2026, books: 10, pages: 500, minutes: 700, series: 3, kinds: ['Manga', 'Comic'] }))
  })

  it('saves the books target on Enter', () => {
    const save = vi.fn()
    render(<GoalCard items={[]} goal={{ year: 2026, books: 4 }} onSave={save}/>)
    fireEvent.click(screen.getByRole('button', { name: 'Change goal' }))
    const input = screen.getByLabelText('Books this year')
    fireEvent.change(input, { target: { value: '5' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ books: 5 }))
  })

  it('translates the goal card when the interface is Russian', () => {
    saveLang('ru')
    render(<GoalCard items={[]} goal={{ year: 2026, books: 4 }} onSave={vi.fn()}/>)
    expect(screen.getByText(/ЦЕЛЬ ЧТЕНИЯ/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Изменить цель' })).toBeInTheDocument()
  })
})

describe('a journal written where the reading happened', () => {
  it('adds a page-numbered thought to the current pass', () => {
    const onChange = vi.fn()
    const notify = vi.fn()
    const current = { id: 'r', started: '2026-01-01' }
    render(<Readings item={item({ reads: [current], status: 'Reading' })} onChange={onChange} notify={notify}/>)
    fireEvent.change(screen.getByLabelText('At page'), { target: { value: '112' } })
    const thought = screen.getByLabelText('A thought at this page')
    fireEvent.change(thought, { target: { value: 'the city wakes up here' } })
    fireEvent.keyDown(thought, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(1)
    const next = onChange.mock.calls[0][0] as Item
    expect(next.reads?.[0].journal?.[0]).toMatchObject({ page: 112, text: 'the city wakes up here' })
    expect(notify).toHaveBeenCalledWith('Journal entry added')
  })

  it('shows entries already kept and ignores empty ones', () => {
    const onChange = vi.fn()
    render(<Readings item={item({ reads: [{ id: 'r', journal: [{ at: '2026-01-02', page: 40, text: 'a line' }] }] })} onChange={onChange} notify={vi.fn()}/>)
    expect(screen.getByText('a line')).toBeInTheDocument()
    expect(screen.getByText(/40/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('the quiet facts on an object', () => {
  it('shows extra genres and collector fields', () => {
    render(<DetailFacts item={item({ genres: ['Sci-fi', 'Thriller'], customFields: [{ label: 'Condition', value: 'Near mint' }] })} shelf="Top shelf"/>)
    expect(screen.getByText('Sci-fi · Thriller')).toBeInTheDocument()
    expect(screen.getByText('CONDITION')).toBeInTheDocument()
    expect(screen.getByText('Near mint')).toBeInTheDocument()
  })
})

describe('the honest answer behind the question mark', () => {
  it('explains what the archive is and opens the shortcuts', () => {
    const shortcuts = vi.fn()
    render(<AboutPage onShortcuts={shortcuts} count={12} version="1.1"/>)
    expect(screen.getByText(/12 objects/)).toBeInTheDocument()
    expect(screen.getByText(/Memento 1.1/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }))
    expect(shortcuts).toHaveBeenCalled()
  })
})
