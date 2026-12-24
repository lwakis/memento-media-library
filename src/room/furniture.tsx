import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useCursor } from '@react-three/drei'
import * as THREE from 'three'
import type { Drink, RoomConfig, Season, SkyMood, SmallItem } from './config'
import {
  DRINKS, SMALL_ITEM_KEYS, SMALL_ITEM_LIMIT, WALLS, isMorning, lightAtHour, skyAtHour,
} from './config'
import { Sway, useCalm } from './ambient'
import { Candle, Plant } from './decor'
import {
  artTexture, cloudTexture, curtainTexture, floorTexture, leafShadowTexture, moteTexture,
  pawTexture, rainTexture, reflectionTexture, rugTexture, seasonTexture, shaftTexture,
  skyTexture, steamTexture, sunPatchTexture, wallTexture,
} from './textures'

function Window({ x, mood, rain, season, hour, weather, onPeek }: {
  x: number; mood: SkyMood; rain: boolean; season: Season; hour: number
  weather: string; onPeek?: () => void
}) {
  const calm = useCalm()
  const [from, to, blend] = skyAtHour(hour)
  const sky = useMemo(() => skyTexture(from, rain, season), [from, rain, season])
  const skyNext = useMemo(() => skyTexture(to, rain, season), [to, rain, season])
  const reflection = useMemo(() => reflectionTexture(), [])
  const leaves = useMemo(() => {
    const texture = leafShadowTexture()
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    return texture
  }, [])
  const curtainMap = useMemo(() => curtainTexture(), [])
  const clouds = useMemo(() => {
    const texture = cloudTexture()
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(2, 1)
    return texture
  }, [])
  const drops = useMemo(() => {
    const texture = rainTexture()
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.repeat.set(1, 2)
    return texture
  }, [])

  useFrame((_, delta) => {
    if (calm) return
    leaves.offset.x = (leaves.offset.x + delta * 0.006) % 1
    clouds.offset.x = (clouds.offset.x + delta * 0.004) % 1
    if (rain) drops.offset.y = (drops.offset.y - delta * 0.42) % 1
  })

  const stone = '#e7dac4'
  const jamb = '#c9b79c'

  return (
    <group position={[x, 1.85, -0.245]}>
      {/* the glass, and the weather on it — two skies crossfade through dawn and dusk */}
      <mesh position={[0, 0, -0.012]}>
        <planeGeometry args={[1.25, 1.55]} />
        <meshBasicMaterial map={sky} toneMapped />
      </mesh>
      {blend > 0.01 && (
        <mesh position={[0, 0, -0.011]}>
          <planeGeometry args={[1.25, 1.55]} />
          <meshBasicMaterial map={skyNext} transparent opacity={blend} depthWrite={false} toneMapped />
        </mesh>
      )}
      <mesh position={[0, 0, 0.002]}>
        <planeGeometry args={[1.25, 1.55]} />
        <meshBasicMaterial map={clouds} transparent opacity={mood === 'night' ? 0.25 : 0.55} depthWrite={false} />
      </mesh>
      {/* after dark the pane shows a little of the room looking back */}
      <mesh position={[0, 0, 0.005]}>
        <planeGeometry args={[1.25, 1.55]} />
        <meshBasicMaterial map={reflection} transparent opacity={mood === 'night' ? 0.5 : 0.16} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh
        position={[0, 0, 0.007]}
        userData={{ peek: true }}
        onClick={(event) => { event.stopPropagation(); onPeek?.() }}
        onPointerOver={(event) => { event.stopPropagation(); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { document.body.style.cursor = '' }}
      >
        <planeGeometry args={[1.25, 1.55]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {weather === 'forest' && <Boughs />}

      {/* the plant on the sill leaves moving shadows on the plaster */}
      <mesh position={[1.04, -0.02, 0.024]} rotation={[0, 0, 0.05]}>
        <planeGeometry args={[1.25, 1.55]} />
        <meshBasicMaterial map={leaves} transparent opacity={rain ? 0.16 : 0.48} depthWrite={false} />
      </mesh>
      {rain && (
        <mesh position={[0, 0, 0.008]}>
          <planeGeometry args={[1.25, 1.55]} />
          <meshBasicMaterial map={drops} transparent opacity={0.75} depthWrite={false} />
        </mesh>
      )}

      {/* jambs, head and a sill — the wall has some thickness now */}
      {[-1, 1].map((side) => (
        <mesh key={`jamb${side}`} position={[side * 0.67, 0, 0.12]} castShadow>
          <boxGeometry args={[0.09, 1.73, 0.26]} />
          <meshStandardMaterial color={jamb} roughness={0.82} />
        </mesh>
      ))}
      <mesh position={[0, 0.82, 0.12]} castShadow>
        <boxGeometry args={[1.43, 0.09, 0.26]} />
        <meshStandardMaterial color={jamb} roughness={0.82} />
      </mesh>
      <mesh position={[0, -0.8, 0.15]} castShadow receiveShadow>
        <boxGeometry args={[1.56, 0.07, 0.36]} />
        <meshStandardMaterial color={stone} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.875, 0.03]}>
        <boxGeometry args={[1.4, 0.08, 0.03]} />
        <meshStandardMaterial color={stone} roughness={0.75} />
      </mesh>

      {/* glazing bars, standing a little proud of the glass */}
      {[-0.625, 0, 0.625].map((bx) => (
        <mesh key={`v${bx}`} position={[bx, 0, 0.03]} castShadow>
          <boxGeometry args={[0.035, 1.6, 0.04]} />
          <meshStandardMaterial color="#f6eee0" roughness={0.6} />
        </mesh>
      ))}
      {[-0.775, 0, 0.775].map((by) => (
        <mesh key={`h${by}`} position={[0, by, 0.03]} castShadow>
          <boxGeometry args={[1.3, 0.035, 0.04]} />
          <meshStandardMaterial color="#f6eee0" roughness={0.6} />
        </mesh>
      ))}

      {/* things left on the sill: a small plant, a candle, two books */}
      <group position={[-0.5, -0.765, 0.17]} scale={1.15}>
        <Plant position={[0, 0, 0]} />
      </group>
      <group position={[0.46, -0.765, 0.2]} scale={0.86}>
        <Candle position={[0, 0, 0]} />
      </group>
      {/* the vase and the photograph on this sill are the ones you can move */}

      {/* a pair of linen curtains and the rod they hang from */}
      <mesh position={[0, 0.88, 0.3]}>
        <boxGeometry args={[1.62, 0.03, 0.03]} />
        <meshStandardMaterial color="#8a6a48" roughness={0.45} metalness={0.35} />
      </mesh>
      {[-1, 1].map((side) => (
        <Sway key={`curtain${side}`} amount={0.035} rate={0.33} phase={side * 1.4} position={[side * 0.73, 0.86, 0.32]}>
          <mesh position={[0, -0.88, 0]} rotation={[0, side * 0.18, 0]} castShadow>
            <planeGeometry args={[0.34, 1.78]} />
            <meshStandardMaterial map={curtainMap} roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
        </Sway>
      ))}
    </group>
  )
}

