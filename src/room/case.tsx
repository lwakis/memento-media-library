import { useMemo, useRef, useState } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import { AdditiveBlending, Color, MeshStandardMaterial, Plane, Vector2, Vector3 } from 'three'
import type { Item, Shelf } from '../types'
import type {
  Arrangement, BookShape, Cabinet, FigureChoice, FigureVariant, RoomConfig, ShelfKind, SideArt, SideProp,
} from './config'
import {
  ACTIVE_PLAN, FIGURE_VARIANTS, FINISHES, MAX_COMPARTMENTS,
  faceOutPicks, hashOf, layoutOf, pileSize,
} from './config'
import { Decor, Figure, Plant, SidePiece, propShiftAfterDrag } from './decor'
import { Book, BookPile, FaceOut, MediaRun, SeriesBooks, bookDims, type PlacedBook } from './books'
import { hueOf, woodTexture, artTexture, posterTexture, stickerTexture } from './textures'

export const CASE = { w: 2.72, h: 2.62, d: 0.38, side: 0.06, top: 0.07, plinth: 0.13, board: 0.036 }
const INNER_W = CASE.w - CASE.side * 2 - 0.14

/** how far a ladder case leans back — boards, light and contents follow the same angle */
const LADDER_TILT = -0.095
const LADDER_DEPTH = CASE.d * 0.94
/** distance from a board's top face to the underside of the next one, in a leaning frame */
const LADDER_SHELF_D = CASE.w - 0.09

/**
 * Where a leaning board sits: it rides the side rails, so it slides back
 * toward the wall as it climbs and comes forward at the bottom.
 */
function ladderZ(y: number, h: number) {
  const along = (y - h / 2) / Math.cos(LADDER_TILT)
  return 0.055 + along * Math.sin(LADDER_TILT)
}

/**
 * How tall a bay has to be: the tallest thing it holds plus a little air.
 * A wall of records ends up with deeper bays than a row of slim cases.
 */
function shelfNeed(items: Item[], shapes: BookShape = 'true') {
  if (!items.length) return 0.34
  const tallest = items.reduce((top, item) => Math.max(top, bookDims(item, shapes).h), 0)
  return Math.min(0.56, Math.max(0.26, tallest + 0.085))
}

/** height and shelf rhythm of a single case — each bay sized to what it holds */
export function cabinetDims(cab: Cabinet, shelves: Item[][] = [], shapes: BookShape = 'true') {
  const h = CASE.h * cab.height
  const count = Math.min(MAX_COMPARTMENTS, Math.max(3, cab.compartments))
  const inner = h - CASE.top - CASE.plinth - CASE.board * (count - 1)
  const needs = Array.from({ length: count }, (_, i) => shelfNeed(shelves[i] ?? [], shapes))
  const wanted = needs.reduce((sum, need) => sum + need, 0)
  const spare = inner - wanted
  /* every bay keeps the room it asked for, and what is left over is shared out */
  const clears = needs.map((need) => (spare > 0 ? need + (spare * need) / wanted : (inner * need) / wanted))
  const shelfY: number[] = []
  let cursor = CASE.plinth
  clears.forEach((clear) => {
    shelfY.push(cursor)
    cursor += clear + CASE.board
  })
  return { h, count, clears, shelfY }
}

type BayFill = { start: number; end: number }

/**
 * Lay a shelf out across its whole width instead of stacking everything against
 * the left post: the books are split into a few clusters and the space between
 * them is handed back as fill runs. A bay holding ten of your books and one
 * holding thirty both end up reading as a full shelf, with your books in it.
 */
