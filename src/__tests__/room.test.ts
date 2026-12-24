import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ROOM,
  PRESETS,
  SHELF_SETS,
  SMALL_ITEM_KEYS,
  SMALL_ITEM_LIMIT,
  DRINKS,
  bookDims,
  faceOutPicks,
  formatOf,
  glowAtHour,
  isMorning,
  isSoftCover,
  layoutOf,
  moodForHour,
  normalizeRoom,
  pagesOf,
  pileSize,
  skyFor,
  planForItems,
  platformOf,
  plansFor,
  thicknessOf,
  type RoomConfig,
} from '../Room3D'
import { initialItems } from '../data/collection'
import type { Item, Kind, Shelf } from '../types'

const item = (id: string, kind: Kind, extra: Partial<Item> = {}): Item => ({
  id,
  title: id,
  kind,
  creator: 'Someone',
  year: '2020',
  cover: '',
  spine: '#8a6fa8',
  status: 'Completed',
  rating: 4,
  detail: '',
  genre: 'Test',
  date: 'Jan 01',
  color: '#8a6fa8',
  ...extra,
})

const shelf = (id: string, ids: string[]): Shelf => ({ id, name: id, subtitle: '', ids, tone: 'walnut' })

describe('planForItems', () => {
  it('calls a shelf with nothing on it empty', () => {
    expect(planForItems([])).toBe('empty')
  })

  it('reads a shelf from its majority', () => {
    expect(planForItems([item('a', 'Book'), item('b', 'Book'), item('c', 'Movie')])).toBe('books')
  })

  it('counts a half-and-half shelf as mixed', () => {
    expect(planForItems([item('a', 'Book'), item('b', 'Movie')])).toBe('mixed')
  })

  it('falls back to mixed when nothing is recognisable', () => {
    expect(planForItems([{ ...item('a', 'Book'), kind: 'Unknown' as Kind }])).toBe('mixed')
  })

  it('groups films, series and anime into the cinema shelf', () => {
    expect(planForItems([item('a', 'Movie'), item('b', 'TV Series'), item('c', 'Anime')])).toBe('cinema')
  })
})

describe('normalizeRoom', () => {
  it('returns the defaults for garbage', () => {
    expect(normalizeRoom(null)).toEqual(DEFAULT_ROOM)
    expect(normalizeRoom('nope')).toEqual(DEFAULT_ROOM)
    expect(normalizeRoom(42)).toEqual(DEFAULT_ROOM)
  })

  it('keeps a valid saved room as it was', () => {
    const saved = { ...DEFAULT_ROOM, cabinets: 2 as const, wall: 'sage' as const }
    expect(normalizeRoom(saved)).toEqual(saved)
  })

  it('carries the old single-style saves into both cases', () => {
    const old = { style: 'open', finish: 'ash', board: 'light' }
    const room = normalizeRoom(old)
    expect(room.caseA.style).toBe('open')
    expect(room.caseA.finish).toBe('ash')
    expect(room.caseA.board).toBe('light')
    expect(room.caseB.style).toBe('open')
  })

  it('clamps heights and shelf counts into the buildable range', () => {
    const room = normalizeRoom({
      caseA: { ...DEFAULT_ROOM.caseA, height: 5, compartments: 99 },
      caseB: { ...DEFAULT_ROOM.caseB, height: 0.1, compartments: 1 },
    })
    expect(room.caseA.height).toBe(1.14)
    expect(room.caseA.compartments).toBe(5)
    expect(room.caseB.height).toBe(0.78)
    expect(room.caseB.compartments).toBe(3)
  })

  it('falls back when a number is not a number', () => {
    const room = normalizeRoom({ caseA: { ...DEFAULT_ROOM.caseA, height: 'tall', compartments: null } })
    expect(room.caseA.height).toBe(DEFAULT_ROOM.caseA.height)
    expect(room.caseA.compartments).toBe(DEFAULT_ROOM.caseA.compartments)
  })

  it('replaces unknown styles, finishes and boards with the defaults', () => {
    const room = normalizeRoom({ caseA: { ...DEFAULT_ROOM.caseA, style: 'gothic', finish: 'gold', board: 'glass' } })
    expect(room.caseA.style).toBe(DEFAULT_ROOM.caseA.style)
    expect(room.caseA.finish).toBe(DEFAULT_ROOM.caseA.finish)
    expect(room.caseA.board).toBe(DEFAULT_ROOM.caseA.board)
  })

  it('always leaves ten figurine slots, each between zero and three', () => {
    const room = normalizeRoom({ figurines: [1, 9, -4, 'x', 2] })
    expect(room.figurines).toHaveLength(10)
    expect(room.figurines.slice(0, 5)).toEqual([1, 3, 0, DEFAULT_ROOM.figurines[3], 2])
    expect(room.figurines.every((n) => n >= 0 && n <= 3)).toBe(true)
  })

  it('accepts a chosen figure or auto, and drops anything else', () => {
    const room = normalizeRoom({ figureVariants: ['ghost', 'nope', 7, 'auto', 'chess'] })
    expect(room.figureVariants).toHaveLength(10)
    expect(room.figureVariants.slice(0, 5)).toEqual(['ghost', DEFAULT_ROOM.figureVariants[1], DEFAULT_ROOM.figureVariants[2], 'auto', 'chess'])
    expect(normalizeRoom({ figureVariants: 'ghost' }).figureVariants).toEqual(DEFAULT_ROOM.figureVariants)
  })

  it('clamps where a piece of furniture can stand', () => {
    const room = normalizeRoom({ propShifts: { left: [9, -9], right: ['x', 0.345] } })
    expect(room.propShifts.left).toEqual([1.1, -1.3])
    expect(room.propShifts.right).toEqual([0, 0.35])
    expect(normalizeRoom({ propShifts: null }).propShifts).toEqual(DEFAULT_ROOM.propShifts)
  })

  it('drops bays that are not shelf ids and keeps at most ten', () => {
    const room = normalizeRoom({ bays: ['a', 7, 'b', null, ...Array.from({ length: 12 }, (_, i) => `s${i}`)] })
    expect(room.bays.slice(0, 3)).toEqual(['a', 'b', 's0'])
    expect(room.bays).toHaveLength(10)
  })

  it('fills the legacy plan list with valid kinds only', () => {
    const room = normalizeRoom({ shelves: ['books', 'nope', 'cinema'] })
    expect(room.shelves).toHaveLength(10)
    expect(room.shelves.slice(0, 3)).toEqual(['books', DEFAULT_ROOM.shelves[1], 'cinema'])
  })

  it('resets unknown side art, props, order and case count', () => {
    const room = normalizeRoom({ sideArt: 'neon', leftProp: 'piano', rightProp: 'piano', order: 'random', cabinets: 3 })
    expect(room.sideArt).toBe(DEFAULT_ROOM.sideArt)
    expect(room.leftProp).toBe(DEFAULT_ROOM.leftProp)
    expect(room.rightProp).toBe(DEFAULT_ROOM.rightProp)
    expect(room.order).toBe(DEFAULT_ROOM.order)
    expect(room.cabinets).toBe(1)
  })
})