/** the patch of sun the window throws onto the boards */
function SunPatch({ x, mood, rain }: { x: number; mood: SkyMood; rain: boolean }) {
  const map = useMemo(() => sunPatchTexture(), [])
  const strength = mood === 'day' ? 0.5 : mood === 'dusk' ? 0.38 : 0.1
  const opacity = strength * (rain ? 0.3 : 1)
  if (opacity < 0.02) return null
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x + 1.42, 0.012, 0.92]}>
      <planeGeometry args={[2.5, 1.9]} />
      <meshBasicMaterial
        map={map}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        color={mood === 'night' ? '#8fa4c8' : '#ffd9a8'}
      />
    </mesh>
  )
}

/** dust, drifting where the light is — not over the whole room */
function Motes({ x, count }: { x: number; count: number }) {
  const calm = useCalm()
  const ref = useRef<THREE.Points>(null)
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: x + (Math.random() - 0.5) * 2.6,
        y: Math.random() * 2.2 + 0.35,
        z: -0.1 + Math.random() * 2.1,
        speed: 0.02 + Math.random() * 0.05,
        sway: 0.1 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
      })),
    [count, x],
  )
  const positions = useMemo(() => {
    const array = new Float32Array(count * 3)
    seeds.forEach((seed, index) => {
      array[index * 3] = seed.x
      array[index * 3 + 1] = seed.y
      array[index * 3 + 2] = seed.z
    })
    return array
  }, [count, seeds])

  useFrame((state) => {
    if (calm || !ref.current) return
    const attribute = ref.current.geometry.getAttribute('position') as THREE.BufferAttribute
    const array = attribute.array as Float32Array
    const t = state.clock.elapsedTime
    seeds.forEach((seed, index) => {
      const fall = (seed.y - t * seed.speed) % 2.2
      array[index * 3 + 1] = fall > 0.35 ? fall : fall + 2.2
      array[index * 3] = seed.x + Math.sin(t * 0.24 + seed.phase) * seed.sway
    })
    attribute.needsUpdate = true
  })

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={moteTexture()}
        size={0.045}
        sizeAttenuation
        transparent
        opacity={0.5}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

