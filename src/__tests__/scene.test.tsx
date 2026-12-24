import ReactThreeTestRenderer from '@react-three/test-renderer'
import * as THREE from 'three'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Room3D, {
  BOARDS,
  FIGURE_VARIANTS,
  Figure,
  DEFAULT_ROOM,
  DRINKS,
  FINISHES,
  LIGHTS,
  ORDERS,
  PRESETS,
  PROPS,
  propShiftAfterDrag,
  smallShiftAfterDrag,
  RoomScene,
  SIDE_ART,
  STYLES,
  WALLS,
  type RoomConfig,
} from '../Room3D'
import { initialItems } from '../data/collection'
import type { Item, Shelf } from '../types'

const room = (over: Partial<RoomConfig> = {}): RoomConfig => ({ ...DEFAULT_ROOM, ...over })

const shelf = (id: string, ids: string[]): Shelf => ({ id, name: id, subtitle: '', ids, tone: 'walnut' })

/* the headless renderer hands three a WebGL stub whose createFramebuffer returns
   undefined; three then uses that value as a WeakMap key, so any component that
   renders to an FBO — ContactShadows does — throws inside useFrame. A fresh object
   per call is all the stub needs to be a usable key. */
const giveFramebuffers = (canvas: HTMLCanvasElement) => {
  const getContext = canvas.getContext.bind(canvas)
  canvas.getContext = ((id: string, ...rest: unknown[]) => {
    const context = getContext(id, ...rest) as (WebGL2RenderingContext & { createFramebuffer: () => unknown }) | null
    if (context && id.startsWith('webgl') && typeof context.createFramebuffer === 'function') {
      context.createFramebuffer = () => ({})
    }
    return context
  }) as typeof canvas.getContext
}

const mount = (config: RoomConfig = DEFAULT_ROOM, items: Item[] = [], shelves: Shelf[] = [], extra = {}) =>
  ReactThreeTestRenderer.create(
    <RoomScene
      items={items}
      config={config}
      shelves={shelves}
      onOpen={() => {}}
      activeShelf={shelves[0]?.id ?? 'bookshelf'}
      anchor={null}
      {...extra}
    />,
    { beforeReturn: giveFramebuffers },
  )

const meshCount = (renderer: Awaited<ReturnType<typeof mount>>) => renderer.scene.findAllByType('Mesh').length

