import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RichText } from '../components/RichText'
import { CommandPalette } from '../components/CommandPalette'
import { PasteButton } from '../components/PasteButton'
import { A11yPanel } from '../components/A11yPanel'
import { Recommendations } from '../components/Recommendations'
import { RouletteButton } from '../components/RouletteButton'
import { CalibreImport } from '../components/CalibreImport'
import { YearReview } from '../components/YearReview'
import { WishlistPanel } from '../components/WishlistPanel'
import { Challenges } from '../components/Challenges'
import { ProfilesPanel } from '../components/ProfilesPanel'
import { RoomLooks } from '../components/RoomLooks'
import { EncryptedBackup } from '../components/EncryptedBackup'
import { encryptBackup } from '../lib/backupCrypto'
import { makeItem, makeShelf } from '../test/factories'
import { DEFAULT_ROOM } from '../room/config'

const item = makeItem({ id: 'i1', title: 'Dune', creator: 'Frank Herbert', genre: 'Sci-fi', rating: 5, status: 'Completed', finished: '2025-02-01' })

describe('rich notes', () => {
  it('renders formatting and resolves [[links]]', () => {
    const onOpen = vi.fn()
    const { rerender } = render(<RichText text={'a **b** *c* `d` [[Dune]] [[Missing]]'} items={[item]} onOpen={onOpen} />)
    expect(screen.getByText('b').tagName).toBe('STRONG')
    expect(screen.getByText('c').tagName).toBe('EM')
    expect(screen.getByText('d').tagName).toBe('CODE')
    fireEvent.click(screen.getByRole('button', { name: 'Dune' }))
    expect(onOpen).toHaveBeenCalledWith(item)
    expect(screen.getByText('Missing').className).toContain('missing')
    rerender(<RichText text="[[Dune]]" items={[item]} />)
    expect(screen.queryByRole('button', { name: 'Dune' })).toBeNull()
  })
})

describe('command palette', () => {
  it('filters, navigates with the keyboard and runs a command', () => {
    const run = vi.fn()
    const close = vi.fn()
    const commands = [
      { id: 'a', label: 'Add object', hint: 'New', group: 'Actions', run },
      { id: 'b', label: 'Settings', hint: 'Open', group: 'Navigate', run: vi.fn() },
    ]
    const { rerender } = render(<CommandPalette open commands={commands} onClose={close} />)
    const list = screen.getByRole('listbox', { name: 'Commands' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'ArrowUp' })
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(run).toHaveBeenCalledTimes(1)
    expect(close).toHaveBeenCalled()
    const input = screen.getByLabelText('Find a command')
    fireEvent.change(input, { target: { value: 'zzz' } })
    expect(screen.getByText('No command matches that.')).toBeTruthy()
    fireEvent.keyDown(list, { key: 'Enter' })
    fireEvent.change(input, { target: { value: 'settings' } })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    fireEvent.keyDown(list, { key: 'ArrowUp' })
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }))
    expect(close).toHaveBeenCalledTimes(2)
    act(() => { rerender(<CommandPalette open={false} commands={commands} onClose={close} />) })
  })
  it('drives the list from the search field, the way a keyboard user does', () => {
    const first = vi.fn()
    const second = vi.fn()
    const close = vi.fn()
    const commands = [
      { id: 'a', label: 'Add object', hint: 'New', group: 'Actions', run: first },
      { id: 'b', label: 'Settings', hint: 'Open', group: 'Navigate', run: second },
    ]
    render(<CommandPalette open commands={commands} onClose={close} />)
    const input = screen.getByLabelText('Find a command')
    expect(input).toHaveFocus()
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()
    expect(close).toHaveBeenCalled()
  })
})