/**
 * A cat asleep on the rug. It breathes, flicks an ear now and then, and if you
 * click it, it lifts its head, decides you are not food, and goes back to sleep.
 */
export function Cat({ position, onPurr, prints = true, fade = 24 }: {
  position: [number, number, number]; onPurr?: () => void; prints?: boolean; fade?: number
}) {
  const calm = useCalm()
  const body = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const ear = useRef<THREE.Mesh>(null)
  const tail = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)
  const petted = useRef(-10)
  const clockNow = useRef(0)
  const [paws, setPaws] = useState<{ id: number; x: number; z: number; born: number }[]>([])
  const pawRefs = useRef<(THREE.Sprite | null)[]>([])
  const pawId = useRef(0)
  useCursor(hovered)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    clockNow.current = t
    if (body.current) {
      const breath = calm ? 1 : 1 + Math.sin(t * 1.5) * 0.035
      body.current.scale.set(1, breath, 1)
    }
    const awake = Math.min(1, Math.max(0, (t - petted.current) * 1.6)) 
    if (head.current) {
      const lift = Math.max(0, 1 - Math.abs(t - petted.current - 0.5) * 1.4)
      head.current.rotation.x = -lift * 0.42 - (calm ? 0 : Math.sin(t * 0.7) * 0.015)
      head.current.position.y = 0.145 + lift * 0.05
    }
    if (ear.current && !calm) {
      const flick = t % 7.5
      ear.current.rotation.z = flick < 0.32 ? Math.sin(flick * 60) * 0.35 : 0
    }
    if (tail.current && !calm) tail.current.rotation.y = Math.sin(t * 0.55) * 0.14 * (1 + awake)
    pawRefs.current.forEach((sprite, index) => {
      const paw = paws[index]
      if (!sprite || !paw) return
      const left = Math.max(0, 1 - (t - paw.born) / Math.max(1, fade))
      ;(sprite.material as THREE.SpriteMaterial).opacity = left * 0.5
    })
  })

  const fur = '#c7b299'
  const shadeFur = '#a8937a'

  return (
    <group
      name="cat"
      position={position}
      rotation={[0, -1.0, 0]}
      onPointerOver={(event) => {
        event.stopPropagation()
        setHovered(true)
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(event) => {
        event.stopPropagation()
        petted.current = clockNow.current
        if (prints) {
          /* a stroke leaves a pair of prints, and the older ones make room */
          const now = clockNow.current
          setPaws((previous) => {
            const kept = previous.filter((paw) => now - paw.born < fade).slice(-10)
            return [
              ...kept,
              ...[0, 1].map((step) => ({
                id: pawId.current++,
                x: 0.2 + step * 0.19 + (Math.random() - 0.5) * 0.06,
                z: (step ? 0.1 : -0.11) + (Math.random() - 0.5) * 0.05,
                born: now,
              })),
            ]
          })
        }
        onPurr?.()
      }}
    >
      {prints && paws.map((paw, index) => (
        <sprite
          key={paw.id}
          ref={(node) => { pawRefs.current[index] = node }}
          position={[paw.x, 0.014, paw.z]}
          scale={[0.07, 0.07, 1]}
        >
          <spriteMaterial map={pawTexture()} transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
      <group ref={body}>
        {/* the curled body */}
        <mesh position={[0, 0.135, 0]} scale={[1.55, 0.82, 1]} castShadow receiveShadow>
          <sphereGeometry args={[0.17, 20, 16]} />
          <meshStandardMaterial color={fur} roughness={0.95} />
        </mesh>
        <mesh position={[-0.12, 0.13, 0.02]} scale={[1, 1, 1]} castShadow>
          <sphereGeometry args={[0.13, 18, 14]} />
          <meshStandardMaterial color={shadeFur} roughness={0.95} />
        </mesh>
        {/* stripes, so it reads as a tabby from across the room */}
        {[-0.06, 0.02, 0.1].map((x) => (
          <mesh key={x} position={[x, 0.265, 0]} scale={[0.075, 0.018, 0.2]} castShadow>
            <sphereGeometry args={[0.5, 10, 8]} />
            <meshStandardMaterial color={shadeFur} roughness={0.95} />
          </mesh>
        ))}
        {/* paws, tucked in */}
        <mesh position={[0.2, 0.055, 0.1]} rotation={[0, 0.3, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.032, 0.08, 4, 8]} />
          <meshStandardMaterial color={shadeFur} roughness={0.95} />
        </mesh>
        <mesh position={[0.2, 0.055, -0.02]} rotation={[0, -0.2, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.032, 0.08, 4, 8]} />
          <meshStandardMaterial color={shadeFur} roughness={0.95} />
        </mesh>
        {/* tail, curled round the back */}
        <group ref={tail} position={[-0.14, 0.09, 0.06]}>
          <mesh rotation={[-Math.PI / 2, 0, 0.4]} castShadow>
            <torusGeometry args={[0.16, 0.024, 8, 22, Math.PI * 1.2]} />
            <meshStandardMaterial color={fur} roughness={0.95} />
          </mesh>
        </group>
      </group>

      <group ref={head} position={[0.25, 0.145, 0.02]}>
        <mesh scale={[1, 0.92, 0.95]} castShadow>
          <sphereGeometry args={[0.115, 18, 16]} />
          <meshStandardMaterial color={fur} roughness={0.95} />
        </mesh>
        <mesh position={[0.075, -0.018, 0]} scale={[0.7, 0.6, 0.8]}>
          <sphereGeometry args={[0.05, 12, 10]} />
          <meshStandardMaterial color="#c9b8a2" roughness={0.95} />
        </mesh>
        <mesh position={[0.12, -0.012, 0]}>
          <sphereGeometry args={[0.018, 8, 8]} />
          <meshStandardMaterial color="#b07a72" roughness={0.7} />
        </mesh>
        {[-1, 1].map((side) => (
          <group key={side} position={[-0.005, 0.09, side * 0.075]} rotation={[side * 0.32, 0, 0.1]}>
            <mesh ref={side === 1 ? ear : undefined} castShadow>
              <coneGeometry args={[0.055, 0.12, 4]} />
              <meshStandardMaterial color={fur} roughness={0.95} />
            </mesh>
            <mesh position={[0.012, -0.012, 0]} scale={[0.35, 0.7, 0.35]}>
              <coneGeometry args={[0.04, 0.07, 4]} />
              <meshStandardMaterial color="#c78f86" roughness={0.9} />
            </mesh>
          </group>
        ))}
        {/* closed eyes, a line each */}
        {[-1, 1].map((side) => (
          <mesh key={`eye${side}`} position={[0.082, 0.014, side * 0.036]} rotation={[0, 0, 0.3]}>
            <boxGeometry args={[0.004, 0.007, 0.042]} />
            <meshStandardMaterial color="#4b3c2f" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

/** steam off the cup — three soft puffs, rising and fading; morning breathes more */
function Steam({ position, strength = 1 }: { position: [number, number, number]; strength?: number }) {
  const calm = useCalm()
  const refs = useRef<(THREE.Sprite | null)[]>([])
  useFrame((state) => {
    if (calm) return
    const t = state.clock.elapsedTime
    refs.current.forEach((sprite, index) => {
      if (!sprite) return
      const phase = (t * 0.34 * strength + index * 0.34) % 1
      sprite.position.y = phase * 0.16
      sprite.position.x = Math.sin(phase * 5 + index) * 0.012 * strength
      const material = sprite.material as THREE.SpriteMaterial
      material.opacity = Math.sin(phase * Math.PI) * 0.3 * strength
      const scale = 0.05 + phase * 0.07 * strength
      sprite.scale.set(scale, scale, 1)
    })
  })
  return (
    <group position={position}>
      {[0, 1, 2].map((index) => (
        <sprite
          key={index}
          ref={(node) => {
            refs.current[index] = node
          }}
          position={[0, 0, 0]}
          scale={[0.06, 0.06, 1]}
        >
          <spriteMaterial map={steamTexture()} transparent opacity={0.22} depthWrite={false} />
        </sprite>
      ))}
    </group>
  )
}


/** where a little thing lands, kept on its table or its sill */
export function smallShiftAfterDrag(shift: [number, number], dx: number, dz: number): [number, number] {
  const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, Math.round(value * 50) / 50))
  return [clamp(shift[0] + dx, SMALL_ITEM_LIMIT.x), clamp(shift[1] + dz, SMALL_ITEM_LIMIT.z)]
}

const SMALL_BASE: Record<SmallItem, [number, number, number]> = {
  mug: [0.85, 0.44, 1.36],
  notebook: [1.1, 0.442, 1.48],
  vase: [-0.12, 1.09, -0.04],
  photo: [0.2, 1.09, -0.04],
}

function MugObject({ drink, steam, strength }: { drink: Drink; steam: boolean; strength: number }) {
  return (
    <group>
      <mesh position={[0, 0.035, 0]} castShadow>
        <cylinderGeometry args={[0.038, 0.031, 0.07, 18]} />
        <meshStandardMaterial color="#f2e9d8" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.068, 0]}>
        <cylinderGeometry args={[0.032, 0.032, 0.004, 18]} />
        <meshStandardMaterial color={DRINKS[drink].color} roughness={0.3} />
      </mesh>
      <mesh position={[0.046, 0.038, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
        <torusGeometry args={[0.019, 0.0045, 8, 16, Math.PI]} />
        <meshStandardMaterial color="#f2e9d8" roughness={0.55} />
      </mesh>
      {steam && <Steam position={[0, 0.08, 0]} strength={strength} />}
    </group>
  )
}

function VaseObject() {
  return (
    <group>
      <mesh position={[0, 0.075, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.045, 0.15, 16]} />
        <meshStandardMaterial color="#93a58c" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.157, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.026, 0.018, 16]} />
        <meshStandardMaterial color="#819675" roughness={0.55} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.012, 0.19, 0]} rotation={[0, side * 0.4, side * 0.28]}>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.002, 0.002, 0.11, 6]} />
            <meshStandardMaterial color="#6e825e" />
          </mesh>
          <mesh position={[side * 0.012, 0.06, 0]} scale={[1, 0.45, 0.6]}>
            <sphereGeometry args={[0.026, 10, 8]} />
            <meshStandardMaterial color="#8ea478" roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function PhotoObject() {
  return (
    <group rotation={[0, -0.18, 0]}>
      <mesh position={[0, 0.072, 0]} rotation={[-0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.13, 0.14, 0.014]} />
        <meshStandardMaterial color="#a98158" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.074, 0.009]} rotation={[-0.12, 0, 0]}>
        <planeGeometry args={[0.105, 0.115]} />
        <meshStandardMaterial color="#e9ddc6" roughness={0.9} />
      </mesh>
      <mesh position={[0.012, 0.062, 0.011]} rotation={[-0.12, 0, -0.22]}>
        <planeGeometry args={[0.038, 0.05]} />
        <meshStandardMaterial color="#8b7968" roughness={0.9} />
      </mesh>
    </group>
  )
}

