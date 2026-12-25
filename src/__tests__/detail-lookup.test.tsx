import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { Item } from '../types'
import { DetailLookup, wantsFilling } from '../components/DetailLookup'

const work = (patch: Record<string, unknown> = {}) => ({
  key: '/works/OL1W',
  title: 'Piranesi',
  author_name: ['Susanna Clarke'],
  first_publish_year: 2020,
  cover_i: 10226290,
  number_of_pages_median: 272,
  subject: ['genre:fantasy'],
  edition_count: 23,
  ...patch,
})

const reply = (body: unknown, ok = true) => ({ ok, json: async () => body })

/** the search answer and the work answer come from different urls; route on the path */
const stub = (options: { docs?: unknown[]; description?: unknown } = {}) => {
  const fetchMock = vi.fn(async (url: string) => (url.includes('/search.json')
    ? reply({ docs: options.docs ?? [] })
    : reply({ description: options.description })))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** mount with an empty title, then type — the way a person actually fills the form */
const type = (next: Partial<Item>, kind = 'Book') => {
  const onFill = vi.fn()
  const view = render(<DetailLookup draft={{ kind: 'Book' }} kind={kind} onFill={onFill} delay={0} />)
  view.rerender(<DetailLookup draft={{ kind: 'Book', ...next }} kind={kind} onFill={onFill} delay={0} />)
  return { onFill, ...view }
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('the automatic lookup', () => {
  it('fills a film from Wikipedia', async () => {
    const fetchMock = vi.fn(async (_url: string) => reply({ query: { pages: {
      1: {
        pageid: 1, index: 1, title: 'Inception',
        extract: 'Inception is a 2010 science fiction heist film written and directed by Christopher Nolan.',
        pageprops: { 'wikibase-shortdesc': '2010 film by Christopher Nolan' },
        thumbnail: { source: 'https://upload.wikimedia.org/inception.jpg' },
      },
    } } }))
    vi.stubGlobal('fetch', fetchMock)
    const { onFill } = type({ title: 'Inception', kind: 'Movie' }, 'Movie')

    await waitFor(() => expect(onFill).toHaveBeenCalled())
    expect(onFill.mock.calls[0][0]).toMatchObject({
      creator: 'Christopher Nolan', year: '2010', genre: 'Science fiction heist',
      detail: expect.stringContaining('Inception is a 2010'), cover: 'https://upload.wikimedia.org/inception.jpg',
    })
    expect(onFill.mock.calls[0][0].pages).toBeUndefined()
    expect(String(fetchMock.mock.calls[0][0])).toContain('en.wikipedia.org')
  })

  it('says nothing until the title has actually changed', async () => {
    const fetchMock = stub({ docs: [work()] })
    render(<DetailLookup draft={{ title: 'Piranesi', kind: 'Book' }} kind="Book" onFill={vi.fn()} delay={0} />)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('waits for a title long enough to mean something', async () => {
    const fetchMock = stub({ docs: [work()] })
    type({ title: 'Pi' })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('fills the form by itself when the title matches exactly', async () => {
    const fetchMock = stub({ docs: [work()], description: { value: 'A house of statues.' } })
    const { onFill } = type({ title: 'Piranesi', creator: 'Susanna Clarke' })

    await waitFor(() => expect(onFill).toHaveBeenCalled())
    expect(onFill.mock.calls[0][0]).toEqual({
      year: '2020', pages: '0 / 272', genre: 'Fantasy', detail: 'A house of statues.',
      cover: 'https://covers.openlibrary.org/b/id/10226290-L.jpg',
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(await screen.findByText(/filled from “Piranesi” — Susanna Clarke · year, pages, genre, description, cover/i)).toBeInTheDocument()
  })

  it('leaves the description alone when one was already written', async () => {
    const fetchMock = stub({ docs: [work()] })
    const { onFill } = type({ title: 'Piranesi', detail: 'My own note.' })

    await waitFor(() => expect(onFill).toHaveBeenCalled())
    expect(onFill.mock.calls[0][0].detail).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('asks in one line when the title is only nearly right', async () => {
    stub({ docs: [work({ title: 'Piranesi: a novel' }), work({ key: '/works/OL2W', title: 'Piranesi Notebooks' })] })
    const { onFill } = type({ title: 'Piranesi' })

    expect(await screen.findByText(/2 matches for “Piranesi”/i)).toBeInTheDocument()
    expect(onFill).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: /^choose$/i }))
    const rows = await screen.findAllByRole('button', { name: /piranesi/i })
    fireEvent.click(rows[0])
    await waitFor(() => expect(onFill).toHaveBeenCalled())
    expect(onFill.mock.calls[0][0].pages).toBe('0 / 272')
  })

  it('takes back everything it wrote', async () => {
    stub({ docs: [work()], description: 'A house.' })
    const { onFill } = type({ title: 'Piranesi' })

    await waitFor(() => expect(onFill).toHaveBeenCalled())
    fireEvent.click(await screen.findByRole('button', { name: /undo/i }))

    expect(onFill).toHaveBeenCalledTimes(2)
    expect(onFill.mock.calls[1][0]).toEqual({ creator: '', year: '', pages: '', genre: '', detail: '', cover: '' })
    expect(screen.queryByText(/filled from/i)).toBeNull()
  })

  it('revises what it wrote itself when another edition is chosen', async () => {
    stub({ docs: [work(), work({ key: '/works/OL2W', number_of_pages_median: 290 })], description: 'A house.' })
    const { onFill } = type({ title: 'Piranesi' })

    await waitFor(() => expect(onFill).toHaveBeenCalled())
    fireEvent.click(await screen.findByRole('button', { name: /2 editions/i }))
    const rows = await screen.findAllByRole('button', { name: /piranesi/i })
    fireEvent.click(rows[1])

    await waitFor(() => expect(onFill).toHaveBeenCalledTimes(2))
    expect(onFill.mock.calls[1][0].pages).toBe('0 / 290')
  })

  it('says so when the index has nothing, and offers one more try', async () => {
    const fetchMock = stub({ docs: [] })
    type({ title: 'Nothing At All' })

    expect(await screen.findByText(/nothing found for “nothing at all”/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    /* Open Library and the Google Books fallback are both asked again */
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4))
  })

  it('keeps quiet and keeps working when the network is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const { onFill } = type({ title: 'Piranesi' })
    expect(await screen.findByText(/nothing found for/i)).toBeInTheDocument()
    expect(onFill).not.toHaveBeenCalled()
  })

  it('does not ask at all when every seat is already taken', async () => {
    const fetchMock = stub({ docs: [work()] })
    type({ title: 'Piranesi', creator: 'Me', year: '1999', pages: '1 / 2', genre: 'Mine', detail: 'Mine.', cover: 'https://x/y.jpg' })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('what counts as a seat to fill', () => {
  it('counts an empty field and a placeholder as free', () => {
    expect(wantsFilling({})).toBe(true)
    expect(wantsFilling({ creator: 'Unknown creator', year: 'n.d.', genre: 'Unsorted' })).toBe(true)
  })

  it('says no when the card is complete', () => {
    expect(wantsFilling({ creator: 'A', year: '2000', pages: '1 / 2', genre: 'G', detail: 'D', cover: 'https://x/y.jpg' })).toBe(false)
  })
})

describe('the isbn shortcut', () => {
  const isbnPayload = () => ({ 'ISBN:9780143127796': {
    title: 'Piranesi', authors: [{ name: 'Susanna Clarke' }], publish_date: '2020',
    number_of_pages: 272, publishers: [{ name: 'Bloomsbury' }], subjects: [{ name: 'Fantasy' }],
    cover: { large: 'https://covers.openlibrary.org/b/id/1-L.jpg' },
  } })

  it('asks by barcode first and writes the edition without a title search', async () => {
    const fetchMock = vi.fn(async () => reply(isbnPayload()))
    vi.stubGlobal('fetch', fetchMock)
    const { onFill } = type({ isbn: '978-0-14-312779-6' })
    await waitFor(() => expect(onFill).toHaveBeenCalled())
    expect(String((fetchMock.mock.calls as unknown as string[][])[0][0])).toContain('ISBN:9780143127796')
    expect(onFill.mock.calls[0][0]).toMatchObject({ creator: 'Susanna Clarke', year: '2020', pages: '0 / 272', publisher: 'Bloomsbury' })
  })

  it('falls silent when the barcode is unknown', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply({})))
    const { onFill } = type({ isbn: '9780143127797' })
    await waitFor(() => expect(screen.getByText(/Nothing found for/)).toBeInTheDocument())
    expect(onFill).not.toHaveBeenCalled()
  })
})