function layoutShelf(items: Item[], arrangement: Arrangement, rightEdge: number, shapes: BookShape = 'true', from = -INNER_W / 2 + 0.06) {
  const gap = arrangement === 'airy' ? 0.062 : 0.03
  const groupGap = arrangement === 'airy' ? 0.24 : 0.1
  const left = from
  const width = Math.max(0.24, rightEdge - left)
  if (!items.length) return { books: [] as PlacedBook[], fills: [] as BayFill[], end: left }

  /* a cluster is a run of books that belongs together — never fewer than three */
  const clusterWidth = (group: Item[]) =>
    group.reduce((sum, item, i) => sum + bookDims(item, shapes).t + gap + (i > 0 && i % 3 === 0 ? groupGap : 0), 0)
  /* a gap narrower than one run of books would just read as a hole, so back off to fewer clusters */
  let clusters = Math.min(3, Math.max(1, Math.floor(items.length / 4)))
  let per = Math.ceil(items.length / clusters)
  let groups: Item[][] = []
  let slack = 0
  for (;;) {
    per = Math.ceil(items.length / clusters)
    groups = []
    for (let i = 0; i < items.length; i += per) groups.push(items.slice(i, i + per))
    const taken = groups.reduce((sum, group) => sum + clusterWidth(group), 0)
    slack = Math.max(0, width - taken) / groups.length
    if (clusters === 1 || slack >= 0.17) break
    clusters -= 1
  }

  const books: PlacedBook[] = []
  const fills: BayFill[] = []
  let cursor = left
  groups.forEach((group, groupIndex) => {
    const last = groupIndex === groups.length - 1
    const room = Math.max(0, slack - (last ? 0.04 : 0))
    /* room for a run of anonymous books goes in as one block; a thinner gap would
       just read as a hole, so it is shared out between the spines instead */
    const block = room > 0.13
    const spread = block ? 0 : room / Math.max(1, group.length)
    group.forEach((item, index) => {
      const dims = bookDims(item, shapes)
      const local = groupIndex * per + index
      if (index > 0 && index % 3 === 0) cursor += groupGap
      cursor += dims.t / 2
      /* a real shelf is never flush: a few spines sit back, one or two lean */
      const depth = ((hashOf(item.id) % 7) - 3) * 0.004
      const lean = local % 7 === 3 ? -0.07 : local % 11 === 7 ? 0.05 : 0
      books.push({ item, x: cursor, lean, z: 0.02 + depth, dims })
      /* records are wide and the disc peeks out of the sleeve, so give them air */
      cursor += dims.t / 2 + gap + spread + (item.kind === 'Music Album' ? 0.08 : 0)
    })
    if (block) {
      fills.push({ start: cursor + 0.02, end: cursor + room - 0.02 })
      cursor += Math.max(0, slack)
    } else if (last) {
      cursor += 0.04
    }
  })
  return { books, fills, end: cursor }
}

/* ------------------------------------------------------------------ */
/*  Books and small objects                                           */
/* ------------------------------------------------------------------ */

export { Figure }

const FIGURE_TONES = ['#c8794f', '#6d7f9a', '#c9a227', '#8a6fa8', '#5f8a6d', '#b8503f', '#d9a06a', '#4f6d8a']

/** the little things on a shelf should belong to what is on it */
const FIGURE_FOR_PLAN: Record<ShelfKind, FigureVariant[]> = {
  books: ['chibi', 'cat', 'totem', 'plush', 'mushroom', 'chess'],
  manga: ['chibi', 'cat', 'astro', 'totem', 'dino', 'ghost'],
  cinema: ['robot', 'astro', 'totem', 'cat', 'rocket', 'chess'],
  games: ['robot', 'astro', 'totem', 'plush', 'dino', 'rocket'],
  music: ['plush', 'cat', 'totem', 'robot', 'bird', 'mushroom'],
  mixed: ['chibi', 'robot', 'cat', 'plush', 'ghost', 'bird'],
  empty: ['cat', 'plush', 'totem', 'chibi', 'mushroom', 'chess'],
}
const TONE_FOR_PLAN: Record<ShelfKind, string[]> = {
  books: ['#a8704a', '#5f8a6d', '#c9a227', '#8a6fa8', '#d9a06a'],
  manga: ['#b8503f', '#2f3d5a', '#e8d5b3', '#c9a227', '#6d7f9a'],
  cinema: ['#2f3d5a', '#b8503f', '#d9a06a', '#4f6d8a', '#8b8578'],
  games: ['#4f6d8a', '#8a6fa8', '#c8794f', '#5f8a6d', '#d9a06a'],
  music: ['#c9a227', '#8a6fa8', '#5f8a6d', '#b8503f', '#6d7f9a'],
  mixed: ['#c8794f', '#6d7f9a', '#c9a227', '#5f8a6d', '#b8503f'],
  empty: ['#8a6fa8', '#5f8a6d', '#d9a06a', '#4f6d8a', '#c8794f'],
}

