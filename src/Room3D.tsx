import { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, SoftShadows } from '@react-three/drei'
import { ACESFilmicToneMapping, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { Item, Shelf } from './types'
import { hasWebGL } from './lib/webgl'
import { t } from './lib/i18n'
import { calmFor } from './lib/comfort'
import { useReducedMotion } from './lib/motion'
import { ACTIVE_PLAN, SHELF_PLANS, WALLS, accentColors, glowAtHour, hourFor, layoutOf, planForItems, seasonFor } from './room/config'
import type { RoomConfig, Season, SmallItem } from './room/config'

export * from './room/config'
export { propShiftAfterDrag } from './room/decor'
import { RoomSkeleton } from './components/RoomLoading'
import { CalmContext } from './room/ambient'
import { Figure } from './room/decor'
export { Figure }
import { Cat, Hearth, Lighting, LittleThings, Room, Turntable } from './room/furniture'
import { CASE, CASE_GAP, CabinetRun, cabinetDims } from './room/case'
export { smallShiftAfterDrag } from './room/furniture'
export { bookDims } from './room/books'

const RoomEffects = lazy(() => import('./room/RoomEffects').then((m) => ({ default: m.RoomEffects })))

function FirstFrame({ onReady }: { onReady: () => void }) {
  const done = useRef(false)
  useFrame(() => {
    if (done.current) return
    done.current = true
    onReady()
  })
  return null
}

function CameraRig({
  cabinets,
  lifted,
  anchor,
  sitting,
  peeking,
  still = false,
}: {
  cabinets: 1 | 2
  lifted: boolean
  anchor: { x: number; y: number; zoom: boolean } | null
  sitting?: boolean
  peeking?: boolean
  /** reduced motion: no flight and no breathing, the camera simply arrives */
  still?: boolean
}) {
  const { camera, size } = useThree()
  const controls = useThree((state) => state.controls) as unknown as {
    target: Vector3
    update: () => void
    addEventListener: (type: string, listener: () => void) => void
    removeEventListener: (type: string, listener: () => void) => void
  } | null
  const home = useRef({ pos: new Vector3(0, 1.66, 5.35), target: new Vector3(0, 1.28, 0) })
  const goal = useRef<{ pos: Vector3; target: Vector3 } | null>(null)
  const panelShift = useRef(0)

  /* base framing follows the viewport, the number of cases, the panel and the mobile sheet */
  useEffect(() => {
    const aspect = size.width / Math.max(size.height, 1)
    const halfFov = MathUtils.degToRad(48) / 2
    const narrow = aspect < 0.85
    const wide = aspect >= 1.15
    const frameWidth = cabinets === 2 ? (narrow ? 6.1 : 6.3) : narrow ? 3.25 : 3.35
    const fitWidth = frameWidth / (2 * Math.tan(halfFov) * Math.max(aspect, 0.3))
    const z = Math.max(narrow ? 5.6 : 5.35, fitWidth)

    /* the panel covers the right of the canvas, so the room slides left to stay in view */
    const covered = lifted && wide ? Math.min(0.42, 372 / Math.max(size.width, 1)) : 0
    const viewWidth = 2 * z * Math.tan(halfFov) * aspect
    const shift = viewWidth * covered * 0.5
    panelShift.current = shift

    /* standing: the whole case, eye height. Sitting: close and low, looking up a little */
    const seatZ = cabinets === 2 ? 4.05 : 3.5
    home.current.pos.set(shift, sitting ? 1.06 : narrow ? 1.38 : 1.66, sitting ? seatZ : z)
    home.current.target.set(shift, sitting ? 1.36 : narrow ? 1.2 : 1.3, 0)
    if (!anchor && !peeking) goal.current = { pos: home.current.pos.clone(), target: home.current.target.clone() }

    if (narrow && !sitting) {
      /* a square cabinet in a 1:2 phone frame can fill barely half the height, so zoom
         the projection instead of pulling the camera back into a field of empty floor */
      const zoom = cabinets === 2 ? 1.04 : 1.16
      const full = Math.round(size.height * zoom)
      const top = Math.round((full - size.height) * (lifted ? 0.66 : 0.5))
      camera.setViewOffset(size.width, full, 0, top, size.width, size.height)
    } else {
      camera.clearViewOffset()
    }
    camera.updateProjectionMatrix()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, size, cabinets, lifted, sitting, peeking])

  /* fly to the shelf that was asked for */
  useEffect(() => {
    if (peeking) {
      const x = cabinets === 2 ? -3.42 : -2.6
      goal.current = { pos: new Vector3(x * 0.55, 1.92, 2.55), target: new Vector3(x, 1.85, 0) }
      return
    }
    if (!anchor) {
      goal.current = { pos: home.current.pos.clone(), target: home.current.target.clone() }
      return
    }
    const z = anchor.zoom ? 2.42 : cabinets === 2 ? 3.15 : 2.95
    const shift = panelShift.current
    goal.current = {
      pos: new Vector3(anchor.x * 0.82 + shift, anchor.y + 0.1, z),
      target: new Vector3(anchor.x + shift, anchor.y, 0),
    }
  }, [anchor, cabinets, peeking])

  /* dragging cancels the flight, so the camera never fights the mouse */
  useEffect(() => {
    if (!controls) return
    const stop = () => {
      goal.current = null
    }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  useFrame((state, delta) => {
    /* a breath of life when the camera is at rest — never while it is flying */
    if (!goal.current && !still) {
      const perspective = camera as PerspectiveCamera
      const fov = 48 + Math.sin(state.clock.elapsedTime * (sitting ? 0.42 : 0.26)) * (sitting ? 0.22 : 0.12)
      if (Math.abs(perspective.fov - fov) > 0.002) {
        perspective.fov = fov
        perspective.updateProjectionMatrix()
      }
    }
    const to = goal.current
    if (!to || !controls) return
    if (still) {
      camera.position.copy(to.pos)
      controls.target.copy(to.target)
      controls.update()
      goal.current = null
      return
    }
    const k = 1 - Math.exp(-delta * 3.6)
    camera.position.lerp(to.pos, k)
    controls.target.lerp(to.target, k)
    controls.update()
    if (camera.position.distanceTo(to.pos) < 0.015) goal.current = null
  })

  return null
}

/** a low hearth that appears when the fireplace is playing */

/** the room itself, without the canvas — the canvas only supplies the renderer */
export function RoomScene({
  items,
  config,
  shelves,
  onOpen,
  activeShelf,
  sheetOpen = false,
  focusItem = null,
  anchor,
  onMoveProp,
  onMoveBook,
  onMoveItem,
  onDragChange,
  weather = 'off',
  turntable = false,
  sitting = false,
  hour,
  season,
  accents = [],
  onPurr,
  onWindow,
  peeking = false,
  focusDim = 1,
  still = false,
  lite = false,
}: {
  items: Item[]
  config: RoomConfig
  shelves: Shelf[]
  onOpen: (item: Item) => void
  activeShelf: string
  sheetOpen?: boolean
  focusItem?: string | null
  anchor: { x: number; y: number; zoom: boolean } | null
  /** reduced motion: no flight, no breathing */
  still?: boolean
  onMoveProp?: (side: -1 | 1, shift: [number, number]) => void
  /** a book was dragged into another compartment */
  onMoveBook?: (id: string, bay: number) => void
  /** a little thing was dragged across the table or the sill */
  onMoveItem?: (name: SmallItem, shift: [number, number]) => void
  /** a drag began or ended — used to keep one undo step per gesture */
  onDragChange?: (dragging: boolean) => void
  /** what the sound is doing — rain on the window follows the sound of rain */
  weather?: 'off' | 'rain' | 'fire' | 'vinyl' | 'cafe' | 'forest'
  /** a record is playing in the room, so the turntable stands out */
  turntable?: boolean
  sitting?: boolean
  hour?: number
  season?: Season
  accents?: string[]
  onPurr?: () => void
  onWindow?: () => void
  peeking?: boolean
  /** the focus timer takes the light down a little */
  focusDim?: number
  /** weak device: skip the expensive postprocessing chain */
  lite?: boolean
}) {
  const wall = WALLS[config.wall]
  const [dragging, setDragging] = useState(false)
  const calm = calmFor(config.calm)
  const rain = weather === 'rain'
  const roomHour = hour ?? hourFor(config.hour)
  const roomSeason = season ?? seasonFor(config.season)
  const glow = config.shelfGlow === 'on' || (config.shelfGlow === 'auto' && glowAtHour(roomHour))
  const windowX = config.cabinets === 2 ? -3.42 : -2.6
  return (
    <CalmContext.Provider value={calm}>
      <CameraRig cabinets={config.cabinets} lifted={sheetOpen} anchor={anchor} sitting={sitting} peeking={peeking} still={still} />
      <color attach="background" args={[wall.color]} />
      <fog attach="fog" args={[wall.color, 9, 18]} />
      <Lighting config={config} rain={rain} hour={roomHour} dim={focusDim} />
      <Room config={config} rain={rain} weather={weather} hour={roomHour} season={roomSeason} accents={accents} onWindow={onWindow} />
      {weather === 'fire' && <Hearth position={[2.32, 0, 0.42]} />}
      {(weather === 'vinyl' || turntable) && <Turntable position={[2.12, 0, 0.95]} />}
      <CabinetRun
        items={items}
        config={config}
        onOpen={onOpen}
        activeShelf={activeShelf}
        named={shelves}
        focusItem={focusItem}
        onMoveProp={onMoveProp}
        onMoveBook={onMoveBook}
        onDragChange={(active) => { setDragging(active); onDragChange?.(active) }}
        glow={glow}
      />
      {config.scene === 'room' && (
        <LittleThings
          config={config}
          hour={roomHour}
          windowX={windowX}
          movable={config.itemsMovable}
          onMove={onMoveItem}
          onDragChange={(active) => { setDragging(active); onDragChange?.(active) }}
        />
      )}
      {config.cat && <Cat position={[-1.28, 0, 1.36]} onPurr={onPurr} prints={config.pawPrints} fade={config.pawFade} />}
      <ContactShadows
        position={[0, 0.012, 0.2]}
        opacity={0.5}
        scale={config.cabinets === 2 ? 12 : 7}
        blur={2.6}
        far={2.2}
        resolution={lite ? 128 : calm ? 256 : 512}
        frames={lite ? 1 : Infinity}
        color="#3b2415"
      />
      <OrbitControls
        enabled={!dragging}
        target={[0, 1.32, 0]}
        enablePan={false}
        enableDamping={!still}
        dampingFactor={0.08}
        minDistance={1.9}
        makeDefault
        maxDistance={12}
        minPolarAngle={sitting ? 0.95 : 1.18}
        maxPolarAngle={sitting ? 1.74 : 1.6}
        minAzimuthAngle={sitting ? -1.05 : -0.72}
        maxAzimuthAngle={sitting ? 1.05 : 0.72}
      />
    </CalmContext.Provider>
  )
}

/* the archive re-renders on every keystroke; the room only redraws when its own props change */
function Room3D({
  items,
  config,
  shelves,
  onOpen,
  activeShelf,
  sheetOpen = false,
  focusShelf = null,
  focusItem = null,
  onClearFocus,
  onMoveProp,
  onMoveBook,
  onMoveItem,
  onDragChange,
  weather = 'off',
  turntable = false,
  sitting = false,
  hour,
  season,
  onPurr,
  onWindow,
  peeking = false,
  focusDim = 1,
  lite = false,
  software = false,
}: {
  items: Item[]
  config: RoomConfig
  /** the shelves you keep — the room shows these, in this order */
  shelves: Shelf[]
  onOpen: (item: Item) => void
  activeShelf: string
  sheetOpen?: boolean
  /** a chip the user clicked — the camera flies there */
  focusShelf?: string | null
  /** an opened item — the camera leans in on its shelf */
  focusItem?: string | null
  /** a click on empty space — stop pointing at anything */
  onClearFocus?: () => void
  /** a piece of furniture was dragged to a new spot */
  onMoveProp?: (side: -1 | 1, shift: [number, number]) => void
  /** a book was dragged into another compartment */
  onMoveBook?: (id: string, bay: number) => void
  /** a little thing was dragged across the table or the sill */
  onMoveItem?: (name: SmallItem, shift: [number, number]) => void
  /** a drag began or ended — used to keep one undo step per gesture */
  onDragChange?: (dragging: boolean) => void
  /** rain outside follows the room's sound */
  weather?: 'off' | 'rain' | 'fire' | 'vinyl' | 'cafe' | 'forest'
  /** a record is playing in the room, so the turntable stands out */
  turntable?: boolean
  /** the camera has settled into the chair */
  sitting?: boolean
  hour?: number
  season?: Season
  onPurr?: () => void
  onWindow?: () => void
  peeking?: boolean
  /** the focus timer takes the light down a little */
  focusDim?: number
  /** weak device: skip the expensive postprocessing chain */
  lite?: boolean
  /** CPU WebGL renderer: keep the canvas cheap and let the poster cover the first frame */
  software?: boolean
}) {
  const [ready, setReady] = useState(false)
  const markReady = useCallback(() => setReady(true), [])
  const anchor = useMemo(() => {
    if (!focusShelf && !focusItem) return null
    const { cases, plans, shelves: bays, assigned } = layoutOf(config, items, shelves)
    let at = focusItem ? bays.findIndex((list) => list.some((entry) => entry.id === focusItem)) : -1
    if (at < 0 && focusItem) {
      /* the book did not fit on any shelf — go to the bay that would hold it */
      const kind = items.find((entry) => entry.id === focusItem)?.kind
      if (kind) at = plans.findIndex((plan) => SHELF_PLANS[plan].kinds.includes(kind))
    }
    if (at < 0 && focusShelf) {
      at = assigned.indexOf(focusShelf)
      if (at < 0) {
        /* that shelf is not standing in the case — go to a bay that would take it */
        const list = shelves.find((entry) => entry.id === focusShelf)
        const byId = new Map(items.map((item) => [item.id, item]))
        const plan = list
          ? planForItems(list.ids.map((id) => byId.get(id)).filter(Boolean) as Item[])
          : (ACTIVE_PLAN[focusShelf] ?? 'books')
        at = plans.findIndex((entry) => entry === plan || entry === 'mixed')
      }
    }
    if (at < 0) return null
    const zoom = Boolean(focusItem) || at >= 0
    const split = cases[0].compartments
    const caseIndex = config.cabinets === 2 && at >= split ? 1 : 0
    const cab = cases[caseIndex]
    const start = caseIndex === 0 ? 0 : split
    const dims = cabinetDims(cab, bays.slice(start, start + cab.compartments))
    const shelf = Math.min(dims.count - 1, Math.max(0, at - (caseIndex === 1 ? split : 0)))
    const offset = (CASE.w + CASE_GAP) / 2
    const x = config.cabinets === 2 ? (caseIndex === 0 ? -offset : offset) : 0
    return { x, y: dims.shelfY[shelf] + dims.clears[shelf] * 0.52, zoom }
  }, [config, items, shelves, focusShelf, focusItem])
  const compact = typeof window !== 'undefined' && window.innerWidth < 760
  const webgl = useMemo(() => hasWebGL(), [])
  const calm = calmFor(config.calm)
  /* the system asked for less motion: the room stands still, without grain or depth of field */
  const still = useReducedMotion()

  if (!webgl) {
    return (
      <div className="room-fallback">
        <div className="fallback-art" aria-hidden="true">
          <span className="fa-case">
            {Array.from({ length: 4 }, (_, row) => (
              <i key={row}>
                {Array.from({ length: 9 }, (_, n) => <b key={n} style={{ height: `${58 + ((n * 17 + row * 11) % 34)}%` }} />)}
              </i>
            ))}
          </span>
          <span className="fa-floor" />
        </div>
        <div className="fallback-copy">
          <div className="eyebrow">{t('THE ROOM')}</div>
          <h2>{t('This browser can’t open the 3D room.')}</h2>
          <p>{t('WebGL is switched off, so the room has nowhere to draw itself. Turn on hardware acceleration in your browser settings, or browse the flat shelves — everything else in the archive works.')}</p>
          <div className="empty-state-actions">
            <button className="outline-btn room-retry" onClick={() => window.location.reload()}>{t('Try again')}</button>
            <button className="outline-btn" onClick={() => { window.location.hash = '#/library' }}>{t('Go to the shelves')}</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
    <Canvas
      shadows={!software}
      dpr={software ? 1 : calm ? [1, 1.5] : [1, 2]}
      camera={{ position: [0, 1.62, 5.35], fov: 48 }}
      gl={{ antialias: !software, preserveDrawingBuffer: true }}
      onPointerMissed={() => onClearFocus?.()}
      onCreated={({ gl }) => {
        gl.toneMapping = ACESFilmicToneMapping
        gl.toneMappingExposure = 0.98
      }}
    >
      {lite ? null : <SoftShadows size={calm ? 12 : compact ? 14 : 22} samples={calm ? 4 : compact ? 6 : 12} focus={0.7} />}
      <RoomScene
        items={items}
        config={config}
        shelves={shelves}
        onOpen={onOpen}
        activeShelf={activeShelf}
        sheetOpen={sheetOpen}
        focusItem={focusItem}
        anchor={anchor}
        onMoveProp={onMoveProp}
        onMoveBook={onMoveBook}
        onMoveItem={onMoveItem}
        onDragChange={onDragChange}
        weather={weather}
        turntable={turntable}
        sitting={sitting}
        hour={hour}
        season={season}
        accents={accentColors(items)}
        onPurr={onPurr}
        onWindow={onWindow}
        peeking={peeking}
        focusDim={focusDim}
        still={still}
        lite={lite}
      />
      {lite ? null : (
        <Suspense fallback={null}>
          <RoomEffects calm={calm} compact={compact} still={still} />
        </Suspense>
      )}
      <FirstFrame onReady={markReady} />
    </Canvas>
    {!ready && <div className="room-loading room-poster" aria-hidden="true"><RoomSkeleton/></div>}
    </>
  )
}

export default memo(Room3D)
