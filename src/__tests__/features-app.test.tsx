import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { encryptBackup } from '../lib/backupCrypto'
import { makeItem } from '../test/factories'

vi.mock('../Room3D', () => ({ default: () => <div data-testid="room3d" /> }))

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('memento-onboarding', 'done')
  localStorage.setItem('memento-tour', 'done')
})

const seedLibrary = () => {
  localStorage.setItem('memento-items', JSON.stringify([
    makeItem({ id: 'a', title: 'Dune', creator: 'Frank Herbert', status: 'Want to read', genre: 'Sci-fi', rating: 5 }),
    makeItem({ id: 'b', title: 'Next', creator: 'Someone', status: 'Want to read', genre: 'Sci-fi', rating: 0 }),
  ]))
  localStorage.setItem('memento-shelves', JSON.stringify([{ id: 'bookshelf', name: 'Bookshelf', subtitle: 'Home', ids: ['a', 'b'], tone: 'walnut' }]))
}

describe('new features in the running app', () => {
  it('opens a shared link as a draft', async () => {
    window.history.replaceState(null, '', '/?title=Dune&text=Frank%20Herbert#/room')
    render(<App />)
    const title = await screen.findByLabelText('Title')
    expect((title as HTMLInputElement).value).toBe('Dune')
    expect((screen.getByLabelText('Author / creator') as HTMLInputElement).value).toBe('Frank Herbert')
    expect(window.location.search).toBe('')
  })

  it('pastes from the clipboard into the add form', async () => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: vi.fn().mockResolvedValue('9780131103627') } })
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Add to archive/ }))
    fireEvent.click(await screen.findByRole('button', { name: /Paste from clipboard/ }))
    await waitFor(() => expect((screen.getByLabelText('ISBN') as HTMLInputElement).value).toBe('9780131103627'))
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: vi.fn().mockRejectedValue(new Error('no')) } })
    fireEvent.click(screen.getByRole('button', { name: /Paste from clipboard/ }))
    await waitFor(() => expect(document.querySelector('.toast.is-error')).toBeTruthy())
  })

  it('runs commands from the palette', async () => {
    seedLibrary()
    const user = userEvent.setup()
    render(<App />)
    fireEvent.keyDown(window, { key: 'p', ctrlKey: true })
    const input = await screen.findByLabelText('Find a command')
    await user.type(input, 'settings')
    const list = screen.getByRole('listbox', { name: 'Commands' })
    fireEvent.click(within(list).getByRole('button', { name: /Settings/ }))
    await waitFor(() => expect(screen.getByText('Make it yours.')).toBeTruthy())
  })

  it('runs a palette command on the archive as it is now', async () => {
    seedLibrary()
    const blobs: Blob[] = []
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (blob: Blob) => { blobs.push(blob); return 'blob:x' } })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const user = userEvent.setup()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Library/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Dune' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Edit details' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'Title' }, { timeout: 5000 }), { target: { value: 'Dune Messiah' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(localStorage.getItem('memento-items')).toContain('Dune Messiah'))
    fireEvent.keyDown(window, { key: 'p', ctrlKey: true })
    const input = await screen.findByLabelText('Find a command')
    await user.type(input, 'export')
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(blobs.length).toBeGreaterThan(0))
    expect(await blobs[blobs.length - 1].text()).toContain('Dune Messiah')
    await waitFor(() => expect(screen.queryByLabelText('Find a command')).toBeNull())
  })

  it('adds to the wishlist, picks a gift and removes it', async () => {
    seedLibrary()
    const user = userEvent.setup()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Library/ }))
    const card = await screen.findByRole('button', { name: 'Dune' })
    await user.click(card)
    fireEvent.click(await screen.findByRole('button', { name: 'Add to wishlist' }))
    expect(screen.getByRole('button', { name: 'In the wishlist' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.click(screen.getByRole('button', { name: /Smart lists/ }))
    expect(await screen.findByText('The wishlist')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Pick a gift/ }))
    const removes = screen.getAllByRole('button', { name: /Remove Dune/ })
    fireEvent.click(removes[removes.length - 1])
    expect(screen.getByText(/Nothing on the wishlist yet/)).toBeTruthy()
  })

  it('creates a challenge and shows progress', async () => {
    seedLibrary()
    const user = userEvent.setup()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Smart lists/ }))
    await user.type(screen.getByLabelText('Challenge title'), 'Classics')
    await user.type(screen.getByLabelText('Challenge tag'), 'classic')
    fireEvent.click(screen.getByRole('button', { name: /Create challenge/ }))
    expect(screen.getByText('Classics')).toBeTruthy()
    expect(screen.getByText(/0 \/ 12/)).toBeTruthy()
  })

  it('saves, opens and removes a library copy and a room look', async () => {
    seedLibrary()
    const user = userEvent.setup()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }))
    await screen.findByText('Libraries in this browser')
    await user.type(screen.getByLabelText('Library name'), 'Home')
    fireEvent.click(screen.getByRole('button', { name: /Save this library as/ }))
    expect(document.querySelector('.profile-list')?.textContent).toContain('Home')
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    fireEvent.click(screen.getByRole('button', { name: /Remove Home/ }))
    await user.type(screen.getByLabelText('Room look name'), 'Winter')
    fireEvent.click(screen.getByRole('button', { name: /Save this look/ }))
    expect(document.querySelector('.room-look-list')?.textContent).toContain('Winter')
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    fireEvent.click(screen.getByRole('button', { name: /Remove Winter/ }))
  })

  it('toggles accessibility preferences on the document', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }))
    const contrast = await screen.findByRole('checkbox', { name: /High contrast/ })
    fireEvent.click(contrast)
    await waitFor(() => expect(document.documentElement.dataset.contrast).toBe('high'))
    fireEvent.click(screen.getByRole('checkbox', { name: /Easy-reading type/ }))
    await waitFor(() => expect(document.documentElement.dataset.readable).toBe('on'))
  })

  it('exports an encrypted backup and restores one', async () => {
    seedLibrary()
    const createObjectURL = vi.fn(() => 'blob:x')
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const user = userEvent.setup()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }))
    const pass = await screen.findByLabelText('Backup passphrase')
    await user.type(pass, 'secret-pass')
    fireEvent.click(screen.getByRole('button', { name: /Export encrypted/ }))
    await waitFor(() => expect(screen.getByText('Encrypted backup saved')).toBeTruthy())
    const box = await encryptBackup(JSON.stringify({ app: 'memento', version: 1, items: [makeItem({ id: 'z', title: 'Encrypted' })], shelves: [] }), 'secret-pass')
    const input = screen.getByLabelText('Import encrypted backup')
    fireEvent.change(input, { target: { files: [new File([JSON.stringify(box)], 'enc.json', { type: 'application/json' })] } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Restore this backup' })).toBeTruthy(), { timeout: 5000 })
    fireEvent.click(screen.getByRole('button', { name: 'Restore this backup' }))
    await waitFor(() => expect(screen.getByText('Encrypted backup restored')).toBeTruthy())
  })

  it('imports a Calibre csv and reviews the year', async () => {
    seedLibrary()
    const user = userEvent.setup()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }))
    await user.upload(await screen.findByLabelText('Import Calibre CSV'), new File(['Title,Authors\nCalibre Book,Someone\n'], 'calibre.csv', { type: 'text/csv' }))
    await waitFor(() => expect(localStorage.getItem('memento-items')).toContain('Calibre Book'))
    fireEvent.click(screen.getByRole('button', { name: /Statistics/ }))
    expect(await screen.findByText('The year in review')).toBeTruthy()
  })

  it('opens files handed over by the system', async () => {
    let consumer: ((params: { files: { getFile: () => Promise<File> }[] }) => void) | null = null
    Object.defineProperty(window, 'launchQueue', { configurable: true, value: { setConsumer: (cb: typeof consumer) => { consumer = cb } } })
    render(<App />)
    expect(consumer).toBeTruthy()
    const archive = JSON.stringify({ app: 'memento', version: 1, items: [makeItem({ id: 'handed', title: 'Handed over' })], shelves: [] })
    await act(async () => {
      consumer!({ files: [{ getFile: async () => new File([archive], 'memento-archive.json', { type: 'application/json' }) }] })
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    await waitFor(() => expect(localStorage.getItem('memento-items')).toContain('Handed over'))
    delete (window as unknown as Record<string, unknown>).launchQueue
  })

  it('stamps a new arrival with the local day, even just after midnight', async () => {
    seedLibrary()
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date(2026, 11, 19, 0, 30))
      render(<App />)
      fireEvent.click(screen.getByRole('button', { name: /Add to archive/ }))
      const form = await waitFor(() => {
        const el = document.querySelector('.form-modal')
        expect(el).not.toBeNull()
        return el as HTMLElement
      }, { timeout: 5000 })
      fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Midnight Book' } })
      fireEvent.click(within(form).getByRole('button', { name: /Add to archive/ }))
      await act(async () => { await Promise.resolve() })
      const saved = JSON.parse(localStorage.getItem('memento-items') || '[]') as { title: string; addedAt?: string }[]
      expect(saved.find((entry) => entry.title === 'Midnight Book')?.addedAt).toBe('2026-12-19')
    } finally {
      vi.useRealTimers()
    }
  })

  it('spins the roulette and recommends from the shelves', async () => {
    seedLibrary()
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /Home/ }))
    const roulette = await screen.findAllByRole('button', { name: /Pick for me/ })
    fireEvent.click(roulette[0])
    await waitFor(() => expect(document.querySelector('.detail-modal')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    const rec = document.querySelector('.recommend-card')
    if (rec) fireEvent.click(rec)
    expect(document.querySelector('.recommend-section')).toBeTruthy()
  })
})
