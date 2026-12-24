import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { RoomList } from '../components/RoomList'
import { makeItem } from '../test/factories'
import type { Shelf } from '../types'

const shelves: Shelf[] = [
  { id: 'a', name: 'The first shelf', subtitle: '', ids: ['1', '2'], tone: 'walnut' },
  { id: 'b', name: 'An empty shelf', subtitle: '', ids: [], tone: 'dark' },
]
const items = [
  makeItem({ id: '1', title: 'Piranesi', creator: 'Susanna Clarke' }),
  makeItem({ id: '2', title: 'Dune', creator: 'Frank Herbert' }),
  makeItem({ id: '3', title: 'Elsewhere', creator: 'Terry Pratchett' }),
]

const setup = () => {
  const onOpen = vi.fn()
  const onClose = vi.fn()
  const utils = render(<RoomList shelves={shelves} items={items} onOpen={onOpen} onClose={onClose} />)
  return { ...utils, onOpen, onClose }
}

const entries = () => Array.from(document.querySelectorAll<HTMLElement>('button[data-room-entry]'))

describe('the room as a list', () => {
  it('writes out every shelf, then whatever has no shelf', () => {
    setup()
    expect(screen.getByRole('region', { name: 'The room as a list' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /The first shelf/ })).toBeInTheDocument()
    expect(screen.getByText('An empty shelf — room for what comes next.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Not on a shelf yet/ })).toBeInTheDocument()
    expect(entries()).toHaveLength(3)
    expect(entries().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Piranesi — Susanna Clarke',
      'Dune — Frank Herbert',
      'Elsewhere — Terry Pratchett',
    ])
  })

  it('starts with focus inside the list', () => {
    setup()
    expect(entries()[0]).toHaveFocus()
  })

  it('walks the entries with arrows, Home and End, and ignores other keys', () => {
    setup()
    const list = screen.getByRole('region', { name: 'The room as a list' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(entries()[1]).toHaveFocus()
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(entries()[2]).toHaveFocus()
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(entries()[2]).toHaveFocus()
    fireEvent.keyDown(list, { key: 'ArrowUp' })
    expect(entries()[1]).toHaveFocus()
    fireEvent.keyDown(list, { key: 'End' })
    expect(entries()[2]).toHaveFocus()
    fireEvent.keyDown(list, { key: 'Home' })
    expect(entries()[0]).toHaveFocus()
    fireEvent.keyDown(list, { key: 'Enter' })
    expect(entries()[0]).toHaveFocus()
  })

  it('does nothing when focus is outside the list', () => {
    setup()
    const outside = document.body.appendChild(document.createElement('button'))
    outside.focus()
    const list = screen.getByRole('region', { name: 'The room as a list' })
    fireEvent.keyDown(list, { key: 'ArrowDown' })
    expect(outside).toHaveFocus()
    outside.remove()
  })

  it('opens the object and closes the list', () => {
    const { onOpen, onClose } = setup()
    fireEvent.click(entries()[0])
    expect(onOpen).toHaveBeenCalledWith(items[0])
    fireEvent.click(within(screen.getByRole('region', { name: 'The room as a list' })).getByRole('button', { name: 'Back to the room' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})
