import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Suspense, isValidElement, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Room3D from '../Room3D'
import { RoomEffects } from '../room/RoomEffects'
import App from '../App'
import { DEFAULT_ROOM } from '../room/config'
import { initialItems } from '../data/collection'
import type { Item, Shelf } from '../types'

/* three.js needs a real canvas; here we only want to count how often the room is drawn */
const canvas = vi.hoisted(() => ({ renders: 0, props: [] as Record<string, unknown>[] }))

vi.mock('../lib/webgl', () => ({ hasWebGL: () => true, isSoftwareRenderer: () => false }))

vi.mock('@react-three/fiber', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@react-three/fiber')>()
  return {
    ...actual,
    Canvas: (props: Record<string, unknown>) => {
      canvas.renders += 1
      canvas.props.push(props)
      return <div data-testid="canvas" />
    },
  }
})

const items = initialItems.slice(0, 4)
const shelves: Shelf[] = [{ id: 'reading', name: 'Reading', subtitle: '', ids: items.map((i) => i.id), tone: 'walnut' }]
const onOpen = () => {}

const room = (over: Partial<Parameters<typeof Room3D>[0]> = {}) => (
  <Room3D items={items} config={DEFAULT_ROOM} shelves={shelves} onOpen={onOpen} activeShelf="reading" {...over} />
)

/** the props of every element the room handed to the canvas, so a pass can be recognised by its own knobs */
const knobs = (node: ReactNode, found: string[] = []): string[] => {
  if (Array.isArray(node)) {
    node.forEach((child) => knobs(child, found))
    return found
  }
  if (!isValidElement(node)) return found
  found.push(...Object.keys(node.props as Record<string, unknown>))
  knobs((node.props as { children?: ReactNode }).children, found)
  return found
}

const chain = (props: { calm?: boolean; compact?: boolean; still?: boolean } = {}) =>
  knobs(RoomEffects({ calm: false, compact: false, still: false, ...props }))

describe('how often the room draws', () => {
  beforeEach(() => {
    canvas.renders = 0
    canvas.props = []
    localStorage.clear()
    localStorage.setItem('memento-onboarding', 'done')
    /* a fixed hour keeps the clock tick out of the render count */
    localStorage.setItem('memento-room', JSON.stringify({ hour: 12 }))
    /* CI runners report few cores; the full-room assertions need a strong device */
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, value: 8 })
    Object.defineProperty(navigator, 'deviceMemory', { configurable: true, value: 8 })
  })

  it('skips a render when the archive changes nothing the room can see', () => {
    const view = render(room())
    expect(canvas.renders).toBe(1)

    view.rerender(room())
    expect(canvas.renders).toBe(1)

    view.rerender(room({ config: { ...DEFAULT_ROOM, wall: 'sage' } }))
    expect(canvas.renders).toBe(2)
  })

  it('does not redraw the room while a form is being typed in', async () => {
    localStorage.setItem('memento-tour', 'done')
    render(<App />)
    /* the first paint waits on the lazy room chunk; under a full parallel run that can take a moment */
    await waitFor(() => expect(canvas.renders).toBe(1), { timeout: 15000 })

    fireEvent.click(screen.getByRole('button', { name: /Add to archive/ }))
    const form = await waitFor(() => {
      const el = document.querySelector('.form-modal')
      expect(el).not.toBeNull()
      return el as HTMLElement
    }, { timeout: 5000 })
    const before = canvas.renders
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Piranesi' } })
    fireEvent.change(within(form).getByLabelText('Author / creator'), { target: { value: 'Susanna Clarke' } })
    fireEvent.change(within(form).getByLabelText('Year'), { target: { value: '2020' } })

    /* the archive re-rendered around it several times; the room did not care */
    expect(canvas.renders).toBe(before)
  })

  it('puts the cheaper post-processing chain on a calm or small screen', () => {
    const full = chain()
    expect(full).toContain('luminanceThreshold')
    expect(full).toContain('premultiply')
    expect(full).toContain('darkness')
    expect(full).toContain('focusDistance')

    const calm = chain({ calm: true })
    expect(calm).toContain('darkness')
    expect(calm).not.toContain('luminanceThreshold')
    expect(calm).not.toContain('premultiply')

    const still = chain({ still: true })
    expect(still).toContain('darkness')
    expect(still).not.toContain('luminanceThreshold')

    /* a phone gets the vignette and bloom but no depth of field */
    const phone = chain({ compact: true })
    expect(phone).toContain('luminanceThreshold')
    expect(phone).not.toContain('focusDistance')
  })

  it('keeps the post-processing chunk off the lite room', () => {
    const view = render(room({ lite: true }))
    const liteChildren = canvas.props[0].children as ReactNode[]
    expect(liteChildren.some((child) => isValidElement(child) && child.type === Suspense)).toBe(false)

    view.rerender(room())
    const fullChildren = canvas.props[1].children as ReactNode[]
    expect(fullChildren.some((child) => isValidElement(child) && child.type === Suspense)).toBe(true)
  })

  it('asks for a sharper canvas when the room is lively', () => {
    const view = render(room())
    expect(canvas.props[0].dpr).toEqual([1, 2])

    view.rerender(room({ config: { ...DEFAULT_ROOM, calm: true } }))
    expect(canvas.props[1].dpr).toEqual([1, 1.5])
  })

  it('keeps the software room cheap and covers the first frame', () => {
    const view = render(room({ software: true, lite: true }))
    expect(canvas.props[0].dpr).toBe(1)
    expect(canvas.props[0].shadows).toBe(false)
    expect((canvas.props[0].gl as { antialias: boolean }).antialias).toBe(false)
    const scene = (canvas.props[0].children as ReactNode[])[1] as React.ReactElement<{ lite: boolean }>
    expect(scene.props.lite).toBe(true)
    expect(document.querySelector('.room-poster')).toBeInTheDocument()
    view.unmount()
  })
})

