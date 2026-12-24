import { describe, expect, it } from 'vitest'
import { coverFallback, initialItems, types } from '../data/collection'
import { starterShelves } from '../data/shelves'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

describe('the sample archive', () => {
  it('has a shelf-sized collection, not a stub', () => {
    expect(initialItems.length).toBeGreaterThan(100)
  })

  it('gives every object a unique id', () => {
    const ids = initialItems.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('only uses kinds the app knows how to place', () => {
    initialItems.forEach((item) => expect(types).toContain(item.kind))
  })

  it('fills the fields the screens read', () => {
    initialItems.forEach((item) => {
      expect(item.title.trim()).not.toBe('')
      expect(item.creator.trim()).not.toBe('')
      expect(item.genre.trim()).not.toBe('')
      expect(item.detail.trim()).not.toBe('')
      expect(item.year).toMatch(/^\d{4}$/)
      expect(item.cover).toMatch(/^https?:\/\//)
      expect(item.spine).toMatch(/^#[0-9a-f]{6}$/i)
      expect(item.color).toMatch(/^#[0-9a-f]{6}$/i)
    })
  })

  it('keeps ratings and progress inside their ranges', () => {
    initialItems.forEach((item) => {
      expect(item.rating).toBeGreaterThanOrEqual(0)
      expect(item.rating).toBeLessThanOrEqual(5)
      if (item.progress !== undefined) {
        expect(item.progress).toBeGreaterThanOrEqual(0)
        expect(item.progress).toBeLessThanOrEqual(100)
      }
    })
  })

  it('dates everything with a real month and day', () => {
    initialItems.forEach((item) => {
      const [month, day] = item.date.split(' ')
      expect(MONTHS).toContain(month)
      expect(Number(day)).toBeGreaterThanOrEqual(1)
      expect(Number(day)).toBeLessThanOrEqual(31)
    })
  })

  it('ships a fallback cover for broken links', () => {
    expect(coverFallback).toMatch(/^data:image\/svg\+xml,/)
  })
})

describe('the starter shelves', () => {
  it('has five rooms', () => {
    expect(starterShelves).toHaveLength(5)
  })

  it('gives each shelf a unique id and a name', () => {
    const ids = starterShelves.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    starterShelves.forEach((shelf) => {
      expect(shelf.name.trim()).not.toBe('')
      expect(shelf.subtitle.trim()).not.toBe('')
    })
  })

  it('only points at objects that exist', () => {
    const known = new Set(initialItems.map((i) => i.id))
    starterShelves.forEach((shelf) => shelf.ids.forEach((id) => expect(known.has(id)).toBe(true)))
  })

  it('starts every shelf with something on it', () => {
    starterShelves.forEach((shelf) => expect(shelf.ids.length).toBeGreaterThan(0))
  })

  it('keeps the reading room to books and the manga wall to manga', () => {
    const byId = new Map(initialItems.map((i) => [i.id, i]))
    const reading = starterShelves.find((s) => s.id === 'bookshelf')!
    const manga = starterShelves.find((s) => s.id === 'manga-shelf')!
    expect(reading.ids.map((id) => byId.get(id)!.kind)).toEqual(reading.ids.map(() => 'Book'))
    expect(manga.ids.map((id) => byId.get(id)!.kind).every((k) => k === 'Manga' || k === 'Comic')).toBe(true)
  })

  it('never repeats an object twice on the same shelf', () => {
    starterShelves.forEach((shelf) => expect(new Set(shelf.ids).size).toBe(shelf.ids.length))
  })
})