describe('clipboard paste button', () => {
  it('reads the clipboard and reports failures', async () => {
    const onPaste = vi.fn()
    const onError = vi.fn()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: vi.fn().mockResolvedValue('9780131103627') } })
    render(<PasteButton onPaste={onPaste} onError={onError} />)
    fireEvent.click(screen.getByRole('button', { name: /Paste from clipboard/ }))
    await waitFor(() => expect(onPaste).toHaveBeenCalledWith({ isbn: '9780131103627', url: '', title: '', creator: '' }))
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText: vi.fn().mockRejectedValue(new Error('no')) } })
    fireEvent.click(screen.getByRole('button', { name: /Paste from clipboard/ }))
    await waitFor(() => expect(onError).toHaveBeenCalled())
  })
})

describe('accessibility panel', () => {
  it('toggles both switches', () => {
    const onChange = vi.fn()
    render(<A11yPanel value={{ contrast: false, readable: false }} onChange={onChange} />)
    fireEvent.click(screen.getByRole('checkbox', { name: /High contrast/ }))
    expect(onChange).toHaveBeenCalledWith({ contrast: true, readable: false })
    fireEvent.click(screen.getByRole('checkbox', { name: /Easy-reading type/ }))
    expect(onChange).toHaveBeenCalledWith({ contrast: false, readable: true })
  })
})

describe('recommendations and roulette', () => {
  it('shows suggestions and opens one', () => {
    const onOpen = vi.fn()
    const items = [
      makeItem({ id: 'loved', title: 'Loved', status: 'Completed', rating: 5, genre: 'Sci-fi' }),
      makeItem({ id: 'next', title: 'Next', status: 'Want to read', genre: 'Sci-fi', rating: 0 }),
    ]
    render(<Recommendations items={items} onOpen={onOpen} />)
    fireEvent.click(screen.getByRole('button', { name: /Next/ }))
    expect(onOpen).toHaveBeenCalledWith(items[1])
    const { container } = render(<Recommendations items={[makeItem({ id: 'x', status: 'Completed' })]} onOpen={onOpen} />)
    expect(container.querySelector('.recommend-section')).toBeNull()
  })
  it('spins a waiting item or reports an empty shelf', () => {
    const onPick = vi.fn()
    const onEmpty = vi.fn()
    const waiting = makeItem({ id: 'w', title: 'Waiting', status: 'Want to read' })
    const { rerender } = render(<RouletteButton items={[waiting]} onPick={onPick} onEmpty={onEmpty} />)
    fireEvent.click(screen.getByRole('button', { name: /Pick for me/ }))
    expect(onPick).toHaveBeenCalledWith(waiting)
    rerender(<RouletteButton items={[]} onPick={onPick} onEmpty={onEmpty} />)
    fireEvent.click(screen.getByRole('button', { name: /Pick for me/ }))
    expect(onEmpty).toHaveBeenCalled()
  })
})

describe('calibre import', () => {
  it('parses a csv and reports empty files', async () => {
    const onImport = vi.fn()
    const user = userEvent.setup()
    render(<CalibreImport onImport={onImport} />)
    const input = screen.getByLabelText('Import Calibre CSV')
    fireEvent.change(input, { target: { files: [] } })
    expect(onImport).not.toHaveBeenCalled()
    await user.upload(input, new File(['Title,Authors\nDune,Frank Herbert\n'], 'calibre.csv', { type: 'text/csv' }))
    await waitFor(() => expect(onImport).toHaveBeenCalled())
    expect(onImport.mock.calls[0][0][0].title).toBe('Dune')
    expect(screen.getByText(/found/)).toBeTruthy()
    await user.upload(input, new File(['Title\n'], 'empty.csv', { type: 'text/csv' }))
    await waitFor(() => expect(screen.getByText('No rows found in that CSV')).toBeTruthy())
  })
})

