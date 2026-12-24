import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { initialItems } from '../data/collection'
import { DEFAULT_ROOM, moodForHour } from '../room/config'
import { starterShelves } from '../data/shelves'

const roomBridge = vi.hoisted(() => ({
  move: null as null | ((side: -1 | 1, shift: [number, number]) => void),
  weather: null as string | null,
  sitting: null as boolean | null,
  window: null as null | (() => void),
  peeking: null as boolean | null,
  moveBook: null as null | ((id: string, bay: number) => void),
  moveItem: null as null | ((name: string, shift: [number, number]) => void),
  open: null as null | ((item: unknown) => void),
}))

/* no importOriginal here: pulling the real three.js into every file made the suite crawl */
vi.mock('../Room3D', () => ({
  default: (props: {
    items: unknown[]
    shelves: unknown[]
    weather?: string
    sitting?: boolean
    peeking?: boolean
    onWindow?: () => void
    onMoveBook?: (id: string, bay: number) => void
    onOpen?: (item: unknown) => void
    onMoveProp?: (side: -1 | 1, shift: [number, number]) => void
    onMoveItem?: (name: string, shift: [number, number]) => void
  }) => {
    roomBridge.move = props.onMoveProp ?? null
    roomBridge.weather = props.weather ?? null
    roomBridge.sitting = props.sitting ?? null
    roomBridge.window = props.onWindow ?? null
    roomBridge.peeking = props.peeking ?? null
    roomBridge.moveBook = props.onMoveBook ?? null
    roomBridge.moveItem = props.onMoveItem ?? null
    roomBridge.open = props.onOpen ?? null
    return <div data-testid="room3d" data-items={props.items.length} data-shelves={props.shelves.length} />
  },
}))


beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('memento-onboarding', 'done')
})

const setup = () => {
  const user = userEvent.setup()
  const view = render(<App />)
  return { user, ...view }
}

const toastText = () => document.querySelector('.toast-stack')?.textContent ?? document.querySelector('.toast')?.textContent ?? ''
const cards = () => Array.from(document.querySelectorAll('.media-card'))
const cardTitles = () => cards().map((card) => card.querySelector('strong')?.textContent ?? '')
const bookButtons = () => Array.from(document.querySelectorAll('.book-object'))
const stored = <T,>(key: string): T => JSON.parse(localStorage.getItem(key) ?? 'null') as T

/* the sidebar now has one Library; the old section names pick a kind inside it */
const LIBRARY_SECTION: Record<string, string> = {
  'Books & Manga': 'Books & Manga',
  'Movies & TV': 'Films & TV',
  Games: 'Games',
  Music: 'Music',
}

const go = async (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) => {
  const sidebar = document.querySelector('.sidebar') as HTMLElement
  if (typeof name === 'string' && LIBRARY_SECTION[name]) {
    await user.click(within(sidebar).getByRole('button', { name: 'Library' }))
    await user.click(screen.getByRole('button', { name: LIBRARY_SECTION[name] }))
    return
  }
  if (name === 'Favorites') {
    await user.click(within(sidebar).getByRole('button', { name: 'Library' }))
    await user.click(screen.getByRole('button', { name: /Rated 5★/ }))
    return
  }
  await user.click(within(sidebar).getByRole('button', { name }))
  if (name === 'Settings') await waitFor(() => expect(document.querySelector('.settings-card:not([aria-busy])')).toBeInTheDocument(), { timeout: 5000 })
}

describe('the shell', () => {
  it('opens in the room, with the shelves as chips', async () => {
    setup()
    expect(await screen.findByTestId('room3d', {}, { timeout: 5000 })).toHaveAttribute('data-items', String(initialItems.length))
    expect(screen.getByText('Your little')).toBeInTheDocument()
    starterShelves.forEach((shelf) => expect(screen.getByRole('button', { name: shelf.name })).toBeInTheDocument())
  })

  it('shows how many shelves you keep', () => {
    setup()
    expect(screen.getByRole('button', { name: /My Shelves/ })).toHaveTextContent(String(starterShelves.length))
  })

  it('collapses the sidebar and says what the button does', async () => {
    const { user } = setup()
    const collapse = screen.getByRole('button', { name: 'Collapse the sidebar' })
    await user.click(collapse)
    expect(document.querySelector('.sidebar')).toHaveClass('collapsed')
    expect(screen.getByRole('button', { name: 'Expand the sidebar' })).toBeInTheDocument()
  })

  it('walks to Home', async () => {
    const { user } = setup()
    await go(user, 'Home')
    expect(screen.getByRole('heading', { name: /Freshly placed/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Recently added/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /A life in frames/ })).toBeInTheDocument()
    expect(screen.getByText(/THE WALNUT BOOKCASE/)).toBeInTheDocument()
  })

  it('walks to Books & Manga', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    expect(screen.getByRole('heading', { name: /Between the covers/ })).toBeInTheDocument()
    expect(cards().length).toBe(36)
    expect(screen.getByRole('button', { name: 'Book' })).toBeInTheDocument()
  })

  it('walks to Movies & TV, Games, Music and Favorites', async () => {
    const { user } = setup()

    await go(user, 'Movies & TV')
    expect(screen.getByRole('heading', { name: /A frame at a time/ })).toBeInTheDocument()

    await go(user, 'Games')
    expect(screen.getByRole('heading', { name: /Worlds worth wandering/ })).toBeInTheDocument()

    await go(user, 'Music')
    expect(screen.getByRole('heading', { name: /The soundtrack of you/ })).toBeInTheDocument()

    await go(user, 'Favorites')
    expect(screen.getByRole('button', { name: /Rated 5★/ })).toHaveAttribute('aria-pressed', 'true')
    expect(cards().length).toBeGreaterThan(0)
    expect(cards().every((card) => card.querySelector('.card-rating')?.textContent?.includes('5'))).toBe(true)
  })

  it('adds up a life in numbers', async () => {
    const { user } = setup()
    await go(user, 'Statistics')
    expect(screen.getByRole('heading', { name: /A life, in numbers/ })).toBeInTheDocument()
    expect(screen.getByText('TOTAL OBJECTS')).toBeInTheDocument()
    expect(screen.getByText(String(initialItems.length))).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /How you rate things/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Your favourite genres/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /What you collect/ })).toBeInTheDocument()
  })

  it('groups the archive into collections you can open', async () => {
    const { user } = setup()
    await go(user, 'Smart lists')
    expect(screen.getByRole('heading', { name: /Stories in good company/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Five stars/ }))
    const list = document.querySelector('.collection-items')
    expect(list).toBeInTheDocument()
    expect(within(list as HTMLElement).getAllByRole('button').length).toBeGreaterThan(0)
  })

  it('opens an object from a collection', async () => {
    const { user } = setup()
    await go(user, 'Smart lists')
    await user.click(screen.getByRole('button', { name: /Five stars/ }))
    const first = document.querySelector('.collection-item') as HTMLElement
    const title = first.querySelector('b')?.textContent ?? ''
    await user.click(first)
    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument()
  })
})

describe('finding things', () => {
  it('searches titles, creators and genres', async () => {
    const { user } = setup()
    const search = screen.getByRole('textbox', { name: 'Search your collection' })
    await user.type(search, 'Berserk')
    expect(screen.getByRole('heading', { name: /Results for/ })).toBeInTheDocument()
    expect(cardTitles().length).toBeGreaterThan(0)
    expect(cardTitles().every((title) => title.includes('Berserk'))).toBe(true)
  })

  it('says what was not found and lets you clear it', async () => {
    const { user } = setup()
    await user.type(screen.getByRole('textbox', { name: 'Search your collection' }), 'zzzznotathing')

    expect(screen.getByRole('heading', { name: /Nothing matched “zzzznotathing”/ })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(screen.getByRole('heading', { name: /What are you/ })).toBeInTheDocument()
  })

  it('offers only the kinds that can be on the shelf, and admits an empty one', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    expect(screen.queryByRole('button', { name: 'Movie' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Manga' }))
    expect(cards().length).toBeGreaterThan(0)
    expect(cards().every((card) => card.textContent?.includes('Manga'))).toBe(true)

    await user.click(screen.getByRole('button', { name: /^Up next/ }))
    expect(cards().length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: /Rated 5★/ }))
    expect(screen.getByRole('heading', { name: 'Nothing rated five stars yet.' })).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Show all items' })[0])
    expect(cards().length).toBeGreaterThan(0)
    expect(cards().every((card) => card.textContent?.includes('Manga'))).toBe(true)
  })

  it('sorts by title and by rating', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')

    const sort = screen.getByLabelText('Sort by')
    await user.selectOptions(sort, 'Title A–Z')
    const titles = cardTitles()
    expect([...titles].sort((a, b) => a.localeCompare(b))).toEqual(titles)

    await user.selectOptions(sort, 'Rating high')
    const ratings = cards().map((card) => Number(card.querySelector('.card-rating')?.textContent ?? 0))
    expect([...ratings].sort((a, b) => b - a)).toEqual(ratings)

    await user.selectOptions(sort, 'Recently added')
    expect(sort).toHaveValue('Recently added')
  })

  it('brings the rest of the list in as you scroll', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    expect(cards().length).toBe(36)
    const first = cards()[0].textContent
    const { MockIntersectionObserver } = await import('../test/intersection')
    const sentinel = MockIntersectionObserver.latest()
    await waitFor(() => expect(sentinel).toBeTruthy())
    /* jsdom has no layout: move the grid up so the window follows the scroll */
    vi.spyOn(document.querySelector('.library-grid') as HTMLElement, 'getBoundingClientRect').mockReturnValue({ top: -3000, bottom: -2000, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0, toJSON: () => ({}) })
    act(() => window.dispatchEvent(new Event('scroll')))
    act(() => sentinel.enter())
    await waitFor(() => expect(cards()[0].textContent).not.toBe(first))
    expect(cards().length).toBeGreaterThan(0)
  })
})

