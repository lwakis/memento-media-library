import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BookShelf, Cover, FirstRun, Stars, shelfDecorFor } from '../components/shelf'
import type { Item, Kind, Shelf } from '../types'

const item = (id: string, kind: Kind = 'Book', extra: Partial<Item> = {}): Item => ({
  id,
  title: `Title ${id}`,
  kind,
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
  ...extra,
})

const shelf = (id: string, name = id): Shelf => ({ id, name, subtitle: '', ids: [], tone: 'walnut' })

describe('Cover', () => {
  it('shows the object cover with a readable alt', () => {
    render(<Cover item={item('dune')} />)
    expect(screen.getByAltText('Title dune — cover')).toHaveAttribute('src', 'https://example.com/dune.jpg')
  })

  it('falls back to the house cover when the link breaks', () => {
    render(<Cover item={item('dune')} />)
    fireEvent.error(screen.getByAltText('Title dune — cover'))
    expect(screen.getByAltText('Title dune — cover').getAttribute('src')).toMatch(/^data:image\/svg\+xml,/)
  })

  it('keeps an extra class for layout', () => {
    render(<Cover item={item('dune')} className="poster-art" />)
    expect(screen.getByAltText('Title dune — cover')).toHaveClass('cover-image', 'poster-art')
  })
})

describe('Stars', () => {
  it('fills as many stars as the rating', () => {
    const { container } = render(<Stars value={3} />)
    const stars = container.querySelectorAll('svg')
    expect(stars).toHaveLength(5)
    expect([...stars].filter((s) => s.getAttribute('fill') === 'currentColor')).toHaveLength(3)
  })

  it('leaves every star hollow at zero', () => {
    const { container } = render(<Stars value={0} />)
    expect([...container.querySelectorAll('svg')].every((s) => s.getAttribute('fill') === 'none')).toBe(true)
  })
})

describe('FirstRun', () => {
  it('offers both ways to start', async () => {
    const user = userEvent.setup()
    const onAdd = vi.fn()
    const onRestore = vi.fn()
    render(<FirstRun onAdd={onAdd} onRestore={onRestore} />)

    expect(screen.getByText(/A room for the things/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Add your first object/ }))
    await user.click(screen.getByRole('button', { name: /Restore sample/ }))
    expect(onAdd).toHaveBeenCalledOnce()
    expect(onRestore).toHaveBeenCalledOnce()
  })
})

describe('shelfDecorFor', () => {
  it('gives each starter room its own object', () => {
    expect(shelfDecorFor(shelf('bookshelf'))).toBe('plant')
    expect(shelfDecorFor(shelf('manga-shelf'))).toBe('frame')
    expect(shelfDecorFor(shelf('cinema'))).toBe('frame')
    expect(shelfDecorFor(shelf('games'))).toBe('candle')
    expect(shelfDecorFor(shelf('music'))).toBe('stack')
  })

  it('is stable for a shelf you made yourself', () => {
    const made = shelf('shelf-1712345678901')
    expect(shelfDecorFor(made)).toBe(shelfDecorFor(made))
    expect(['plant', 'frame', 'candle', 'stack']).toContain(shelfDecorFor(made))
  })
})

