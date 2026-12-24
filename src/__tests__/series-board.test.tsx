import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SeriesBoard } from '../components/SeriesBoard'
import { initialItems } from '../data/collection'
import { seriesGroups, type SeriesGroup } from '../lib/series'

vi.mock('../lib/series', () => ({ seriesGroups: vi.fn() }))

const groups = vi.mocked(seriesGroups)
const group = (over: Partial<SeriesGroup> = {}): SeriesGroup => ({
  name: 'Berserk',
  key: 'berserk',
  volumes: initialItems.slice(0, 3),
  read: 1,
  missing: [],
  next: null,
  ...over,
})

describe('the series board', () => {
  beforeEach(() => groups.mockReset())

  it('stays out of the way when there is no run to show', () => {
    groups.mockReturnValue([])
    const { container } = render(<SeriesBoard items={initialItems} onOpen={vi.fn()} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('opens the first volume when every one has been read', async () => {
    const onOpen = vi.fn()
    groups.mockReturnValue([group({ read: 3 })])
    const user = userEvent.setup()
    render(<SeriesBoard items={initialItems} onOpen={onOpen} />)
    expect(screen.getByText(/All \d+ volumes on the shelf/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Berserk/ }))
    expect(onOpen).toHaveBeenCalledWith(initialItems[0])
  })

  it('opens the next unread volume and truncates a long list of gaps', async () => {
    const onOpen = vi.fn()
    groups.mockReturnValue([group({ next: initialItems[1], missing: [1, 2, 3, 4, 5] })])
    const user = userEvent.setup()
    render(<SeriesBoard items={initialItems} onOpen={onOpen} />)
    expect(screen.getByText('Missing vol. 1, vol. 2, vol. 3, vol. 4…')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Berserk/ }))
    expect(onOpen).toHaveBeenCalledWith(initialItems[1])
  })
})