describe('keyboard', () => {
  it('jumps to search with Ctrl K', async () => {
    setup()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(screen.getByRole('textbox', { name: 'Search your collection' })).toHaveFocus()
  })

  it('jumps to search with a slash', () => {
    setup()
    fireEvent.keyDown(window, { key: '/' })
    expect(screen.getByRole('textbox', { name: 'Search your collection' })).toHaveFocus()
  })

  it('does not steal a slash typed into a field', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    const search = screen.getByRole('textbox', { name: 'Search your collection' })
    await user.type(search, '/')
    expect(search).toHaveValue('/')
  })

  it('clears the search with Escape', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    const search = screen.getByRole('textbox', { name: 'Search your collection' })
    await user.type(search, 'dune')
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(search).toHaveValue('')
  })
})

describe('the item card', () => {
  const openCard = async (user: ReturnType<typeof userEvent.setup>, title: string | RegExp) => {
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: title }))
    return screen.getByRole('dialog')
  }

  it('opens with everything you know about an object', async () => {
    const { user } = setup()
    const dialog = await openCard(user, /^Dune/)
    expect(dialog).toHaveAccessibleName('Dune')
    expect(within(dialog).getByText('Frank Herbert')).toBeInTheDocument()
    expect(within(dialog).getByText('ON THE SHELF')).toBeInTheDocument()
    expect(within(dialog).getByText('The reading room')).toBeInTheDocument()
    expect(within(dialog).getByText('68%')).toBeInTheDocument()
  })

  it('closes from the button, the backdrop and Escape', async () => {
    const { user } = setup()
    await openCard(user, /^Dune/)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Dune/ }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Dune/ }))
    fireEvent.click(document.querySelector('.detail-backdrop') as HTMLElement)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says when an object has no rating', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: /^The Name of the Wind/ }))
    expect(screen.getByText('Not rated')).toBeInTheDocument()
  })

  it('edits the details and keeps them', async () => {
    const { user } = setup()
    await openCard(user, /^Dune/)
    await user.click(screen.getByRole('button', { name: 'Edit details' }))

    const title = await screen.findByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Dune Messiah')
    await user.click(screen.getByRole('button', { name: /Save changes/ }))

    expect(screen.getByRole('dialog', { name: 'Dune Messiah' })).toBeInTheDocument()
    await waitFor(() => expect(toastText()).toContain('Item updated'))
    await waitFor(() => expect(stored<typeof initialItems>('memento-items').some((i) => i.title === 'Dune Messiah')).toBe(true))
  })

  it('moves your progress and saves it', async () => {
    const { user } = setup()
    await openCard(user, /^Dune/)
    const slider = screen.getByRole('slider')
    fireEvent.change(slider, { target: { value: '80' } })
    expect(screen.getByText('80%')).toBeInTheDocument()
    await waitFor(() => expect(stored<typeof initialItems>('memento-items').find((i) => i.id === 'dune')?.progress).toBe(80))
  })

  it('removes an object from the library and from its shelf', async () => {
    const { user } = setup()
    await openCard(user, /^Dune/)
    await user.click(screen.getByRole('button', { name: 'Remove' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(toastText()).toContain('Removed from your archive'))
    await waitFor(() => expect(stored<typeof initialItems>('memento-items').some((i) => i.id === 'dune')).toBe(false))
    expect(stored<{ ids: string[] }[]>('memento-shelves').flatMap((shelf) => shelf.ids)).not.toContain('dune')
  })

  it('walks you to the shelf in the room', async () => {
    const { user } = setup()
    await openCard(user, /^Dune/)
    await user.click(screen.getByRole('button', { name: /Find on the shelf/ }))
    expect(await screen.findByTestId('room3d')).toBeInTheDocument()
    await waitFor(() => expect(toastText()).toContain('Lit up on the shelf'))
  })

  it('shows the same object on the flat shelf', async () => {
    const { user } = setup()
    await openCard(user, /^Dune/)
    await user.click(screen.getByRole('button', { name: /Show on My Shelves/ }))

    expect(screen.getByRole('heading', { name: /Rooms for/ })).toBeInTheDocument()
    expect(document.querySelector('.book-object.is-found')).toBeInTheDocument()
    expect(toastText()).toContain('On “The reading room”')
  })

  it('offers to add an unshelved object to your first shelf', async () => {
    localStorage.setItem('memento-shelves', JSON.stringify([{ ...starterShelves[0], ids: ['dune'] }]))
    const { user } = setup()
    await openCard(user, /^1984/)
    expect(screen.getByText('Not shelved yet')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Add to The reading room/ }))
    expect(toastText()).toContain('Added to The reading room')
    expect(document.querySelector('.book-object.is-found')).toBeInTheDocument()
  })

  it('asks for a shelf when there is nowhere to put it', async () => {
    localStorage.setItem('memento-shelves', '[]')
    const { user } = setup()
    await openCard(user, /^Dune/)
    await user.click(screen.getByRole('button', { name: /Add to a shelf/ }))
    expect(toastText()).toContain('Create a shelf first')
  })
})

describe('growing the archive', () => {
  const openAdd = async (user: ReturnType<typeof userEvent.setup>) => {
    const topbar = document.querySelector('.topbar') as HTMLElement
    await user.click(within(topbar).getByRole('button', { name: /Add to archive/ }))
    return waitFor(() => {
      const form = document.querySelector('.form-modal')
      expect(form).not.toBeNull()
      return form as HTMLElement
    })
  }

  it('adds an object and puts it on the reading shelf', async () => {
    const { user } = setup()
    const form = await openAdd(user)
    expect(within(form).getByRole('heading', { name: 'What are we adding?' })).toBeInTheDocument()

    await user.type(within(form).getByLabelText('Title'), 'The Glass House')
    await user.type(within(form).getByLabelText('Author / creator'), 'Susanna Clarke')
    await user.type(within(form).getByLabelText('Year'), '2020')
    await user.selectOptions(within(form).getByLabelText('Personal rating'), '5')
    await user.click(within(form).getByRole('button', { name: /Add to archive/ }))

    await waitFor(() => expect(toastText()).toContain('Added to your archive'))
    expect(screen.getByRole('dialog', { name: 'The Glass House' })).toBeInTheDocument()

    const items = stored<typeof initialItems>('memento-items')
    const added = items.find((i) => i.title === 'The Glass House')!
    expect(added.kind).toBe('Book')
    expect(added.rating).toBe(5)
    expect(added.creator).toBe('Susanna Clarke')
    expect(stored<{ id: string; ids: string[] }[]>('memento-shelves').find((s) => s.id === 'bookshelf')!.ids[0]).toBe(added.id)
  })

  it('refuses an object without a title', async () => {
    const { user } = setup()
    const form = await openAdd(user)
    await user.click(within(form).getByRole('button', { name: /Add to archive/ }))
    expect(document.querySelector('.form-modal')).toBeInTheDocument()
    expect(stored<typeof initialItems>('memento-items')).toHaveLength(initialItems.length)
  })

  it('adds a film with its own kind and status', async () => {
    const { user } = setup()
    const form = await openAdd(user)
    await user.type(within(form).getByLabelText('Title'), 'Perfect Days')
    await user.selectOptions(within(form).getByLabelText('Media type'), 'Movie')
    await user.selectOptions(within(form).getByLabelText('Status'), 'Watching')
    await user.click(within(form).getByRole('button', { name: /Add to archive/ }))

    const added = stored<typeof initialItems>('memento-items').find((i) => i.title === 'Perfect Days')!
    expect(added.kind).toBe('Movie')
    expect(added.status).toBe('Watching')
    expect(added.genre).toBe('')
  })

  it('closes the form with Escape', async () => {
    const { user } = setup()
    await openAdd(user)
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(document.querySelector('.form-modal')).not.toBeInTheDocument())
  })

  it('closes the form from the X', async () => {
    const { user } = setup()
    await openAdd(user)
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(document.querySelector('.form-modal')).not.toBeInTheDocument())
  })
})

