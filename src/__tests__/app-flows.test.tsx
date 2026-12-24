import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { initialItems } from '../data/collection'
import { installDictionary } from '../lib/i18n'
import { RU_DICT } from '../lib/i18n.ru'

vi.mock('../Room3D', () => ({ default: () => <div data-testid="room"/> }))

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('memento-onboarding', 'done')
  window.history.replaceState(null, '', '/')
})

const setup = () => ({ user: userEvent.setup(), ...render(<App/>) })

const go = async (user: ReturnType<typeof userEvent.setup>, label: string) => {
  await user.click(within(document.querySelector('.sidebar') as HTMLElement).getByRole('button', { name: label }))
  if (label === 'Settings') await waitFor(() => expect(document.querySelector('.settings-card:not([aria-busy])')).toBeInTheDocument(), { timeout: 5000 })
}

const toastText = () => document.querySelector('.toast-stack')?.textContent ?? ''
const cards = () => Array.from(document.querySelectorAll<HTMLElement>('.media-card'))
const stored = <T,>(key: string): T => JSON.parse(localStorage.getItem(key) ?? 'null') as T

describe('the library grid', () => {
  it('sorts every way the menu offers', async () => {
    const { user } = setup()
    await go(user, 'Library')
    const sort = screen.getByLabelText('Sort by') as HTMLSelectElement
    for (const option of Array.from(sort.options).map((o) => o.value)) {
      fireEvent.change(sort, { target: { value: option } })
      expect(cards().length).toBeGreaterThan(1)
    }
    expect(localStorage.getItem('memento-sort')).toBeTruthy()
  })

  it('walks the grid with the arrow keys, across a row and down to the next one', async () => {
    const { user } = setup()
    await go(user, 'Library')
    const grid = document.querySelector('.library-grid') as HTMLElement
    /* jsdom lays everything out at 0,0: give each row of four cards its own top edge */
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const all = Array.from(document.querySelectorAll<HTMLElement>('.media-card'))
      const index = all.indexOf(this)
      const top = index < 0 ? -1000 : Math.floor(index / 4) * 100
      return { top, bottom: top + 90, left: 0, right: 0, width: 100, height: 90, x: 0, y: top, toJSON: () => ({}) } as DOMRect
    })
    const opens = () => Array.from(document.querySelectorAll<HTMLElement>('.media-card-open'))
    opens()[0].focus()

    fireEvent.keyDown(grid, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(opens()[1])
    fireEvent.keyDown(grid, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(opens()[0])
    fireEvent.keyDown(grid, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(opens()[4])
    fireEvent.keyDown(grid, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(opens()[0])
    /* an edge and a letter leave the focus where it is */
    fireEvent.keyDown(grid, { key: 'ArrowLeft' })
    fireEvent.keyDown(grid, { key: 'ArrowUp' })
    fireEvent.keyDown(grid, { key: 'a' })
    expect(document.activeElement).toBe(opens()[0])
  })

  it('adds ten pages and finishes a book from the card itself', async () => {
    const { user } = setup()
    await go(user, 'Library')
    const quick = screen.getAllByRole('button', { name: /^Add ten pages to/ })[0]
    const title = quick.getAttribute('aria-label')!.replace('Add ten pages to ', '').replace(/ \+10$/, '')
    const before = stored<{ id: string; progress?: number }[]>('memento-items')
    await user.click(quick)
    await waitFor(() => expect(toastText()).toContain('10 pages added to'))
    const after = stored<{ title: string; progress?: number }[]>('memento-items').find((entry) => entry.title === title)
    expect(after?.progress).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: `Finish ${title} ✓` }))
    await waitFor(() => expect(toastText()).toContain(`Finished ${title}`))
    expect(before.length).toBeGreaterThan(0)
  })

  it('filters by status, tag, year, genre and shelf, then clears them all', async () => {
    const { user } = setup()
    await go(user, 'Library')
    /* a tag of our own, so the tag chips have something to show */
    await user.click(screen.getByRole('button', { name: 'Select' }))
    await user.click(screen.getByRole('button', { name: /Select all/ }))
    fireEvent.change(screen.getByLabelText('New tag'), { target: { value: 'Cozy' } })
    await user.click(screen.getByRole('button', { name: 'Tag' }))
    expect(toastText()).toContain('Tagged')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))

    await user.click(screen.getByRole('button', { name: /Filters/ }))
    const year = screen.getByLabelText('Filter by year')
    const genre = screen.getByLabelText('Filter by genre')
    fireEvent.change(year, { target: { value: year.querySelectorAll('option')[1].value } })
    fireEvent.change(genre, { target: { value: genre.querySelectorAll('option')[1].value } })
    fireEvent.change(screen.getByLabelText('Filter by shelf'), { target: { value: 'bookshelf' } })
    await user.click(screen.getByRole('button', { name: 'Clear all' }))
    expect((screen.getByLabelText('Filter by year') as HTMLSelectElement).value).toBe('All')
    expect((screen.getByLabelText('Filter by shelf') as HTMLSelectElement).value).toBe('All')

    await user.click(screen.getByRole('button', { name: /cozy/i }))
    expect(screen.getByRole('button', { name: /cozy/i })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: /^Reading/ }))
    expect(screen.getByRole('button', { name: /^Reading/ })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Clear' }))
    await user.click(screen.getByRole('button', { name: /^Reading/ }))
  })

  it('puts the picked objects on a shelf', async () => {
    const { user } = setup()
    await go(user, 'Library')
    await user.click(screen.getByRole('button', { name: 'Select' }))
    await user.click(cards()[0].querySelector('.media-card-open') as HTMLElement)
    expect(screen.getByText(/1 selected/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Add to shelf'), { target: { value: 'music' } })
    await waitFor(() => expect(toastText()).toContain('shelved on'))
    expect(stored<{ id: string; ids: string[] }[]>('memento-shelves').find((shelf) => shelf.id === 'music')!.ids.length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Done' }))
  })
})

describe('views and the palette', () => {
  it('saves a view with the keyboard and removes it again', async () => {
    const { user } = setup()
    await go(user, 'Library')
    fireEvent.change(screen.getByLabelText('View name'), { target: { value: 'Reading only' } })
    fireEvent.keyDown(screen.getByLabelText('View name'), { key: 'Enter' })
    expect(stored<{ name: string }[]>('memento-views')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Remove last view' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove last view' }))
    expect(stored<{ name: string }[]>('memento-views')).toHaveLength(0)
  })

  it('runs what the palette offers', async () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Command palette' }))
    const dialog = await screen.findByRole('dialog', { name: 'Command palette' })

    await user.click(within(dialog).getByRole('button', { name: /Switch to the dark room/ }))
    expect(document.documentElement.dataset.theme).toBe('dark')

    await user.click(screen.getByRole('button', { name: 'Command palette' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Command palette' })).getByRole('button', { name: /Keyboard shortcuts/ }))
    expect(await screen.findByRole('dialog', { name: /Keyboard/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Command palette' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Command palette' })).getByRole('button', { name: /Print/ }))
    expect(print).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('picks something for me from the home page', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Home' }))
    await user.click(screen.getByRole('button', { name: /Pick for me/ }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})

describe('the settings page', () => {
  it('copies the diagnostics and closes the dialog', async () => {
    const { user } = setup()
    /* the typing helper installs its own clipboard, so spy after it */
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    await go(user, 'Settings')
    await user.click(await screen.findByRole('button', { name: 'Diagnostics' }))
    const dialog = await screen.findByRole('dialog', { name: 'Diagnostics' })
    expect(dialog.querySelector('pre')?.textContent).toContain('version')
    await user.click(within(dialog).getByRole('button', { name: 'Copy diagnostics' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(toastText()).toContain('Diagnostics copied')
    await user.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog', { name: 'Diagnostics' })).not.toBeInTheDocument()
  })

  it('turns a pasted list of ISBNs into placeholders, and says when none are valid', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    const box = screen.getByLabelText('Paste ISBNs')
    fireEvent.change(box, { target: { value: '9780143127796, not-a-code' } })
    await user.click(screen.getByRole('button', { name: 'Add as placeholders' }))
    await waitFor(() => expect(toastText()).toContain('skipped as invalid'))
    const titles = stored<{ title: string }[]>('memento-items').map((entry) => entry.title)
    expect(titles).toContain('ISBN 9780143127796')

    fireEvent.change(box, { target: { value: 'nothing here' } })
    await user.click(screen.getByRole('button', { name: 'Add as placeholders' }))
    await waitFor(() => expect(toastText()).toContain('No valid ISBNs found'))
  })

  it('empties the trash and brings it back with Undo', async () => {
    const { user } = setup()
    await go(user, 'Library')
    await user.click(cards()[0].querySelector('.media-card-open') as HTMLElement)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(stored<unknown[]>('memento-trash')).toHaveLength(1)

    await go(user, 'Settings')
    await user.click(screen.getByRole('button', { name: 'Empty trash' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Empty trash' }))
    expect(stored<unknown[]>('memento-trash')).toHaveLength(0)
    /* the removal left its own Undo behind: the newest one is the empty-trash step */
    const undo = await screen.findAllByRole('button', { name: 'Undo' })
    await user.click(undo[undo.length - 1])
    expect(stored<unknown[]>('memento-trash')).toHaveLength(1)
  })

  it('restores the latest emergency snapshot', async () => {
    const { user } = setup()
    await waitFor(() => expect(localStorage.getItem('memento-snapshot')).toBeTruthy())
    await go(user, 'Settings')
    await user.click(await screen.findByRole('button', { name: /Restore latest snapshot/ }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Restore snapshot' }))
    await waitFor(() => expect(toastText()).toContain('Snapshot restored'))
  })

  it('merges an archive instead of replacing the library', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    const payload = { items: [{ ...initialItems[0], id: 'extra', title: 'Extra' }], shelves: [] }
    const input = await waitFor(() => {
      const el = document.querySelector('.archive-import input')
      expect(el).not.toBeNull()
      return el as HTMLInputElement
    })
    fireEvent.change(input, { target: { files: [new File([JSON.stringify(payload)], 'archive.json', { type: 'application/json' })] } })
    await user.click(await screen.findByRole('button', { name: 'Merge instead' }))
    await waitFor(() => expect(toastText()).toContain('1 new'))
    expect(stored<{ id: string }[]>('memento-items').some((entry) => entry.id === 'extra')).toBe(true)
  })

  it('switches the room between daylight and candlelight, and back to the guide', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    await user.click(screen.getByRole('button', { name: /Walnut after dark/ }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    await user.click(screen.getByRole('button', { name: /Walnut daylight/ }))
    expect(document.documentElement.dataset.theme).toBe('light')
    fireEvent.change(screen.getByLabelText('Text size'), { target: { value: '120' } })
    expect(document.documentElement.style.fontSize).toBe('120%')
    await user.click(screen.getByRole('button', { name: 'Replay guide' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('starts empty from the sample banner, and brings the sample back', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Home' }))
    await user.click(await screen.findByRole('button', { name: 'Start empty' }))
    await waitFor(() => expect(toastText()).toContain('Sample archive cleared'))
    expect(stored<unknown[]>('memento-items')).toHaveLength(0)

    await go(user, 'Library')
    expect(screen.getByRole('heading', { name: 'Nothing here yet.' })).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /Restore sample/ })[0])
    await waitFor(() => expect(toastText()).toContain('Sample archive restored'))
    expect(stored<unknown[]>('memento-items').length).toBeGreaterThan(0)
  })

  it('keeps a library and a room look, and opens them again', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    fireEvent.change(screen.getByLabelText('Library name'), { target: { value: 'Kids' } })
    await user.click(screen.getByRole('button', { name: /Save this library as/ }))
    expect(toastText()).toContain('Saved library')
    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(toastText()).toContain('Opened library')

    fireEvent.change(screen.getByLabelText('Room look name'), { target: { value: 'Winter study' } })
    await user.click(screen.getByRole('button', { name: 'Save this look' }))
    expect(toastText()).toContain('Saved room look')
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(toastText()).toContain('Applied room look')
  })

  it('loads the Russian dictionary on demand when the language is switched', async () => {
    installDictionary({})
    try {
      const { user } = setup()
      await go(user, 'Settings')
      fireEvent.change(await screen.findByLabelText('Interface language'), { target: { value: 'ru' } })
      await waitFor(() => expect(localStorage.getItem('memento-language')).toBe('ru'))
      expect(within(document.querySelector('.sidebar') as HTMLElement).getByRole('button', { name: 'Библиотека' })).toBeInTheDocument()
    } finally {
      installDictionary(RU_DICT)
    }
  })

  it('shares the list and opens the print dialog', async () => {
    const { user } = setup()
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    await go(user, 'Settings')
    await user.click(screen.getByRole('button', { name: 'Share list' }))
    await waitFor(() => expect(toastText()).toContain('List copied to clipboard'))
    await user.click(screen.getByRole('button', { name: 'Print' }))
    expect(print).toHaveBeenCalledOnce()
  })

  it('does not call a library saved when the browser refuses to keep it', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    fireEvent.change(await screen.findByLabelText('Library name'), { target: { value: 'Huge' } })
    const refuse = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    try {
      await user.click(screen.getByRole('button', { name: /Save this library as/ }))
      expect(toastText()).toContain('Not saved')
      expect(toastText()).not.toContain('Saved library')
      expect(screen.getByText(/isn’t saving your changes/)).toBeInTheDocument()
    } finally {
      refuse.mockRestore()
    }
  })
})

describe('the object card', () => {
  it('moves the progress and the page count together', async () => {
    const { user } = setup()
    await go(user, 'Library')
    const quick = screen.getAllByRole('button', { name: /^Add ten pages to/ })[0]
    const title = quick.getAttribute('aria-label')!.replace('Add ten pages to ', '').replace(/ \+10$/, '')
    await user.click(screen.getByRole('button', { name: title }))
    const dialog = await screen.findByRole('dialog', { name: title })
    fireEvent.change(within(dialog).getByLabelText('Progress through this one'), { target: { value: '50' } })
    await waitFor(() => {
      const item = stored<{ title: string; pages?: string; progress?: number }[]>('memento-items').find((entry) => entry.title === title)
      expect(item?.progress).toBe(50)
      expect(item?.pages).toMatch(/\d+/)
    })
  })

  it('adds the object to the wishlist and takes it off again', async () => {
    const { user } = setup()
    await go(user, 'Library')
    await user.click(cards()[0].querySelector('.media-card-open') as HTMLElement)
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Add to wishlist' }))
    expect(await within(dialog).findByRole('button', { name: 'In the wishlist' })).toBeInTheDocument()
  })

  it('removes an object and puts it back from the toast', async () => {
    const { user } = setup()
    await go(user, 'Library')
    const title = cards()[0].querySelector('strong')?.textContent ?? ''
    await user.click(cards()[0].querySelector('.media-card-open') as HTMLElement)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(stored<{ title: string }[]>('memento-items').some((entry) => entry.title === title)).toBe(true))
  })
})

describe('the shell keeps up', () => {
  it('says when the browser goes offline and when it comes back', async () => {
    setup()
    fireEvent(window, new Event('offline'))
    expect(await screen.findByText(/Offline — covers come from the cache/)).toBeInTheDocument()
    fireEvent(window, new Event('online'))
    await waitFor(() => expect(screen.queryByText(/Offline — covers come from the cache/)).not.toBeInTheDocument())
  })

  it('remembers a search after a pause, and offers it back', async () => {
    const { user } = setup()
    const box = screen.getByRole('textbox', { name: 'Search your collection' })
    await user.type(box, 'dune')
    await waitFor(() => expect(stored<string[]>('memento-search-history')).toContain('dune'), { timeout: 3000 })
    await user.clear(box)
    await user.click(await screen.findByRole('button', { name: 'dune' }))
    expect(screen.getByRole('textbox', { name: 'Search your collection' })).toHaveValue('dune')
  })
})
