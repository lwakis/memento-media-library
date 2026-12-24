import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import * as THREE from 'three'
import type { Item } from '../types'
import type { BookShape } from './config'
import { FORMAT_SCALE, formatOf, hashOf, isSoftCover, platformOf, thicknessOf } from './config'
import { glowTexture, useCalm } from './ambient'
import {
  MANGA_PALETTES, SANS, canvasTexture, coverArtTexture, seriesSpineTexture,
  shade, spineTexture, verticalText,
} from './textures'

/**
 * A book's three dimensions. With `shapes` set to 'true' the thickness comes
 * from the page count and the height from the format, so a row of spines stops
 * being a picket fence; a thin volume also comes back as a soft cover.
 */
export function bookDims(item: Item, shapes: BookShape = 'true') {
  const seed = [...item.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
  const jitter = (seed % 5) * 0.008
  switch (item.kind) {
    case 'Music Album':
      return { t: 0.33, h: 0.33, d: 0.016, soft: false }
    case 'Movie':
    case 'TV Series':
    case 'Anime':
      return { t: 0.028, h: 0.318 + jitter * 0.4, d: 0.2, soft: false }
    case 'Game': {
      const shape = platformOf(item).shape
      if (shape === 'cart') return { t: 0.024, h: 0.226 + jitter * 0.3, d: 0.15, soft: false }
      if (shape === 'mini') return { t: 0.02, h: 0.142 + jitter * 0.3, d: 0.125, soft: false }
      return { t: 0.031, h: 0.302 + jitter * 0.3, d: 0.19, soft: false }
    }
    case 'Manga':
    case 'Comic': {
      if (shapes === 'even') return { t: 0.032, h: 0.338 + jitter * 0.4, d: 0.195, soft: false }
      const thick = thicknessOf(item)
      return {
        t: thick ?? 0.028 + (seed % 3) * 0.005,
        h: 0.338 * FORMAT_SCALE[formatOf(item)] + jitter * 0.4,
        d: 0.195,
        soft: isSoftCover(item),
      }
    }
    default: {
      if (shapes === 'even') return { t: 0.038 + (seed % 3) * 0.005, h: 0.362 + jitter, d: 0.22, soft: false }
      const thick = thicknessOf(item)
      return {
        t: thick ?? 0.032 + (seed % 4) * 0.006,
        h: 0.362 * FORMAT_SCALE[formatOf(item)] + jitter,
        d: 0.22,
        soft: isSoftCover(item),
      }
    }
  }
}

export type PlacedBook = { item: Item; x: number; lean: number; z: number; dims: ReturnType<typeof bookDims> }


function useCoverTexture(url?: string) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null)
  useEffect(() => {
    if (!url) return
    let alive = true
    const loader = new THREE.TextureLoader()
    loader.setCrossOrigin('anonymous')
    loader.load(
      url,
      (tex) => {
        if (!alive) {
          tex.dispose()
          return
        }
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = 8
        setTexture(tex)
      },
      undefined,
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [url])
  return texture
}

/** concentric grooves, used as a bump map so a record catches the light like a record */
let GROOVE_TEXTURE: THREE.Texture | null = null
function grooveTexture() {
  if (GROOVE_TEXTURE) return GROOVE_TEXTURE
  GROOVE_TEXTURE = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, w, h)
    const cx = w / 2
    const cy = h / 2
    for (let r = 34; r < 250; r += 2) {
      ctx.strokeStyle = r % 4 === 0 ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.5)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.stroke()
    }
    const shine = ctx.createLinearGradient(0, 0, w, h)
    shine.addColorStop(0, 'rgba(255,255,255,.28)')
    shine.addColorStop(0.5, 'rgba(255,255,255,0)')
    shine.addColorStop(1, 'rgba(255,255,255,.2)')
    ctx.fillStyle = shine
    ctx.fillRect(0, 0, w, h)
  })
  return GROOVE_TEXTURE
}