describe('shelves of your own', () => {
  const openShelves = async (user: ReturnType<typeof userEvent.setup>) => {
    await go(user, /My Shelves/)
    return document.querySelector('.shelves-page') as HTMLElement
  }

  it('shows the active shelf and its caption', async () => {
    const { user } = setup()
    const page = await openShelves(user)
    expect(within(page).getByRole('heading', { name: 'The reading room' })).toBeInTheDocument()
    expect(within(page).getByText(/Stories that stay with you/)).toBeInTheDocument()
    expect(within(page).getAllByText(/OBJECTS/).length).toBeGreaterThan(0)
    expect(within(page).getByText(/DRAG BOOKS TO REARRANGE/)).toBeInTheDocument()
  })

  it('switches between shelves', async () => {
    const { user } = setup()
    const page = await openShelves(user)
    await user.click(within(page).getByRole('button', { name: 'Manga archive' }))
    expect(within(page).getByRole('heading', { name: 'Manga archive' })).toBeInTheDocument()
    expect(document.querySelector('.book-object')).toBeInTheDocument()
  })

  it('makes a new shelf and takes you there', async () => {
    const { user } = setup()
    const page = await openShelves(user)
    await user.click(within(page).getByRole('button', { name: /New shelf/ }))

    const form = document.querySelector('.form-modal') as HTMLElement
    expect(within(form).getByRole('heading', { name: 'A new little room.' })).toBeInTheDocument()
    await user.type(within(form).getByLabelText('Shelf name'), 'Rainy day films')
    await user.type(within(form).getByLabelText('A little description'), 'For grey afternoons')
    await user.click(within(form).getByRole('button', { name: 'Create shelf' }))

    await waitFor(() => expect(toastText()).toContain('Your new shelf is ready'))
    expect(screen.getByRole('button', { name: 'Rainy day films' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Rainy day films' })).toBeInTheDocument()
    expect(screen.getByText('For grey afternoons')).toBeInTheDocument()
    expect(stored<{ name: string }[]>('memento-shelves').some((s) => s.name === 'Rainy day films')).toBe(true)
  })

  it('will not make a shelf without a name', async () => {
    const { user } = setup()
    const page = await openShelves(user)
    await user.click(within(page).getByRole('button', { name: /New shelf/ }))
    await user.click(screen.getByRole('button', { name: 'Create shelf' }))
    expect(document.querySelector('.form-modal')).toBeInTheDocument()
    expect(stored<{ name: string }[]>('memento-shelves')).toHaveLength(starterShelves.length)
  })

  it('renames a shelf', async () => {
    const { user } = setup()
    const page = await openShelves(user)
    await user.click(within(page).getByTitle('Edit this shelf'))
    const form = document.querySelector('.form-modal') as HTMLElement
    expect(within(form).getByRole('heading', { name: 'A little reshuffle.' })).toBeInTheDocument()

    const name = within(form).getByLabelText('Shelf name')
    await user.clear(name)
    await user.type(name, 'Bedside table')
    await user.click(within(form).getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(toastText()).toContain('Shelf updated'))
    expect(screen.getByRole('button', { name: 'Bedside table' })).toBeInTheDocument()
  })

  it('shows an empty shelf and fills it from the library', async () => {
    const { user } = setup()
    const page = await openShelves(user)
    await user.click(within(page).getByRole('button', { name: /New shelf/ }))
    const form = document.querySelector('.form-modal') as HTMLElement
    await user.type(within(form).getByLabelText('Shelf name'), 'Spare room')
    await user.click(within(form).getByRole('button', { name: 'Create shelf' }))

    expect(screen.getByText('A quiet shelf, waiting for its first story.')).toBeInTheDocument()
    await user.click(document.querySelector('.shelf-fill-btn') as HTMLButtonElement)

    const fill = document.querySelector('.fill-modal') as HTMLElement
    expect(screen.getByRole('heading', { name: 'Choose what goes here.' })).toBeInTheDocument()
    await user.type(within(fill).getByPlaceholderText('Search your collection…'), 'Berserk')
    const rows = () => Array.from(document.querySelectorAll('.fill-row'))
    expect(rows().length).toBeGreaterThan(0)
    const count = () => document.querySelector('.fill-hint b')?.textContent

    await user.click(rows()[0] as HTMLElement)
    await waitFor(() => expect(count()).toBe('1'))

    await user.click(rows()[0] as HTMLElement)
    await waitFor(() => expect(count()).toBe('0'))

    await user.click(within(fill).getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(document.querySelector('.fill-modal')).not.toBeInTheDocument())
  })

  it('says when a library search finds nothing to fill with', async () => {
    const { user } = setup()
    await openShelves(user)
    await user.click(within(document.querySelector('.shelf-edit-row') as HTMLElement).getByRole('button', { name: /Choose from your archive/ }))
    await user.type(screen.getByPlaceholderText('Search your collection…'), 'zzzz')
    expect(screen.getByText(/No objects match “zzzz”/)).toBeInTheDocument()
  })

  it('switches to the gallery and explains an empty one', async () => {
    const { user } = setup()
    const page = await openShelves(user)
    await user.click(within(page).getByRole('button', { name: /New shelf/ }))
    const form = document.querySelector('.form-modal') as HTMLElement
    await user.type(within(form).getByLabelText('Shelf name'), 'Gallery room')
    await user.click(within(form).getByRole('button', { name: 'Create shelf' }))

    await user.click(screen.getByRole('button', { name: 'Gallery view' }))
    expect(screen.getByRole('heading', { name: 'This shelf is empty.' })).toBeInTheDocument()
    await user.click(document.querySelector('.empty-state .add-btn') as HTMLButtonElement)
    expect(document.querySelector('.fill-modal')).toBeInTheDocument()
  })

  it('rearranges the shelf by dragging', async () => {
    const { user } = setup()
    await openShelves(user)
    const books = bookButtons()
    expect(books.length).toBeGreaterThan(2)

    const data = new Map<string, string>()
    const dataTransfer = {
      setData: (type: string, value: string) => data.set(type, value),
      getData: (type: string) => data.get(type) ?? '',
    }
    fireEvent.dragStart(books[2], { dataTransfer })
    fireEvent.dragOver(books[0], { dataTransfer })
    fireEvent.drop(books[0], { dataTransfer })

    await waitFor(() => {
      const shelf = stored<{ id: string; ids: string[] }[]>('memento-shelves').find((s) => s.id === 'bookshelf')!
      expect(shelf.ids[0]).toBe(initialItems.filter((i) => i.kind === 'Book')[2].id)
    })
  })

  it('starts from nothing when there are no shelves', async () => {
    localStorage.setItem('memento-shelves', '[]')
    const { user } = setup()
    await go(user, /My Shelves/)
    expect(screen.getByRole('heading', { name: 'No shelves yet.' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Create your first shelf/ }))
    const form = document.querySelector('.form-modal') as HTMLElement
    await user.type(within(form).getByLabelText('Shelf name'), 'First one')
    await user.click(within(form).getByRole('button', { name: 'Create shelf' }))

    expect(screen.getByRole('heading', { name: 'First one' })).toBeInTheDocument()
  })
})

const readBlob = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })

const mockDownload = () => {
  const blobs: Blob[] = []
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: (blob: Blob) => {
      blobs.push(blob)
      return 'blob:test'
    },
  })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  return { blobs, click }
}

