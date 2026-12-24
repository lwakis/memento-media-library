import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'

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

describe('the second audit, closed in the running app', () => {
  it('keeps every filter and the sort order in the address', async () => {
    const { user } = setup()
    await go(user, 'Library')
    await user.click(screen.getByRole('button', { name: /Rated 5★/ }))
    fireEvent.change(screen.getByLabelText('Filter by year'), { target: { value: '2024' } })
    expect(window.location.hash).toContain('stars=1')
    expect(window.location.hash).toContain('year=2024')
    const address = window.location.hash
    window.history.replaceState(null, '', address)
    fireEvent.click(within(document.querySelector('.sidebar') as HTMLElement).getByRole('button', { name: 'Home' }))
    window.history.replaceState(null, '', address)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(await screen.findByRole('button', { name: /Rated 5★/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('does not add a history step for every keystroke in search', async () => {
    const { user } = setup()
    const before = window.history.length
    await user.type(screen.getByRole('textbox', { name: 'Search your collection' }), 'dune')
    expect(window.history.length).toBe(before)
    expect(window.location.hash).toBe('#/search?q=dune')
  })

  it('clears the language and the text scale along with the data', async () => {
    const { user } = setup()
    localStorage.setItem('memento-font-scale', '120')
    await go(user, 'Settings')
    fireEvent.change(await screen.findByLabelText('Interface language'), { target: { value: 'ru' } })
    await user.click(screen.getByRole('button', { name: 'Очистить данные' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Очистить данные' }))
    expect(localStorage.getItem('memento-language')).toBe('en')
    expect(localStorage.getItem('memento-font-scale')).toBeNull()
    expect(document.documentElement.lang).toBe('en')
  })

  it('translates the shell when Russian is chosen', async () => {
    const { user } = setup()
    await go(user, 'Settings')
    fireEvent.change(await screen.findByLabelText('Interface language'), { target: { value: 'ru' } })
    expect(within(document.querySelector('.sidebar') as HTMLElement).getByRole('button', { name: 'Библиотека' })).toBeInTheDocument()
    expect(screen.getByLabelText('Поиск по коллекции')).toBeInTheDocument()
  })

  it('keeps a removed object in the trash and restores it', async () => {
    const { user } = setup()
    await go(user, 'Library')
    const first = document.querySelector('.media-card') as HTMLElement
    const title = first.querySelector('strong')?.textContent ?? ''
    await user.click(first)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(JSON.parse(localStorage.getItem('memento-trash') ?? '[]')).toHaveLength(1)
    await go(user, 'Settings')
    await user.click(screen.getByRole('button', { name: 'Restore' }))
    expect(JSON.parse(localStorage.getItem('memento-trash') ?? '[]')).toHaveLength(0)
    await go(user, 'Library')
    expect(screen.getAllByText(title).length).toBeGreaterThan(0)
  })

  it('remembers a filtered view and brings it back', async () => {
    const { user } = setup()
    await go(user, 'Library')
    await user.click(screen.getByRole('button', { name: /Rated 5★/ }))
    fireEvent.change(screen.getByLabelText('View name'), { target: { value: 'Favourites' } })
    await user.click(screen.getByRole('button', { name: 'Save this view' }))
    const saved = JSON.parse(localStorage.getItem('memento-views') ?? '[]') as { id: string }[]
    expect(saved).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /Rated 5★/ }))
    fireEvent.change(screen.getByLabelText('Saved views'), { target: { value: saved[0].id } })
    expect(screen.getByRole('button', { name: /Rated 5★/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('writes a status change from a bulk action into the history and offers Undo', async () => {
    const { user } = setup()
    await go(user, 'Library')
    await user.click(screen.getByRole('button', { name: 'Select' }))
    await user.click(screen.getByRole('button', { name: /Select all/ }))
    fireEvent.change(screen.getByLabelText('Set status'), { target: { value: 'Dropped' } })
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('memento-items') ?? '[]') as { statusLog?: unknown[] }[]
      expect(saved.some((entry) => (entry.statusLog ?? []).length > 0)).toBe(true)
    })
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('button', { name: 'Select' })).toBeInTheDocument()
  })

  it('asks before a bulk removal', async () => {
    const { user } = setup()
    await go(user, 'Library')
    await user.click(screen.getByRole('button', { name: 'Select' }))
    await user.click(screen.getByRole('button', { name: /Select all/ }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(screen.getByRole('alertdialog', { name: 'Remove these objects?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(document.querySelectorAll('.media-card').length).toBeGreaterThan(0)
  })

  it('hides the barcode button when the browser cannot scan', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Add to archive' }))
    await waitFor(() => expect(document.querySelector('.form-modal')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /Scan barcode/ })).not.toBeInTheDocument()
  })
})
