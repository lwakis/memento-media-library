import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from '../App'

vi.mock('../Room3D', () => ({ default: () => <div data-testid="room"/> }))

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('memento-onboarding', 'done')
  window.history.replaceState(null, '', '/')
})

describe('the documentation pass in the running app', () => {
  it('offers the first-run guide on an empty archive and remembers the skip', () => {
    localStorage.removeItem('memento-onboarding')
    localStorage.setItem('memento-items', '[]')
    localStorage.setItem('memento-tour', 'done')
    render(<App/>)
    const dialog = screen.getByRole('dialog', { name: 'Welcome guide' })
    expect(dialog).toHaveTextContent('1 / 4')
    fireEvent.click(screen.getAllByRole('button', { name: 'Skip guide' })[0])
    expect(screen.queryByRole('dialog', { name: 'Welcome guide' })).not.toBeInTheDocument()
    expect(localStorage.getItem('memento-onboarding')).toBe('done')
  })

  it('does not show the guide again once it is done', () => {
    localStorage.setItem('memento-items', '[]')
    localStorage.setItem('memento-onboarding', 'done')
    render(<App/>)
    expect(screen.queryByRole('dialog', { name: 'Welcome guide' })).not.toBeInTheDocument()
  })

  it('wires every documented export button', async () => {
    const create = vi.fn(() => 'blob:test')
    const revoke = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    render(<App/>)
    fireEvent.click(within(document.querySelector('.sidebar') as HTMLElement).getByRole('button', { name: 'Settings' }))
    await waitFor(() => expect(document.querySelector('.settings-card:not([aria-busy])')).toBeInTheDocument(), { timeout: 5000 })
    for (const name of ['Export CSV', 'Reading history', 'Goodreads CSV', 'Letterboxd CSV']) {
      fireEvent.click(await screen.findByRole('button', { name }, { timeout: 5000 }))
    }
    expect(create).toHaveBeenCalledTimes(4)
    await waitFor(() => expect(revoke).toHaveBeenCalledTimes(4), { timeout: 2000 })
  })

  it('shows the build identity on About and keeps the docs reachable', () => {
    render(<App/>)
    fireEvent.click(screen.getByRole('button', { name: 'About this archive' }))
    expect(document.querySelector('.about-foot')?.textContent).toMatch(/Memento \d+\.\d+\.\d+/)
    expect(screen.getByRole('link', { name: 'User guide (English)' })).toBeInTheDocument()
  })
})