describe('the look of the place', () => {
  it('switches to the dark room from Settings and remembers it', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    await user.click(await screen.findByRole('button', { name: /Walnut after dark/ }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('memento-theme')).toBe('dark')
    expect(screen.getByText(/candlelit walnut theme/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Walnut after dark/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('switches back to daylight', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    await user.click(await screen.findByRole('button', { name: /Walnut after dark/ }))
    await user.click(screen.getByRole('button', { name: /Walnut daylight/ }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(screen.getByText(/daylight walnut theme/)).toBeInTheDocument()
  })

  it('toggles the room from the top bar', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Switch to the dark room' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    await user.click(screen.getByRole('button', { name: 'Switch to the daylight room' }))
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('remembers the theme from last time', () => {
    localStorage.setItem('memento-theme', 'dark')
    setup()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('button', { name: 'Switch to the daylight room' })).toBeInTheDocument()
  })
})

describe('taking the archive with you', () => {
  it('exports objects, shelves and the room as one file', async () => {
    const { blobs, click } = mockDownload()
    const { user } = setup()
    await go(user, 'Settings')
    await user.click(screen.getByRole('button', { name: /Export archive/ }))

    expect(click).toHaveBeenCalledOnce()
    const payload = JSON.parse(await readBlob(blobs[0]))
    expect(payload.app).toBe('memento')
    expect(payload.items).toHaveLength(initialItems.length)
    expect(payload.shelves).toHaveLength(starterShelves.length)
    expect(payload.room.caseA).toBeTruthy()
    expect(toastText()).toContain('Archive exported as JSON')
  })

  it('imports an archive back', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    const payload = {
      items: [initialItems[0]],
      shelves: [{ id: 'only', name: 'Only shelf', subtitle: '', ids: ['dune'], tone: 'walnut' }],
    }
    const input = await waitFor(() => {
      const el = document.querySelector('.archive-import input')
      expect(el).not.toBeNull()
      return el as HTMLInputElement
    })
    fireEvent.change(input, { target: { files: [new File([JSON.stringify(payload)], 'archive.json', { type: 'application/json' })] } })

    await user.click(await screen.findByRole('button', { name: 'Replace library' }))
    await waitFor(() => expect(toastText()).toContain('Imported 1 object'))
    await waitFor(() => expect(stored<typeof initialItems>('memento-items')).toHaveLength(1))
    expect(screen.getByText('1 object · 1 shelf · saved on this device')).toBeInTheDocument()
  })

  it('accepts a bare array of objects', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    const input = await waitFor(() => {
      const el = document.querySelector('.archive-import input')
      expect(el).not.toBeNull()
      return el as HTMLInputElement
    })
    fireEvent.change(input, { target: { files: [new File([JSON.stringify([initialItems[0], initialItems[1]])], 'old.json')] } })
    await user.click(await screen.findByRole('button', { name: 'Replace library' }))
    await waitFor(() => expect(toastText()).toContain('Imported 2 objects'))
    await waitFor(() => expect(stored<typeof initialItems>('memento-items')).toHaveLength(2))
    await waitFor(() => expect(stored<unknown[]>('memento-shelves')).toEqual([]))
  })

  it('refuses a file that is not an archive', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    const input = await waitFor(() => {
      const el = document.querySelector('.archive-import input')
      expect(el).not.toBeNull()
      return el as HTMLInputElement
    })
    fireEvent.change(input, { target: { files: [new File(['just words'], 'notes.txt')] } })
    await waitFor(() => expect(toastText()).toContain('That file is not a Memento archive'))
    expect(stored<typeof initialItems>('memento-items')).toHaveLength(initialItems.length)
  })

  it('restores the sample collection', async () => {
    localStorage.setItem('memento-items', '[]')
    const { user } = setup()
    await go(user, 'Settings')
    await user.click(await screen.findByRole('button', { name: /Restore sample/ }))
    await waitFor(() => expect(toastText()).toContain('Sample archive restored'))
    expect(stored<typeof initialItems>('memento-items')).toHaveLength(initialItems.length)
  })

  it('clears the local keys when asked', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    await user.click(screen.getByRole('button', { name: 'Clear local data' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Clear local data' }))
    expect(toastText()).toContain('Local data cleared')
    expect(localStorage.getItem('memento-items')).toBeNull()
    expect(localStorage.getItem('memento-shelves')).toBeNull()
  })
})

describe('an empty archive', () => {
  beforeEach(() => {
    localStorage.setItem('memento-items', '[]')
  })

  it('welcomes you in the room', async () => {
    setup()
    expect(screen.getByText(/A room for the things/)).toBeInTheDocument()
    expect(await screen.findByTestId('room3d')).toHaveAttribute('data-items', '0')
  })

  it('welcomes you on Home and offers the first object', async () => {
    const { user } = setup()
    await go(user, 'Home')
    await user.click(screen.getByRole('button', { name: /Add your first object/ }))
    expect(await screen.findByRole('heading', { name: 'What are we adding?' })).toBeInTheDocument()
  })

  it('brings the sample archive back from the welcome card', async () => {
    const { user } = setup()
    await go(user, 'Home')
    await user.click(screen.getByRole('button', { name: /Restore sample/ }))
    await waitFor(() => expect(toastText()).toContain('Sample archive restored'))
    expect(screen.getByRole('heading', { name: /Freshly placed/ })).toBeInTheDocument()
    expect(document.querySelectorAll('.book-object').length).toBeGreaterThan(0)
  })

  it('offers a way out of an empty search result', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    expect(screen.getByRole('heading', { name: 'Nothing in this category yet.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Restore sample/ })).toBeInTheDocument()
  })
})

describe('making the room yours', () => {
  const openPanel = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    return waitFor(() => {
      const panel = document.querySelector('.customize-panel')
      expect(panel).not.toBeNull()
      return panel as HTMLElement
    }, { timeout: 5000 })
  }
  /* the panel is three tabs now, so a test walks to the right one like a person */
  const panelTab = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
    const panel = document.querySelector('.customize-panel') as HTMLElement
    if (label === 'The rituals') await user.click(within(panel).getByRole('button', { name: 'Atmosphere mode' }))
    await user.click(within(panel).getByRole('tab', { name: label }))
    return panel
  }
  const room = () => stored<Record<string, any>>('memento-room')

  it('opens and closes the panel', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    expect(panel).toBeInTheDocument()
    expect(within(panel).getByRole('heading', { name: 'The room' })).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Close' })).toBeInTheDocument()

    await user.click(within(panel).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(document.querySelector('.customize-panel')).not.toBeInTheDocument())
  })

  it('starts from a preset', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await user.click(within(panel).getByRole('button', { name: /White minimal/ }))
    await waitFor(() => expect(room().cabinets).toBe(2))
    expect(room().caseA.style).toBe('floating')
    expect(room().wall).toBe('sage')
  })

  it('sets up the right case on its own', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await user.click(within(panel).getByRole('button', { name: 'Two bookcases' }))
    await user.click(within(panel).getByRole('button', { name: 'Right bookcase' }))
    await user.click(within(panel).getByRole('button', { name: 'Ladder' }))

    await waitFor(() => expect(room().caseB.style).toBe('ladder'))
    expect(room().caseA.style).toBe('classic')
  })

  it('changes frame, boards, height and wall', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await user.click(within(panel.querySelector('.swatch-row') as HTMLElement).getByTitle('Oak'))
    await user.click(within(panel).getByRole('button', { name: 'Bleached' }))
    fireEvent.change(panel.querySelector('input[type=range]') as HTMLInputElement, { target: { value: '1' } })
    await panelTab(user, 'The room')
    await user.click(within(panel.querySelector('.swatch-row') as HTMLElement).getByTitle('Sage'))

    await waitFor(() => expect(room().caseA.finish).toBe('oak'))
    expect(room().caseA.board).toBe('light')
    expect(room().wall).toBe('sage')
    expect(room().caseA.height).toBe(1)
  })

  it('changes the number of shelves', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await user.click(within(panel).getByRole('button', { name: '4 shelves' }))
    await waitFor(() => expect(room().caseA.compartments).toBe(4))
  })

  it('changes the light and how the books sit', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The room')
    await user.click(within(panel).getByRole('button', { name: /Late evening/ }))
    await panelTab(user, 'The shelves')
    await user.click(within(panel).getByRole('button', { name: 'Packed' }))
    await user.click(within(panel).getByRole('button', { name: 'By colour' }))

    await waitFor(() => expect(room().light).toBe('evening'))
    expect(room().arrangement).toBe('collected')
    expect(room().order).toBe('colour')
  })

  it('arranges the shelves in one click', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The shelves')
    await user.click(within(panel).getByRole('button', { name: /^Display/ }))
    await waitFor(() => expect(room().bays.slice(0, 4)).toEqual(['bookshelf', 'none', 'manga-shelf', 'none']))
  })

  it('puts a shelf in a bay, swaps it, and empties it', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The shelves')
    const selects = () => Array.from(panel.querySelectorAll('.shelf-row select')) as HTMLSelectElement[]
    expect(selects()).toHaveLength(5)

    /* the last row is the bottom bay */
    await user.selectOptions(selects()[4], 'cinema')
    await waitFor(() => expect(room().bays[0]).toBe('cinema'))

    await user.selectOptions(selects()[3], 'cinema')
    await waitFor(() => expect(room().bays[1]).toBe('cinema'))
    expect(room().bays[0]).toBe('manga-shelf')

    await user.selectOptions(selects()[4], 'none')
    await waitFor(() => expect(room().bays[0]).toBe('none'))
    expect(within(panel).getAllByText('Empty').length).toBeGreaterThan(0)
  })

  it('counts the figurines in front of a bay', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The shelves')
    const row = panel.querySelector('.shelf-row') as HTMLElement
    const before = room().figurines[4]
    await user.click(within(row).getByTitle('More figurines'))
    await waitFor(() => expect(room().figurines[4]).toBe(before + 1))
    await user.click(within(row).getByTitle('Fewer figurines'))
    await waitFor(() => expect(room().figurines[4]).toBe(before))
  })

  it('changes the side art, the props and the scene', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The room')
    await user.click(within(panel).getByRole('button', { name: 'Posters' }))
    await user.selectOptions(within(panel).getByLabelText('Left side'), 'lamp')
    await user.selectOptions(within(panel).getByLabelText('Right side'), 'crate')
    await user.click(within(panel).getByRole('button', { name: 'Wall only' }))

    await waitFor(() => expect(room().sideArt).toBe('posters'))
    expect(room().leftProp).toBe('lamp')
    expect(room().rightProp).toBe('crate')
    expect(room().scene).toBe('wall')
  })

  it('warns when a shelf has no bay left', async () => {
    const many = Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, name: `Shelf ${i}`, subtitle: '', ids: [], tone: 'walnut' }))
    localStorage.setItem('memento-shelves', JSON.stringify(many))
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The shelves')
    expect(within(panel).getByText(/No room in the bookcase for: Shelf 5/)).toBeInTheDocument()
  })

  it('resets the room', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await user.click(within(panel).getByRole('button', { name: /White minimal/ }))
    await waitFor(() => expect(room().cabinets).toBe(2))
    await user.click(within(panel).getByRole('button', { name: /Reset the room/ }))
    await waitFor(() => expect(room().cabinets).toBe(1))
    expect(room().wall).toBe('plaster')
  })

  it('exports and imports the room on its own', async () => {
    const { blobs } = mockDownload()
    const { user } = setup()
    const panel = await openPanel(user)
    await user.click(within(panel).getByRole('button', { name: 'Export' }))
    expect(JSON.parse(await readBlob(blobs[0])).caseA).toBeTruthy()
    expect(toastText()).toContain('Room exported as JSON')

    const input = panel.querySelector('.panel-io input') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File([JSON.stringify({ ...room(), wall: 'dusk' })], 'room.json')] } })
    await waitFor(() => expect(toastText()).toContain('Room imported'))
    await waitFor(() => expect(room().wall).toBe('dusk'))
  })

  it('refuses a file that is not a room', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    const input = panel.querySelector('.panel-io input') as HTMLInputElement
    fireEvent.change(input, { target: { files: [new File(['nope'], 'room.json')] } })
    await waitFor(() => expect(toastText()).toContain('That file is not a room config'))
  })
})