describe('year in review', () => {
  it('switches years and shares a summary', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'share', { configurable: true, value: share })
    const items = [
      item,
      makeItem({ id: 'i2', title: 'Old', status: 'Completed', finished: '2024-03-01', rating: 5, pages: '100 / 200' }),
      makeItem({ id: 'i3', title: 'Open', status: 'Reading', progress: 50, pages: '50 / 100' }),
    ]
    render(<YearReview items={items} focusMinutes={30} />)
    fireEvent.change(screen.getByLabelText('Review year'), { target: { value: '2024' } })
    expect(screen.getAllByText(/2024/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /Share summary/ }))
    await waitFor(() => expect(share).toHaveBeenCalled())
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    fireEvent.click(screen.getByRole('button', { name: /Share summary/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    Object.defineProperty(navigator, 'share', { configurable: true, value: vi.fn().mockRejectedValue(new Error('no')) })
    fireEvent.click(screen.getByRole('button', { name: /Share summary/ }))
    await waitFor(() => expect(share).toHaveBeenCalled())
  })
})

describe('wishlist, challenges, profiles, room looks', () => {
  it('handles wishes', () => {
    const onRemove = vi.fn()
    const onPick = vi.fn()
    const onEmpty = vi.fn()
    const wishes = [{ id: 'w1', title: 'Wish', kind: 'Book', price: '¥10', added: '2026-01-01' }]
    const { rerender } = render(<WishlistPanel wishes={wishes} onRemove={onRemove} onPick={onPick} onEmpty={onEmpty} />)
    fireEvent.click(screen.getByRole('button', { name: /Pick a gift/ }))
    expect(onPick).toHaveBeenCalledWith(wishes[0])
    fireEvent.click(screen.getByRole('button', { name: /Remove Wish/ }))
    expect(onRemove).toHaveBeenCalledWith('w1')
    rerender(<WishlistPanel wishes={[]} onRemove={onRemove} onPick={onPick} onEmpty={onEmpty} />)
    fireEvent.click(screen.getByRole('button', { name: /Pick a gift/ }))
    expect(onEmpty).toHaveBeenCalled()
  })
  it('creates, exports, imports and removes challenges', async () => {
    const onChange = vi.fn()
    const createObjectURL = vi.fn(() => 'blob:x')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL })
    const { rerender } = render(<Challenges items={[item]} challenges={[]} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: /Create challenge/ }))
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Challenge title'), { target: { value: 'Classics' } })
    fireEvent.change(screen.getByLabelText('Challenge tag'), { target: { value: '#classic' } })
    fireEvent.change(screen.getByLabelText('Challenge target'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: /Create challenge/ }))
    expect(onChange).toHaveBeenCalled()
    const challenge = onChange.mock.calls[0][0][0]
    expect(challenge.title).toBe('Classics')
    rerender(<Challenges items={[item]} challenges={[challenge]} onChange={onChange} />)
    expect(screen.getByText(/0 \/ 2/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Export Classics/ }))
    expect(createObjectURL).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Remove Classics/ }))
    expect(onChange).toHaveBeenLastCalledWith([])
    fireEvent.click(screen.getByRole('button', { name: /Import challenge/ }))
    const input = screen.getByLabelText('Import challenge')
    const file = new File([JSON.stringify({ app: 'memento-challenge', title: 'Imported', target: 3 })], 'c.json', { type: 'application/json' })
    fireEvent.change(input, { target: { files: [file] } })
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(3))
    const bad = new File(['not json'], 'bad.json', { type: 'application/json' })
    fireEvent.change(input, { target: { files: [bad] } })
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(3))
    fireEvent.change(input, { target: { files: [] } })
  })
  it('saves, opens and removes profiles and room looks', () => {
    const onSave = vi.fn()
    const onLoad = vi.fn()
    const onRemove = vi.fn()
    const profiles = [{ id: 'p1', name: 'Home', items: [item], shelves: [makeShelf({ id: 's1' })] }]
    const { rerender } = render(<ProfilesPanel profiles={profiles} onSave={onSave} onLoad={onLoad} onRemove={onRemove} />)
    fireEvent.click(screen.getByRole('button', { name: /Save this library as/ }))
    expect(onSave).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Library name'), { target: { value: 'Kids' } })
    fireEvent.click(screen.getByRole('button', { name: /Save this library as/ }))
    expect(onSave).toHaveBeenCalledWith('Kids')
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(onLoad).toHaveBeenCalledWith('p1')
    fireEvent.click(screen.getByRole('button', { name: /Remove Home/ }))
    expect(onRemove).toHaveBeenCalledWith('p1')
    rerender(<ProfilesPanel profiles={[]} onSave={onSave} onLoad={onLoad} onRemove={onRemove} />)
    expect(screen.getByText(/Only one library so far/)).toBeTruthy()

    const lookSave = vi.fn()
    const lookApply = vi.fn()
    const lookRemove = vi.fn()
    const presets = [{ id: 'r1', name: 'Winter', config: DEFAULT_ROOM }]
    const looks = render(<RoomLooks presets={presets} onSave={lookSave} onApply={lookApply} onRemove={lookRemove} />)
    fireEvent.click(screen.getByRole('button', { name: /Save this look/ }))
    expect(lookSave).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Room look name'), { target: { value: 'Summer' } })
    fireEvent.click(screen.getByRole('button', { name: /Save this look/ }))
    expect(lookSave).toHaveBeenCalledWith('Summer')
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(lookApply).toHaveBeenCalledWith('r1')
    fireEvent.click(screen.getByRole('button', { name: /Remove Winter/ }))
    expect(lookRemove).toHaveBeenCalledWith('r1')
    looks.rerender(<RoomLooks presets={[]} onSave={lookSave} onApply={lookApply} onRemove={lookRemove} />)
    expect(screen.getByText(/No saved looks yet/)).toBeTruthy()
  })
})