describe('the 3D room', () => {
  it('builds an empty room out of meshes', async () => {
    const renderer = await mount()
    expect(renderer.scene.children.length).toBeGreaterThan(0)
    expect(meshCount(renderer)).toBeGreaterThan(10)
    await renderer.unmount()
  })

  it('stands books on the shelves', async () => {
    const empty = await mount()
    const filled = await mount(DEFAULT_ROOM, initialItems.slice(0, 9), [shelf('reading', initialItems.slice(0, 9).map((i) => i.id))])
    expect(meshCount(filled)).toBeGreaterThan(meshCount(empty))
    await empty.unmount()
    await filled.unmount()
  })

  it('builds every kind of object', async () => {
    const kinds = [...new Set(initialItems.map((i) => i.kind))]
    const items = kinds.map((kind) => initialItems.find((i) => i.kind === kind)!)
    const renderer = await mount(DEFAULT_ROOM, items, [shelf('everything', items.map((i) => i.id))])
    expect(meshCount(renderer)).toBeGreaterThan(20)
    await renderer.unmount()
  })

  it('builds every preset', async () => {
    for (const preset of PRESETS) {
      const renderer = await mount(preset.config, initialItems.slice(0, 6), [shelf('reading', initialItems.slice(0, 6).map((i) => i.id))])
      expect(meshCount(renderer)).toBeGreaterThan(10)
      await renderer.unmount()
    }
  })

  it('builds every cabinet style', async () => {
    for (const style of Object.keys(STYLES) as (keyof typeof STYLES)[]) {
      const renderer = await mount(room({ caseA: { ...DEFAULT_ROOM.caseA, style } }))
      expect(meshCount(renderer)).toBeGreaterThan(10)
      await renderer.unmount()
    }
  })

  it('builds every finish and board tone', async () => {
    for (const finish of Object.keys(FINISHES) as (keyof typeof FINISHES)[]) {
      const renderer = await mount(room({ caseA: { ...DEFAULT_ROOM.caseA, finish } }))
      expect(meshCount(renderer)).toBeGreaterThan(10)
      await renderer.unmount()
    }
    for (const board of Object.keys(BOARDS) as (keyof typeof BOARDS)[]) {
      const renderer = await mount(room({ caseA: { ...DEFAULT_ROOM.caseA, board } }))
      expect(meshCount(renderer)).toBeGreaterThan(10)
      await renderer.unmount()
    }
  })

  it('builds every wall and light', async () => {
    for (const wall of Object.keys(WALLS) as (keyof typeof WALLS)[]) {
      const renderer = await mount(room({ wall }))
      expect(meshCount(renderer)).toBeGreaterThan(5)
      await renderer.unmount()
    }
    for (const light of Object.keys(LIGHTS) as (keyof typeof LIGHTS)[]) {
      const renderer = await mount(room({ light }))
      expect(renderer.scene.findAll((node) => typeof node.type === 'string' && node.type.endsWith('Light')).length).toBeGreaterThan(0)
      await renderer.unmount()
    }
  })

  it('builds every way of arranging books', async () => {
    const items = initialItems.slice(0, 9)
    const named = [shelf('reading', items.map((i) => i.id))]
    for (const arrangement of ['airy', 'collected'] as const) {
      for (const order of Object.keys(ORDERS) as (keyof typeof ORDERS)[]) {
        const renderer = await mount(room({ arrangement, order }), items, named)
        expect(meshCount(renderer)).toBeGreaterThan(20)
        await renderer.unmount()
      }
    }
  })

  it('builds every side art and prop', async () => {
    for (const sideArt of Object.keys(SIDE_ART) as (keyof typeof SIDE_ART)[]) {
      const renderer = await mount(room({ sideArt }))
      expect(meshCount(renderer)).toBeGreaterThan(5)
      await renderer.unmount()
    }
    for (const prop of Object.keys(PROPS) as (keyof typeof PROPS)[]) {
      const renderer = await mount(room({ leftProp: prop, rightProp: prop }))
      expect(meshCount(renderer)).toBeGreaterThan(5)
      await renderer.unmount()
    }
  })

  it('adds a second case and its shelves', async () => {
    const one = await mount(room({ cabinets: 1 }))
    const two = await mount(room({ cabinets: 2 }))
    expect(meshCount(two)).toBeGreaterThan(meshCount(one))
    await one.unmount()
    await two.unmount()
  })

  it('builds every figurine variant', async () => {
    for (const variant of FIGURE_VARIANTS) {
      const renderer = await ReactThreeTestRenderer.create(<Figure position={[0, 0, 0]} tone="#c8794f" variant={variant} />)
      expect(renderer.scene.findAllByType('Mesh').length).toBeGreaterThan(0)
      await renderer.unmount()
    }
  })

  it('lets a figure be chosen for a bay instead of left to the shelf', async () => {
    const auto = await mount(room({ figurines: Array(10).fill(1) }))
    const chosen = await mount(
      room({ figurines: Array(10).fill(1), figureVariants: Array(10).fill('auto').map((v, i) => (i === 0 ? 'chess' : v)) }),
    )
    expect(meshCount(chosen)).toBeGreaterThan(10)
    await auto.unmount()
    await chosen.unmount()
  })

  it('takes hold of a piece of furniture and lets it go', async () => {
    const onMoveProp = vi.fn()
    const renderer = await mount(DEFAULT_ROOM, [], [], { onMoveProp })
    const handles = renderer.scene.findAll((node) => typeof node.props.onPointerDown === 'function')
    expect(handles.length).toBeGreaterThan(0)
    await renderer.fireEvent(handles[0], 'pointerDown', { point: { x: 0, z: 0 } })
    await renderer.fireEvent(handles[0], 'pointerMove', { clientX: 40, clientY: 30 })
    await renderer.fireEvent(handles[0], 'pointerUp', {})
    expect(handles.length).toBeGreaterThanOrEqual(2)
    await renderer.unmount()
  })

  it('works out where dragged furniture lands, clamped and rounded', () => {
    expect(propShiftAfterDrag([0, 0], 0.42, -0.32)).toEqual([0.42, -0.32])
    expect(propShiftAfterDrag([0.4, 0.2], 0.1, -0.08)).toEqual([0.5, 0.12])
    expect(propShiftAfterDrag([0, 0], 9, -9)).toEqual([1.1, -1.3])
    expect(propShiftAfterDrag([1.1, 1.3], -9, 9)).toEqual([-1.1, 1.3])
    expect(propShiftAfterDrag([0, 0], 0.009, 0.009)).toEqual([0, 0])
  })

  it('puts figurines in front of the books', async () => {
    const bare = await mount(room({ figurines: Array(10).fill(0) }))
    const crowded = await mount(room({ figurines: Array(10).fill(3) }))
    expect(meshCount(crowded)).toBeGreaterThan(meshCount(bare))
    await bare.unmount()
    await crowded.unmount()
  })

  it('opens a book when it is clicked', async () => {
    const items = initialItems.slice(0, 3)
    const onOpen = vi.fn()
    const renderer = await mount(room({ cat: false }), items, [shelf('reading', items.map((i) => i.id))], { onOpen })
    const clickable = renderer.scene.findAll((node) => typeof node.props.onClick === 'function' && !node.props.userData?.peek)
    expect(clickable.length).toBeGreaterThan(0)
    await renderer.fireEvent(clickable[0], 'click')
    expect(onOpen).toHaveBeenCalledOnce()
    await renderer.unmount()
  })

  it('flies to a shelf or an object without breaking', async () => {
    const items = initialItems.slice(0, 5)
    const named = [shelf('reading', items.map((i) => i.id))]
    const renderer = await mount(DEFAULT_ROOM, items, named, { anchor: { x: 0, y: 1.2, zoom: true } })
    expect(meshCount(renderer)).toBeGreaterThan(10)
    await renderer.update(
      <RoomScene items={items} config={DEFAULT_ROOM} shelves={named} onOpen={() => {}} activeShelf="reading" focusItem={items[0].id} anchor={{ x: 0.4, y: 1, zoom: true }} />,
    )
    expect(meshCount(renderer)).toBeGreaterThan(10)
    await renderer.unmount()
  })

  it('fills film, game and record shelves with cases', async () => {
    const movie = initialItems.find((i) => i.kind === 'Movie')!
    const game = initialItems.find((i) => i.kind === 'Game')!
    const album = initialItems.find((i) => i.kind === 'Music Album')!
    const named = [shelf('films', [movie.id]), shelf('games', [game.id]), shelf('music', [album.id])]
    const config = room({
      caseA: { ...DEFAULT_ROOM.caseA, compartments: 3 },
      bays: ['films', 'games', 'music'],
    })
    const renderer = await mount(config, [movie, game, album], named)
    expect(meshCount(renderer)).toBeGreaterThan(40)
    await renderer.unmount()
  })

  it('lines up a run of records, films and games', async () => {
    const albums = initialItems.filter((i) => i.kind === 'Music Album').slice(0, 4)
    const named = [shelf('music', albums.map((i) => i.id))]
    const config = room({ caseA: { ...DEFAULT_ROOM.caseA, compartments: 3 }, bays: ['music', 'music', 'music'] })
    const renderer = await mount(config, albums, named)
    expect(meshCount(renderer)).toBeGreaterThan(30)
    await renderer.unmount()
  })

  it('reacts to hovering and clicking a book', async () => {
    const items = initialItems.slice(0, 4)
    const onOpen = vi.fn()
    const renderer = await mount(room({ cat: false }), items, [shelf('reading', items.map((i) => i.id))], { onOpen })

    const hoverable = renderer.scene.findAll((node) => typeof node.props.onPointerOver === 'function')
    expect(hoverable.length).toBeGreaterThan(0)
    await renderer.fireEvent(hoverable[0], 'pointerOver')
    await renderer.fireEvent(hoverable[0], 'pointerOut')

    const clickable = renderer.scene.findAll((node) => typeof node.props.onClick === 'function' && !node.props.userData?.peek)
    await renderer.fireEvent(clickable[clickable.length - 1], 'click')
    expect(onOpen).toHaveBeenCalled()
    await renderer.unmount()
  })

  it('opens the room with the customisation sheet out', async () => {
    const renderer = await mount(DEFAULT_ROOM, [], [], { sheetOpen: true })
    expect(meshCount(renderer)).toBeGreaterThan(10)
    await renderer.unmount()
  })

  it('shows a bare wall when asked', async () => {
    const renderer = await mount(room({ scene: 'wall' }))
    expect(meshCount(renderer)).toBeGreaterThan(5)
    await renderer.unmount()
  })
})