describe('the flat pages', () => {
  const closeCard = async (user: ReturnType<typeof userEvent.setup>) => {
    if (document.querySelector('.detail-modal')) await user.click(screen.getByRole('button', { name: 'Close' }))
  }

  it('opens a film from the poster wall', async () => {
    const { user } = setup()
    await go(user, 'Home')
    const poster = document.querySelector('.poster') as HTMLElement
    const title = poster.querySelector('.poster-caption')?.textContent ?? ''
    await user.click(poster)
    expect(screen.getByRole('dialog', { name: title })).toBeInTheDocument()
  })

  it('opens a game from the cabinet', async () => {
    const { user } = setup()
    await go(user, 'Home')
    const box = document.querySelector('.game-box') as HTMLElement
    await user.click(box)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await closeCard(user)
  })

  it('opens a record from the listening room', async () => {
    const { user } = setup()
    await go(user, 'Home')
    await user.click(document.querySelector('.vinyl-item') as HTMLElement)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await closeCard(user)
  })

  it('opens a recent object from Home', async () => {
    const { user } = setup()
    await go(user, 'Home')
    await user.click(document.querySelector('.recent-list button') as HTMLElement)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('follows the section links to the right room', async () => {
    const { user } = setup()
    await go(user, 'Home')

    const viewAll = screen.getAllByRole('button', { name: /View all/ })
    await user.click(viewAll[0])
    expect(screen.getByRole('heading', { name: /A frame at a time/ })).toBeInTheDocument()

    await go(user, 'Home')
    await user.click(screen.getByRole('button', { name: /Explore all shelves/ }))
    expect(screen.getByRole('heading', { name: /Rooms for/ })).toBeInTheDocument()
  })

  it('opens another room from My Shelves', async () => {
    const { user } = setup()
    await go(user, /My Shelves/)
    await user.click(screen.getAllByRole('button', { name: /Explore shelf/ })[0])
    expect(screen.getByRole('heading', { name: /Rooms for/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'The reading room' })).toBeInTheDocument()
  })

  it('opens a real About page from the help button', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'About this archive' }))
    expect(screen.getByRole('heading', { name: /A quiet home for/ })).toBeInTheDocument()
    expect(screen.getByText(/Where the data is/)).toBeInTheDocument()
    expect(window.location.hash).toBe('#/about')
  })

  it('picks a shelf chip in the room', async () => {
    const { user } = setup()
    const chip = screen.getByRole('button', { name: 'Game cabinet' })
    await user.click(chip)
    expect(chip).toHaveClass('on')

    const other = screen.getByRole('button', { name: 'Manga archive' })
    await user.click(other)
    expect(other).toHaveClass('on')
    expect(chip).not.toHaveClass('on')
  })

  it('covers the remaining room controls', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    const panel = await waitFor(() => {
      const el = document.querySelector('.customize-panel')
      expect(el).not.toBeNull()
      return el as HTMLElement
    }, { timeout: 5000 })

    await user.click(within(panel).getByRole('button', { name: 'Two bookcases' }))
    await user.click(within(panel).getByRole('button', { name: 'Left bookcase' }))
    await user.click(within(panel).getByRole('button', { name: 'One bookcase' }))
    await user.click(within(panel).getByRole('button', { name: /Warm walnut/ }))
    await user.click(within(panel).getByRole('button', { name: /Dark study/ }))
    await user.click(within(panel).getByRole('button', { name: /Open studio/ }))
    await user.click(within(panel).getByRole('tab', { name: 'The room' }))
    await user.click(within(panel).getByRole('button', { name: 'Bare' }))
    await user.click(within(panel).getByRole('button', { name: 'Stickers' }))
    await user.click(within(panel).getByRole('button', { name: 'Full room' }))
    await user.click(within(panel).getByRole('tab', { name: 'The shelves' }))
    await user.click(within(panel).getByRole('button', { name: 'Mixed' }))
    await user.click(within(panel).getByRole('button', { name: 'By height' }))
    await user.click(within(panel).getByRole('button', { name: /Every shelf/ }))
    await user.click(within(panel).getByRole('button', { name: /Reading room/ }))
    await user.click(within(panel).getByRole('button', { name: /Media wall/ }))

    await waitFor(() => expect(stored<Record<string, any>>('memento-room').bays[0]).toBe('cinema'))
    expect(document.querySelector('.panel-warn')).toBeNull()
  })
})

describe('notes, tags and runs', () => {
  const openCard = async (user: ReturnType<typeof userEvent.setup>, title: string | RegExp) => {
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: title }))
    return screen.getByRole('dialog')
  }

  it('adds a tag, saves one from the keyboard and removes it again', async () => {
    const { user } = setup()
    const dialog = await openCard(user, /^Dune/)
    expect(within(dialog).getByText('science fiction')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText('Add a tag'), 'desert epic{Enter}')
    expect(within(dialog).getByText('desert epic')).toBeInTheDocument()
    expect(stored<Array<{ id: string; tags?: string[] }>>('memento-items').find((entry) => entry.id === 'dune')?.tags).toContain('desert epic')

    await user.type(within(dialog).getByLabelText('Add a tag'), 'noir')
    await user.click(within(dialog).getByLabelText('Save tag'))
    expect(within(dialog).getByText('noir')).toBeInTheDocument()

    await user.click(within(dialog).getByLabelText('Remove tag noir'))
    expect(within(dialog).queryByText('noir')).not.toBeInTheDocument()
  })

  it('offers the labels the rest of the library already uses', async () => {
    const { user } = setup()
    const dialog = await openCard(user, /^The Hobbit/)
    const suggestion = within(dialog).getAllByLabelText(/^Add tag /)[0]
    const label = suggestion.textContent?.replace('+ ', '').trim() ?? ''
    await user.click(suggestion)
    expect(within(dialog).getByText(label)).toBeInTheDocument()
  })

  it('keeps a note, keeps a quote with its page, and deletes one', async () => {
    const { user } = setup()
    const dialog = await openCard(user, /^Dune/)
    expect(within(dialog).getByText('2 notes kept')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /Keep it/ })).toBeDisabled()

    await user.type(within(dialog).getByLabelText('A note or a quote'), 'The spice must flow.')
    await user.click(within(dialog).getByRole('button', { name: /Keep it/ }))
    expect(within(dialog).getByText('The spice must flow.')).toBeInTheDocument()
    expect(within(dialog).getByText('3 notes kept')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Quote' }))
    expect(within(dialog).getByPlaceholderText('A line worth keeping…')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('A note or a quote'), 'A beginning is a very delicate time.')
    await user.type(within(dialog).getByLabelText('Where it is'), 'p. 12')
    await user.click(within(dialog).getByRole('button', { name: /Keep it/ }))
    expect(within(dialog).getByText(/Quote · p\. 12/)).toBeInTheDocument()

    const kept = stored<Array<{ id: string; notes?: unknown[] }>>('memento-items').find((entry) => entry.id === 'dune')
    expect(kept?.notes).toHaveLength(4)

    await user.click(within(dialog).getAllByLabelText('Remove note')[0])
    expect(within(dialog).getByText('3 notes kept')).toBeInTheDocument()
  })

  it('walks a series run from the card', async () => {
    const { user } = setup()
    const dialog = await openCard(user, /^Berserk, Vol\. 1/)
    expect(within(dialog).getByText('IN THIS RUN')).toBeInTheDocument()
    expect(within(dialog).getByText('Everything after this one is read.')).toBeInTheDocument()

    await user.click(within(dialog).getByTitle(/Berserk, Vol\. 2/))
    const second = screen.getByRole('dialog')
    expect(second).toHaveAccessibleName('Berserk, Vol. 2')
    expect(within(second).getByText('This is the furthest volume on your shelf.')).toBeInTheDocument()
  })

  it('points at the next volume you have not read', async () => {
    const { user } = setup()
    const dialog = await openCard(user, /^Vinland Saga, Vol\. 1/)
    const next = within(dialog).getByRole('button', { name: /Next up/ })
    await user.click(next)
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Vinland Saga, Vol. 3')
  })

  it('says when a run has only one volume so far', async () => {
    const { user } = setup()
    const dialog = await openCard(user, /^The Name of the Wind/)
    expect(within(dialog).getByText(/only volume 1 on your shelf/)).toBeInTheDocument()
    expect(dialog.querySelector('.series-run')).toBeNull()
    expect(within(dialog).queryByText(/Next up/)).not.toBeInTheDocument()
  })

  it('narrows a page by label, and clears it again', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    const before = cards().length
    const filters = document.querySelector('.tag-filters') as HTMLElement
    await user.click(within(filters).getByRole('button', { name: 'science fiction' }))
    expect(cards().length).toBeLessThan(before)
    expect(within(filters).getByRole('button', { name: 'science fiction' })).toHaveClass('on')
    await user.click(within(filters).getByRole('button', { name: 'Clear' }))
    expect(cards().length).toBe(before)
  })

  it('finds an object by a line kept inside it', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    await user.type(screen.getByLabelText('Search your collection'), 'mind-killer')
    expect(cardTitles()).toEqual(['Dune'])
  })

  it('gathers the runs you are collecting on the collections page', async () => {
    const { user } = setup()
    await go(user, 'Smart lists')
    await waitFor(() => expect(document.querySelector('.series-board')).toBeInTheDocument())
    const board = document.querySelector('.series-board') as HTMLElement
    expect(within(board).getByText('Series you are collecting')).toBeInTheDocument()
    expect(within(board).getByText('Berserk')).toBeInTheDocument()
    await user.click(within(board).getByRole('button', { name: /Berserk/ }))
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Berserk, Vol. 1')
  })

  it('counts the notes and the labels you reach for', async () => {
    const { user } = setup()
    await go(user, 'Statistics')
    expect(screen.getByText('NOTES KEPT')).toBeInTheDocument()
    expect(screen.getByText('SERIES')).toBeInTheDocument()
    expect(screen.getByText('Labels you reach for')).toBeInTheDocument()
    expect(document.querySelectorAll('.tag-cloud span').length).toBeGreaterThan(10)
  })
})

