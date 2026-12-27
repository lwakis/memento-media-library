import { createRef } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { ItemSheet } from '../components/ItemSheet'
import type { Item } from '../types'

vi.mock('../Room3D', () => ({ default: () => <div data-testid="room" /> }))

beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('memento-onboarding', 'done')
  window.history.replaceState(null, '', '/')
})

describe('own media in the archive', () => {
  it('opens the reader from an object card and closes it again', async () => {
    const item: Item = {
      id: 'own-book', title: 'My Own Book', kind: 'Book', creator: 'Me', year: '2026', cover: '', spine: '#9b7955',
      status: 'Reading', rating: 0, detail: '', genre: 'Notes', date: 'Jan 01', color: '#9b7955',
      media: [{ id: 'm1', name: 'store', mime: 'text/uri-list', size: 0, role: 'link', storage: 'url', url: 'https://example.com/store', addedAt: '2026-01-01' }],
    }
    localStorage.setItem('memento-items', JSON.stringify([item]))
    const user = userEvent.setup()
    render(<App />)
    await user.click(within(document.querySelector('.sidebar') as HTMLElement).getByRole('button', { name: 'Library' }))
    await user.click(screen.getByRole('button', { name: /My Own Book/ }))
    const detail = screen.getByRole('dialog', { name: 'My Own Book' })
    await user.click(within(detail).getByRole('button', { name: 'Open' }))
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2))
    const dialogs = screen.getAllByRole('dialog')
    const viewer = dialogs[dialogs.length - 1] as HTMLElement
    expect(within(viewer).getByRole('link', { name: /Open/ })).toHaveAttribute('href', 'https://example.com/store')
    await user.click(within(viewer).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1))
  })

  it('continues reading from the card when progress is underway', async () => {
    const item: Item = {
      id: 'own-book', title: 'My Own Book', kind: 'Book', creator: 'Me', year: '2026', cover: '', spine: '#9b7955',
      status: 'Reading', rating: 0, detail: '', genre: 'Notes', date: 'Jan 01', color: '#9b7955', progress: 40,
      media: [{ id: 'm1', name: 'store', mime: 'text/uri-list', size: 0, role: 'link', storage: 'url', url: 'https://example.com/store', addedAt: '2026-01-01' }],
    }
    localStorage.setItem('memento-items', JSON.stringify([item]))
    const user = userEvent.setup()
    render(<App />)
    await user.click(within(document.querySelector('.sidebar') as HTMLElement).getByRole('button', { name: 'Library' }))
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1))
    expect(screen.getByRole('dialog', { name: 'My Own Book' })).toBeInTheDocument()
  })

  it('opens the room player from an audio object and keeps the room in view', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
    try {
      const item: Item = {
        id: 'own-record', title: 'My Record', kind: 'Music Album', creator: 'Me', year: '2026', cover: '', spine: '#9b7955',
        status: 'In rotation', rating: 0, detail: '', genre: 'Test', date: 'Jan 01', color: '#9b7955',
        media: [{ id: 'a1', name: '01.mp3', mime: 'audio/mpeg', size: 0, role: 'audio', storage: 'url', url: 'https://example.com/01.mp3', addedAt: '2026-01-01' }],
      }
      localStorage.setItem('memento-items', JSON.stringify([item]))
      const user = userEvent.setup()
      render(<App />)
      await user.click(within(document.querySelector('.sidebar') as HTMLElement).getByRole('button', { name: 'Library' }))
      await user.click(screen.getByRole('button', { name: /My Record/ }))
      const detail = screen.getByRole('dialog', { name: 'My Record' })
      await user.click(within(detail).getByRole('button', { name: 'Listen in the room' }))
      const player = await screen.findByRole('region', { name: 'Room player' })
      expect(window.location.hash).toBe('#/room')
      expect(within(player).getByText('My Record')).toBeInTheDocument()
      expect(within(player).getByText('01.mp3')).toBeInTheDocument()
      await waitFor(() => expect(play).toHaveBeenCalled())
    } finally {
      play.mockRestore()
      pause.mockRestore()
    }
  })

  it('saves a direct source attached in the add form', async () => {
    const onSave = vi.fn()
    render(
      <ItemSheet
        sheet="add"
        initial={{ kind: 'Book', status: 'Want to read', rating: 0 }}
        leaving={false}
        formRef={createRef<HTMLDivElement>()}
        onClose={vi.fn()}
        items={[]}
        scanSupported={false}
        onSave={onSave}
        onOpenDupe={vi.fn()}
        notify={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Piranesi' } })
    fireEvent.change(screen.getByLabelText('Media URL'), { target: { value: 'https://example.com/piranesi.epub' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add URL' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add to archive' }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0].media).toEqual([
      expect.objectContaining({ name: 'piranesi.epub', role: 'epub', storage: 'url', url: 'https://example.com/piranesi.epub' }),
    ])
  })
})