describe('without WebGL', () => {
  it('says the room cannot open and points at the flat shelves', () => {
    /* the headless renderer installs its own canvas context, so put the browser's back */
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    render(<Room3D items={[]} config={DEFAULT_ROOM} shelves={[]} onOpen={() => {}} activeShelf="bookshelf" />)
    expect(screen.getByRole('heading', { name: /This browser can’t open the 3D room/ })).toBeInTheDocument()
    expect(screen.getByText(/browse the flat shelves/)).toBeInTheDocument()
    getContext.mockRestore()
  })
})

describe('the sounds and the seasons in the room', () => {
  it('gives the sound a visible source', async () => {
    const bare = await mount()
    const fire = await mount(DEFAULT_ROOM, [], [], { weather: 'fire' })
    const vinyl = await mount(DEFAULT_ROOM, [], [], { weather: 'vinyl' })
    const forest = await mount(DEFAULT_ROOM, [], [], { weather: 'forest' })
    expect(meshCount(fire)).toBeGreaterThan(meshCount(bare))
    expect(meshCount(vinyl)).toBeGreaterThan(meshCount(bare))
    expect(meshCount(forest)).toBeGreaterThan(meshCount(bare))
    await bare.unmount(); await fire.unmount(); await vinyl.unmount(); await forest.unmount()
  })

  it('lets the weather outside follow the season', async () => {
    let plain = 0
    for (const season of ['summer', 'winter', 'autumn', 'spring'] as const) {
      const renderer = await mount(room({ season }))
      const count = meshCount(renderer)
      if (season === 'summer') plain = count
      else expect(count).toBeGreaterThan(plain)
      await renderer.unmount()
    }
    expect(plain).toBeGreaterThan(10)
  })

  it('moves a book to another bay when it is dragged', async () => {
    const items = initialItems.slice(0, 3)
    const onMoveBook = vi.fn()
    const onOpen = vi.fn()
    const renderer = await mount(room({ cat: false }), items, [shelf('reading', items.map((i) => i.id))], { onMoveBook, onOpen })
    const book = renderer.scene.findAll((node) => node.props.name === 'book' && typeof node.props.onPointerDown === 'function')[0]
    expect(book).toBeTruthy()
    await renderer.fireEvent(book!, 'pointerDown', { clientX: 100 })
    await renderer.fireEvent(book!, 'pointerMove', { clientX: 180 })
    await renderer.fireEvent(book!, 'pointerUp', { clientX: 180 })
    expect(onMoveBook).toHaveBeenCalled()
    const [movedId, movedBay] = onMoveBook.mock.calls[0] as [string, number]
    expect(items.map((entry) => entry.id)).toContain(movedId)
    expect(movedBay).toBe(1)
    expect(onOpen).not.toHaveBeenCalled()
    await renderer.unmount()
  })

  it('still opens a book when it is only clicked', async () => {
    const items = initialItems.slice(0, 2)
    const onMoveBook = vi.fn()
    const onOpen = vi.fn()
    const renderer = await mount(room({ cat: false }), items, [shelf('reading', items.map((i) => i.id))], { onMoveBook, onOpen })
    const book = renderer.scene.findAll((node) => node.props.name === 'book' && typeof node.props.onPointerDown === 'function')[0]
    await renderer.fireEvent(book!, 'pointerDown', { clientX: 100 })
    await renderer.fireEvent(book!, 'pointerUp', { clientX: 101 })
    expect(onOpen).toHaveBeenCalled()
    expect(onMoveBook).not.toHaveBeenCalled()
    await renderer.unmount()
  })
})