describe('bringing a shelf over', () => {
  const GOODREADS = `Title,Author,My Rating,Number of Pages,Year Published,Date Read,Date Added,Bookshelves,Exclusive Shelf,My Review,Private Notes
"The Summer Book",Tove Jansson,5,172,1972,2024/05/02,2024/04/01,"quiet, island",read,"A small island, a whole life.","read it twice"
"Ice",Anna Kavan,0,158,1967,,2024/04/02,,to-read,,
`

  const upload = async (user: ReturnType<typeof userEvent.setup>, body: string, name = 'goodreads_library_export.csv') => {
    await go(user, 'Settings')
    const input = screen.getByLabelText('Import a Goodreads or Letterboxd CSV')
    await user.upload(input, new File([body], name, { type: 'text/csv' }))
  }

  it('previews a Goodreads export and adds it to the library', async () => {
    const { user } = setup()
    await upload(user, GOODREADS)
    await waitFor(() => expect(screen.getByText(/books ready/)).toBeInTheDocument())
    expect(screen.getByText('The Summer Book')).toBeInTheDocument()

    const before = initialItems.length
    await user.click(within(document.querySelector('.import-panel') as HTMLElement).getByRole('button', { name: /Add to archive/ }))
    await waitFor(() => expect(document.querySelector('.import-status')?.textContent).toContain('2 added'))
    expect(toastText()).toContain('2 added')

    const library = stored<Array<{ id: string; title: string; tags?: string[]; notes?: unknown[]; status: string }>>('memento-items')
    expect(library).toHaveLength(before + 2)
    const summer = library.find((entry) => entry.title === 'The Summer Book')!
    expect(summer).toMatchObject({ status: 'Completed' })
    expect(summer.tags).toEqual(['quiet', 'island'])
    expect(summer.notes).toHaveLength(1)
    expect(stored<Array<{ ids: string[] }>>('memento-shelves')[0].ids[0]).toBe(summer.id)
  })

  it('will not add the same book twice', async () => {
    const { user } = setup()
    await upload(user, GOODREADS)
    await waitFor(() => expect(screen.getByText(/books ready/)).toBeInTheDocument())
    await user.click(within(document.querySelector('.import-panel') as HTMLElement).getByRole('button', { name: /Add to archive/ }))
    await waitFor(() => expect(document.querySelector('.import-status')?.textContent).toContain('2 added'))

    await upload(user, GOODREADS)
    await waitFor(() => expect(screen.getByText(/books ready/)).toBeInTheDocument())
    await user.click(within(document.querySelector('.import-panel') as HTMLElement).getByRole('button', { name: /Add to archive/ }))
    await waitFor(() => expect(document.querySelector('.import-status')?.textContent).toContain('0 added · 2 already here'))
    expect(stored<Array<{ title: string }>>('memento-items').filter((entry) => entry.title === 'The Summer Book')).toHaveLength(1)
  })

  it('explains a file it cannot read', async () => {
    const { user } = setup()
    await upload(user, 'a,b\n1,2', 'notes.csv')
    await waitFor(() => expect(screen.getByText(/Goodreads or Letterboxd/)).toBeInTheDocument())
    expect(within(document.querySelector('.import-panel') as HTMLElement).queryByRole('button', { name: /Add to archive/ })).not.toBeInTheDocument()
  })
})

