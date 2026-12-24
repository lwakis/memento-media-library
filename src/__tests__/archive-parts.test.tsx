import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Item } from '../types'
import { Timeline } from '../components/Timeline'
import { NotesBoard } from '../components/NotesBoard'
import { Progress } from '../components/Progress'
import { DetailFacts } from '../components/DetailFacts'

const item = (id: string, patch: Partial<Item> = {}): Item => ({
  id,
  title: id,
  kind: 'Book',
  creator: 'Someone',
  year: '2020',
  cover: '',
  spine: '#999',
  status: 'Reading',
  rating: 0,
  detail: '',
  genre: 'Fiction',
  date: 'Nov 28',
  color: '#999',
  ...patch,
})

describe('the timeline without anything to remember', () => {
  it('says so instead of drawing an empty year', () => {
    render(<Timeline items={[item('quiet')]} onOpen={() => {}} />)
    expect(screen.getByRole('heading', { name: /The shape of your/ })).toBeInTheDocument()
    expect(screen.getByText('No dates yet.')).toBeInTheDocument()
  })

  it('marks a second pass as such', () => {
    const twice = item('again', {
      reads: [
        { id: 'a', started: '2026-01-02', finished: '2026-01-09' },
        { id: 'b', started: '2026-03-02', finished: '2026-03-09' },
      ],
    })
    render(<Timeline items={[twice]} onOpen={() => {}} />)
    expect(screen.getByText('Finished reading · reading 2')).toBeInTheDocument()
    expect(screen.getByText('Started reading · reading 2')).toBeInTheDocument()
    expect(screen.getByText('2026')).toBeInTheDocument()
  })

  it('opens the object behind a date', async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()
    render(<Timeline items={[item('one', { reads: [{ id: 'a', started: '2026-02-01', finished: '2026-02-10' }] })]} onOpen={onOpen} />)
    await user.click(document.querySelector('.timeline-row') as HTMLElement)
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'one' }))
  })
})

describe('the notes page with nothing in it', () => {
  it('invites the first line', () => {
    render(<NotesBoard items={[item('empty')]} onOpen={() => {}} />)
    expect(screen.getByText('No notes yet.')).toBeInTheDocument()
  })

  it('admits a search that finds nothing and widens again', async () => {
    const user = userEvent.setup()
    const noted = item('noted', { notes: [{ id: 'n1', text: 'A line worth keeping.', added: '2026-11-02', quote: true, at: 'p. 4' }] })
    render(<NotesBoard items={[noted]} onOpen={() => {}} />)

    expect(document.querySelectorAll('.note-row')).toHaveLength(1)
    await user.type(screen.getByRole('textbox', { name: 'Search your notes' }), 'zzzz')
    expect(screen.getByText('Nothing matches that.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Games' }))
    expect(screen.getByText('Nothing matches that.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Everything' }))
    await user.clear(screen.getByRole('textbox', { name: 'Search your notes' }))
    expect(document.querySelectorAll('.note-row')).toHaveLength(1)
    expect(document.querySelector('.note-row-meta')?.textContent).toContain('p. 4Quote')
  })

  it('keeps reference buttons out of a nested row button', () => {
    const noted = item('noted', { notes: [{ id: 'n1', text: 'See [[Dune]]', added: '2026-11-02' }] })
    render(<NotesBoard items={[noted, item('dune', { title: 'Dune' })]} onOpen={() => {}} />)
    expect(document.querySelector('button.note-row')).toBeNull()
    expect(document.querySelector('.note-row button.rich-ref')).toBeTruthy()
  })

  it('opens the object a note came from', async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()
    const noted = item('noted', { notes: [{ id: 'n1', text: 'Kept.', added: '2026-11-02' }] })
    render(<NotesBoard items={[noted]} onOpen={onOpen} />)
    await user.click(document.querySelector('.note-row') as HTMLElement)
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'noted' }))
    await user.click(screen.getByRole('button', { name: 'Open noted' }))
    expect(onOpen).toHaveBeenCalledTimes(2)
  })
})

describe('the progress block without a page count', () => {
  it('keeps the slider alone when there is nothing to count', () => {
    const onChange = vi.fn()
    render(<Progress item={item('film', { kind: 'Movie', progress: 40 })} onChange={onChange} />)

    expect(screen.queryByLabelText('Page you are on')).not.toBeInTheDocument()
    fireEvent.change(screen.getByRole('slider'), { target: { value: '55' } })
    expect(onChange).toHaveBeenCalledWith({ progress: 55 })
    expect(screen.getByText('40%')).toBeInTheDocument()
  })

  it('says when a book is at the last page', () => {
    render(<Progress item={item('done', { pages: '300 / 300', progress: 100 })} onChange={() => {}} />)
    expect(screen.getByText('at the last page')).toBeInTheDocument()
    expect(screen.getByLabelText('Page you are on')).toHaveValue(300)
  })
})

describe('the facts at the foot of a card', () => {
  it('says plainly what it does not know', () => {
    render(<DetailFacts item={item('plain')} />)
    expect(screen.getByText('Not rated')).toBeInTheDocument()
    expect(screen.getByText('Not finished yet')).toBeInTheDocument()
    expect(screen.getByText('A standalone')).toBeInTheDocument()
    expect(screen.getByText('Not shelved yet')).toBeInTheDocument()
    expect(screen.queryByText('READING SPEED')).not.toBeInTheDocument()
    expect(screen.queryByText('PASSES')).not.toBeInTheDocument()
  })

  it('shows the run, the shelf and the number of passes when it has them', () => {
    const full = item('full', {
      series: 'Dune',
      volume: 2,
      pages: '100 / 200',
      reads: [
        { id: 'a', started: '2026-01-01', finished: '2026-01-11' },
        { id: 'b', started: '2026-02-01', finished: '2026-02-11' },
      ],
    })
    render(<DetailFacts item={full} shelf="The bookcase" />)
    const facts = document.querySelector('.detail-facts') as HTMLElement
    expect(within(facts).getByText('Dune · Vol. 2')).toBeInTheDocument()
    expect(within(facts).getByText('The bookcase')).toBeInTheDocument()
    expect(within(facts).getByText('2 times')).toBeInTheDocument()
    expect(within(facts).getByText(/pages a day/)).toBeInTheDocument()
  })

  it('names a series without a volume, and a single day of reading', () => {
    const short = item('short', {
      series: 'Standalone run',
      pages: '50 / 50',
      reads: [{ id: 'a', started: '2026-01-01', finished: '2026-01-01' }],
    })
    render(<DetailFacts item={short} />)
    expect(screen.getByText('Standalone run')).toBeInTheDocument()
    expect(screen.getByText(/1 day/)).toBeInTheDocument()
  })
})
