import { describe, expect, it } from 'vitest'
import { DEFAULT_ROOM, bayAssignments, layoutOf, plansFor, unplacedLabels, type RoomConfig } from '../Room3D'
import type { Item, Kind, Shelf } from '../types'

const item = (id: string, kind: Kind): Item => ({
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
})

const shelf = (id: string, ids: string[]): Shelf => ({ id, name: id, subtitle: '', ids, tone: 'walnut' })

const room = (over: Partial<RoomConfig>): RoomConfig => ({
  ...DEFAULT_ROOM,
  cabinets: 1,
  caseA: { ...DEFAULT_ROOM.caseA, compartments: 5 },
  bays: [],
  shelves: [],
  ...over,
})

const bays = (compartments: number) => ({ caseA: { ...DEFAULT_ROOM.caseA, compartments } })

describe('bayAssignments', () => {
  it('puts your shelves in order when nothing was chosen by hand', () => {
    const named = [shelf('a', []), shelf('b', [])]
    expect(bayAssignments(room({}), named, 4)).toEqual(['a', 'b', '', ''])
  })

  it('keeps the bays you picked, including an explicit empty one', () => {
    const named = [shelf('a', []), shelf('b', [])]
    const config = room({ ...bays(2), bays: ['none', 'b'] })
    expect(bayAssignments(config, named, 2)).toEqual(['none', 'b'])
  })

  it('never returns more bays than the case has', () => {
    const named = [shelf('a', []), shelf('b', []), shelf('c', [])]
    expect(bayAssignments(room({ ...bays(2), bays: ['a', 'b', 'c'] }), named, 2)).toHaveLength(2)
  })
})

describe('layoutOf', () => {
  it('stands each of your shelves in the bay you gave it', () => {
    const book = item('dune', 'Book')
    const manga = item('berserk', 'Manga')
    const named = [shelf('reading', ['dune']), shelf('manga', ['berserk'])]
    const config = room({ ...bays(3), bays: ['reading', 'manga', 'none'] })
    const plan = layoutOf(config, [book, manga], named)

    expect(plan.plans).toEqual(['books', 'manga', 'empty'])
    expect(plan.shelves[0].map((i) => i.id)).toEqual(['dune'])
    expect(plan.shelves[1].map((i) => i.id)).toEqual(['berserk'])
    expect(plan.shelves[2]).toEqual([])
  })

  it('leaves a bay empty when you ask for nothing, even with a full library', () => {
    const book = item('dune', 'Book')
    const config = room({ ...bays(2), bays: ['none', 'none'] })
    const plan = layoutOf(config, [book], [shelf('reading', [])])

    expect(plan.plans).toEqual(['empty', 'empty'])
    expect(plan.shelves.flat()).toHaveLength(0)
  })

  it('gives the rest of the library to a bay with no shelf of its own', () => {
    const onShelf = item('dune', 'Book')
    const spare = item('hobbit', 'Book')
    const named = [shelf('reading', ['dune'])]
    const config = room({ ...bays(2), bays: ['reading', ''] })
    const plan = layoutOf(config, [onShelf, spare], named)

    expect(plan.plans[1]).toBe('books')
    expect(plan.shelves[1].map((i) => i.id)).toEqual(['hobbit'])
  })

  it('never puts the same object on two bays', () => {
    const items = [item('dune', 'Book'), item('hobbit', 'Book'), item('namewind', 'Book')]
    const named = [shelf('reading', ['dune'])]
    const config = room({ ...bays(3), bays: ['reading', '', ''] })
    const plan = layoutOf(config, items, named)
    const ids = plan.shelves.flat().map((i) => i.id)

    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toHaveLength(items.length)
  })

  it('reads a shelf from what actually stands on it', () => {
    const named = [shelf('films', ['dune', 'alien', 'heat'])]
    const items = [item('dune', 'Book'), item('alien', 'Movie'), item('heat', 'Movie')]
    const plan = layoutOf(room({ ...bays(1), bays: ['films'] }), items, named)

    expect(plan.plans[0]).toBe('cinema')
  })

  it('calls an empty shelf empty', () => {
    const plan = layoutOf(room({ ...bays(1), bays: ['reading'] }), [item('dune', 'Book')], [shelf('reading', [])])
    expect(plan.plans[0]).toBe('empty')
  })

  it('adds up both cases when two stand side by side', () => {
    const config = room({ cabinets: 2, caseA: { ...DEFAULT_ROOM.caseA, compartments: 3 }, caseB: { ...DEFAULT_ROOM.caseB, compartments: 2 } })
    const plan = layoutOf(config, [item('dune', 'Book')], [shelf('reading', [])])

    expect(plan.cases).toHaveLength(2)
    expect(plan.plans).toHaveLength(5)
    expect(plan.shelves).toHaveLength(5)
  })

  it('never loses a shelf: every shelf stands in exactly one bay', () => {
    const named = ['a', 'b', 'c', 'd', 'e'].map((id) => shelf(id, []))
    const plan = layoutOf(room({ ...bays(5), bays: [] }), [], named)

    expect(plan.assigned.filter(Boolean)).toHaveLength(5)
    expect(new Set(plan.assigned)).toEqual(new Set(['a', 'b', 'c', 'd', 'e']))
  })
})

describe('plansFor', () => {
  it('reports the same bays the room builds', () => {
    const items = [item('dune', 'Book'), item('alien', 'Movie')]
    const named = [shelf('reading', ['dune']), shelf('films', ['alien'])]
    const config = room({ ...bays(3), bays: ['reading', 'films', ''] })

    expect(plansFor(config, named, items)).toEqual(layoutOf(config, items, named).plans)
  })
})

describe('unplacedLabels', () => {
  it('names the kinds no bay will take', () => {
    const items = [item('dune', 'Book'), item('elden', 'Game')]
    expect(unplacedLabels(['books'], items)).toEqual(['games'])
  })

  it('says nothing when a mixed bay takes everything', () => {
    const items = [item('dune', 'Book'), item('elden', 'Game'), item('alien', 'Movie')]
    expect(unplacedLabels(['mixed'], items)).toEqual([])
  })

  it('treats an empty bay as taking nothing', () => {
    expect(unplacedLabels(['empty'], [item('dune', 'Book')])).toEqual(['books'])
  })
})