describe('a room with more to play with', () => {
  const openPanel = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    return waitFor(() => {
      const panel = document.querySelector('.customize-panel')
      expect(panel).not.toBeNull()
      return panel as HTMLElement
    }, { timeout: 5000 })
  }
  /* the panel is three tabs now, so a test walks to the right one like a person */
  const panelTab = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
    const panel = document.querySelector('.customize-panel') as HTMLElement
    await user.click(within(panel).getByRole('tab', { name: label }))
    return panel
  }

  it('cycles the figure standing on a bay', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The shelves')
    const pick = within(panel).getByRole('button', { name: 'Figure 1' })
    expect(pick).toHaveTextContent('✦')
    await user.click(pick)
    expect(pick).toHaveTextContent('Chibi')
    await user.click(pick)
    expect(pick).toHaveTextContent('Robot')
    expect(stored<{ figureVariants: string[] }>('memento-room').figureVariants[0]).toBe('robot')
  })

  it('offers the new finishes, walls and furniture', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await user.click(within(panel).getByTitle('Mahogany'))
    await panelTab(user, 'The room')
    await user.click(within(panel).getByTitle('Linen'))
    const left = within(panel).getByLabelText('Left side')
    await user.selectOptions(left, 'armchair')
    const right = within(panel).getByLabelText('Right side')
    await user.selectOptions(right, 'globe')
    const config = stored<{ caseA: { finish: string }; wall: string; leftProp: string; rightProp: string }>('memento-room')
    expect(config).toMatchObject({ caseA: { finish: 'mahogany' }, wall: 'linen', leftProp: 'armchair', rightProp: 'globe' })
  })

  it('remembers where a piece of furniture was dragged', async () => {
    const { user } = setup()
    await openPanel(user)
    act(() => roomBridge.move?.(-1, [0.42, -0.3]))
    await waitFor(() => {
      expect(stored<{ propShifts: { left: number[]; right: number[] } }>('memento-room').propShifts.left).toEqual([0.42, -0.3])
    })
  })

  it('shows what the chosen furniture is and puts everything back', async () => {
    localStorage.setItem('memento-room', JSON.stringify({
      ...DEFAULT_ROOM,
      leftProp: 'wingback',
      rightProp: 'sideTable',
      propShifts: { left: [0.4, 0.2], right: [-0.3, 0.1] },
    }))
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The room')
    expect(within(panel).getByText(/high-backed chair/)).toBeInTheDocument()
    await user.click(within(panel).getByRole('button', { name: 'Tidy up' }))
    expect(stored<{ propShifts: { left: number[]; right: number[] } }>('memento-room').propShifts).toEqual({ left: [0, 0], right: [0, 0] })
  })

  it('keeps the sound player above the pages, and lets the window follow it', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Ambient sound' }))
    const pop = document.querySelector('.ambience-pop') as HTMLElement
    await user.click(within(pop).getByRole('button', { name: /Rain/ }))
    expect(localStorage.getItem('memento-ambience')).toBe('rain')
    expect(roomBridge.weather).toBe('rain')
    await user.click(screen.getByRole('button', { name: 'Home' }))
    expect(document.querySelector('.ambience-btn')).toHaveClass('on')
  })

  it('lets the cat and the calm effects be switched', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The room')
    const cat = within(panel).getByRole('button', { name: /A cat on the rug/ })
    const calm = within(panel).getByRole('button', { name: /Calm the room/ })
    expect(cat).toHaveAttribute('aria-pressed', 'true')
    expect(calm).toHaveAttribute('aria-pressed', 'false')
    await user.click(cat)
    await user.click(calm)
    await user.click(within(panel).getByRole('button', { name: 'Match the clock' }))
    expect(stored<{ cat: boolean; calm: boolean; light: string }>('memento-room')).toMatchObject({
      cat: false,
      calm: true,
      light: moodForHour(new Date().getHours()),
    })
    await user.click(cat)
    expect(stored<{ cat: boolean }>('memento-room').cat).toBe(true)
  })

  it('scrubs the hour and picks a season for the view', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The room')
    const slider = within(panel).getByRole('slider', { name: 'Hour in the room' })
    /* pick an hour that is different from the real one, or a change event is a no-op */
    const chosen = (new Date().getHours() + 7) % 24
    fireEvent.change(slider, { target: { value: String(chosen) } })
    expect(stored<{ hour: number; light: string }>('memento-room')).toMatchObject({ hour: chosen, light: moodForHour(chosen) })
    await user.click(within(panel).getByRole('button', { name: 'Winter' }))
    expect(stored<{ season: string }>('memento-room').season).toBe('winter')
    await user.click(within(panel).getByRole('button', { name: /By date/ }))
    expect(stored<{ season: string }>('memento-room').season).toBe('date')
    await user.click(within(panel).getByRole('button', { name: 'Match the clock' }))
    expect(stored<{ hour: number | null }>('memento-room').hour).toBeNull()
  })

  it('steps back and lets the room simply be', async () => {
    const { user } = setup()
    expect(document.querySelector('.room-hour')).toHaveTextContent(/^\d{2}:\d{2}$/)
    await user.click(screen.getByRole('button', { name: 'Just be here' }))
    expect(document.querySelector('.room-page')).toHaveClass('zen')
    expect(screen.getByRole('button', { name: 'Show the controls' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(document.querySelector('.room-page')).not.toHaveClass('zen')
  })

  it('leans in on the window and comes back', async () => {
    const { user } = setup()
    expect(roomBridge.peeking).toBe(false)
    await act(async () => { roomBridge.window?.() })
    expect(document.querySelector('.room-page')).toHaveClass('peeking')
    expect(screen.getByRole('button', { name: /Back to the shelves/ })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(document.querySelector('.room-page')).not.toHaveClass('peeking')
  })

  it('shows an opened book as a card beside the room', async () => {
    const { user } = setup()
    expect(roomBridge.moveBook).not.toBeNull()
    await act(async () => { roomBridge.moveBook?.(initialItems[0].id, 1) })
    expect(stored<{ ids: string[] }[]>('memento-shelves')[1].ids).toContain(initialItems[0].id)
    await user.keyboard('{Meta>}z{/Meta}')
    expect(stored<{ ids: string[] }[]>('memento-shelves')[1].ids).not.toContain(initialItems[0].id)
  })

  it('remembers where a little thing was left on the table', async () => {
    setup()
    expect(roomBridge.moveItem).not.toBeNull()
    await act(async () => { roomBridge.moveItem?.('mug', [0.12, -0.06]) })
    expect(stored<{ itemShifts: Record<string, number[]> }>('memento-room').itemShifts.mug).toEqual([0.12, -0.06])
  })

  it('keeps the room visible while a card is open there', async () => {
    const { user } = setup()
    await act(async () => { roomBridge.moveBook?.(initialItems[1].id, 1) })
    const item = initialItems[1]
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    await act(async () => { roomBridge.open?.(item) })
    expect(document.querySelector('.detail-backdrop')).toHaveClass('side-card')
    expect(document.querySelector('.detail-modal')).toHaveClass('room-card')
    expect(document.querySelector('.room-page')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(document.querySelector('.detail-backdrop')).not.toBeInTheDocument())
  })

  it('settles into the chair and stands back up', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Take a seat' }))
    expect(document.querySelector('.room-page')).toHaveClass('sitting')
    expect(document.querySelector('.sit-pill')).toBeInTheDocument()
    expect(roomBridge.sitting).toBe(true)
    await user.keyboard('{Escape}')
    expect(document.querySelector('.room-page')).not.toHaveClass('sitting')
    await user.keyboard('s')
    expect(document.querySelector('.sit-pill')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stand up' }))
    expect(document.querySelector('.sit-pill')).not.toBeInTheDocument()
  })
})

describe('the rituals you can set', () => {
  const room = () => stored<Record<string, any>>('memento-room')
  const openPanel = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    return waitFor(() => {
      const panel = document.querySelector('.customize-panel')
      expect(panel).not.toBeNull()
      return panel as HTMLElement
    }, { timeout: 5000 })
  }
  const panelTab = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
    const panel = document.querySelector('.customize-panel') as HTMLElement
    if (label === 'The rituals') await user.click(within(panel).getByRole('button', { name: 'Atmosphere mode' }))
    await user.click(within(panel).getByRole('tab', { name: label }))
    return panel
  }

  it('sets the shelf light, the cup, the movable things and the paw prints', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The rituals')
    await user.click(within(panel).getByRole('button', { name: 'Off' }))
    await user.click(within(panel).getByRole('button', { name: 'At night' }))
    await user.click(within(panel).getByRole('button', { name: 'Always' }))
    await user.click(within(panel).getByRole('button', { name: 'Coffee' }))
    await user.click(within(panel).getByRole('button', { name: 'Cocoa' }))
    await user.click(within(panel).getByRole('button', { name: 'Tea' }))
    await user.click(within(panel).getByRole('button', { name: /Steam/ }))
    await user.click(within(panel).getByRole('button', { name: /Morning breath/ }))
    await user.click(within(panel).getByRole('button', { name: /Paw prints on the rug/ }))
    fireEvent.change(within(panel).getByRole('slider', { name: 'How long paw prints stay' }), { target: { value: '40' } })
    await user.click(within(panel).getByRole('button', { name: /Move them by hand/ }))
    await user.click(within(panel).getByRole('button', { name: 'Put back' }))
    expect(room()).toMatchObject({ shelfGlow: 'on', drink: 'tea', steam: false, pawPrints: false, itemsMovable: false })
    expect(room().itemShifts.mug).toEqual([0, 0])
  })

  it('tunes the focus rhythm and keeps it with the room', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The rituals')
    await user.click(within(panel).getByRole('button', { name: 'Longer focus' }))
    await user.click(within(panel).getByRole('button', { name: 'Shorter focus' }))
    await user.click(within(panel).getByRole('button', { name: 'Longer focus' }))
    await user.click(within(panel).getByRole('button', { name: 'Shorter break' }))
    await user.click(within(panel).getByRole('button', { name: /Dim the light/ }))
    await user.click(within(panel).getByRole('button', { name: /Quiet the sound/ }))
    await user.click(within(panel).getByRole('button', { name: /A soft bell/ }))
    await user.click(within(panel).getByRole('button', { name: 'Reset count' }))
    expect(room().focus).toMatchObject({ work: 30, rest: 4, dim: false, duck: false, bell: false, sessions: 0 })
  })

  it('answers every control in the rituals tab', async () => {
    const { user } = setup()
    const panel = await openPanel(user)
    await panelTab(user, 'The rituals')
    const body = panel.querySelector('.panel-body') as HTMLElement
    for (const button of within(body).getAllByRole('button')) await user.click(button)
    for (const slider of within(body).getAllByRole('slider')) fireEvent.change(slider, { target: { value: '20' } })
    expect(room().focus).toBeTruthy()
  })

  it('runs a session, counts it and steps into the break', async () => {
    vi.useFakeTimers()
    try {
      localStorage.setItem('memento-room', JSON.stringify({
        ...DEFAULT_ROOM,
        focus: { ...DEFAULT_ROOM.focus, work: 5, rest: 1 },
      }))
      setup()
      fireEvent.click(screen.getByRole('button', { name: 'Focus for 5 minutes' }))
      expect(document.querySelector('.focus-pill')).toHaveTextContent(/Focusing/)
      await act(async () => { vi.advanceTimersByTime(301000) })
      expect(room().focus.sessions).toBe(1)
      expect(document.querySelector('.focus-pill')).toHaveTextContent(/A short break/)
      fireEvent.click(screen.getByRole('button', { name: 'Stop focus timer' }))
      expect(document.querySelector('.focus-pill')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('ends the break on its own and hands the room back', async () => {
    vi.useFakeTimers()
    try {
      localStorage.setItem('memento-room', JSON.stringify({
        ...DEFAULT_ROOM,
        focus: { ...DEFAULT_ROOM.focus, work: 5, rest: 1 },
      }))
      setup()
      fireEvent.click(screen.getByRole('button', { name: 'Focus for 5 minutes' }))
      await act(async () => { vi.advanceTimersByTime(301000) })
      expect(document.querySelector('.focus-pill')).toHaveTextContent(/A short break/)

      await act(async () => { vi.advanceTimersByTime(61000) })
      expect(document.querySelector('.focus-pill')).toBeNull()
      expect(toastText()).toContain('Break over — back to the room')
      expect(screen.getByRole('button', { name: 'Focus for 5 minutes' })).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('the shape of the shelves', () => {
  const room = () => stored<Record<string, any>>('memento-room')
  const openShelves = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Customize' }))
    const panel = await waitFor(() => {
      const el = document.querySelector('.customize-panel')
      expect(el).not.toBeNull()
      return el as HTMLElement
    }, { timeout: 5000 })
    await user.click(within(panel).getByRole('tab', { name: 'The shelves' }))
    return panel
  }

  it('switches between even spines and real shapes, and piles books up', async () => {
    const { user } = setup()
    const panel = await openShelves(user)

    await user.click(within(panel).getByRole('button', { name: 'Even spines' }))
    expect(room().bookShapes).toBe('even')
    await user.click(within(panel).getByRole('button', { name: 'Real shapes' }))
    expect(room().bookShapes).toBe('true')

    await user.click(within(panel).getByRole('button', { name: 'Upright' }))
    expect(room().bookStacks).toBe('off')
    await user.click(within(panel).getByRole('button', { name: 'Piles' }))
    expect(room().bookStacks).toBe('many')
    await user.click(within(panel).getByRole('button', { name: 'A few' }))
    expect(room().bookStacks).toBe('few')
  })

  it('turns a bay into a display and sets how many covers it shows', async () => {
    const { user } = setup()
    const panel = await openShelves(user)

    await user.click(within(panel).getByRole('button', { name: 'Turn shelf 1 into a display' }))
    expect(room().faceOut[0]).toBe(true)
    await user.click(within(panel).getByRole('button', { name: 'Turn shelf 1 into a display' }))
    expect(room().faceOut[0]).toBe(false)

    await user.click(within(panel).getByRole('button', { name: '5 covers' }))
    expect(room().faceOutCount).toBe(5)
    await user.click(within(panel).getByRole('button', { name: '3 covers' }))
    expect(room().faceOutCount).toBe(3)
  })

  it('shows the middle shelf as a display out of the box', async () => {
    setup()
    expect(stored<{ faceOut: boolean[] }>('memento-room').faceOut[2]).toBe(true)
  })
})

describe('the state of things, in one click', () => {
  const bookish = (statuses: string[]) =>
    initialItems.filter((entry) => statuses.includes(entry.status) && ['Book', 'Manga', 'Comic'].includes(entry.kind))

  it('narrows the grid to what you are in the middle of, and back again', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    const everything = cards().length

    await user.click(screen.getByRole('button', { name: 'Reading now' }))
    const reading = cardTitles().sort()
    expect(reading).toEqual(bookish(['Reading', 'Watching', 'Playing', 'In rotation']).map((entry) => entry.title).sort())
    expect(reading.length).toBeLessThan(everything)

    await user.click(screen.getByRole('button', { name: 'Finished' }))
    expect(cardTitles().sort()).toEqual(bookish(['Completed']).map((entry) => entry.title).sort())

    await user.click(screen.getByRole('button', { name: 'Finished' }))
    expect(cards().length).toBe(everything)
    expect(screen.getByRole('button', { name: 'Everything' })).toHaveClass('on')
  })

  it('shows a count on every status and forgets the filter when you change room', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    const chip = screen.getByRole('button', { name: 'Reading now' })
    expect(chip).toHaveTextContent(String(bookish(['Reading', 'Watching', 'Playing', 'In rotation']).length))

    await user.click(chip)
    expect(chip).toHaveClass('on')
    await go(user, 'Games')
    expect(screen.getByRole('button', { name: 'Everything' })).toHaveClass('on')
  })

  it('puts a new arrival at the top of Recently added, by the day it arrived', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    const before = cardTitles()[0]

    await user.click(within(document.querySelector('.topbar') as HTMLElement).getByRole('button', { name: /Add to archive/ }))
    await user.type(await screen.findByLabelText('Title'), 'A Book Added Today')
    await user.click(within(document.querySelector('.form-modal') as HTMLElement).getByRole('button', { name: /Add to archive/ }))
    await user.click(screen.getByRole('button', { name: 'Close' }))

    await go(user, 'Books & Manga')
    expect(cardTitles()[0]).toBe('A Book Added Today')
    expect(cardTitles()[1]).toBe(before)
    const saved = stored<Array<{ title: string; addedAt?: string }>>('memento-items')
    expect(saved.find((entry) => entry.title === 'A Book Added Today')?.addedAt).toMatch(/^\d{4}-\d{2}-\d{2}/)
  })
})

describe('the timeline', () => {
  it('gathers the dates by year and month, and opens what you click', async () => {
    const { user } = setup()
    await go(user, 'Timeline')

    expect(await screen.findByRole('heading', { name: /The shape of your/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '2026' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '2025' })).toBeInTheDocument()

    const rows = Array.from(document.querySelectorAll('.timeline-row'))
    expect(rows.length).toBeGreaterThan(20)
    expect(document.querySelector('.timeline-month h3')).toBeTruthy()

    await user.click(rows[0] as HTMLElement)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('counts what each year held and how fast the pages went', async () => {
    const { user } = setup()
    await go(user, 'Timeline')
    await waitFor(() => expect(document.querySelector('.timeline-summary')).toBeInTheDocument())
    const summary = document.querySelector('.timeline-summary') as HTMLElement
    expect(summary).toHaveTextContent('FINISHED PASSES, ALL TIME')
    expect(summary).toHaveTextContent('PAGES A DAY, ON AVERAGE')
    expect(summary.textContent).not.toContain('—')
  })
})

describe('every note in one place', () => {
  const totalNotes = initialItems.reduce((sum, entry) => sum + (entry.notes?.length ?? 0), 0)

  it('lists every kept line and searches inside it', async () => {
    const { user } = setup()
    await go(user, 'Notes')

    await screen.findByRole('textbox', { name: 'Search your notes' })
    expect(document.querySelectorAll('.note-row')).toHaveLength(totalNotes)
    expect(screen.getByText(String(totalNotes), { selector: '.notes-summary b' })).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Search your notes' }), 'mind-killer')
    const rows = Array.from(document.querySelectorAll('.note-row'))
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveTextContent('Fear is the mind-killer.')

    await user.click(rows[0] as HTMLElement)
    expect(screen.getByRole('dialog', { name: /Dune/ })).toBeInTheDocument()
  })

  it('filters the notes by what kind of thing they came from', async () => {
    const { user } = setup()
    await go(user, 'Notes')
    await screen.findByRole('textbox', { name: 'Search your notes' })
    await user.click(screen.getByRole('button', { name: 'Films & TV' }))
    const rows = Array.from(document.querySelectorAll('.note-row'))
    const screenNotes = initialItems
      .filter((entry) => ['Movie', 'TV Series', 'Anime'].includes(entry.kind))
      .reduce((sum, entry) => sum + (entry.notes?.length ?? 0), 0)
    expect(rows).toHaveLength(screenNotes)
  })

  it('changes a note you already kept', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: /^Dune/ }))
    const dialog = screen.getByRole('dialog')

    await user.click(within(dialog).getAllByRole('button', { name: 'Edit note' })[0])
    const box = within(dialog).getByLabelText('Edit this note')
    await user.clear(box)
    await user.type(box, 'The ecology is the whole plot.')
    await user.type(within(dialog).getByLabelText('Where this one is'), 'p. 212')
    await user.click(within(dialog).getByRole('button', { name: 'Mark as a quote' }))
    await user.click(within(dialog).getByRole('button', { name: 'Save note' }))

    expect(within(dialog).getByText('The ecology is the whole plot.')).toBeInTheDocument()
    expect(within(dialog).getByText(/Quote · p\. 212/)).toBeInTheDocument()
    await waitFor(() =>
      expect(
        stored<Array<{ id: string; notes?: Array<{ text: string }> }>>('memento-items')
          .find((entry) => entry.id === 'dune')
          ?.notes?.some((note) => note.text === 'The ecology is the whole plot.'),
      ).toBe(true),
    )
  })

  it('can cancel an edit without changing the note', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: /^Dune/ }))
    const dialog = screen.getByRole('dialog')

    await user.click(within(dialog).getAllByRole('button', { name: 'Edit note' })[0])
    await user.type(within(dialog).getByLabelText('Edit this note'), ' and then some')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel edit' }))
    expect(within(dialog).getByText('The ecology is the plot. Everything else is weather.')).toBeInTheDocument()
  })
})