function NotebookObject({ color = '#7a5b7b' }: { color?: string }) {
  return (
    <group rotation={[0, 0.3, 0]}>
      <mesh position={[0, 0.009, 0]} castShadow>
        <boxGeometry args={[0.16, 0.018, 0.115]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.019, 0]}>
        <boxGeometry args={[0.152, 0.004, 0.108]} />
        <meshStandardMaterial color="#efe7d5" roughness={0.95} />
      </mesh>
      <mesh position={[-0.055, 0.022, 0]}>
        <boxGeometry args={[0.012, 0.003, 0.108]} />
        <meshStandardMaterial color="#b3916a" roughness={0.7} />
      </mesh>
    </group>
  )
}

/** the cup, the vase, the photo and the notebook — each one can be left where you like */
export function LittleThings({
  config, hour, windowX, movable, onMove, onDragChange,
}: {
  config: RoomConfig
  hour: number
  windowX: number
  movable: boolean
  onMove?: (name: SmallItem, shift: [number, number]) => void
  onDragChange?: (dragging: boolean) => void
}) {
  const gl = useThree((state) => state.gl)
  const camera = useThree((state) => state.camera)
  const raycaster = useThree((state) => state.raycaster)
  const [dragging, setDragging] = useState(false)
  useCursor(dragging)
  const pointer = useMemo(() => new THREE.Vector2(), [])
  const hit = useMemo(() => new THREE.Vector3(), [])
  const origin = useRef<{ x: number; z: number; shift: [number, number] } | null>(null)
  const planes = useMemo(
    () => Object.fromEntries(SMALL_ITEM_KEYS.map((key) => [key, new THREE.Plane(new THREE.Vector3(0, 1, 0), -SMALL_BASE[key][1])])) as Record<SmallItem, THREE.Plane>,
    [],
  )
  const onPlane = (event: ThreeEvent<PointerEvent>, key: SmallItem) => {
    const rect = gl.domElement?.getBoundingClientRect?.()
    if (!rect?.width || !rect?.height) {
      /* a headless renderer has no canvas rectangle — use where the ray already hit */
      const point = event.point as { x: number; z: number } | undefined
      return point && Number.isFinite(point.x) && Number.isFinite(point.z) ? point : null
    }
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(pointer, camera)
    return raycaster.ray.intersectPlane(planes[key], hit) ? hit : null
  }
  const down = (key: SmallItem) => (event: ThreeEvent<PointerEvent>) => {
    if (!movable || !onMove) return
    const point = onPlane(event, key)
    if (!point) return
    event.stopPropagation()
    origin.current = { x: point.x, z: point.z, shift: config.itemShifts[key] }
    setDragging(true)
    onDragChange?.(true)
  }
  const move = (key: SmallItem) => (event: ThreeEvent<PointerEvent>) => {
    if (!origin.current || !onMove) return
    const point = onPlane(event, key)
    if (!point) return
    event.stopPropagation()
    const start = origin.current
    onMove(key, smallShiftAfterDrag(start.shift, point.x - start.x, point.z - start.z))
  }
  const up = (event: ThreeEvent<PointerEvent>) => {
    if (!origin.current) return
    event.stopPropagation()
    origin.current = null
    setDragging(false)
    onDragChange?.(false)
  }
  const strength = config.steam && config.morningSteam && isMorning(hour) ? 1.45 : 1

  return (
    <group>
      {/* a low table beside the rug, with room for a cup and a notebook */}
      <group position={[0.95, 0, 1.42]}>
        <mesh position={[0, 0.43, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.32, 0.32, 0.025, 28]} />
          <meshStandardMaterial color="#9d7550" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.215, 0]} castShadow>
          <cylinderGeometry args={[0.028, 0.04, 0.42, 14]} />
          <meshStandardMaterial color="#7f5c3d" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.02, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.2, 0.04, 24]} />
          <meshStandardMaterial color="#7f5c3d" roughness={0.7} />
        </mesh>
      </group>
      {SMALL_ITEM_KEYS.map((key) => {
        const base = SMALL_BASE[key]
        const onSill = key === 'vase' || key === 'photo'
        const shift = config.itemShifts[key]
        return (
          <group
            key={key}
            name={`small-${key}`}
            position={[base[0] + (onSill ? windowX : 0) + shift[0], base[1], base[2] + shift[1]]}
            onPointerDown={down(key)}
            onPointerMove={move(key)}
            onPointerUp={up}
            onPointerCancel={up}
          >
            {key === 'mug' && <MugObject drink={config.drink} steam={config.steam} strength={strength} />}
            {key === 'vase' && <VaseObject />}
            {key === 'photo' && <PhotoObject />}
            {key === 'notebook' && <NotebookObject color={config.wall === 'plum' ? '#8d6b7f' : '#7a5b7b'} />}
          </group>
        )
      })}
    </group>
  )
}