describe('presets', () => {
  it('each one is already a valid room', () => {
    PRESETS.forEach((preset) => expect(normalizeRoom(preset.config)).toEqual(preset.config))
  })

  it('has unique ids and a note for every card', () => {
    const ids = PRESETS.map((p) => p.id)
    expect(new Set(ids).size).toBe(ids.length)
    PRESETS.forEach((p) => {
      expect(p.label.trim()).not.toBe('')
      expect(p.note.trim()).not.toBe('')
    })
  })

  it('includes the default room as the first preset', () => {
    expect(PRESETS[0].config).toEqual(DEFAULT_ROOM)
  })
})

describe('shelf sets', () => {
  const named = [shelf('reading', ['dune']), shelf('manga', ['berserk']), shelf('films', ['alien'])]
  const items = [item('dune', 'Book'), item('berserk', 'Manga'), item('alien', 'Movie')]

  it('puts every shelf in order', () => {
    const all = SHELF_SETS.find((s) => s.id === 'all')!
    expect(all.bays(named, items)).toEqual(['reading', 'manga', 'films'])
  })

  it('leads the reading set with books and manga', () => {
    const reading = SHELF_SETS.find((s) => s.id === 'reading')!
    expect(reading.bays(named, items).slice(0, 2)).toEqual(['reading', 'manga'])
  })

  it('leads the media set with films', () => {
    const media = SHELF_SETS.find((s) => s.id === 'media')!
    expect(media.bays(named, items)[0]).toBe('films')
  })

  it('alternates a shelf with an open bay in the display set', () => {
    const display = SHELF_SETS.find((s) => s.id === 'display')!
    expect(display.bays(named, items)).toEqual(['reading', 'none', 'manga', 'none', 'films', 'none'])
  })

  it('keeps every set within the ten bays the case has', () => {
    const many = Array.from({ length: 8 }, (_, i) => shelf(`s${i}`, []))
    SHELF_SETS.forEach((set) => expect(set.bays(many, []).length).toBeLessThanOrEqual(10))
  })
})