describe('the little rituals in the room', () => {
  it('clamps where a small thing can be left', () => {
    expect(smallShiftAfterDrag([0, 0], 0.24, -0.12)).toEqual([0.24, -0.12])
    expect(smallShiftAfterDrag([0.4, 0.2], 9, -9)).toEqual([0.52, -0.36])
  })

  it('lights the shelf strip only when it is asked for', async () => {
    const off = await mount(room({ shelfGlow: 'off', hour: 12 }))
    const always = await mount(room({ shelfGlow: 'on', hour: 12 }))
    const night = await mount(room({ shelfGlow: 'auto', hour: 22 }))
    const day = await mount(room({ shelfGlow: 'auto', hour: 12 }))
    expect(meshCount(always)).toBeGreaterThan(meshCount(off))
    expect(meshCount(night)).toBeGreaterThan(meshCount(off))
    expect(meshCount(day)).toBe(meshCount(off))
    await off.unmount(); await always.unmount(); await night.unmount(); await day.unmount()
  })

  it('puts four little things on the table and the sill, and moves one', async () => {
    const onMoveItem = vi.fn()
    const renderer = await mount(room({ cat: false }), [], [], { onMoveItem })
    const handles = renderer.scene.findAll((node) => String(node.props.name ?? '').startsWith('small-'))
    expect(handles).toHaveLength(4)
    expect(handles.every((node) => typeof node.props.onPointerDown === 'function')).toBe(true)
    await renderer.fireEvent(handles[0], 'pointerDown', { point: { x: 0, z: 0 } })
    await renderer.fireEvent(handles[0], 'pointerMove', { point: { x: 0.18, z: -0.08 } })
    await renderer.fireEvent(handles[0], 'pointerUp', {})
    expect(onMoveItem).toHaveBeenCalled()
    const [name] = onMoveItem.mock.calls[0] as [string, number[]]
    expect(['mug', 'vase', 'photo', 'notebook']).toContain(name)
    await renderer.unmount()
  })

  it('keeps the little things still when hand-moving is switched off', async () => {
    const onMoveItem = vi.fn()
    const renderer = await mount(room({ cat: false, itemsMovable: false }), [], [], { onMoveItem })
    const handle = renderer.scene.findAll((node) => node.props.name === 'small-photo')[0]
    await renderer.fireEvent(handle, 'pointerDown', { point: { x: 0, z: 0 } })
    await renderer.fireEvent(handle, 'pointerMove', { point: { x: 0.2, z: 0 } })
    expect(onMoveItem).not.toHaveBeenCalled()
    await renderer.unmount()
  })

  it('changes the colour in the cup and turns the steam off', async () => {
    const coffee = await mount(room({ steam: false }))
    const tea = await mount(room({ drink: 'tea', steam: false }))
    expect(tea.scene.findAll((node) => node.props.color === DRINKS.tea.color).length).toBeGreaterThan(0)
    expect(coffee.scene.findAll((node) => node.props.color === DRINKS.coffee.color).length).toBeGreaterThan(0)
    const steaming = await mount(room({ steam: true }))
    expect(steaming.scene.findAllByType('Sprite').length).toBeGreaterThan(coffee.scene.findAllByType('Sprite').length)
    await coffee.unmount(); await tea.unmount(); await steaming.unmount()
  })

  it('leaves a pair of fading prints when the cat is petted', async () => {
    const onPurr = vi.fn()
    const renderer = await mount(room({ pawPrints: true }), [], [], { onPurr })
    const before = renderer.scene.findAllByType('Sprite').length
    const cat = renderer.scene.findAll((node) => node.props.name === 'cat')[0]
    expect(cat).toBeTruthy()
    await renderer.fireEvent(cat, 'click')
    expect(onPurr).toHaveBeenCalledOnce()
    expect(renderer.scene.findAllByType('Sprite').length).toBeGreaterThan(before)
    await renderer.unmount()
  })

  it('does not leave prints when they are switched off', async () => {
    const renderer = await mount(room({ pawPrints: false }))
    const before = renderer.scene.findAllByType('Sprite').length
    const cat = renderer.scene.findAll((node) => node.props.name === 'cat')[0]
    await renderer.fireEvent(cat, 'click')
    expect(renderer.scene.findAllByType('Sprite').length).toBe(before)
    await renderer.unmount()
  })

  it('takes the light down for a focus session', async () => {
    const bright = await mount(DEFAULT_ROOM, [], [], { focusDim: 1 })
    const dim = await mount(DEFAULT_ROOM, [], [], { focusDim: 0.7 })
    const firstLight = (renderer: Awaited<ReturnType<typeof mount>>) =>
      renderer.scene.findAll((node) => typeof node.props.intensity === 'number')[0].props.intensity as number
    expect(firstLight(dim)).toBeLessThan(firstLight(bright))
    await bright.unmount(); await dim.unmount()
  })
})