describe('pages, passes and the dates they leave', () => {
  it('turns a page number into a percentage', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: /^Dune/ }))
    const dialog = screen.getByRole('dialog')

    const page = within(dialog).getByLabelText('Page you are on')
    await user.clear(page)
    await user.type(page, '302')
    expect(within(dialog).getByText('50%')).toBeInTheDocument()
    await waitFor(() => expect(stored<typeof initialItems>('memento-items').find((i) => i.id === 'dune')?.progress).toBe(50))

    await user.tab()
    fireEvent.change(within(dialog).getByRole('slider'), { target: { value: '100' } })
    expect(within(dialog).getByLabelText('Page you are on')).toHaveValue(604)
    await waitFor(() => expect(stored<typeof initialItems>('memento-items').find((i) => i.id === 'dune')?.pages).toBe('604 / 604'))
  })

  it('counts a new book by its pages from the first day', async () => {
    const { user } = setup()
    await user.click(within(document.querySelector('.topbar') as HTMLElement).getByRole('button', { name: /Add to archive/ }))
    await user.type(await screen.findByLabelText('Title'), 'A Book With Pages')
    await user.type(screen.getByLabelText('Pages'), '20 / 200')
    await user.click(within(document.querySelector('.form-modal') as HTMLElement).getByRole('button', { name: /Add to archive/ }))
    const dialog = screen.getByRole('dialog')

    expect(within(dialog).getByLabelText('Page you are on')).toHaveValue(0)
    await user.type(within(dialog).getByLabelText('Page you are on'), '50')
    expect(within(dialog).getByText('25%')).toBeInTheDocument()
    await waitFor(() => {
      const saved = stored<typeof initialItems>('memento-items').find((entry) => entry.title === 'A Book With Pages')
      expect(saved).toMatchObject({ pages: '50 / 200', progress: 25 })
    })
  })

  it('keeps a second reading beside the first instead of overwriting it', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: /^Dune/ }))
    const dialog = screen.getByRole('dialog')

    expect(within(dialog).getAllByText(/^Reading \d$/)).toHaveLength(2)
    await user.click(within(dialog).getByRole('button', { name: 'Add another reading' }))
    expect(within(dialog).getAllByText(/^Reading \d$/)).toHaveLength(3)

    await waitFor(() => {
      const reads = stored<Array<{ id: string; reads?: Array<{ started?: string; finished?: string }> }>>('memento-items')
        .find((entry) => entry.id === 'dune')?.reads
      expect(reads).toHaveLength(3)
      expect(reads?.[0]).toMatchObject({ started: '2026-09-28', finished: '2026-10-19' })
    })

    fireEvent.change(within(dialog).getByLabelText('Started reading, reading 1'), { target: { value: '2026-09-30' } })
    fireEvent.change(within(dialog).getByLabelText('Finished reading, reading 1'), { target: { value: '2026-10-20' } })
    await waitFor(() => {
      const reads = stored<Array<{ id: string; reads?: Array<{ started?: string; finished?: string }> }>>('memento-items')
        .find((entry) => entry.id === 'dune')?.reads
      expect(reads?.[0]).toMatchObject({ started: '2026-09-30', finished: '2026-10-20' })
    })

    await user.click(within(dialog).getByRole('button', { name: 'Remove reading 1' }))
    expect(within(dialog).getAllByText(/^Reading \d$/)).toHaveLength(2)
    await waitFor(() =>
      expect(
        stored<Array<{ id: string; reads?: unknown[] }>>('memento-items').find((entry) => entry.id === 'dune')?.reads,
      ).toHaveLength(2),
    )
  })

  it('marks the open pass as finished today and closes the book', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: /^Dune/ }))
    const dialog = screen.getByRole('dialog')

    await user.click(within(dialog).getByRole('button', { name: 'Finished today' }))
    expect(toastText()).toContain('Marked as finished today')
    await waitFor(() => {
      const saved = stored<typeof initialItems>('memento-items').find((entry) => entry.id === 'dune')
      expect(saved?.status).toBe('Completed')
      expect(saved?.progress).toBe(100)
      expect(saved?.reads?.[(saved?.reads?.length ?? 0) - 1]?.finished).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })
  })

  it('shows the arrival, the last finish and how fast the pages went', async () => {
    const { user } = setup()
    await go(user, 'Books & Manga')
    await user.click(screen.getByRole('button', { name: /^Dune/ }))
    const dialog = screen.getByRole('dialog')

    expect(within(dialog).getByText('ADDED TO ARCHIVE')).toBeInTheDocument()
    expect(within(dialog).getByText('28 November 2026')).toBeInTheDocument()
    expect(within(dialog).getByText('19 October 2026')).toBeInTheDocument()
    expect(within(dialog).getByText(/29 pages a day/)).toBeInTheDocument()
    expect(within(dialog).getByText('2 times')).toBeInTheDocument()
  })
})