describe('platformOf', () => {
  it('uses the platform written on the game', () => {
    expect(platformOf(item('elden', 'Game', { platform: 'PS5' })).key).toBe('PS5')
    expect(platformOf(item('witcher', 'Game', { platform: 'Switch' })).shape).toBe('cart')
  })

  it('picks a stable stand-in when the platform is missing', () => {
    const once = platformOf(item('rdr2', 'Game'))
    const twice = platformOf(item('rdr2', 'Game'))
    expect(once.key).toBe(twice.key)
    expect(once.label).toBeTruthy()
  })

  it('ignores a platform the cabinet does not know', () => {
    expect(platformOf(item('x', 'Game', { platform: 'Dreamcast' })).key).not.toBe('Dreamcast')
  })
})

describe('layoutOf with a legacy room', () => {
  it('builds the old kind-by-kind plan when there are no shelves', () => {
    const config: RoomConfig = { ...DEFAULT_ROOM, cabinets: 1, shelves: ['books', 'cinema', 'empty'] }
    const plan = layoutOf({ ...config, caseA: { ...DEFAULT_ROOM.caseA, compartments: 3 } }, [item('dune', 'Book')], [])
    expect(plan.plans).toEqual(['books', 'cinema', 'empty'])
    expect(plan.shelves[0].map((i) => i.id)).toEqual(['dune'])
  })
})

describe('plansFor on a two-case room', () => {
  it('reports a plan for every bay of both cases', () => {
    const config = {
      ...DEFAULT_ROOM,
      cabinets: 2 as const,
      caseA: { ...DEFAULT_ROOM.caseA, compartments: 3 },
      caseB: { ...DEFAULT_ROOM.caseB, compartments: 2 },
    }
    expect(plansFor(config, [shelf('reading', [])], [])).toHaveLength(5)
  })
})


describe('the hour outside the window', () => {
  it('keeps the sky in step with the light', () => {
    expect(skyFor('daylight')).toBe('day')
    expect(skyFor('candle')).toBe('dusk')
    expect(skyFor('evening')).toBe('night')
  })

  it('chooses the light that suits the hour', () => {
    expect(moodForHour(8)).toBe('daylight')
    expect(moodForHour(15)).toBe('daylight')
    expect(moodForHour(18)).toBe('candle')
    expect(moodForHour(23)).toBe('evening')
    expect(moodForHour(2)).toBe('evening')
    expect(moodForHour(28)).toBe('evening')
    expect(moodForHour(Number.NaN)).toBe('daylight')
  })

  it('keeps the cat and the calm switch when they are stored', () => {
    expect(normalizeRoom({ cat: false, calm: true })).toMatchObject({ cat: false, calm: true })
    expect(normalizeRoom({ cat: 'no', calm: 1 })).toMatchObject({ cat: true, calm: false })
  })
})

describe('the little rituals in the room', () => {
  it('starts with coffee, a shelf strip after dark and clean paw prints', () => {
    expect(DEFAULT_ROOM).toMatchObject({
      shelfGlow: 'auto',
      drink: 'coffee',
      steam: true,
      morningSteam: true,
      itemsMovable: true,
      pawPrints: true,
      pawFade: 24,
      focus: { work: 25, rest: 5, dim: true, duck: true, bell: true, sessions: 0 },
    })
    SMALL_ITEM_KEYS.forEach((key) => expect(DEFAULT_ROOM.itemShifts[key]).toEqual([0, 0]))
    expect(DRINKS.tea.color).not.toBe(DRINKS.coffee.color)
  })

  it('keeps the choices a visitor made and clamps what is out of range', () => {
    const saved = normalizeRoom({
      shelfGlow: 'on',
      drink: 'tea',
      steam: false,
      morningSteam: false,
      itemsMovable: false,
      itemShifts: { mug: [9, -9] },
      pawPrints: false,
      pawFade: 99,
      focus: { work: 99, rest: 0, dim: false, duck: false, bell: false, sessions: 'x' },
    })
    expect(saved).toMatchObject({
      shelfGlow: 'on', drink: 'tea', steam: false, morningSteam: false, itemsMovable: false,
      pawPrints: false, pawFade: 60,
      focus: { work: 90, rest: 1, dim: false, duck: false, bell: false, sessions: 0 },
    })
    expect(saved.itemShifts.mug).toEqual([SMALL_ITEM_LIMIT.x, -SMALL_ITEM_LIMIT.z])
    expect(saved.itemShifts.vase).toEqual([0, 0])
  })

  it('drops unknown choices back to the defaults', () => {
    const saved = normalizeRoom({
      shelfGlow: 'neon', drink: 'soup', itemShifts: null, pawFade: 'late',
      focus: { work: -4, rest: null, sessions: -20 },
    })
    expect(saved.shelfGlow).toBe('auto')
    expect(saved.drink).toBe('coffee')
    expect(saved.itemShifts.mug).toEqual([0, 0])
    expect(saved.pawFade).toBe(DEFAULT_ROOM.pawFade)
    expect(saved.focus).toMatchObject({ work: 5, rest: 5, sessions: 0 })
  })

  it('lights the strip once the window has gone past day', () => {
    expect(glowAtHour(12)).toBe(false)
    expect(glowAtHour(7)).toBe(false)
    expect(glowAtHour(19)).toBe(true)
    expect(glowAtHour(23)).toBe(true)
  })

  it('knows when the cup should breathe more', () => {
    expect(isMorning(8)).toBe(true)
    expect(isMorning(12)).toBe(false)
    expect(isMorning(22)).toBe(false)
  })
})