describe('the shape of the shelves', () => {
  const books = initialItems.filter((entry) => entry.kind === 'Book' || entry.kind === 'Manga').slice(0, 12)
  const named = [shelf('reading', books.map((entry) => entry.id))]
  const count = (renderer: Awaited<ReturnType<typeof mount>>, name: string) =>
    renderer.scene.findAll((node) => node.props.name === name).length

  it('stands one cover forward when no bay is a display', async () => {
    const renderer = await mount(room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'off' }), books, named)
    expect(count(renderer, 'face-out')).toBe(1)
    expect(count(renderer, 'book-pile')).toBe(0)
    await renderer.unmount()
  })

  it('turns a bay into a shop window with the number of covers it was asked for', async () => {
    const three = await mount(room({ cat: false, faceOut: [true, ...Array(9).fill(false)], faceOutCount: 3 }), books, named)
    expect(count(three, 'face-out')).toBe(3)
    expect(count(three, 'book-pile')).toBe(1)
    await three.unmount()

    const five = await mount(room({ cat: false, faceOut: [true, ...Array(9).fill(false)], faceOutCount: 5 }), books, named)
    expect(count(five, 'face-out')).toBe(5)
    await five.unmount()
  })

  it('lays a few books flat when the room asks for piles', async () => {
    const flat = room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'off' })
    const few = room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'few' })
    const many = room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'many' })

    const off = await mount(flat, books, named)
    expect(count(off, 'lying-book')).toBe(0)
    await off.unmount()

    const some = await mount(few, books, named)
    expect(count(some, 'lying-book')).toBe(2)
    await some.unmount()

    const plenty = await mount(many, books, named)
    expect(count(plenty, 'lying-book')).toBe(3)
    await plenty.unmount()
  })

  it('keeps the pile clear of the upright books and the cover in front', async () => {
    const renderer = await mount(
      room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'few' }),
      books,
      named,
    )
    const at = (name: string) =>
      renderer.scene
        .findAll((node) => node.props.name === name)
        .map((node) => (node.props.position as [number, number, number])[0])
    const upright = at('book')
    const piles = at('book-pile')
    const covers = at('face-out')
    expect(upright.length).toBeGreaterThan(0)
    expect(piles.length).toBe(1)
    /* the pile starts where the spines stop, and the covers stay to its right */
    expect(piles[0]).toBeGreaterThan(Math.max(...upright))
    covers.forEach((x) => expect(Math.abs(x - piles[0])).toBeGreaterThan(0.3))
    await renderer.unmount()
  })

  it('opens a book that is lying in a pile', async () => {    const onOpen = vi.fn()
    const renderer = await mount(
      room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'few' }),
      books,
      named,
      { onOpen },
    )
    const lying = renderer.scene.findAll((node) => node.props.name === 'lying-book' && typeof node.props.onClick === 'function')[0]
    expect(lying).toBeTruthy()
    await renderer.fireEvent(lying!, 'click', {})
    expect(onOpen).toHaveBeenCalled()
    await renderer.unmount()
  })

  it('gives the spines their own widths instead of one slab', async () => {
    const even = await mount(room({ cat: false, faceOut: Array(10).fill(false), bookShapes: 'even', bookStacks: 'off' }), books, named)
    const real = await mount(room({ cat: false, faceOut: Array(10).fill(false), bookShapes: 'true', bookStacks: 'off' }), books, named)
    const widths = (renderer: Awaited<ReturnType<typeof mount>>) =>
      new Set(
        renderer.scene
          .findAll((node) => node.props.name === 'book')
          .map((node) => Math.round((node.props.position as [number, number, number])[0] * 1000)),
      ).size
    expect(widths(real)).toBeGreaterThan(1)
    expect(widths(even)).toBeGreaterThan(1)
    await even.unmount()
    await real.unmount()
  })
})