export function Room({ config, rain, weather, hour, season, accents, onWindow }: {
  config: RoomConfig; rain: boolean; weather: string; hour: number; season: Season; accents: string[]; onWindow?: () => void
}) {
  const wall = WALLS[config.wall]
  const wallMap = useMemo(() => wallTexture(wall.color), [wall.color])
  const floorMap = useMemo(() => floorTexture(), [])
  const rugMap = useMemo(() => rugTexture(), [])
  const shaftMap = useMemo(() => shaftTexture(), [])
  const art = useMemo(() => artTexture(), [])
  const room = config.scene === 'room'
  const mood = skyAtHour(hour)[2] > 0.5 ? skyAtHour(hour)[1] : skyAtHour(hour)[0]
  const calm = useCalm()
  const spread = config.cabinets === 2 ? 3.95 : 3.15
  /* the window keeps its distance from the case, and stays inside the frame */
  const windowX = config.cabinets === 2 ? -3.42 : -2.6

  return (
    <group>
      {/* back wall */}
      <mesh position={[0, 3.1, -0.26]} receiveShadow>
        <planeGeometry args={[16, 9]} />
        <meshStandardMaterial map={wallMap} color={wall.color} roughness={0.96} />
      </mesh>

      {/* wainscot + rail */}
      <mesh position={[0, 0.42, -0.25]} receiveShadow>
        <planeGeometry args={[10, 0.84]} />
        <meshStandardMaterial color={wall.accent} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.85, -0.23]} castShadow>
        <boxGeometry args={[10, 0.035, 0.035]} />
        <meshStandardMaterial color="#f4ecde" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.055, -0.235]}>
        <boxGeometry args={[10, 0.11, 0.03]} />
        <meshStandardMaterial color="#f7f0e4" roughness={0.65} />
      </mesh>

      {/* floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4.5]} receiveShadow>
          <planeGeometry args={[14, 14]} />
          <meshStandardMaterial map={floorMap} roughness={0.72} />
        </mesh>


      {/* the window, its sill, and the weather outside */}
      <Window x={windowX} mood={mood} rain={rain} season={season} hour={hour} weather={weather} onPeek={onWindow} />

      {!rain && season !== 'summer' && <SeasonFall x={windowX} season={season} />}

      {/* the light that comes through the glass, as a soft wedge into the room */}
      <mesh position={[windowX + 0.08, 1.35, 0.65]} rotation={[-0.26, 0, 0]}>
        <planeGeometry args={[1.2, 2.7]} />
        <meshBasicMaterial
          map={shaftMap}
          transparent
          opacity={rain ? 0.24 : mood === 'night' ? 0.18 : 0.42}
          color={rain ? '#c8d6e4' : '#fff0d4'}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* where that light lands on the boards */}
      <SunPatch x={windowX} mood={mood} rain={rain} />

        {/* framed print on the right wall area */}
        <group position={[spread - 0.17, 2.12, -0.235]}>
          <mesh castShadow>
            <boxGeometry args={[0.62, 0.78, 0.035]} />
            <meshStandardMaterial color="#b98c53" roughness={0.55} metalness={0.12} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[0.53, 0.68]} />
            <meshStandardMaterial map={art} roughness={0.85} />
          </mesh>
          {/* a little brass picture light, the kind galleries use */}
          <mesh position={[0, 0.47, 0.1]} castShadow>
            <boxGeometry args={[0.5, 0.024, 0.05]} />
            <meshStandardMaterial color="#b98c53" metalness={0.75} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.456, 0.125]}>
            <boxGeometry args={[0.42, 0.006, 0.018]} />
            <meshStandardMaterial color="#ffe2b0" emissive="#ffcf8a" emissiveIntensity={0.85} />
          </mesh>
        </group>

      {room && (
        <>
          {/* rug */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 1.65]} receiveShadow>
            <planeGeometry args={[config.cabinets === 2 ? 5.5 : 3.4, 2.25]} />
            <meshStandardMaterial map={rugMap} roughness={0.95} />
          </mesh>
          {/* the skirting board casts a shadow, so the wall meets the floor */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0.16]}>
            <planeGeometry args={[9.6, 0.42]} />
            <meshBasicMaterial map={shaftMap} color="#3a2415" transparent opacity={0.16} depthWrite={false} />
          </mesh>
          {/* a book left face-down, a throw on the boards, a photograph by the print */}
          <group position={[-0.62, 0.028, 2.16]} rotation={[0, -0.42, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.34, 0.045, 0.25]} />
              <meshStandardMaterial color={accents[0] ?? '#8b5748'} roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.024, 0]}>
              <planeGeometry args={[0.31, 0.22]} />
              <meshStandardMaterial color="#e9ddc4" roughness={0.95} side={THREE.DoubleSide} />
            </mesh>
          </group>
          <group position={[1.58, 0.025, 1.72]} rotation={[0, 0.24, 0]}>
            {[0, 1, 2].map((layer) => (
              <mesh key={layer} position={[layer * 0.006, layer * 0.012, 0]} castShadow>
                <boxGeometry args={[0.52 - layer * 0.05, 0.016, 0.34 - layer * 0.04]} />
                <meshStandardMaterial color={accents[layer] ?? ['#b98a63', '#9d7f6a', '#d5b895'][layer]} roughness={0.95} />
              </mesh>
            ))}
          </group>
          <group position={[spread - 1.06, 1.55, -0.225]}>
            <mesh castShadow>
              <boxGeometry args={[0.26, 0.32, 0.03]} />
              <meshStandardMaterial color={accents[1] ?? '#a98458'} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0, 0.018]}>
              <planeGeometry args={[0.2, 0.26]} />
              <meshStandardMaterial color="#efe4d0" roughness={0.9} />
            </mesh>
          </group>
          {!calm && <Motes x={windowX + 0.5} count={42} />}
        </>
      )}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/*  Scene                                                             */