describe('the shape of a book', () => {
  it('reads the length of a book from its page count', () => {
    expect(pagesOf(item('a', 'Book', { pages: '412 / 604' }))).toBe(604)
    expect(pagesOf(item('b', 'Manga', { pages: 'Chapter 112 / 349' }))).toBe(349)
    expect(pagesOf(item('c', 'Book'))).toBeNull()
    expect(pagesOf(item('d', 'Book', { pages: 'none' }))).toBeNull()
  })

  it('makes a long book thicker than a short one', () => {
    const thick = thicknessOf(item('a', 'Book', { pages: '600 / 700' }))!
    const thin = thicknessOf(item('b', 'Book', { pages: '60 / 96' }))!
    expect(thick).toBeGreaterThan(thin)
    expect(thick).toBeLessThanOrEqual(0.064)
    expect(thin).toBeGreaterThanOrEqual(0.015)
  })

  it('has no thickness for a film or a record', () => {
    expect(thicknessOf(item('a', 'Movie'))).toBeNull()
    expect(thicknessOf(item('b', 'Music Album'))).toBeNull()
  })

  it('gives every kind of book a format, and keeps it between visits', () => {
    const formats = initialItems
      .filter((entry) => entry.kind === 'Book')
      .map((entry) => formatOf(entry))
    expect(new Set(formats).size).toBeGreaterThan(1)
    expect(formatOf(initialItems[0])).toBe(formatOf(initialItems[0]))
    expect(['pocket', 'standard', 'tall']).toContain(formatOf(initialItems[0]))
  })

  it('treats a comic and a slim volume as a soft cover', () => {
    expect(isSoftCover(item('a', 'Comic', { pages: '400 / 400' }))).toBe(true)
    expect(isSoftCover(item('b', 'Book', { pages: '20 / 80' }))).toBe(true)
    expect(isSoftCover(item('c', 'Book', { pages: '400 / 600' }))).toBe(false)
  })

  it('changes the geometry when the room asks for real shapes', () => {
    const dune = initialItems.find((entry) => entry.id === 'dune')!
    const even = bookDims(dune, 'even')
    const real = bookDims(dune, 'true')
    expect(even.h).not.toBe(real.h)
    expect(real.t).toBeCloseTo(thicknessOf(dune)!, 5)
    expect(even.soft).toBe(false)
  })
})

describe('piles and covers', () => {
  it('leaves a short shelf alone and piles the longer ones', () => {
    expect(pileSize('off', 20)).toBe(0)
    expect(pileSize('few', 4)).toBe(0)
    expect(pileSize('few', 6)).toBe(2)
    expect(pileSize('few', 24)).toBe(4)
    expect(pileSize('many', 5)).toBe(3)
    expect(pileSize('many', 40)).toBe(6)
  })

  it('picks the best rated covers for a display, keeping the original order on a tie', () => {
    const list = [
      item('one', 'Book', { rating: 3 }),
      item('two', 'Book', { rating: 5 }),
      item('three', 'Book', { rating: 5 }),
      item('four', 'Book', { rating: 1 }),
    ]
    expect(faceOutPicks(list, 2).map((entry) => entry.id)).toEqual(['two', 'three'])
    expect(faceOutPicks(list, 9)).toHaveLength(4)
    expect(faceOutPicks(list, 0)).toEqual([])
  })

  it('keeps the new shelf settings through a save and a load', () => {
    const saved = normalizeRoom({
      bookShapes: 'even', bookStacks: 'many', faceOutCount: 9,
      faceOut: [true, false, 'yes', true],
    })
    expect(saved.bookShapes).toBe('even')
    expect(saved.bookStacks).toBe('many')
    expect(saved.faceOutCount).toBe(5)
    expect(saved.faceOut).toHaveLength(10)
    expect(saved.faceOut.slice(0, 4)).toEqual([true, false, false, true])
    expect(saved.faceOut.slice(4).every((v) => v === false)).toBe(true)
  })

  it('falls back when a stored shelf setting makes no sense', () => {
    const saved = normalizeRoom({ bookShapes: 'round', bookStacks: 'tower', faceOut: 'all' })
    expect(saved.bookShapes).toBe(DEFAULT_ROOM.bookShapes)
    expect(saved.bookStacks).toBe(DEFAULT_ROOM.bookStacks)
    expect(saved.faceOut.every((v) => v === false)).toBe(true)
  })
})