describe('BookShelf', () => {
  it('shows one clickable book per object', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(<BookShelf items={[item('a'), item('b')]} onOpen={onOpen} />)

    const books = screen.getAllByRole('button', { name: /Title [ab]/ })
    expect(books).toHaveLength(2)
    await user.click(books[1])
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }))
  })

  it('says a quiet word when the shelf is empty', () => {
    render(<BookShelf items={[]} onOpen={() => {}} />)
    expect(screen.getByText('A quiet shelf, waiting for its first story.')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('offers to fill an empty shelf when it can', async () => {
    const user = userEvent.setup()
    const onFill = vi.fn()
    render(<BookShelf items={[]} onOpen={() => {}} onFill={onFill} />)
    await user.click(screen.getByRole('button', { name: /Choose from your archive/ }))
    expect(onFill).toHaveBeenCalledOnce()
  })

  it('lights up the object you came to find', () => {
    render(<BookShelf items={[item('a'), item('b')]} onOpen={() => {}} highlight="b" />)
    expect(screen.getByRole('button', { name: /Title b/ })).toHaveClass('is-found')
    expect(screen.getByRole('button', { name: /Title a/ })).not.toHaveClass('is-found')
  })

  it('picks decor from the first object when no variant is given', () => {
    const { container, rerender } = render(<BookShelf items={[item('a', 'Movie')]} onOpen={() => {}} />)
    expect(container.querySelector('.decor-frame')).toBeInTheDocument()

    rerender(<BookShelf items={[item('a', 'Game')]} onOpen={() => {}} />)
    expect(container.querySelector('.decor-candle')).toBeInTheDocument()

    rerender(<BookShelf items={[item('a', 'Music Album')]} onOpen={() => {}} />)
    expect(container.querySelector('.decor-stack')).toBeInTheDocument()

    rerender(<BookShelf items={[item('a', 'Book')]} onOpen={() => {}} />)
    expect(container.querySelector('.decor-plant')).toBeInTheDocument()
  })

  it('honours the variant the shelf was given', () => {
    const { container } = render(<BookShelf items={[item('a', 'Book')]} onOpen={() => {}} decorVariant="candle" />)
    expect(container.querySelector('.decor-candle')).toBeInTheDocument()
    expect(container.querySelector('.decor-plant')).not.toBeInTheDocument()
  })

  it('adds a second object on a full shelf but not a compact one', () => {
    const { container, rerender } = render(<BookShelf items={[item('a'), item('b')]} onOpen={() => {}} />)
    expect(container.querySelector('.decor-trailing')).toBeInTheDocument()

    rerender(<BookShelf items={[item('a'), item('b')]} onOpen={() => {}} compact />)
    expect(container.querySelector('.decor-trailing')).not.toBeInTheDocument()
  })

  it('keeps room for the next find', () => {
    const { container } = render(<BookShelf items={[item('a')]} onOpen={() => {}} />)
    expect(container.querySelector('.reserved-slot')).toBeInTheDocument()
  })

  it('marks a five-star object on its spine', () => {
    render(<BookShelf items={[item('a', 'Book', { rating: 5 })]} onOpen={() => {}} />)
    expect(document.querySelector('.spine-star')).toBeInTheDocument()
  })

  it('reorders when one book is dropped on another', () => {
    const onReorder = vi.fn()
    const { container } = render(<BookShelf items={[item('a'), item('b'), item('c')]} onOpen={() => {}} onReorder={onReorder} />)
    const books = within(container).getAllByRole('button')

    const data = new Map<string, string>()
    const dataTransfer = {
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? '',
    }
    fireEvent.dragStart(books[2], { dataTransfer })
    fireEvent.dragOver(books[0], { dataTransfer })
    fireEvent.drop(books[0], { dataTransfer })

    expect(onReorder).toHaveBeenCalledWith(['c', 'a', 'b'])
  })

  it('ignores a drop on itself', () => {
    const onReorder = vi.fn()
    const { container } = render(<BookShelf items={[item('a'), item('b')]} onOpen={() => {}} onReorder={onReorder} />)
    const books = within(container).getAllByRole('button')
    const dataTransfer = { setData: vi.fn(), getData: () => 'a' }
    fireEvent.dragStart(books[0], { dataTransfer })
    fireEvent.drop(books[0], { dataTransfer })
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('ignores a book that is not on the shelf', () => {
    const onReorder = vi.fn()
    const { container } = render(<BookShelf items={[item('a'), item('b')]} onOpen={() => {}} onReorder={onReorder} />)
    const books = within(container).getAllByRole('button')
    const dataTransfer = { setData: vi.fn(), getData: () => 'ghost' }
    fireEvent.dragStart(books[0], { dataTransfer })
    fireEvent.drop(books[1], { dataTransfer })
    expect(onReorder).not.toHaveBeenCalled()
  })

  it('is not draggable without a reorder handler', () => {
    const { container } = render(<BookShelf items={[item('a')]} onOpen={() => {}} />)
    const book = within(container).getByRole('button', { name: /Title a/ })
    expect(book).toHaveAttribute('draggable', 'false')
    expect(book).toHaveAttribute('title', 'Title a')
  })

  it('explains dragging in the tooltip when it can be rearranged', () => {
    const { container } = render(<BookShelf items={[item('a')]} onOpen={() => {}} onReorder={() => {}} />)
    expect(within(container).getByRole('button', { name: /Title a/ })).toHaveAttribute('title', 'Title a — drag to rearrange')
  })
})
