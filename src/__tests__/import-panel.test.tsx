import userEvent from '@testing-library/user-event'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ImportPanel } from '../components/ImportPanel'
import { initialItems } from '../data/collection'
import { importCsv } from '../lib/importers'

vi.mock('../lib/importers', () => ({ importCsv: vi.fn() }))

const read = vi.mocked(importCsv)
const input = () => screen.getByLabelText('Import a Goodreads or Letterboxd CSV')

describe('the import panel', () => {
  beforeEach(() => {
    read.mockReset()
    localStorage.clear()
  })

  it('does nothing when no file was chosen', () => {
    render(<ImportPanel onImport={vi.fn()} />)
    fireEvent.change(input(), { target: { files: [] } })
    expect(read).not.toHaveBeenCalled()
    expect(screen.queryByText(/ready/)).not.toBeInTheDocument()
  })

  it('shows the reason a file was refused', async () => {
    read.mockImplementation(() => {
      throw new Error('That service is not supported')
    })
    const user = userEvent.setup()
    render(<ImportPanel onImport={vi.fn()} />)
    await user.upload(input(), new File(['a,b\n1,2'], 'notes.csv', { type: 'text/csv' }))
    await waitFor(() => expect(screen.getByText('That service is not supported')).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: /Add to archive/ })).not.toBeInTheDocument()
  })

  it('falls back to a plain message when the failure is not an Error', async () => {
    read.mockImplementation(() => {
      throw 'unreadable'
    })
    const user = userEvent.setup()
    render(<ImportPanel onImport={vi.fn()} />)
    await user.upload(input(), new File(['x'], 'broken.csv', { type: 'text/csv' }))
    await waitFor(() => expect(screen.getByText('That file could not be read')).toBeInTheDocument())
  })

  it('previews a long Letterboxd run and counts the rows it skipped', async () => {
    read.mockReturnValue({ items: initialItems.slice(0, 5), source: 'letterboxd', skipped: 3 })
    const user = userEvent.setup()
    render(<ImportPanel onImport={vi.fn()} />)
    await user.upload(input(), new File(['x'], 'watched.csv', { type: 'text/csv' }))
    await waitFor(() => expect(screen.getByText(/films ready/)).toBeInTheDocument())
    expect(screen.getByText(/3 rows skipped/)).toBeInTheDocument()
    expect(screen.getByText('and 2 more…')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /Add to archive/ })).getByText('Add to archive')).toBeInTheDocument()
  })

  it('will not add an empty preview', async () => {
    read.mockReturnValue({ items: [], source: 'goodreads', skipped: 0 })
    const user = userEvent.setup()
    render(<ImportPanel onImport={vi.fn()} />)
    await user.upload(input(), new File(['x'], 'empty.csv', { type: 'text/csv' }))
    await waitFor(() => expect(screen.getByText(/books ready/)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Add to archive/ })).toBeDisabled()
  })

  it('hands the preview to the library and reports what happened', async () => {
    const items = initialItems.slice(0, 4)
    read.mockReturnValue({ items, source: 'goodreads', skipped: 0 })
    const onImport = vi.fn(() => '4 added')
    const user = userEvent.setup()
    render(<ImportPanel onImport={onImport} />)
    await user.upload(input(), new File(['x'], 'goodreads_library_export.csv', { type: 'text/csv' }))
    await waitFor(() => expect(screen.getByText(/books ready/)).toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /Add to archive/ }))
    expect(onImport).toHaveBeenCalledWith(items, 'goodreads')
    expect(screen.getByText('4 added')).toBeInTheDocument()
    expect(screen.queryByText(/ready/)).not.toBeInTheDocument()
  })
})