/* ------------------------------------------------------------------ */
export function Lighting({ config, rain, hour, dim = 1 }: { config: RoomConfig; rain: boolean; hour: number; dim?: number }) {
  const light = lightAtHour(hour)
  return (
    <>
      <ambientLight intensity={light.amb * (rain ? 1.06 : 1) * dim} color={rain ? '#dbe4ec' : light.key} />
      <hemisphereLight args={[rain ? '#dfe8f2' : light.key, '#6b4a32', 0.4 * dim]} />
      <directionalLight
        position={[-3.4, 3.1, 2.8]}
        intensity={light.keyI * (rain ? 0.66 : 1) * dim}
        color={rain ? '#e6eef7' : light.key}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0006}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-2}
      />
      <pointLight
        position={[config.cabinets === 2 ? -3.42 : -2.6, 1.9, 0.4]}
        intensity={light.fillI * (rain ? 0.8 : 1) * dim}
        distance={config.cabinets === 2 ? 6 : 4.5}
        color={rain ? '#b9cbe0' : light.fill}
      />
      <pointLight position={[0, 3.15, 1.1]} intensity={light.lampI * 0.95 * dim} distance={6} color={light.lamp} />
      {/* a cool note from the window, so the warm room has somewhere to contrast */}
      <pointLight position={[-3.0, 1.65, 0.9]} intensity={(rain ? 0.6 : 0.42) * dim} distance={4.2} color="#cfe0f5" />
    </>
  )
}