export function Book({
  placed,
  onOpen,
  onMoveBook,
  bay = 0,
  highlighted = false,
}: {
  placed: PlacedBook
  onOpen: (item: Item) => void
  onMoveBook?: (id: string, bay: number) => void
  bay?: number
  highlighted?: boolean
}) {
  const { item, x, lean, z, dims } = placed
  const seed = hashOf(item.id)
  const soft = dims.soft === true
  const gloss = seed % 3 === 0 && !soft
  const hasBookmark = seed % 4 === 1
  const [hovered, setHovered] = useState(false)
  const [dragging, setDragging] = useState(false)
  const calm = useCalm()
  const group = useRef<THREE.Group>(null)
  const glow = useRef<THREE.MeshBasicMaterial>(null)
  const gl = useThree((state) => state.gl)
  const origin = useRef<{ x: number; moved: boolean } | null>(null)
  useCursor(hovered || dragging)

  const cover = useCoverTexture(item.kind === 'Music Album' ? item.cover : undefined)
  const generatedCover = useMemo(() => (item.kind === 'Music Album' ? coverArtTexture(item) : null), [item])

  const materials = useMemo(() => {
    const board = new THREE.MeshStandardMaterial({
      color: new THREE.Color(item.spine).offsetHSL(0, 0, ((seed % 5) - 2) * 0.012),
      roughness: gloss ? 0.5 : 0.82,
      metalness: gloss ? 0.08 : 0,
    })
    const paper = new THREE.MeshStandardMaterial({ color: '#efe3c9', roughness: 0.95 })
    const face =
      item.kind === 'Music Album'
        ? new THREE.MeshStandardMaterial({
            map: cover ?? generatedCover ?? undefined,
            color: cover ? '#ffffff' : '#ded4c4',
            roughness: 0.55,
            metalness: 0.06,
          })
        : new THREE.MeshPhysicalMaterial({
            map: spineTexture(item),
            roughness: soft ? 0.96 : gloss ? 0.42 : 0.88,
            metalness: gloss ? 0.18 : 0,
            clearcoat: gloss ? 0.65 : 0,
            clearcoatRoughness: 0.22,
            sheen: gloss ? 0 : soft ? 0.92 : 0.7,
            sheenRoughness: soft ? 1 : 0.9,
            sheenColor: new THREE.Color(shade(item.spine, soft ? 0.4 : 0.28)),
          })
    return [board, board, paper, paper, face, board]
  }, [item, cover, generatedCover, gloss, seed])

  useFrame((state) => {
    if (!group.current) return
    const rest = highlighted ? 0.085 : 0.02
    group.current.position.z = THREE.MathUtils.lerp(group.current.position.z, dragging ? 0.24 : hovered ? 0.09 : rest, 0.18)
    group.current.position.x = THREE.MathUtils.lerp(group.current.position.x, x, 0.2)
    if (glow.current) {
      glow.current.opacity = calm ? 0.42 : 0.34 + 0.2 * (0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.6))
    }
  })

  return (
    <group
      ref={group}
      name="book"
      userData={{ book: true }}
      position={[x, 0, z]}
      rotation={[0, 0, lean]}
      onPointerOver={(event) => {
        event.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
      onPointerDown={(event) => {
        if (!onMoveBook) return
        event.stopPropagation()
        origin.current = { x: event.clientX, moved: false }
        setDragging(true)
      }}
      onPointerMove={(event) => {
        if (!origin.current) return
        event.stopPropagation()
        const rect = gl.domElement?.getBoundingClientRect?.()
        const step = Math.max(58, (rect?.width ?? 900) * 0.055)
        const shift = Math.round((event.clientX - origin.current.x) / step)
        if (shift !== 0) origin.current.moved = true
        if (group.current) group.current.position.x = x + shift * 0.14
      }}
      onPointerUp={(event) => {
        if (!origin.current) return
        event.stopPropagation()
        const rect = gl.domElement?.getBoundingClientRect?.()
        const step = Math.max(58, (rect?.width ?? 900) * 0.055)
        const shift = Math.round((event.clientX - origin.current.x) / step)
        const moved = shift !== 0
        origin.current = null
        setDragging(false)
        if (moved) onMoveBook?.(item.id, bay + shift)
        else onOpen(item)
      }}
      onPointerCancel={() => { origin.current = null; setDragging(false) }}
    >
      {highlighted && (
        <>
          <mesh position={[0, dims.h / 2, -dims.d / 2 - 0.006]}>
            <planeGeometry args={[dims.t + 0.46, dims.h + 0.3]} />
            <meshBasicMaterial
              ref={glow}
              map={glowTexture()}
              transparent
              opacity={0.62}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
          {/* a small lamp in front, so the spine itself warms up and the neighbours catch it */}
          <pointLight position={[0, dims.h * 0.55, 0.3]} intensity={0.9} distance={0.78} color="#ffcb92" />
        </>
      )}
      <mesh position={[0, dims.h / 2, 0]} material={materials} castShadow receiveShadow>
        <boxGeometry args={[dims.t, dims.h, dims.d]} />
      </mesh>
      {/* a soft cover: two thin boards that stand proud of the paper and bow a little */}
      {soft && (
        <>
          {[-1, 1].map((side) => (
            <mesh
              key={`board-${side}`}
              position={[side * (dims.t / 2 + 0.0012), dims.h / 2, 0]}
              rotation={[0, 0, side * 0.012]}
              castShadow
            >
              <boxGeometry args={[0.0018, dims.h + 0.007, dims.d + 0.006]} />
              <meshStandardMaterial color={shade(item.spine, 0.16)} roughness={0.95} />
            </mesh>
          ))}
        </>
      )}
      {item.kind === 'Music Album' && (
        <group position={[0.086, dims.h / 2, 0.013]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.142, 0.142, 0.0022, 64]} />
            <meshPhysicalMaterial
              color="#141110"
              roughness={0.26}
              metalness={0.55}
              clearcoat={0.85}
              clearcoatRoughness={0.12}
              bumpMap={grooveTexture()}
              bumpScale={0.0035}
            />
          </mesh>
          {/* the paper inner sleeve, just behind the disc */}
          <mesh position={[-0.01, -0.0022, -0.004]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.148, 48]} />
            <meshStandardMaterial color="#efe6d4" roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.0016, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.048, 0.048, 0.0028, 32]} />
            <meshStandardMaterial color={shade(item.spine, 0.2)} roughness={0.62} />
          </mesh>
          <mesh position={[0, 0.0032, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.005, 0.005, 0.0032, 12]} />
            <meshStandardMaterial color="#0c0a09" roughness={0.9} />
          </mesh>
        </group>
      )}
      {item.kind === 'Game' && (
        <mesh position={[0, dims.h - 0.017, dims.d / 2 + 0.001]}>
          <boxGeometry args={[dims.t * 0.92, 0.026, 0.002]} />
          <meshStandardMaterial color={platformOf(item).band} roughness={0.5} />
        </mesh>
      )}
      {item.kind !== 'Music Album' && (
        <mesh position={[dims.t / 2 + 0.002, dims.h / 2, 0]} castShadow>
          <boxGeometry args={[0.005, dims.h * 0.93, dims.d * 0.94]} />
          <meshStandardMaterial color="#f1e5cb" roughness={0.95} />
        </mesh>
      )}
      {hasBookmark && item.kind !== 'Music Album' && (
        <mesh position={[dims.t * 0.16, dims.h - 0.055, dims.d / 2 + 0.004]} castShadow>
          <planeGeometry args={[0.014, 0.11]} />
          <meshStandardMaterial color="#a83b31" roughness={0.78} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}

export function FaceOut({
  item,
  x,
  onOpen,
  highlighted = false,
  shapes = 'true',
}: {
  item: Item
  x: number
  onOpen: (item: Item) => void
  highlighted?: boolean
  shapes?: BookShape
}) {
  const [hovered, setHovered] = useState(false)
  const calm = useCalm()
  const glow = useRef<THREE.MeshBasicMaterial>(null)
  useCursor(hovered)
  const group = useRef<THREE.Group>(null)
  const cover = useCoverTexture(item.cover)
  const generated = useMemo(() => coverArtTexture(item), [item])
  const faceWidth =
    item.kind === 'Game' ? 0.25 : item.kind === 'Movie' || item.kind === 'TV Series' ? 0.222 : 0.208
  const faceHeight = item.kind === 'Game' ? bookDims(item, shapes).h + 0.02 : 0.335

  const materials = useMemo(() => {
    const board = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.spine), roughness: 0.7 })
    const paper = new THREE.MeshStandardMaterial({ color: '#efe3c9', roughness: 0.95 })
    const face = new THREE.MeshStandardMaterial({ map: cover ?? generated, color: cover ? '#d2c4ae' : '#ffffff', roughness: 0.72 })
    return [board, board, paper, paper, face, board]
  }, [item, cover, generated])

  useFrame((state) => {
    if (!group.current) return
    const rest = highlighted ? 0.005 : -0.03
    group.current.position.z = THREE.MathUtils.lerp(group.current.position.z, hovered ? 0.02 : rest, 0.16)
    if (glow.current) glow.current.opacity = calm ? 0.42 : 0.34 + 0.2 * (0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 2.6))
  })

  return (
    <group
      ref={group}
      name="face-out"
      position={[x, 0, -0.03]}
      rotation={[0, -0.09, 0]}
      onPointerOver={(event) => {
        event.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(event) => {
        event.stopPropagation()
        onOpen(item)
      }}
    >
      {highlighted && (
        <mesh position={[0, faceHeight / 2, -0.009]}>
          <planeGeometry args={[faceWidth + 0.32, faceHeight + 0.28]} />
          <meshBasicMaterial
            ref={glow}
            map={glowTexture()}
            transparent
            opacity={0.62}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
      <mesh position={[0, faceHeight / 2, 0]} material={materials} castShadow receiveShadow>
        <boxGeometry args={[faceWidth, faceHeight, 0.013]} />
      </mesh>
      {item.kind === 'Game' && (
        <mesh position={[0, faceHeight - 0.021, 0.0075]}>
          <boxGeometry args={[faceWidth * 0.96, 0.03, 0.002]} />
          <meshStandardMaterial color={platformOf(item).band} roughness={0.5} />
        </mesh>
      )}
      <mesh position={[0, 0.012, -0.06]} rotation={[0.42, 0, 0]} castShadow>
        <boxGeometry args={[0.2, 0.008, 0.1]} />
        <meshStandardMaterial color="#6d4a2f" roughness={0.72} />
      </mesh>
    </group>
  )
}

/**
 * A book lying flat in a pile: the cover faces the ceiling, the pages show at
 * the two long edges, and the spine keeps its colour on the side that faces
 * the room. Clicking one opens it like any other book.
 */
export function LyingBook({
  item,
  y,
  tilt = 0,
  shapes = 'true',
  onOpen,
  highlighted = false,
}: {
  item: Item
  y: number
  tilt?: number
  shapes?: BookShape
  onOpen: (item: Item) => void
  highlighted?: boolean
}) {
  const dims = bookDims(item, shapes)
  const width = Math.min(dims.h * 0.95, 0.4)
  const depth = Math.min(dims.d * 0.98, 0.25)
  const thickness = Math.max(0.012, Math.min(dims.t, 0.07))
  const [hovered, setHovered] = useState(false)
  useCursor(hovered)
  const cover = useMemo(() => coverArtTexture(item), [item])
  const materials = useMemo(() => {
    const paper = new THREE.MeshStandardMaterial({ color: '#efe4cc', roughness: 0.95 })
    const board = new THREE.MeshStandardMaterial({ color: new THREE.Color(item.spine), roughness: 0.84 })
    const face = new THREE.MeshStandardMaterial({ map: cover, roughness: 0.68 })
    /* +X and -X are the page edges, +Y is the cover, +Z is the spine */
    return [paper, paper, face, board, board, paper]
  }, [cover, item.spine])

  return (
    <group
      position={[0, y + (hovered ? 0.006 : 0), 0]}
      rotation={[0, tilt, 0]}
      name="lying-book"
      onPointerOver={(event) => {
        event.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(event) => {
        event.stopPropagation()
        onOpen(item)
      }}
    >
      {highlighted && (
        <mesh position={[0, thickness / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[width + 0.3, depth + 0.26]} />
          <meshBasicMaterial
            map={glowTexture()}
            transparent
            opacity={0.5}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}
      <mesh position={[0, thickness / 2, 0]} material={materials} castShadow receiveShadow>
        <boxGeometry args={[width, thickness, depth]} />
      </mesh>
    </group>
  )
}

/** a pile of the shelf's own books, lying at one end — it never grows past the bay */
export function BookPile({
  items,
  x,
  shapes = 'true',
  onOpen,
  focusItem = null,
}: {
  items: Item[]
  x: number
  shapes?: BookShape
  onOpen: (item: Item) => void
  focusItem?: string | null
}) {
  const stack: { item: Item; y: number }[] = []
  let height = 0
  items.forEach((item) => {
    const thickness = Math.max(0.012, Math.min(bookDims(item, shapes).t, 0.07))
    if (height + thickness > 0.2) return
    stack.push({ item, y: height })
    height += thickness
  })
  return (
    <group position={[x, 0, 0.03]} name="book-pile">
      {stack.map(({ item, y }) => (
        <LyingBook
          key={item.id}
          item={item}
          y={y}
          tilt={((hashOf(item.id) % 7) - 3) * 0.035}
          shapes={shapes}
          onOpen={onOpen}
          highlighted={item.id === focusItem}
        />
      ))}
    </group>
  )
}

const SERIES_LABELS = ['AKIRA', 'VINLAND', 'BERSERK', 'MONSTER', 'PLUTO', 'BLAME!', 'SAGA', 'HELLBOY', 'USAGI', 'NANA']
type SeriesRunData = {
  palette: (typeof MANGA_PALETTES)[number]
  label: string
  solid: boolean
  books: { x: number; t: number; h: number; vol: number; lean: number }[]
}

/** how a shelf of cases looks when it is filled with the same kind of thing */
const MEDIA_LOOK = {
  cinema: {
    t: 0.027, h: 0.318, d: 0.19, gap: 0.004,
    palette: ['#33414d', '#3f5563', '#7d8f9a', '#9a6553', '#cbbfa6', '#4d3d44', '#5a7a8a', '#b0956f'],
  },
  games: {
    t: 0.031, h: 0.3, d: 0.188, gap: 0.006,
    palette: ['#1e2126', '#2b3038', '#8f2f27', '#2b4a6f', '#c9a227', '#2f4a3a', '#5a5f66', '#3a2f2a'],
  },
  music: {
    t: 0.015, h: 0.328, d: 0.305, gap: 0.016,
    palette: ['#2a2320', '#5a3a2a', '#c9a06a', '#3d5a4a', '#8c4a3a', '#242a2e', '#d9cbb4', '#4a3a5a'],
  },
} as const

type MediaKind = keyof typeof MEDIA_LOOK

const CASE_LABELS = [
  'NIGHT SHIFT', 'ORBITAL', 'THE LONG WAY', 'BLACK WATER', 'SIGNAL', 'HARDLINE',
  'DUST', 'THE QUIET YEAR', 'NORTHBOUND', 'SECOND SUN', 'IRONWOOD', 'LAST LIGHT',
  'AFTER HOURS', 'THE FAR SHORE', 'COLD FRONT', 'SILVERLINE',
]

/**
 * A case spine that looks printed rather than painted: dark board, a thin
 * publisher band at the head, a title running down the face and a little paper
 * label at the foot. Flat colour was what made the anonymous runs read as a
 * block of plastic next to the real thing.
 */
const CASE_TEXTURES = new Map<string, THREE.Texture>()

function caseSpineTexture(plan: MediaKind, color: string, label: string, seed: number) {
  /* a shelf holds dozens of these, so identical spines share one texture */
  const key = `${plan}|${color}|${label}|${seed % 3}`
  const cached = CASE_TEXTURES.get(key)
  if (cached) return cached
  const base = new THREE.Color(color)
  const hsl = { h: 0, s: 0, l: 0 }
  base.getHSL(hsl)
  const body = new THREE.Color().setHSL(hsl.h, Math.min(hsl.s, 0.5), Math.max(0.1, Math.min(0.22, hsl.l * 0.62)))
  const accent = new THREE.Color(color).offsetHSL(0, 0.04, 0.2)
  const texture = canvasTexture(72, 576, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0)
    grad.addColorStop(0, `#${body.clone().offsetHSL(0, 0, -0.04).getHexString()}`)
    grad.addColorStop(0.32, `#${body.getHexString()}`)
    grad.addColorStop(0.78, `#${body.clone().offsetHSL(0, 0, 0.035).getHexString()}`)
    grad.addColorStop(1, `#${body.clone().offsetHSL(0, 0, -0.06).getHexString()}`)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    if (plan === 'music') {
      /* a sleeve edge: paper lip, a printed rule, a little type */
      ctx.fillStyle = 'rgba(238,228,206,.72)'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = `#${accent.getHexString()}`
      ctx.fillRect(0, h - 26, w, 8)
      verticalText(ctx, label, w / 2, h * 0.46, h * 0.6, 600, SANS, 26, 'rgba(52,40,30,.62)')
      return
    }

    /* publisher band at the head */
    ctx.fillStyle = `#${accent.getHexString()}`
    ctx.fillRect(0, 0, w, 96)
    ctx.fillStyle = 'rgba(248,241,224,.92)'
    ctx.beginPath()
    ctx.arc(w / 2, 42, 13, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(w * 0.24, 70, w * 0.52, 5)

    /* the plastic lip down the left edge */
    ctx.fillStyle = 'rgba(255,250,236,.14)'
    ctx.fillRect(3, 0, 4, h)

    verticalText(ctx, label, w / 2, h * 0.5, h * 0.62, 600, SANS, 40, 'rgba(246,238,220,.9)')

    /* paper label at the foot: format mark and a barcode stub */
    ctx.fillStyle = 'rgba(240,232,212,.86)'
    ctx.fillRect(w * 0.18, h - 116, w * 0.64, 74)
    ctx.fillStyle = 'rgba(40,34,28,.72)'
    for (let i = 0; i < 5; i++) ctx.fillRect(w * 0.26 + i * 9, h - 104, 4, 50)
    ctx.font = `700 15px ${SANS}`
    ctx.textAlign = 'center'
    ctx.fillText(plan === 'games' ? 'GAME' : 'FILM', w / 2, h - 18)
    if (seed % 3 === 0) {
      ctx.fillStyle = `#${accent.getHexString()}`
      ctx.fillRect(w * 0.18, h - 136, w * 0.64, 6)
    }
  })
  CASE_TEXTURES.set(key, texture)
  return texture
}

/** a run of anonymous cases filling the rest of a shelf that holds films, games or records */
export function MediaRun({ start, end, seed, plan }: { start: number; end: number; seed: number; plan: MediaKind }) {
  const look = MEDIA_LOOK[plan]
  const cases = useMemo(() => {
    const out: { x: number; h: number; color: string; label: string }[] = []
    let cursor = start
    let state = seed * 7919 + 104729
    const random = () => {
      state = (state * 9301 + 49297) % 233280
      return state / 233280
    }
    while (cursor + look.t < end) {
      const h = look.h - random() * (plan === 'music' ? 0.006 : 0.02)
      const color = look.palette[Math.floor(random() * look.palette.length)]
      const label = CASE_LABELS[Math.floor(random() * CASE_LABELS.length)]
      cursor += look.t / 2
      out.push({ x: cursor, h, color, label })
      cursor += look.t / 2 + look.gap
    }
    return out
  }, [start, end, seed, look, plan])

  const materials = useMemo(
    () =>
      cases.map((item, index) => {
        const board = new THREE.MeshStandardMaterial({
          color: new THREE.Color(item.color).offsetHSL(0, -0.2, -0.24),
          roughness: 0.6,
        })
        const face = new THREE.MeshStandardMaterial({
          map: caseSpineTexture(plan, item.color, item.label, seed + index),
          roughness: 0.58,
        })
        return [board, board, board, board, face, board]
      }),
    [cases, plan, seed],
  )

  return (
    <group>
      {cases.map((item, index) => (
        <mesh
          key={index}
          position={[item.x, item.h / 2, 0.02]}
          material={materials[index]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[look.t, item.h, look.d]} />
        </mesh>
      ))}
    </group>
  )
}

export function SeriesBooks({ start, end, seed }: { start: number; end: number; seed: number }) {
  const runs = useMemo(() => {
    const out: SeriesRunData[] = []
    let cursor = start
    let state = seed * 7919 + 104729
    const random = () => {
      state = (state * 9301 + 49297) % 233280
      return state / 233280
    }
    let runIndex = 0
    while (cursor < end - 0.08) {
      const palette = MANGA_PALETTES[(seed + runIndex * 3) % MANGA_PALETTES.length]
      const label = SERIES_LABELS[(seed + runIndex) % SERIES_LABELS.length]
      const count = 3 + Math.floor(random() * 5)
      const h = 0.346 + random() * 0.048
      const t = 0.026 + random() * 0.006
      const books: SeriesRunData['books'] = []
      for (let i = 0; i < count; i++) {
        if (cursor + t / 2 > end) break
        cursor += t / 2
        books.push({ x: cursor, t, h: h - (i % 3 === 2 ? 0.007 : 0), vol: i + 1, lean: 0 })
        cursor += t / 2 + 0.0035
      }
      if (!books.length) break
      out.push({ palette, label, books, solid: (seed + runIndex) % 5 === 0 })
      cursor += 0.024 + random() * 0.03
      runIndex++
    }
    return out
  }, [start, end, seed])

  return (
    <group>
      {runs.map((run, index) => (
        <SeriesRun key={index} run={run} />
      ))}
    </group>
  )
}

export function SeriesRun({ run }: { run: SeriesRunData }) {
  const materials = useMemo(
    () =>
      run.books.map((book) => {
        const board = new THREE.MeshStandardMaterial({ color: new THREE.Color(run.palette.accent), roughness: 0.78 })
        const paper = new THREE.MeshStandardMaterial({ color: '#e9dcc2', roughness: 0.95 })
        const face = new THREE.MeshStandardMaterial({ map: seriesSpineTexture(run.palette, book.vol, run.label, run.solid), roughness: 0.74 })
        return [board, board, paper, paper, face, board]
      }),
    [run],
  )

  return (
    <group>
      {run.books.map((book, index) => (
        <mesh
          key={index}
          position={[book.x, book.h / 2, 0.02]}
          rotation={[0, 0, book.lean]}
          material={materials[index]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[book.t, book.h, 0.2]} />
        </mesh>
      ))}
    </group>
  )
}
