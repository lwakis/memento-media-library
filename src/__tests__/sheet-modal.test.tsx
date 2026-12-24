import { createRef, useState, type ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Item } from '../types'
import { SheetModal } from '../components/SheetModal'

type Props = ComponentProps<typeof SheetModal>

const item = (patch: Partial<Item> = {}): Item => ({
  id: 'i1', title: 'Dune', creator: 'Frank Herbert', kind: 'Book', year: '1965', cover: '', spine: '#9b7955',
  status: 'Want to read', rating: 0, detail: '', genre: 'Sci-fi', date: 'Jan 01', color: '#9b7955', ...patch,
})

const base = (): Props => ({
  sheet: 'add', leaving: false, formRef: createRef<HTMLDivElement>(), onClose: vi.fn(),
  shelfEdit: null, shelfName: '', onShelfName: vi.fn(), shelfDesc: '', onShelfDesc: vi.fn(), onSaveShelf: vi.fn(),
  pickQuery: '', onPickQuery: vi.fn(), currentShelf: undefined, pickMatches: [], onToggleOnShelf: vi.fn(), items: [],
  draft: { kind: 'Book', status: 'Want to read', rating: 0 }, onDraft: vi.fn(), issues: {}, dupe: null,
  scanSupported: true, onScan: vi.fn(), onPasteError: vi.fn(), onOpenDupe: vi.fn(), onSaveDraft: vi.fn(),
})

/** keeps the draft in state so typing behaves like it does inside the app */
function mount(overrides: Partial<Props> = {}) {
  const props = { ...base(), ...overrides }
  function Host() {
    const [draft, setDraft] = useState<Partial<Item>>(overrides.draft ?? { kind: 'Book', status: 'Want to read', rating: 0 })
    return <SheetModal {...props} draft={draft} onDraft={(next) => {
      setDraft(next as Partial<Item>)
      if (overrides.onDraft) overrides.onDraft(next as never)
    }} />
  }
  return { props, ...render(<Host />) }
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('the shelf sheet', () => {
  it('names a shelf and saves it', async () => {
    const user = userEvent.setup()
    const { props } = mount({ sheet: 'shelf', shelfName: 'Rainy days', shelfDesc: 'Films', shelfEdit: 's1' })
    expect(screen.getByText('EDIT THIS SHELF')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Shelf name'), '!')
    expect(props.onShelfName).toHaveBeenCalled()
    await user.type(screen.getByLabelText('A little description'), '!')
    expect(props.onShelfDesc).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(props.onSaveShelf).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(props.onClose).toHaveBeenCalled()
  })

  it('offers the empty archive note and the search box when filling a shelf', async () => {
    const user = userEvent.setup()
    const { props, rerender } = mount({ sheet: 'fill', items: [] })
    expect(screen.getByText(/Your archive is empty/)).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Search your collection…'), { target: { value: 'du' } })
    expect(props.onPickQuery).toHaveBeenCalledWith('du')

    const shelf = { id: 's1', name: 'Favourites', subtitle: '', ids: ['i1'], tone: 'walnut' }
    const next = { ...base(), sheet: 'fill' as const, items: [item()], pickMatches: [item()], currentShelf: shelf, onToggleOnShelf: vi.fn(), onClose: vi.fn() }
    rerender(<SheetModal {...next} />)
    await user.click(screen.getByRole('button', { name: /Dune/ }))
    expect(next.onToggleOnShelf).toHaveBeenCalledWith('i1')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(next.onClose).toHaveBeenCalled()
  })
})

describe('the object sheet', () => {
  it('edits every field on the form', async () => {
    const user = userEvent.setup()
    const { props } = mount({ draft: { kind: 'Book', status: 'Want to read', rating: 0, customFields: [{ label: 'Shelf', value: 'A' }] } })
    const type = async (label: string, value: string) => {
      const field = screen.getByLabelText(label)
      await user.clear(field)
      await user.type(field, value)
      return field
    }

    await type('Title', 'Piranesi')
    await type('Year', '2020')
    await type('Author / creator', 'Susanna Clarke')
    fireEvent.change(screen.getByPlaceholderText('https://...'), { target: { value: 'https://covers.example/p.jpg' } })
    await user.selectOptions(screen.getByLabelText('Media type'), 'Manga')
    await user.selectOptions(screen.getByLabelText('Status'), 'Reading')
    await user.selectOptions(screen.getByLabelText('Personal rating'), '4')
    await type('Pages', '272 / 272')
    await type('Genre', 'Fantasy')
    await type('Genres (comma separated)', 'fantasy, mystery')
    await type('Series', 'Runs')
    await type('Volume', '2')
    await type('ISBN', '9780143127796')
    await user.click(screen.getByRole('button', { name: /Scan barcode/ }))
    expect(props.onScan).toHaveBeenCalled()
    await type('Publisher', 'Bloomsbury')
    await user.selectOptions(screen.getByLabelText('Format'), 'Paperback')
    await type('Language of the edition', 'English')
    await type('Where it lives', 'Living room')
    await type('Lent to', 'Anna')
    await type('What it cost', '12 €')
    await type('Started', '2026-01-01')
    await type('Finished', '2026-01-09')
    await type('Description', 'A house that is not a house.')

    const [fieldName] = screen.getAllByLabelText('Field name')
    await user.type(fieldName, 's')
    const [fieldValue] = screen.getAllByLabelText('Value')
    await user.type(fieldValue, 'b')
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    await user.click(screen.getByRole('button', { name: /Add a field/ }))

    await user.type(screen.getByLabelText('Add a tag'), 'classic{enter}')

    await user.click(screen.getByRole('button', { name: 'Add to archive' }))
    expect(props.onSaveDraft).toHaveBeenCalled()
  })

  it('shows validation messages and the duplicate note with both ways out', async () => {
    const user = userEvent.setup()
    const dupe = item()
    const { props } = mount({ issues: { title: 'A title is needed' }, dupe })
    expect(screen.getAllByRole('alert')[0]).toHaveTextContent('A title is needed')
    await user.click(screen.getByRole('button', { name: 'Open it' }))
    expect(props.onOpenDupe).toHaveBeenCalledWith(dupe)
    await user.click(screen.getByRole('button', { name: 'Add another copy' }))
    expect(props.onSaveDraft).toHaveBeenCalledWith(true)
  })

  it('pastes from the clipboard into the empty seats', async () => {
    const user = userEvent.setup()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { readText: vi.fn().mockResolvedValue('https://example.com/dune') },
    })
    mount()
    await user.click(screen.getByRole('button', { name: /Paste from clipboard/ }))
    await waitFor(() => expect(screen.getByLabelText('Description')).toHaveValue('https://example.com/dune'))
  })

  it('takes the automatic lookup when the title matches exactly', async () => {
    const reply = (body: unknown) => ({ ok: true, json: async () => body })
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/search.json')
      ? reply({ docs: [{ key: '/works/OL1W', title: 'Piranesi', author_name: ['Susanna Clarke'], first_publish_year: 2020, cover_i: 1, number_of_pages_median: 272, subject: ['genre:fantasy'], edition_count: 23 }] })
      : reply({ description: 'A house that is not a house.' }))))
    const user = userEvent.setup()
    mount()
    await user.type(screen.getByLabelText('Title'), 'Piranesi')
    await waitFor(() => expect(screen.getByLabelText('Author / creator')).toHaveValue('Susanna Clarke'), { timeout: 3000 })
  })

  it('shows the saving label while editing', () => {
    mount({ sheet: 'edit' })
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument()
    expect(screen.getByText('Refine this memory.')).toBeInTheDocument()
  })
})