describe('encrypted backup', () => {
  beforeEach(() => { localStorage.clear() })
  it('validates the passphrase, exports, imports and previews a diff', async () => {
    const createObjectURL = vi.fn(() => 'blob:x')
    const revokeObjectURL = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL })
    const onRestore = vi.fn()
    const archive = { app: 'memento', items: [item] }
    const { container } = render(<EncryptedBackup archive={archive} onRestore={onRestore} />)
    const pass = screen.getByLabelText('Backup passphrase')
    fireEvent.click(screen.getByRole('button', { name: /Export encrypted/ }))
    await waitFor(() => expect(screen.getByText('Use at least six characters')).toBeTruthy())
    fireEvent.change(pass, { target: { value: 'secret-pass' } })
    fireEvent.click(screen.getByRole('button', { name: /Export encrypted/ }))
    await waitFor(() => expect(screen.getByText('Encrypted backup saved')).toBeTruthy())
    expect(createObjectURL).toHaveBeenCalled()

    const box = await encryptBackup(JSON.stringify({ app: 'memento', items: [{ ...item, title: 'Changed' }, makeItem({ id: 'new' })] }), 'secret-pass')
    const input = container.querySelector('input[type=file]') as HTMLInputElement
    const file = new File([JSON.stringify(box)], 'enc.json', { type: 'application/json' })
    fireEvent.change(input, { target: { files: [file] } })
    await waitFor(() => expect(screen.getByText(/This backup changes/)).toBeTruthy(), { timeout: 5000 })
    expect(screen.getByText('+1')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Restore this backup' }))
    expect(onRestore).toHaveBeenCalled()
    await waitFor(() => expect(screen.getByText('Encrypted backup restored')).toBeTruthy())

    fireEvent.change(input, { target: { files: [new File(['{"v":1,"salt":"x","iv":"y","data":"z"}'], 'bad.json', { type: 'application/json' })] } })
    await waitFor(() => expect(screen.getByText(/Could not open that backup/)).toBeTruthy())
    fireEvent.change(input, { target: { files: [] } })
  })
})
