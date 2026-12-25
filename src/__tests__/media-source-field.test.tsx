import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MediaAttachment } from '../types'
import { MediaSourceField } from '../components/MediaSourceField'

const putMediaBlob = vi.hoisted(() => vi.fn(async () => true))
vi.mock('../lib/mediaStore', () => ({ putMediaBlob }))

const file = (name: string, type = '', size = 12) => new File(['x'.repeat(size)], name, { type })

beforeEach(() => {
  putMediaBlob.mockReset()
  putMediaBlob.mockResolvedValue(true)
})

describe('the media source field', () => {
  it('adds local files, shows their role and size, and removes one', async () => {
    const onChange = vi.fn()
    const { rerender } = render(<MediaSourceField attachments={[]} kind="Book" onChange={onChange} />)
    expect(screen.getByText('No source attached yet')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add files' }))
    const input = screen.getByLabelText('Add media files')
    fireEvent.change(input, { target: { files: [file('book.epub', 'application/epub+zip', 2048), file('page.png', 'image/png', 512)] } })
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    const added = onChange.mock.calls[0][0] as MediaAttachment[]
    expect(added.map((entry) => entry.role)).toEqual(['epub', 'image'])
    expect(added[0].name).toBe('book.epub')
    expect(putMediaBlob).toHaveBeenCalledTimes(2)

    rerender(<MediaSourceField attachments={added} kind="Book" onChange={onChange} />)
    expect(screen.getByText('2 files')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Attached sources' })).getByText('EPUB')).toBeInTheDocument()
    expect(screen.getByText('2 KiB')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Remove book.epub' }))
    expect(onChange).toHaveBeenLastCalledWith([added[1]])
  })

  it('skips a duplicate local file and reports a refused write', async () => {
    const existing: MediaAttachment = {
      id: 'm1', name: 'book.epub', mime: 'application/epub+zip', size: 12, role: 'epub', storage: 'local', addedAt: '2026-01-01',
    }
    const onChange = vi.fn()
    const notify = vi.fn()
    const { rerender } = render(<MediaSourceField attachments={[existing]} kind="Book" onChange={onChange} notify={notify} />)
    fireEvent.change(screen.getByLabelText('Add media files'), { target: { files: [file('book.epub', 'application/epub+zip', 12)] } })
    await waitFor(() => expect(putMediaBlob).not.toHaveBeenCalled())
    expect(onChange).not.toHaveBeenCalled()

    putMediaBlob.mockResolvedValueOnce(false)
    rerender(<MediaSourceField attachments={[]} kind="Book" onChange={onChange} notify={notify} />)
    fireEvent.change(screen.getByLabelText('Add media files'), { target: { files: [file('broken.mp3', 'audio/mpeg', 10)] } })
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Could not store broken.mp3', 'error'))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('adds a direct link with an automatic or chosen role', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<MediaSourceField attachments={[]} kind="Music Album" onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Media URL'), { target: { value: 'https://example.com/track.mp3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add URL' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0][0]).toMatchObject({ name: 'track.mp3', role: 'audio', storage: 'url' })
    expect(screen.getByLabelText('Media URL')).toHaveValue('')

    await user.selectOptions(screen.getByLabelText('Source type'), 'video')
    fireEvent.change(screen.getByLabelText('Media URL'), { target: { value: 'https://example.com/stream' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add URL' }))
    expect(onChange.mock.calls[1][0][0]).toMatchObject({ role: 'video', storage: 'url' })
  })

  it('rejects an invalid or already attached link', () => {
    const onChange = vi.fn()
    const notify = vi.fn()
    const existing: MediaAttachment = {
      id: 'm1', name: 'track.mp3', mime: 'audio/mpeg', size: 0, role: 'audio', storage: 'url', url: 'https://example.com/track.mp3', addedAt: '2026-01-01',
    }
    const { rerender } = render(<MediaSourceField attachments={[]} kind="Music Album" onChange={onChange} notify={notify} />)
    fireEvent.change(screen.getByLabelText('Media URL'), { target: { value: 'not a link' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add URL' }))
    expect(notify).toHaveBeenCalledWith('That link is not valid', 'error')
    expect(onChange).not.toHaveBeenCalled()

    rerender(<MediaSourceField attachments={[existing]} kind="Music Album" onChange={onChange} notify={notify} />)
    fireEvent.change(screen.getByLabelText('Media URL'), { target: { value: 'https://example.com/track.mp3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add URL' }))
    expect(notify).toHaveBeenCalledWith('Already attached', 'error')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('ignores an empty file choice', () => {
    const onChange = vi.fn()
    render(<MediaSourceField attachments={[]} kind="Book" onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Add media files'), { target: { files: [] } })
    expect(onChange).not.toHaveBeenCalled()
  })
})