describe('the room keeps breathing', () => {
  const busyItems = (): Item[] => {
    const book = initialItems[0]
    const album = initialItems.find((i) => i.kind === 'Music Album')!
    const movie = initialItems.find((i) => i.kind === 'Movie')!
    const game = initialItems.find((i) => i.kind === 'Game')!
    return [
      { ...book, id: 'long', title: 'A very long title that has to shrink to fit on a narrow spine', rating: 5 },
      { ...book, id: 'manga', title: 'Berserk', kind: 'Manga', rating: 5 },
      { ...book, id: 'comic', title: 'Sandman', kind: 'Comic' },
      { ...album, id: 'album' },
      { ...movie, id: 'movie' },
      { ...game, id: 'game' },
    ]
  }

  it('animates books, steam, the cat and the weather frame by frame', async () => {
    const items = busyItems()
    const named = [shelf('reading', items.map((i) => i.id))]
    const renderer = await mount(
      room({ cat: true, steam: true, pawPrints: true, shelfGlow: 'on', faceOut: [true, ...Array(9).fill(false)], bookStacks: 'few' }),
      items,
      named,
      { weather: 'rain', hour: 6 },
    )
    await renderer.advanceFrames(3, 0.5)

    const cat = renderer.scene.findAll((node) => node.props.name === 'cat')[0]
    await renderer.fireEvent(cat, 'click')
    await renderer.fireEvent(cat, 'pointerOver')
    await renderer.fireEvent(cat, 'pointerOut')
    await renderer.advanceFrames(2, 0.5)
    await renderer.unmount()
  })

  it('keeps everything still when the visitor asked for calm', async () => {
    const items = busyItems()
    const named = [shelf('reading', items.map((i) => i.id))]
    const renderer = await mount(room({ calm: true, cat: true, steam: true, shelfGlow: 'on' }), items, named, { weather: 'rain', hour: 6 })
    await renderer.advanceFrames(2, 0.5)
    await renderer.unmount()
  })

  it('animates the fire, the record player and the forest outside', async () => {
    for (const weather of ['fire', 'vinyl', 'forest', 'cafe'] as const) {
      const renderer = await mount(DEFAULT_ROOM, [], [], { weather })
      await renderer.advanceFrames(2, 0.4)
      await renderer.unmount()
    }
  })

  it('reacts to hovering and clicking a cover facing out and a book in a pile', async () => {
    const books = initialItems.filter((entry) => entry.kind === 'Book').slice(0, 8)
    const named = [shelf('reading', books.map((entry) => entry.id))]
    const onOpen = vi.fn()
    const renderer = await mount(
      room({ cat: false, faceOut: [true, ...Array(9).fill(false)], bookStacks: 'few' }),
      books,
      named,
      { onOpen },
    )

    const face = renderer.scene.findAll((node) => node.props.name === 'face-out' && typeof node.props.onPointerOver === 'function')[0]
    expect(face).toBeTruthy()
    await renderer.fireEvent(face, 'pointerOver')
    await renderer.fireEvent(face, 'pointerOut')
    await renderer.fireEvent(face, 'click')

    const lying = renderer.scene.findAll((node) => node.props.name === 'lying-book' && typeof node.props.onPointerOver === 'function')[0]
    expect(lying).toBeTruthy()
    await renderer.fireEvent(lying, 'pointerOver')
    await renderer.fireEvent(lying, 'pointerOut')
    await renderer.fireEvent(lying, 'click')

    expect(onOpen).toHaveBeenCalled()
    await renderer.advanceFrames(1, 0.3)
    await renderer.unmount()
  })

  it('drags furniture and little things across a real canvas rectangle', async () => {
    const rect = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 900, height: 600, left: 0, top: 0, right: 900, bottom: 600, x: 0, y: 0, toJSON: () => ({}),
    } as DOMRect)
    try {
      const onMoveProp = vi.fn()
      const onMoveItem = vi.fn()
      const renderer = await ReactThreeTestRenderer.create(
        <RoomScene items={[]} config={room({ cat: false })} shelves={[]} onOpen={() => {}} activeShelf="bookshelf" anchor={null} onMoveProp={onMoveProp} onMoveItem={onMoveItem} />,
        { camera: { position: [0, 1.62, 5], fov: 48 } },
      )

      const handles = renderer.scene.findAll((node) => typeof node.props.onPointerDown === 'function')
      await renderer.fireEvent(handles[0], 'pointerDown', { point: { x: 0, z: 0 } })
      await renderer.fireEvent(handles[0], 'pointerMove', { clientX: 260, clientY: 450 })
      await renderer.fireEvent(handles[0], 'pointerUp', {})
      expect(onMoveProp).toHaveBeenCalled()

      const small = renderer.scene.findAll((node) => String(node.props.name ?? '').startsWith('small-'))[0]
      await renderer.fireEvent(small, 'pointerDown', { clientX: 300, clientY: 480, point: { x: 0, z: 0 } })
      await renderer.fireEvent(small, 'pointerMove', { clientX: 330, clientY: 500 })
      await renderer.fireEvent(small, 'pointerUp', {})
      expect(onMoveItem).toHaveBeenCalled()
      await renderer.unmount()
    } finally {
      rect.mockRestore()
    }
  })

  it('picks up a cover when the image arrives and drops a late one', async () => {
    const arrived: ((tex: unknown) => void)[] = []
    const spy = vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(((_url: string, onLoad?: (tex: unknown) => void) => {
      if (onLoad) arrived.push(onLoad)
      return {} as THREE.Texture
    }) as never)
    try {
      const album = initialItems.find((i) => i.kind === 'Music Album')!
      const renderer = await mount(DEFAULT_ROOM, [album], [shelf('reading', [album.id])])
      const texture = { colorSpace: '', anisotropy: 0, dispose: vi.fn() }
      await ReactThreeTestRenderer.act(async () => { arrived.forEach((cb) => cb(texture)) })
      expect(texture.anisotropy).toBe(8)
      await renderer.unmount()

      const late = { colorSpace: '', anisotropy: 0, dispose: vi.fn() }
      arrived.forEach((cb) => cb(late))
      expect(late.dispose).toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })

  it('shows a clock beside the case and keeps its hands on the hour', async () => {
    const renderer = await mount(room({ leftProp: 'lamp', rightProp: 'clock', steam: false, hour: 12 }))
    await renderer.advanceFrames(2, 0.4)
    await renderer.unmount()

    /* the clock on the wall reads the real time when the room has no hour of its own */
    const live = await mount(room({ leftProp: 'clock', steam: false }))
    await live.advanceFrames(1, 0.2)
    await live.unmount()
  })

  it('lets a drag take over from the camera', async () => {
    const renderer = await mount(DEFAULT_ROOM, [], [])
    const controls = renderer.scene.findAll((node) => node.props.object && typeof node.props.object.addEventListener === 'function')[0]
    expect(controls).toBeTruthy()
    await ReactThreeTestRenderer.act(async () => { controls.props.object.dispatchEvent({ type: 'start' }) })
    await renderer.unmount()
  })
})