export function Hearth({ position }: { position: [number, number, number] }) {
  const calm = useCalm()
  const flames = useRef<(THREE.Mesh | null)[]>([])
  const light = useRef<THREE.PointLight>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    flames.current.forEach((flame, i) => {
      if (flame) flame.scale.y = calm ? 1 : 0.78 + 0.3 * Math.sin(t * (4.6 + i) + i * 1.7)
    })
    if (light.current) light.current.intensity = calm ? 1.35 : 1.3 + 0.35 * Math.sin(t * 6.4)
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.38, -0.22]} castShadow receiveShadow>
        <boxGeometry args={[0.82, 0.76, 0.1]} />
        <meshStandardMaterial color="#9c7559" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.78, -0.12]} castShadow>
        <boxGeometry args={[0.94, 0.07, 0.36]} />
        <meshStandardMaterial color="#b18a67" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.78, 0.18, 0.52]} />
        <meshStandardMaterial color="#8e6b50" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.2, 0.23]}>
        <planeGeometry args={[0.52, 0.28]} />
        <meshStandardMaterial color="#2b1d16" roughness={1} />
      </mesh>
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[i * 0.13, 0.19, 0.2]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.05, 0.42, 8]} />
          <meshStandardMaterial color="#5d402c" roughness={0.95} />
        </mesh>
      ))}
      {[-0.13, 0, 0.13].map((x, i) => (
        <mesh
          key={`flame${x}`}
          ref={(node) => { flames.current[i] = node }}
          position={[x, 0.31, 0.22]}
          rotation={[0, 0, x * 1.4]}
        >
          <coneGeometry args={[0.07, 0.28, 12]} />
          <meshStandardMaterial color="#ffb15c" emissive="#ff8a3c" emissiveIntensity={2.4} roughness={0.6} />
        </mesh>
      ))}
      <pointLight ref={light} position={[0, 0.4, 0.34]} distance={2.6} color="#ff9b52" />
    </group>
  )
}

