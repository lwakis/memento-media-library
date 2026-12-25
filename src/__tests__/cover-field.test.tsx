import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CoverField } from '../components/CoverField'

const reply = (body: unknown) => ({ ok: true, json: async () => body })

const docs = (...covers: number[]) => reply({
  docs: covers.map((cover, i) => ({ title: `Dune ${i + 1}`, author_name: ['Frank Herbert'], first_publish_year: 1965, cover_i: cover })),
})

const stub = (body: unknown) => {
  const fetchMock = vi.fn(async () => body)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const mount = (patch: Partial<Parameters<typeof CoverField>[0]> = {}) => {
  const onChange = vi.fn()
  const view = render(<CoverField value="" title="Dune" author="Frank Herbert" kind="Book" onChange={onChange} {...patch} />)
  return { onChange, unmount: view.unmount }
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('the cover field', () => {
  it('always offers the url box', () => {
    mount()
    expect(screen.getByPlaceholderText('https://...')).toBeInTheDocument()
  })

  it('offers a search for every kind and names its catalogs', () => {
    const print = mount()
    expect(screen.getByRole('button', { name: /find cover/i })).toBeInTheDocument()
    expect(screen.getByText('Open Library, Google Books')).toBeInTheDocument()
    print.unmount()

    mount({ kind: 'Movie' })
    expect(screen.getByRole('button', { name: /find cover/i })).toBeInTheDocument()
    expect(screen.getByText('Wikipedia')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('https://...')).toBeInTheDocument()
  })

  it('asks for a title before it will search', () => {
    mount({ title: '   ' })
    expect(screen.getByRole('button', { name: /find cover/i })).toBeDisabled()
    expect(screen.getByText(/add a title first/i)).toBeInTheDocument()
  })

  it('hands a typed url straight through', () => {
    const { onChange } = mount()
    fireEvent.change(screen.getByPlaceholderText('https://...'), { target: { value: 'https://x/y.jpg' } })
    expect(onChange).toHaveBeenCalledWith('https://x/y.jpg')
  })

  it('shows what it found and passes the picked cover up', async () => {
    const fetchMock = stub(docs(11, 12, 13))
    const { onChange } = mount()

    fireEvent.click(screen.getByRole('button', { name: /find cover/i }))
    expect(await screen.findByText('Looking…')).toBeInTheDocument()

    const picks = await screen.findAllByRole('button', { name: /use cover/i })
    expect(picks).toHaveLength(3)
    /* both indexes are queried in parallel */
    expect(fetchMock).toHaveBeenCalledTimes(2)

    fireEvent.click(picks[2])
    expect(onChange).toHaveBeenCalledWith('https://covers.openlibrary.org/b/id/13-L.jpg')
  })

  it('marks the cover already in the field', async () => {
    stub(docs(11))
    mount({ value: 'https://covers.openlibrary.org/b/id/11-L.jpg' })
    fireEvent.click(screen.getByRole('button', { name: /find cover/i }))
    const picks = await screen.findAllByRole('button', { name: /use cover/i })
    expect(picks[0].className).toContain('on')
  })

  it('says so when the indexes have nothing', async () => {
    stub(reply({ docs: [] }))
    mount()
    fireEvent.click(screen.getByRole('button', { name: /find cover/i }))
    expect(await screen.findByText(/nothing found for “Dune”/i)).toBeInTheDocument()
  })

  it('steps a broken thumbnail down to the full image before dropping it', async () => {
    stub(docs(11))
    mount()
    fireEvent.click(screen.getByRole('button', { name: /find cover/i }))
    const [pick] = await screen.findAllByRole('button', { name: /use cover/i })
    const img = pick.querySelector('img') as HTMLImageElement

    fireEvent.error(img)
    expect(img.getAttribute('src')).toBe('https://covers.openlibrary.org/b/id/11-L.jpg')

    fireEvent.error(img)
    await waitFor(() => expect(screen.queryByRole('button', { name: /use cover/i })).toBeNull())
    expect(screen.getByText(/nothing found/i)).toBeInTheDocument()
  })

  it('does not search twice while a search is in flight', async () => {
    const pending: ((value: unknown) => void)[] = []
    const fetchMock = vi.fn(() => new Promise((resolve) => { pending.push(resolve) }))
    vi.stubGlobal('fetch', fetchMock)
    mount()

    const button = screen.getByRole('button', { name: /find cover/i })
    fireEvent.click(button)
    fireEvent.click(button)
    pending.forEach((resolve) => resolve(docs(11, 12, 13)))

    expect(await screen.findAllByRole('button', { name: /use cover/i })).toHaveLength(3)
    /* the field starts one search; that search queries both indexes in parallel */
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('keeps working when the network is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    mount()
    fireEvent.click(screen.getByRole('button', { name: /find cover/i }))
    expect(await screen.findByText(/nothing found/i)).toBeInTheDocument()
  })
})
