import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'

const stored = <T,>(key: string): T => JSON.parse(localStorage.getItem(key) ?? 'null') as T
const toast = () => document.querySelector('.toast')?.textContent ?? ''
const seed = (values: Record<string, string>) => Object.entries(values).forEach(([key, value]) => localStorage.setItem(key, value))

async function toSettings(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /Settings/i }))
  await waitFor(() => expect(document.querySelector('.settings-card:not([aria-busy])')).toBeInTheDocument(), { timeout: 5000 })
}

beforeEach(() => { localStorage.clear(); localStorage.setItem('memento-onboarding', 'done') })

describe('lifecycle controls (573, 574, 575, 589)', () => {
  it('offers an export action inside the clear-data confirmation', async () => {
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    await user.click(await screen.findByRole('button', { name: 'Clear local data' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Export first')
    expect(dialog.querySelector('button')?.parentElement?.textContent).toContain('Export now')
    expect(within(dialog).getByRole('button', { name: 'Clear local data' })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(stored('memento-items')).not.toBeNull()
  })

  it('clears caches, snapshots and the schema stamp together with the archive', async () => {
    localStorage.setItem('memento.covers.test', '{}')
    localStorage.setItem('memento-snapshot.1', JSON.stringify({ at: '2026-01-01', items: [], shelves: [] }))
    localStorage.setItem('memento-schema', '1')
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    await user.click(await screen.findByRole('button', { name: 'Clear local data' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Clear local data' }))
    await waitFor(() => expect(localStorage.getItem('memento-items')).toBeNull())
    expect(localStorage.getItem('memento.covers.test')).toBeNull()
    expect(localStorage.getItem('memento-snapshot.1')).toBeNull()
    expect(localStorage.getItem('memento-snapshot')).toBeNull()
    expect(localStorage.getItem('memento-onboarding')).toBeNull()
    expect(localStorage.getItem('memento-schema')).toBeNull()
  })

  it('asks before emptying the trash and offers Undo', async () => {
    seed({ 'memento-trash': JSON.stringify([{ id: 't1', at: new Date().toISOString(), items: [], shelves: [] }]) })
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    await user.click(await screen.findByRole('button', { name: 'Empty trash' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog.textContent).toContain('Undo brings them back for 12 seconds')
    await user.click(dialog.querySelector('button.add-btn') as HTMLButtonElement)
    await waitFor(() => expect(JSON.parse(localStorage.getItem('memento-trash') ?? '[]')).toHaveLength(0))
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(JSON.parse(localStorage.getItem('memento-trash') ?? '[]')).toHaveLength(1))
  })

  it('replays the guide without clearing the archive', async () => {
    seed({
      'memento-onboarding': 'done',
      'memento-items': '[]',
    })
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    await user.click(await screen.findByRole('button', { name: 'Replay guide' }))
    await waitFor(() => expect(localStorage.getItem('memento-onboarding')).toBeNull())
    expect(toast()).toContain('guide will start again')
  })

  it('lists three restore points when more than one snapshot exists', async () => {
    seed({
      'memento-snapshot': JSON.stringify({ at: '2026-01-03', items: [], shelves: [] }),
      'memento-snapshot.1': JSON.stringify({ at: '2026-01-02', items: [], shelves: [] }),
      'memento-snapshot.2': JSON.stringify({ at: '2026-01-01', items: [], shelves: [] }),
    })
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    expect(await screen.findByRole('button', { name: 'Restore latest snapshot' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Restore' })).toHaveLength(3)
  })

  it('refuses an archive from a newer version', async () => {
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    const input = document.querySelector('.archive-import input') as HTMLInputElement
    fireEvent.change(input, {
      target: { files: [new File([JSON.stringify({ app: 'memento', version: 2, items: [] })], 'future.json')] },
    })
    await waitFor(() => expect(toast()).toContain('newer version of Memento'))
  })

  it('offers merge as an alternative to replacing a non-empty library', async () => {
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    const input = document.querySelector('.archive-import input') as HTMLInputElement
    fireEvent.change(input, {
      target: { files: [new File([JSON.stringify({ app: 'memento', version: 1, items: [{ id: 'new', title: 'Imported', kind: 'Book', status: 'Read' }] })], 'a.json')] },
    })
    const merge = await screen.findByRole('button', { name: 'Merge instead' })
    expect(screen.getByRole('button', { name: 'Replace library' })).toBeInTheDocument()
    await user.click(merge)
    await waitFor(() => expect(toast()).toContain('1 new, 0 updated'))
  })
})

describe('settings extras (diagnostics, install, snapshots, tour)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('opens diagnostics, copies them and closes the dialog', async () => {
    const user = userEvent.setup()
    /* user-event installs its own clipboard stub, so spy after setup */
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<App />)
    await toSettings(user)
    await user.click(await screen.findByRole('button', { name: 'Diagnostics' }))
    const dialog = await screen.findByRole('dialog', { name: 'Diagnostics' })
    expect(dialog.querySelector('pre')?.textContent).toContain('userAgent')
    await user.click(screen.getByRole('button', { name: 'Copy diagnostics' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(String(writeText.mock.calls[0][0])).toContain('userAgent')
    expect(toast()).toContain('Diagnostics copied')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Diagnostics' })).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Diagnostics' }))
    await screen.findByRole('dialog', { name: 'Diagnostics' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Diagnostics' })).not.toBeInTheDocument())
  })

  it('offers the install button only when the browser announces it', async () => {
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument()
    const prompt = vi.fn().mockResolvedValue(undefined)
    const event = new Event('beforeinstallprompt')
    Object.assign(event, { prompt })
    act(() => { window.dispatchEvent(event) })
    await user.click(await screen.findByRole('button', { name: 'Install app' }))
    expect(prompt).toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument())
  })

  it('restores a dated snapshot from the list after confirmation', async () => {
    seed({
      'memento-snapshot': JSON.stringify({ at: '2026-01-03', items: [], shelves: [] }),
      'memento-snapshot.1': JSON.stringify({ at: '2026-01-02', items: [], shelves: [] }),
      'memento-snapshot.2': JSON.stringify({ at: '2026-01-01', items: [], shelves: [] }),
    })
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    const restores = await screen.findAllByRole('button', { name: 'Restore' })
    await user.click(restores[1])
    const dialog = await screen.findByRole('alertdialog')
    await user.click(dialog.querySelector('button.add-btn') as HTMLButtonElement)
    await waitFor(() => expect(toast()).toContain('Snapshot restored'))
  })

  it('brings the room tour back from settings', async () => {
    seed({ 'memento-tour': 'done' })
    const user = userEvent.setup()
    render(<App />)
    await toSettings(user)
    await user.click(await screen.findByRole('button', { name: 'Show room tour again' }))
    await waitFor(() => expect(toast()).toContain('Room tour will start again'))
    expect(localStorage.getItem('memento-tour')).toBeNull()
  })
})