/** a record player that turns only while the vinyl is playing */
export function Turntable({ position }: { position: [number, number, number] }) {
  const calm = useCalm()
  const disc = useRef<THREE.Mesh>(null)
  useFrame((_, delta) => {
    if (!calm && disc.current) disc.current.rotation.y += delta * 1.5
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.56, 0.04, 0.42]} />
        <meshStandardMaterial color="#6d4d33" roughness={0.7} />
      </mesh>
      {[-1, 1].map((sx) => [-1, 1].map((sz) => (
        <mesh key={`${sx}${sz}`} position={[sx * 0.23, 0.19, sz * 0.16]} castShadow>
          <boxGeometry args={[0.035, 0.38, 0.035]} />
          <meshStandardMaterial color="#5a3e2a" roughness={0.8} />
        </mesh>
      )))}
      <mesh ref={disc} position={[-0.06, 0.41, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.008, 40]} />
        <meshStandardMaterial color="#201b19" roughness={0.34} metalness={0.4} />
      </mesh>
      <mesh position={[-0.06, 0.416, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.009, 20]} />
        <meshStandardMaterial color="#c9a06a" roughness={0.6} />
      </mesh>
      <mesh position={[0.19, 0.42, -0.09]} rotation={[0, -0.5, 0]} castShadow>
        <boxGeometry args={[0.02, 0.012, 0.22]} />
        <meshStandardMaterial color="#b7a389" metalness={0.55} roughness={0.4} />
      </mesh>
    </group>
  )
}

/** leaves at the glass when the forest is playing */
function Boughs() {
  return (
    <Sway amount={0.05} rate={0.4} position={[0.48, -0.36, -0.03]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.sin(i * 2) * 0.22, i * 0.13, 0]} rotation={[0, 0, i * 0.7]}>
          <planeGeometry args={[0.1, 0.19]} />
          <meshStandardMaterial color={i % 2 ? '#63805b' : '#506e4d'} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </Sway>
  )
}

/** snow, leaves or petals drifting down the pane */
export function SeasonFall({ x, season }: { x: number; season: Season }) {
  const calm = useCalm()
  const map = useMemo(() => {
    const texture = seasonTexture(season)
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    return texture
  }, [season])
  useFrame((_, delta) => {
    if (!calm) map.offset.y = (map.offset.y - delta * (season === 'winter' ? 0.055 : 0.035)) % 1
  })
  return (
    <mesh position={[x, 1.85, -0.19]}>
      <planeGeometry args={[1.25, 1.55]} />
      <meshBasicMaterial map={map} transparent opacity={0.86} depthWrite={false} />
    </mesh>
  )
}