function DraggableProp({
  kind,
  side,
  edge,
  shift,
  onMove,
  onDragChange,
}: {
  kind: SideProp
  side: -1 | 1
  edge: number
  shift: [number, number]
  onMove?: (side: -1 | 1, shift: [number, number]) => void
  onDragChange?: (dragging: boolean) => void
}) {
  const [dragging, setDragging] = useState(false)
  const gl = useThree((state) => state.gl)
  const camera = useThree((state) => state.camera)
  const raycaster = useThree((state) => state.raycaster)
  const floor = useMemo(() => new Plane(new Vector3(0, 1, 0), 0), [])
  const hit = useMemo(() => new Vector3(), [])
  const pointer = useMemo(() => new Vector2(), [])
  const origin = useRef<{ x: number; z: number; shift: [number, number] } | null>(null)
  useCursor(dragging)

  const down = (event: ThreeEvent<PointerEvent>) => {
    if (!onMove) return
    event.stopPropagation()
    origin.current = { x: event.point.x, z: event.point.z, shift }
    setDragging(true)
    onDragChange?.(true)
  }
  const move = (event: ThreeEvent<PointerEvent>) => {
    if (!origin.current || !onMove) return
    event.stopPropagation()
    const rect = gl.domElement?.getBoundingClientRect?.()
    if (!rect?.width || !rect.height) return
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    if (!raycaster.ray.intersectPlane(floor, hit)) return
    const start = origin.current
    onMove(side, propShiftAfterDrag(start.shift, hit.x - start.x, hit.z - start.z))
  }
  const up = (event: ThreeEvent<PointerEvent>) => {
    if (!origin.current) return
    event.stopPropagation()
    origin.current = null
    setDragging(false)
    onDragChange?.(false)
  }

  return (
    <group
      position={[side * (edge + 0.52) + shift[0], 0, 0.06 + shift[1]]}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <SidePiece kind={kind} />
    </group>
  )
}
/* ------------------------------------------------------------------ */
/*  Posters and stickers on the cabinet's side panels                 */
/* ------------------------------------------------------------------ */
function SideArtwork({
  side,
  kind,
  onWall = false,
  edge = CASE.w / 2,
}: {
  side: -1 | 1
  kind: SideArt
  onWall?: boolean
  edge?: number
}) {
  const posters = useMemo(() => [0, 1, 2, 3].map((seed) => posterTexture(seed)), [])
  const stickers = useMemo(() => [0, 1, 2, 3, 4, 5].map((seed) => stickerTexture(seed)), [])
  if (kind === 'none') return null

  const x = onWall ? side * (edge + 0.13) : side * (edge + 0.003)
  const rotY = onWall ? 0 : side > 0 ? Math.PI / 2 : -Math.PI / 2
  const baseZ = onWall ? -0.243 : 0
  const seedBase = side > 0 ? 0 : 1

  if (kind === 'posters') {
    const layout: { y: number; z: number; w: number; h: number; seed: number }[] = [
      { y: 1.86, z: -0.02, w: 0.24, h: 0.32, seed: seedBase },
      { y: 1.34, z: 0.03, w: 0.19, h: 0.26, seed: seedBase + 1 },
      { y: 2.28, z: 0.05, w: 0.15, h: 0.2, seed: seedBase + 2 },
    ]
    return (
      <group position={[x, 0, baseZ]} rotation={[0, rotY, 0]}>
        {layout.map((poster, index) => (
          <group key={index} position={[poster.z, poster.y, 0]}>
            <mesh castShadow>
              <boxGeometry args={[poster.w + 0.022, poster.h + 0.022, 0.012]} />
              <meshStandardMaterial color={index === 0 ? '#b98c53' : '#3a2b20'} roughness={0.55} metalness={0.12} />
            </mesh>
            <mesh position={[0, 0, 0.008]}>
              <planeGeometry args={[poster.w, poster.h]} />
              <meshStandardMaterial map={posters[poster.seed % posters.length]} roughness={0.82} />
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  const spots: { y: number; z: number; size: number; seed: number }[] = onWall
    ? [
        { y: 1.62, z: -0.05, size: 0.13, seed: seedBase },
        { y: 1.5, z: 0.06, size: 0.1, seed: seedBase + 1 },
        { y: 1.34, z: -0.08, size: 0.11, seed: seedBase + 2 },
        { y: 1.2, z: 0.03, size: 0.13, seed: seedBase + 3 },
        { y: 1.05, z: -0.04, size: 0.09, seed: seedBase + 4 },
        { y: 0.92, z: 0.07, size: 0.11, seed: seedBase + 5 },
      ]
    : [
        { y: 2.02, z: -0.1, size: 0.085, seed: seedBase },
        { y: 1.88, z: 0.02, size: 0.07, seed: seedBase + 1 },
        { y: 1.72, z: -0.06, size: 0.06, seed: seedBase + 2 },
        { y: 1.55, z: 0.08, size: 0.075, seed: seedBase + 3 },
        { y: 0.62, z: -0.02, size: 0.08, seed: seedBase + 4 },
        { y: 0.5, z: 0.1, size: 0.055, seed: seedBase + 5 },
      ]
  return (
    <group position={[x, 0, baseZ]} rotation={[0, rotY, 0]}>
      {spots.map((spot, index) => (
        <mesh key={index} position={[spot.z, spot.y, 0.004]} rotation={[0, 0, (index % 3 - 1) * 0.12]}>
          <planeGeometry args={[spot.size, spot.size]} />
          <meshStandardMaterial map={stickers[spot.seed % stickers.length]} transparent alphaTest={0.4} roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/*  Bookcase                                                          */
/* ------------------------------------------------------------------ */
export const CASE_GAP = 0.34

/** keep a shelf inside the carcass — only the room the bay really has */
function fitShelf(items: Item[], arrangement: Arrangement, rightEdge: number, shapes: BookShape = 'true', from = -INNER_W / 2 + 0.06) {
  const gap = arrangement === 'airy' ? 0.062 : 0.03
  const groupGap = arrangement === 'airy' ? 0.24 : 0.1
  const budget = Math.max(0.3, rightEdge - from)
  let cursor = 0
  const out: Item[] = []
  items.forEach((item, index) => {
    const step = (index > 0 && index % 3 === 0 ? groupGap : 0) + bookDims(item, shapes).t + gap + (item.kind === 'Music Album' ? 0.08 : 0)
    if (cursor + step > budget) return
    cursor += step
    out.push(item)
  })
  return out
}

/** the little object that sits next to the spines, chosen by what the shelf holds */
function decorFor(plan: ShelfKind, index: number) {
  if (plan === 'music') return 'vinyl'
  if (plan === 'games') return 'carts'
  if (plan === 'cinema') return index % 2 ? 'cases' : 'disc'
  if (plan === 'mixed') return ['stack', 'vinyl', 'carts', 'disc'][index % 4]
  return ['stack', 'frame', 'plant', 'candle'][index % 4]
}

function Bookcase({
  config,
  cab,
  onOpen,
  plans,
  shelves,
  litIndex,
  x = 0,
  slot = 0,
  bay = 0,
  onMoveBook,
  focusItem = null,
  glow = true,
}: {
  config: RoomConfig
  cab: Cabinet
  onOpen: (item: Item) => void
  plans: ShelfKind[]
  shelves: Item[][]
  litIndex: number
  x?: number
  slot?: number
  bay?: number
  onMoveBook?: (id: string, bay: number) => void
  focusItem?: string | null
  glow?: boolean
}) {
  const D = useMemo(() => cabinetDims(cab, shelves, config.bookShapes), [cab.height, cab.compartments, shelves, config.bookShapes])
  const finish = FINISHES[cab.finish]
  const wood = useMemo(() => woodTexture(finish.base, finish.dark, finish.light), [finish])
  const woodDark = useMemo(() => woodTexture(finish.back, finish.dark, finish.base), [finish])
  const art = useMemo(() => artTexture(), [])

  const boardColor = useMemo(() => {
    if (cab.board === 'match') return null
    const color = new Color(finish.base)
    if (cab.board === 'light') color.offsetHSL(0, -0.05, 0.14)
    else if (cab.board === 'white') color.set('#f2ede3')
    else color.offsetHSL(0, 0.02, -0.13)
    return color
  }, [cab.board, finish.base])

  const boardMaterial = useMemo(
    () =>
      new MeshStandardMaterial({
        map: boardColor ? null : wood,
        bumpMap: boardColor ? null : wood,
        bumpScale: 0.0035,
        color: boardColor ?? new Color('#ffffff'),
        roughness: 0.68,
      }),
    [boardColor, wood],
  )

  const style = cab.style
  const solid = style === 'classic'
  const openFrame = style === 'open'
  const ladder = style === 'ladder'
  const floating = style === 'floating'

  const activeIndex = litIndex

  const arrange = (list: Item[]) => {
    if (config.order === 'colour') return [...list].sort((a, b) => hueOf(a.spine) - hueOf(b.spine))
    if (config.order === 'height') return [...list].sort((a, b) => bookDims(b, config.bookShapes).h - bookDims(a, config.bookShapes).h)
    return list
  }

  return (
    <group position={[x, 0, 0]}>
      {/* back panel — closed carcass only */}
      {solid && (
        <mesh position={[0, D.h / 2, -CASE.d / 2 + 0.012]} receiveShadow>
          <boxGeometry args={[CASE.w - 0.1, D.h - 0.08, 0.02]} />
          <meshStandardMaterial map={woodDark} bumpMap={woodDark} bumpScale={0.0035} roughness={0.92} />
        </mesh>
      )}

      {/* sides */}
      {solid &&
        [-1, 1].map((side) => (
          <mesh key={side} position={[(side * (CASE.w - CASE.side)) / 2, D.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[CASE.side, D.h, CASE.d]} />
            <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.68} />
          </mesh>
        ))}

      {/* open frame: corner posts and rails */}
      {openFrame &&
        [-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <mesh
              key={`post${sx}${sz}`}
              position={[sx * (CASE.w / 2 - 0.028), (CASE.plinth + D.h) / 2, sz * (CASE.d / 2 - 0.028)]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.056, D.h - CASE.plinth, 0.056]} />
              <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.6} />
            </mesh>
          )),
        )}
      {openFrame &&
        D.shelfY.map((y) =>
          [-1, 1].map((sz) => (
            <mesh key={`rail${y}${sz}`} position={[0, y - CASE.board / 2, sz * (CASE.d / 2 - 0.028)]} castShadow>
              <boxGeometry args={[CASE.w - 0.02, 0.05, 0.05]} />
              <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.58} />
            </mesh>
          )),
        )}

      {/* ladder: leaning side slabs — they stand on the floor and stop at the top board */}
      {ladder &&
        [-1, 1].map((side) => (
          <mesh
            key={`ladder${side}`}
            position={[side * (CASE.w / 2 - 0.022), (D.h - 0.038) / 2, 0.055]}
            rotation={[LADDER_TILT, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.05, (D.h - 0.038) / Math.cos(LADDER_TILT), LADDER_DEPTH]} />
            <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.66} />
          </mesh>
        ))}

      {/* top */}
      {solid ? (
        <>
          <mesh position={[0, D.h - CASE.top / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[CASE.w + 0.06, CASE.top, CASE.d + 0.03]} />
            <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.65} />
          </mesh>
          <mesh position={[0, D.h + 0.02, 0.01]} castShadow>
            <boxGeometry args={[CASE.w + 0.1, 0.04, CASE.d + 0.06]} />
            <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.6} />
          </mesh>
        </>
      ) : floating ? null : ladder ? (
        <mesh
          position={[0, D.h - 0.043, ladderZ(D.h - 0.043, D.h)]}
          rotation={[LADDER_TILT, 0, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[CASE.w + 0.02, 0.046, LADDER_DEPTH]} />
          <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.62} />
        </mesh>
      ) : (
        <mesh position={[0, D.h - 0.022, 0.015]} castShadow receiveShadow>
          <boxGeometry args={[CASE.w + 0.02, 0.044, CASE.d]} />
          <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.62} />
        </mesh>
      )}

      {/* base — a ladder case stands on its own rails, no plinth, no feet */}
      {floating || ladder ? null : solid ? (
        <mesh position={[0, CASE.plinth / 2, 0.01]} castShadow receiveShadow>
          <boxGeometry args={[CASE.w + 0.02, CASE.plinth, CASE.d + 0.04]} />
          <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.72} />
        </mesh>
      ) : (
        <>
          <mesh position={[0, CASE.plinth - 0.02, 0]} castShadow receiveShadow>
            <boxGeometry args={[CASE.w, 0.04, CASE.d]} />
            <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.72} />
          </mesh>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <mesh
                key={`leg${sx}${sz}`}
                position={[sx * (CASE.w / 2 - 0.06), (CASE.plinth - 0.04) / 2, sz * (CASE.d / 2 - 0.05)]}
                castShadow
              >
                <boxGeometry args={[0.05, CASE.plinth - 0.04, 0.05]} />
                <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={0.0035} roughness={0.6} />
              </mesh>
            )),
          )}
        </>
      )}

      {/* shelf boards */}
      {D.shelfY.map((y, index) =>
        floating ? (
          <group key={`float-${y}`}>
            <mesh position={[0, y - 0.032, 0.035]} castShadow receiveShadow material={boardMaterial}>
              <boxGeometry args={[CASE.w, 0.064, CASE.d * 0.8]} />
            </mesh>
            <mesh position={[0, y - 0.03, -CASE.d / 2 + 0.03]} castShadow>
              <boxGeometry args={[CASE.w - 0.3, 0.05, 0.03]} />
              <meshStandardMaterial color="#4a3a2c" roughness={0.7} metalness={0.3} />
            </mesh>
            {[-1, 1].map((sx) => (
              <mesh key={`bracket${sx}`} position={[sx * (CASE.w / 2 - 0.34), y - 0.085, -CASE.d / 2 + 0.09]} castShadow>
                <boxGeometry args={[0.022, 0.05, 0.14]} />
                <meshStandardMaterial color="#3f342a" roughness={0.5} metalness={0.4} />
              </mesh>
            ))}
            {index === 0 && null}
          </group>
        ) : ladder ? (
          <group key={y} position={[0, y, ladderZ(y, D.h)]} rotation={[LADDER_TILT, 0, 0]}>
            <mesh position={[0, -CASE.board / 2, 0]} castShadow receiveShadow material={boardMaterial}>
              <boxGeometry args={[LADDER_SHELF_D, CASE.board, LADDER_DEPTH - 0.014]} />
            </mesh>
          </group>
        ) : (
          <mesh key={y} position={[0, y - CASE.board / 2, 0]} castShadow receiveShadow material={boardMaterial}>
            <boxGeometry args={[CASE.w - CASE.side * 2, CASE.board, CASE.d - 0.01]} />
          </mesh>
        ),
      )}

      {/* a thin warm strip under each compartment, when the room asks for it */}
      {glow && D.shelfY.map((y, index) => {
        const lit = index === activeIndex
        const oy = ladder ? 0 : y
        const clear = D.clears[index]
        return (
          <group
            key={`glow-${index}`}
            position={ladder ? [0, y, ladderZ(y, D.h)] : undefined}
            rotation={ladder ? [LADDER_TILT, 0, 0] : undefined}
          >
            {!floating && (
              <mesh position={[0, oy + clear - 0.028, 0.13]}>
                <boxGeometry args={[INNER_W - 0.14, 0.005, 0.008]} />
                <meshStandardMaterial color="#ffe0b2" emissive="#ff9f52" emissiveIntensity={lit ? 1.35 : 0.7} />
              </mesh>
            )}
            {/* the strip washes the board below it, so the glow reads on the spines */}
            <mesh position={[0, oy - 0.02, 0.095]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[INNER_W - 0.2, CASE.d * 0.62]} />
              <meshBasicMaterial color="#ffb96b" transparent opacity={lit ? 0.13 : 0.07} depthWrite={false} blending={AdditiveBlending} />
            </mesh>
            <pointLight position={[0, oy + clear - 0.1, 0.18]} intensity={lit ? 0.62 : 0.34} distance={1.5} color="#ffcb92" />
          </group>
        )
      })}

      {/* books per shelf */}
      {shelves.map((shelfItems, index) => {
        const plan = plans[index]
        const bare = plan === 'empty'
        const shapes = config.bookShapes
        const isActive = index === activeIndex
        const figureCount = config.figurines[slot * 5 + index] ?? 0
        const figureReserve = figureCount ? 0.16 + (figureCount - 1) * 0.125 + 0.05 : 0.05
        const ordered = arrange(shelfItems)

        /* a bay turned into a shop window: covers forward, the rest of the shelf in a pile */
        if (!bare && config.faceOut[slot * MAX_COMPARTMENTS + index] === true) {
          const covers = faceOutPicks(ordered, config.faceOutCount)
          const behind = ordered.filter((item) => !covers.includes(item))
          const bayLeft = -INNER_W / 2 + 0.12
          const bayRight = INNER_W / 2 - figureReserve - (behind.length ? 0.44 : 0.08)
          const step = 0.3
          const centre = (bayLeft + bayRight) / 2
          const startX = centre - ((covers.length - 1) * step) / 2
          return (
            <group
              key={index}
              position={[0, D.shelfY[index], ladder ? ladderZ(D.shelfY[index], D.h) : 0]}
              rotation={ladder ? [LADDER_TILT, 0, 0] : undefined}
            >
              {covers.map((item, at) => (
                <FaceOut
                  key={item.id}
                  item={item}
                  x={startX + at * step}
                  onOpen={onOpen}
                  highlighted={item.id === focusItem}
                  shapes={shapes}
                />
              ))}
              {behind.length > 0 && (
                <BookPile
                  items={behind.slice(0, 6)}
                  x={bayRight + 0.21}
                  shapes={shapes}
                  onOpen={onOpen}
                  focusItem={focusItem}
                />
              )}
              {Array.from({ length: figureCount }).map((_, figure) => {
                const seed = index * 3 + figure
                const planFigures = FIGURE_FOR_PLAN[plan] ?? FIGURE_VARIANTS
                const planTones = TONE_FOR_PLAN[plan] ?? FIGURE_TONES
                const chosen: FigureChoice = config.figureVariants[slot * MAX_COMPARTMENTS + index] ?? 'auto'
                const variant: FigureVariant = chosen !== 'auto' ? chosen : planFigures[(seed + figure) % planFigures.length]
                return (
                  <Figure
                    key={`figure-${figure}`}
                    position={[INNER_W / 2 - 0.16 - figure * 0.125, 0, 0.15]}
                    tone={planTones[(seed + figure) % planTones.length]}
                    variant={variant}
                    rotation={figure % 2 ? -0.62 : 0.52}
                    scale={(plan === 'games' ? 1.68 : plan === 'manga' ? 1.42 : 1.55) + (seed % 3) * 0.12}
                  />
                )
              })}
            </group>
          )
        }

        const display =
          shelfItems.length >= 3
            ? shelfItems.reduce((best, item) => (item.rating > best.rating ? item : best), shelfItems[0])
            : null
        /* a pile takes the end of the bay, so the upright run is given a little less room */
        const pool = ordered.filter((item) => item.id !== focusItem && item.id !== display?.id)
        const pileCount = pileSize(config.bookStacks, ordered.length)
        const pileItems = pileCount ? pool.slice(Math.max(0, pool.length - pileCount)) : []
        const upright = pileItems.length ? ordered.filter((item) => !pileItems.includes(item)) : ordered
        /* the right end of the bay belongs to the pile, the face-out piece, the object and the figurines */
        const spineEdge =
          INNER_W / 2 - figureReserve - (display ? 0.28 : 0) - (bare ? 0 : 0.2) - (pileItems.length ? 0.44 : 0)
        const rightEdge = spineEdge + (pileItems.length ? 0.44 : 0)
        const fitted = fitShelf(
          display ? upright.filter((item) => item.id !== display.id) : upright,
          config.arrangement,
          spineEdge,
          shapes,
        )
        /* the book the room is pointing at must be on the shelf, even if it did not fit */
        const wanted = focusItem ? shelfItems.find((item) => item.id === focusItem) : undefined
        const spineItems =
          wanted && !fitted.some((item) => item.id === wanted.id) && fitted.length
            ? [...fitted.slice(0, fitted.length - 1), wanted]
            : fitted
        const { books, fills } = layoutShelf(spineItems, config.arrangement, spineEdge, shapes)
        const displayX = rightEdge + 0.14
        const decorX = display ? rightEdge + 0.42 : rightEdge + 0.11
        return (
          <group
            key={index}
            position={[0, D.shelfY[index], ladder ? ladderZ(D.shelfY[index], D.h) : 0]}
            rotation={ladder ? [LADDER_TILT, 0, 0] : undefined}
          >
            {isActive && (
              <mesh position={[0, Math.min(0.24, D.clears[index] * 0.42), -CASE.d / 2 + 0.03]}>
                <planeGeometry args={[INNER_W - 0.1, Math.min(0.44, D.clears[index] * 0.78)]} />
                <meshBasicMaterial color="#ffc984" transparent opacity={0.09} />
              </mesh>
            )}
            {books.map((placed) => (
              <Book
                key={placed.item.id}
                placed={placed}
                onOpen={onOpen}
                onMoveBook={onMoveBook}
                bay={bay + index}
                highlighted={placed.item.id === focusItem}
              />
            ))}
            {display && (
              <FaceOut item={display} x={displayX} onOpen={onOpen} highlighted={display.id === focusItem} shapes={shapes} />
            )}
            {!bare &&
              fills.map((fill, fillIndex) =>
                plan === 'cinema' || plan === 'games' || plan === 'music' ? (
                  <MediaRun
                    key={`fill-${fillIndex}`}
                    start={fill.start}
                    end={fill.end}
                    seed={index + 7 + slot * 5 + fillIndex * 13}
                    plan={plan}
                  />
                ) : (
                  <SeriesBooks
                    key={`fill-${fillIndex}`}
                    start={fill.start}
                    end={fill.end}
                    seed={index + 7 + slot * 5 + fillIndex * 13}
                  />
                ),
              )}
            {pileItems.length > 0 && (
              <BookPile
                items={pileItems}
                x={spineEdge + 0.22}
                shapes={shapes}
                onOpen={onOpen}
                focusItem={focusItem}
              />
            )}
            {!bare && <Decor kind={decorFor(plan, index + slot)} position={[decorX, 0, 0.015]} art={art} />}
            {Array.from({ length: figureCount }).map((_, figure) => {
              const seed = index * 3 + figure
              const planFigures = FIGURE_FOR_PLAN[plan] ?? FIGURE_VARIANTS
              const planTones = TONE_FOR_PLAN[plan] ?? FIGURE_TONES
              const chosen: FigureChoice = config.figureVariants[slot * MAX_COMPARTMENTS + index] ?? 'auto'
              const variant: FigureVariant = chosen !== 'auto' ? chosen : planFigures[(seed + figure) % planFigures.length]
              return (
                <Figure
                  key={`figure-${figure}`}
                  position={[INNER_W / 2 - 0.16 - figure * 0.125, 0, 0.15]}
                  tone={planTones[(seed + figure) % planTones.length]}
                  variant={variant}
                  rotation={figure % 2 ? -0.62 : 0.52}
                  scale={(plan === 'games' ? 1.68 : plan === 'manga' ? 1.42 : 1.55) + (seed % 3) * 0.12}
                />
              )
            })}
            {!bare && shelfItems.length === 0 && <Plant position={[0, 0, 0.02]} />}
          </group>
        )
      })}

    </group>
  )
}