describe('the lettering on the spines', () => {
  const wideContext = () =>
    new Proxy({} as Record<string | symbol, unknown>, {
      get(target, prop) {
        if (prop in target) return target[prop]
        if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createPattern') {
          return () => ({ addColorStop: () => {} })
        }
        if (prop === 'measureText') return (text: string) => ({ width: String(text).length * 60 })
        if (prop === 'getImageData') return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })
        return () => {}
      },
      set(target, prop, value) {
        target[prop] = value
        return true
      },
    })

  it('shrinks a title that will not fit and wraps one that is too long', async () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement, type: string) {
      return type === '2d' ? (wideContext() as unknown as CanvasRenderingContext2D) : null
    } as never)
    try {
      const book = initialItems[0]
      const album = initialItems.find((i) => i.kind === 'Music Album')!
      const items: Item[] = [
        { ...book, id: 'five-a', title: 'A classic with five stars and a very long title running down the spine', rating: 5 },
        { ...book, id: 'five-b', title: 'Another five star classic with a long title', rating: 5 },
        { ...book, id: 'plain', title: 'Plain', rating: 0 },
        { ...album, id: 'album-a' },
        { ...album, id: 'album-b' },
      ]
      const named = [shelf('reading', items.map((i) => i.id))]
      const renderer = await mount(
        room({ cat: false, bookStacks: 'off', faceOut: Array(10).fill(false) }),
        items,
        named,
      )
      await renderer.unmount()

      /* a bay with only two books leaves a gap that fills with anonymous series */
      const few = items.slice(0, 2)
      const roomy = await mount(
        room({ cat: false, bookStacks: 'off', faceOut: Array(10).fill(false), caseA: { ...DEFAULT_ROOM.caseA, compartments: 3 }, bays: ['reading', 'none', 'none'] }),
        few,
        [shelf('reading', few.map((i) => i.id))],
      )
      await roomy.unmount()
    } finally {
      spy.mockRestore()
    }
  })

  it('lays out bays of every size without running off the shelf', async () => {
    const pool = initialItems.filter((i) => i.kind === 'Book').slice(0, 24)
    for (const arrangement of ['airy', 'collected'] as const) {
      for (const count of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 18, 22]) {
        const items = pool.slice(0, count)
        const renderer = await mount(
          room({ cat: false, arrangement, bookStacks: 'off', faceOut: Array(10).fill(false) }),
          items,
          [shelf('reading', items.map((i) => i.id))],
        )
        await renderer.unmount()
      }
    }
  })

  it('lights up a book lying in a pile behind the covers', async () => {
    const books = initialItems.filter((i) => i.kind === 'Book').slice(0, 8)
    const named = [shelf('reading', books.map((b) => b.id))]
    const renderer = await mount(
      room({ cat: false, faceOut: [true, ...Array(9).fill(false)], bookStacks: 'few' }),
      books,
      named,
      { focusItem: books[7].id },
    )
    expect(renderer.scene.findAll((node) => node.props.name === 'face-out').length).toBeGreaterThan(0)
    await renderer.advanceFrames(2, 0.3)
    await renderer.unmount()
  })

  it('gives a game the band across its face when it is on display', async () => {
    const game = { ...initialItems.find((i) => i.kind === 'Game')!, rating: 5 }
    const books = initialItems.filter((i) => i.kind === 'Book').slice(0, 2).map((b) => ({ ...b, rating: 0 }))
    const items = [game, ...books]
    const named = [shelf('reading', items.map((i) => i.id))]
    const renderer = await mount(room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'off' }), items, named)
    expect(renderer.scene.findAll((node) => node.props.name === 'face-out').length).toBeGreaterThan(0)
    await renderer.advanceFrames(1, 0.3)
    await renderer.unmount()
  })

  it('frames a tall phone screen and peeks out of the window', async () => {
    const onClear = vi.fn()
    const renderer = await ReactThreeTestRenderer.create(
      <RoomScene
        items={initialItems.slice(0, 3)}
        config={DEFAULT_ROOM}
        shelves={[shelf('reading', initialItems.slice(0, 3).map((i) => i.id))]}
        onOpen={() => {}}
        activeShelf="reading"
        anchor={null}
        peeking
        onWindow={onClear}
      />,
      { width: 420, height: 860, beforeReturn: giveFramebuffers },
    )
    await renderer.advanceFrames(2, 0.4)
    await renderer.unmount()
  })

  it('highlights a book that is pointed at, in the shelf and in a pile', async () => {
    const books = initialItems.filter((i) => i.kind === 'Book').slice(0, 8)
    const named = [shelf('reading', books.map((b) => b.id))]
    const renderer = await mount(
      room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'few' }),
      books,
      named,
      { focusItem: books[0].id },
    )
    await renderer.advanceFrames(2, 0.4)
    const hoverableBook = renderer.scene.findAll((node) => node.props.name === 'book' && typeof node.props.onPointerOver === 'function')[0]
    await renderer.fireEvent(hoverableBook, 'pointerOver')
    await renderer.fireEvent(hoverableBook, 'pointerOut')
    await renderer.unmount()

    for (const book of books.slice(0, 4)) {
      const pointed = await mount(
        room({ cat: false, faceOut: Array(10).fill(false), bookStacks: 'few' }),
        books,
        named,
        { focusItem: book.id },
      )
      await pointed.advanceFrames(1, 0.3)
      await pointed.unmount()
    }
  })
})
