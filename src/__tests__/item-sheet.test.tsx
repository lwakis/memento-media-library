import { createRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ItemSheet } from '../components/ItemSheet'
import type { Item } from '../types'

const dune: Item = {
  id: 'dune', title: 'Dune', creator: 'Frank Herbert', kind: 'Book', year: '1965', cover: '', spine: '#9b7955',
  status: 'Want to read', rating: 0, detail: '', genre: 'Sci-fi', date: 'Jan 01', color: '#9b7955',
}

const base = (over: Partial<Parameters<typeof ItemSheet>[0]> = {}) => ({
  sheet: 'add' as const,
  initial: { kind: 'Book', status: 'Want to read', rating: 0 } as Partial<Item>,
  leaving: false,
  formRef: createRef<HTMLDivElement>(),
  onClose: vi.fn(),
  items: [] as Item[],
  scanSupported: true,
  onSave: vi.fn(),
  onOpenDupe: vi.fn(),
  notify: vi.fn(),
  ...over,
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('the item sheet', () => {
  it('saves a new object and an edited one', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const add = base({ onSave })
    const { unmount } = render(<ItemSheet {...add} />)
    /* change events, not per-key typing: the form only cares about the final value,
       and a controlled field can drop or repeat a keystroke when the machine is busy */
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Piranesi' } })
    fireEvent.change(screen.getByLabelText('Author / creator'), { target: { value: 'Susanna Clarke' } })
    await user.click(screen.getByRole('button', { name: 'Add to archive' }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][0]).toMatchObject({ title: 'Piranesi', creator: 'Susanna Clarke', kind: 'Book' })
    expect(onSave.mock.calls[0][1]).toBe(true)
    unmount()

    const onEdit = vi.fn()
    render(<ItemSheet {...base({ sheet: 'edit', initial: { ...dune }, onSave: onEdit })} />)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(onEdit.mock.calls[0][1]).toBe(false)
    expect(onEdit.mock.calls[0][0]).toMatchObject({ id: 'dune', title: 'Dune' })
  })

  it('explains what is wrong instead of saving an empty title', async () => {
    const user = userEvent.setup()
    const notify = vi.fn()
    const onSave = vi.fn()
    render(<ItemSheet {...base({ notify, onSave })} />)
    await user.click(screen.getByRole('button', { name: 'Add to archive' }))
    expect(notify).toHaveBeenCalledWith('Title: A title is needed.', 'error')
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('A title is needed')
  })

  it('offers to open a duplicate or add another copy', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onOpenDupe = vi.fn()
    render(<ItemSheet {...base({ items: [dune], onSave, onOpenDupe })} />)
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Dune' } })
    await user.click(screen.getByRole('button', { name: 'Add to archive' }))
    expect(onSave).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Open it' }))
    expect(onOpenDupe).toHaveBeenCalledWith(dune)
    await user.click(screen.getByRole('button', { name: 'Add another copy' }))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0][1]).toBe(true)
  })

  it('reads a barcode when the browser supports it and explains every miss', async () => {
    const stop = vi.fn()
    const stream = { getTracks: () => [{ stop }] }
    const detect = vi.fn().mockResolvedValueOnce([{ rawValue: '9780143127796' }]).mockResolvedValueOnce([])
    vi.stubGlobal('BarcodeDetector', class { detect = detect })
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockResolvedValue(stream) },
    })
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    const user = userEvent.setup()
    const notify = vi.fn()
    render(<ItemSheet {...base({ notify })} />)
    await user.click(screen.getByRole('button', { name: /Scan barcode/ }))
    await waitFor(() => expect(screen.getByLabelText('ISBN')).toHaveValue('9780143127796'))
    expect(notify).toHaveBeenCalledWith('Scanned 9780143127796')
    expect(stop).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: /Scan barcode/ }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith('No barcode found — try again'))

    vi.stubGlobal('BarcodeDetector', undefined)
    await user.click(screen.getByRole('button', { name: /Scan barcode/ }))
    expect(notify).toHaveBeenCalledWith('Barcode scanning is not available in this browser')
  })

  it('reports a refused camera and a refused clipboard', async () => {
    vi.stubGlobal('BarcodeDetector', class { detect = vi.fn() })
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia: vi.fn().mockRejectedValue(new Error('denied')) },
    })
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: vi.fn().mockRejectedValue(new Error('blocked')) },
    })
    const notify = vi.fn()
    const onClose = vi.fn()
    render(<ItemSheet {...base({ notify, onClose })} />)
    await user.click(screen.getByRole('button', { name: /Scan barcode/ }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Camera access was not granted'))
    await user.click(screen.getByRole('button', { name: /Paste from clipboard/ }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Clipboard is not available here', 'error'))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalled()
  })
})