/* ------------------------------------------------------------------ */
/*  The run of cases: one or two, plus what stands beside them         */
/* ------------------------------------------------------------------ */
export function CabinetRun({
  items,
  config,
  onOpen,
  activeShelf,
  named,
  focusItem = null,
  onMoveProp,
  onMoveBook,
  onDragChange,
  glow = true,
}: {
  items: Item[]
  config: RoomConfig
  onOpen: (item: Item) => void
  activeShelf: string
  named: Shelf[]
  focusItem?: string | null
  onMoveProp?: (side: -1 | 1, shift: [number, number]) => void
  onMoveBook?: (id: string, bay: number) => void
  onDragChange?: (dragging: boolean) => void
  glow?: boolean
}) {
  const count = config.cabinets
  const { cases, plans, shelves, assigned } = useMemo(() => layoutOf(config, items, named), [config, items, named])
  const totalW = count === 2 ? CASE.w * 2 + CASE_GAP : CASE.w
  const offset = (CASE.w + CASE_GAP) / 2

  /* the compartment that holds the shelf you are looking at */
  const wanted = ACTIVE_PLAN[activeShelf] ?? 'books'
  const litAt = assigned.length
    ? assigned.indexOf(activeShelf)
    : plans.findIndex((plan) => plan === wanted || plan === 'mixed')
  const split = cases[0].compartments
  const litCase = litAt < 0 ? -1 : count === 2 && litAt >= split ? 1 : 0
  const litShelf = litAt < 0 ? -1 : litAt - (litCase === 1 ? split : 0)

  const onWall = (cab: Cabinet) => cab.style === 'open' || cab.style === 'floating' || cab.style === 'ladder'
  const outerLeft = cases[0]
  const outerRight = cases[cases.length - 1]

  return (
    <group>
      {cases.map((cab, index) => {
        const start = index === 0 ? 0 : split
        return (
          <Bookcase
            key={index}
            x={count === 2 ? (index === 0 ? -offset : offset) : 0}
            slot={index}
            bay={start}
            cab={cab}
            plans={plans.slice(start, start + cab.compartments)}
            shelves={shelves.slice(start, start + cab.compartments)}
            litIndex={litCase === index ? litShelf : -1}
            config={config}
            onOpen={onOpen}
            onMoveBook={onMoveBook}
            focusItem={focusItem}
            glow={glow}
          />
        )
      })}

      <SideArtwork side={-1} kind={config.sideArt} onWall={onWall(outerLeft)} edge={-totalW / 2} />
      <SideArtwork side={1} kind={config.sideArt} onWall={onWall(outerRight)} edge={totalW / 2} />

      <DraggableProp
        kind={config.leftProp}
        side={-1}
        edge={totalW / 2}
        shift={config.propShifts.left}
        onMove={onMoveProp}
        onDragChange={onDragChange}
      />
      <DraggableProp
        kind={config.rightProp}
        side={1}
        edge={totalW / 2}
        shift={config.propShifts.right}
        onMove={onMoveProp}
        onDragChange={onDragChange}
      />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/*  Room                                                              */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/*  The window, the light it lets in, and the life inside that light   */
/* ------------------------------------------------------------------ */

/**
 * The window used to be a picture pasted on the wall. It is now an opening:
 * jambs that come into the room, a sill you could put a cup on, and a view
 * that keeps the hour — with rain on the glass when the room is raining.
 */
