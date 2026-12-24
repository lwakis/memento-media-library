import type { ReactNode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppBoundary } from '../components/AppBoundary'
import { RoomBoundary } from '../components/RoomBoundary'
import { byline, creatorOf, genreOf, isPlaceholder, subtitleOf, yearOf } from '../lib/display'
import { EMERGENCY_KEYS, emergencyExport, emergencyPayload } from '../lib/emergency'
import { count, currentLang, dictionaryKeys, ensureDictionary, plural, saveLang, setActiveLang, tp } from '../lib/i18n'

/** scan the product source, not the tests: a dictionary key must be spoken somewhere */
function productSource(): string {
  const modules = import.meta.glob('../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
  return Object.entries(modules)
    .filter(([path]) => !path.includes('__tests__') && !path.includes('/test/') && !path.endsWith('i18n.ts') && !path.endsWith('i18n.ru.ts'))
    .map(([, source]) => String(source))
    .join('\n')
}

const Crash = (): ReactNode => { throw new Error('boom') }

describe('the language layer', () => {
  afterEach(() => { setActiveLang(null); saveLang('en') })

  it('declines counted nouns in both languages', () => {
    expect(plural('en', 'objects', 1)).toBe('object')
    expect(plural('en', 'objects', 0)).toBe('objects')
    expect(plural('ru', 'objects', 0)).toBe('объектов')
    expect(plural('ru', 'objects', 1)).toBe('объект')
    expect(plural('ru', 'objects', 2)).toBe('объекта')
    expect(plural('ru', 'objects', 5)).toBe('объектов')
    expect(plural('ru', 'notes', 3)).toBe('заметки')
    expect(plural('ru', 'shelves', 1)).toBe('полка')
    setActiveLang('ru')
    expect(currentLang()).toBe('ru')
    expect(tp('objects', 2)).toBe('объекта')
    expect(count(5, 'notes')).toBe('5 заметок')
    expect(plural('ru', 'unknown-key', 2)).toBe('unknown-key')
  })

  it('loads the Russian dictionary only when it is asked for', async () => {
    await expect(ensureDictionary('en')).resolves.toBeUndefined()
    await expect(ensureDictionary('ru')).resolves.toBeUndefined()
    setActiveLang('ru')
    expect(dictionaryKeys().length).toBeGreaterThan(900)
  })

  it('has no dead dictionary entries', () => {
    const keys = dictionaryKeys()
    expect(keys.length).toBeGreaterThan(900)
    const source = productSource()
    const dead = keys.filter((key) => !source.includes(`'${key}'`) && !source.includes(`"${key}"`) && !source.includes(`\`${key}\``))
    expect(dead).toEqual([])
  })
})

describe('placeholders left behind by older profiles', () => {
  afterEach(() => saveLang('en'))

  it('reads an absent value as a missing value, not as someone else’s words', () => {
    expect(isPlaceholder(undefined, 'creator')).toBe(true)
    expect(isPlaceholder('  ', 'year')).toBe(true)
    expect(isPlaceholder('Unknown creator', 'creator')).toBe(true)
    expect(isPlaceholder('Ada Lovelace', 'creator')).toBe(false)
    expect(creatorOf({ creator: 'Unknown creator' })).toBe('Unknown creator')
    expect(creatorOf({ creator: 'Ada Lovelace' })).toBe('Ada Lovelace')
    expect(yearOf({ year: 'n.d.' })).toBe('Year unknown')
    expect(genreOf({ genre: 'Unsorted' })).toBe('Unsorted')
    expect(subtitleOf(undefined)).toBe('A collection of your own')
    expect(subtitleOf('Quiet island')).toBe('Quiet island')
    expect(byline('Ada', '1965')).toBe('Ada · 1965')
    expect(byline('', '')).toBe('')
  })

  it('translates the fallback words when Russian is on screen', () => {
    saveLang('ru')
    expect(creatorOf({ creator: 'Unknown creator' })).toBe('Автор не указан')
    expect(yearOf({ year: 'n.d.' })).toBe('Год неизвестен')
  })
})

describe('the crash-only archive export', () => {
  beforeEach(() => localStorage.clear())

  it('reads straight from storage and refuses a corrupt archive', () => {
    expect(emergencyPayload()).toBeNull()
    localStorage.setItem(EMERGENCY_KEYS.items, 'not json')
    expect(emergencyPayload()).toBeNull()
    localStorage.setItem(EMERGENCY_KEYS.items, JSON.stringify([{ id: 'dune', title: 'Dune' }]))
    localStorage.setItem(EMERGENCY_KEYS.shelves, JSON.stringify([{ id: 's', name: 'Shelf', ids: ['dune'] }]))
    localStorage.setItem(EMERGENCY_KEYS.room, JSON.stringify({ wall: 'dusk' }))
    const payload = JSON.parse(emergencyPayload() || '{}')
    expect(payload.app).toBe('memento')
    expect(payload.items).toHaveLength(1)
    expect(payload.shelves).toHaveLength(1)
    expect(payload.room.wall).toBe('dusk')
    expect(payload.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}/)
  })

  it('downloads the copy and reports whether it worked', async () => {
    const create = vi.fn(() => 'blob:emergency')
    const revoke = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    expect(emergencyExport()).toBe(false)
    localStorage.setItem(EMERGENCY_KEYS.items, '[]')
    expect(emergencyExport()).toBe(true)
    expect(create).toHaveBeenCalledOnce()
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:emergency'), { timeout: 2000 })
    expect(click).toHaveBeenCalledOnce()
    click.mockRestore()
  })
})

describe('the two last lines of defence', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: () => 'blob:emergency' })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('offers a copy before reloading when the whole app falls over', async () => {
    const user = userEvent.setup()
    localStorage.setItem(EMERGENCY_KEYS.items, '[]')
    render(<AppBoundary><Crash /></AppBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent('Your archive is still saved')
    await user.click(screen.getByRole('button', { name: 'Export a copy first' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('A copy was saved'))
  })

  it('sends a visitor from a broken room to the flat shelves', async () => {
    const user = userEvent.setup()
    render(<RoomBoundary><Crash /></RoomBoundary>)
    expect(screen.getByRole('alert')).toHaveTextContent('The room didn’t load')
    await user.click(screen.getByRole('button', { name: 'Go to the shelves' }))
    expect(window.location.hash).toBe('#/library')
    window.location.hash = ''
  })
})