describe('the room keeps its quiet corners', () => {
  it('carries the focused item to the camera without an anchor', async () => {
    canvas.renders = 0
    canvas.props = []
    render(room({ focusItem: (items[0] as Item).id }))
    expect(canvas.renders).toBe(1)
    const scene = (canvas.props[0].children as ReactNode[])[1] as React.ReactElement<{ anchor: unknown }>
    expect(scene.props.anchor).toBeTruthy()
  })
})

describe('the room points the camera where it was asked', () => {
  beforeEach(() => {
    canvas.renders = 0
    canvas.props = []
    localStorage.clear()
    localStorage.setItem('memento-onboarding', 'done')
  })

  const anchorOf = () => {
    const scene = (canvas.props[canvas.props.length - 1].children as ReactNode[])[1] as React.ReactElement<{ anchor: unknown }>
    return scene.props.anchor
  }

  it('flies to the bay that would hold a book that is not on any shelf', () => {
    const stray: Item = { ...(items[0] as Item), id: 'stray' }
    const onShelf = items.slice(1)
    const config = { ...DEFAULT_ROOM, cabinets: 1 as const, caseA: { ...DEFAULT_ROOM.caseA, compartments: 1 }, bays: ['reading'] }
    render(
      <Room3D
        items={[stray, ...onShelf]}
        config={config}
        shelves={[{ id: 'reading', name: 'Reading', subtitle: '', ids: onShelf.map((i) => i.id), tone: 'walnut' }]}
        onOpen={onOpen}
        activeShelf="reading"
        focusItem="stray"
      />,
    )
    expect(anchorOf()).toBeTruthy()
  })

  it('flies to a shelf that is not standing in the case, and still finds a bay for an unknown one', () => {
    const config = { ...DEFAULT_ROOM, cabinets: 1 as const, caseA: { ...DEFAULT_ROOM.caseA, compartments: 1 }, bays: ['reading'] }
    const shelves: Shelf[] = [
      { id: 'reading', name: 'Reading', subtitle: '', ids: items.slice(0, 2).map((i) => i.id), tone: 'walnut' },
      { id: 'hidden', name: 'Hidden', subtitle: '', ids: items.slice(2).map((i) => i.id), tone: 'walnut' },
    ]

    const view = render(<Room3D items={items} config={config} shelves={shelves} onOpen={onOpen} activeShelf="reading" focusShelf="hidden" />)
    expect(anchorOf()).toBeTruthy()

    view.rerender(<Room3D items={items} config={config} shelves={shelves} onOpen={onOpen} activeShelf="reading" focusShelf="ghost" />)
    expect(anchorOf()).toBeTruthy()
  })

  it('sets the filmic tone mapping once the renderer is ready, and clears focus on a missed click', () => {
    const onClearFocus = vi.fn()
    render(room({ onClearFocus }))
    const props = canvas.props[0]
    const gl = { toneMapping: 0, toneMappingExposure: 0 }
    ;(props.onCreated as (state: { gl: typeof gl }) => void)({ gl })
    expect(gl.toneMapping).not.toBe(0)
    expect(gl.toneMappingExposure).toBe(0.98)

    ;(props.onPointerMissed as () => void)()
    expect(onClearFocus).toHaveBeenCalled()
  })
})
