/**
 * The small things that make a shelf lived-in: figurines, plants, lamps, chairs,
 * clocks and the props beside the cabinet. Geometry only — no layout decisions.
 */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { FigureVariant, SideProp } from './config'
import { shade } from './textures'
import { glowTexture, Sway, useCalm } from './ambient'

export function Figure({
  position,
  tone,
  variant,
  rotation = 0.4,
  scale = 1,
}: {
  position: [number, number, number]
  tone: string
  variant: FigureVariant
  rotation?: number
  scale?: number
}) {
  const group = useRef<THREE.Group>(null)

  /* one silhouette, three finishes: matte vinyl, glossy ceramic, translucent ghost */
  useEffect(() => {
    const root = group.current
    if (!root) return
    root.traverse((object) => {
      const mesh = object as THREE.Mesh
      const material = mesh.material as THREE.MeshStandardMaterial | undefined
      if (!material || !('roughness' in material)) return
      const glowing = material.emissive && material.emissive.getHex() !== 0 && material.emissiveIntensity > 0.5
      if (glowing) return
      if (variant === 'ghost') {
        material.transparent = true
        material.opacity = 0.76
        material.roughness = 0.2
        material.metalness = 0.05
        material.emissive = new THREE.Color(tone)
        material.emissiveIntensity = 0.14
      } else if (variant === 'robot') {
        material.metalness = 0.6
        material.roughness = 0.28
      } else if (variant === 'mushroom' || variant === 'chess') {
        material.metalness = 0.08
        material.roughness = 0.18
      } else {
        material.metalness = 0
        material.roughness = 0.85
      }
      material.needsUpdate = true
    })
  }, [variant, tone])

  return (
    <group ref={group} position={position} rotation={[0, rotation, 0]} scale={scale}>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.055, 24]} />
        <meshBasicMaterial color="#2a1a10" transparent opacity={0.26} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.006, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.033, 0.037, 0.012, 18]} />
        <meshStandardMaterial color="#2a201a" roughness={0.62} />
      </mesh>

      {variant === 'chibi' && (
        <>
          <mesh position={[0, 0.036, 0]} castShadow>
            <cylinderGeometry args={[0.016, 0.024, 0.05, 16]} />
            <meshStandardMaterial color={tone} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.03, 0]} castShadow>
            <sphereGeometry args={[0.023, 16, 16]} />
            <meshStandardMaterial color={tone} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.072, 0]} castShadow>
            <sphereGeometry args={[0.019, 18, 18]} />
            <meshStandardMaterial color="#f2d6b8" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.079, -0.002]} scale={[1.06, 0.7, 1.06]} castShadow>
            <sphereGeometry args={[0.019, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial color="#3a2a20" roughness={0.75} />
          </mesh>
        </>
      )}

      {variant === 'robot' && (
        <>
          <mesh position={[0, 0.038, 0]} castShadow>
            <boxGeometry args={[0.042, 0.05, 0.03]} />
            <meshStandardMaterial color={tone} roughness={0.4} metalness={0.45} />
          </mesh>
          <mesh position={[0, 0.076, 0]} castShadow>
            <boxGeometry args={[0.036, 0.028, 0.028]} />
            <meshStandardMaterial color="#ded7c8" roughness={0.45} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.077, 0.0155]}>
            <boxGeometry args={[0.026, 0.009, 0.002]} />
            <meshStandardMaterial color="#7fd7e8" emissive="#4fbcd4" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[0.017, 0.048, 0]} castShadow>
            <boxGeometry args={[0.008, 0.03, 0.014]} />
            <meshStandardMaterial color={tone} roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[-0.017, 0.048, 0]} castShadow>
            <boxGeometry args={[0.008, 0.03, 0.014]} />
            <meshStandardMaterial color={tone} roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0.01, 0.096, 0]}>
            <cylinderGeometry args={[0.0016, 0.0016, 0.014, 6]} />
            <meshStandardMaterial color="#8b8578" />
          </mesh>
          <mesh position={[0.01, 0.104, 0]}>
            <sphereGeometry args={[0.004, 10, 10]} />
            <meshStandardMaterial color="#d9694a" emissive="#d9694a" emissiveIntensity={1.2} />
          </mesh>
        </>
      )}

      {variant === 'cat' && (
        <>
          <mesh position={[0, 0.036, 0]} scale={[1, 1.1, 0.92]} castShadow>
            <sphereGeometry args={[0.026, 18, 18]} />
            <meshStandardMaterial color={tone} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.072, 0.002]} castShadow>
            <sphereGeometry args={[0.02, 18, 18]} />
            <meshStandardMaterial color={tone} roughness={0.8} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.012, 0.089, 0.002]} rotation={[0, 0, -s * 0.24]} castShadow>
              <coneGeometry args={[0.008, 0.017, 4]} />
              <meshStandardMaterial color={tone} roughness={0.8} />
            </mesh>
          ))}
          <mesh position={[0.03, 0.03, -0.008]} rotation={[0.5, 0, 0.9]} castShadow>
            <cylinderGeometry args={[0.0035, 0.005, 0.05, 8]} />
            <meshStandardMaterial color={tone} roughness={0.8} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={`eye${s}`} position={[s * 0.007, 0.074, 0.019]}>
              <sphereGeometry args={[0.0026, 8, 8]} />
              <meshStandardMaterial color="#241a14" roughness={0.4} />
            </mesh>
          ))}
        </>
      )}

      {variant === 'astro' && (
        <>
          <mesh position={[0, 0.034, 0]} castShadow>
            <cylinderGeometry args={[0.017, 0.021, 0.048, 16]} />
            <meshStandardMaterial color="#f4f1e8" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.073, 0]} castShadow>
            <sphereGeometry args={[0.021, 18, 18]} />
            <meshStandardMaterial color="#faf7ef" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.073, 0.007]} scale={[1, 0.72, 0.7]}>
            <sphereGeometry args={[0.018, 18, 18]} />
            <meshStandardMaterial color="#2b3a45" roughness={0.2} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.036, -0.019]} castShadow>
            <boxGeometry args={[0.026, 0.036, 0.012]} />
            <meshStandardMaterial color={tone} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.014, 0.012]} castShadow>
            <boxGeometry args={[0.026, 0.01, 0.014]} />
            <meshStandardMaterial color={tone} roughness={0.6} />
          </mesh>
        </>
      )}

      {variant === 'totem' && (
        <>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, 0.026 + i * 0.026, 0]} rotation={[0, i * 0.18, 0]} castShadow>
              <boxGeometry args={[0.042 - i * 0.008, 0.026, 0.036 - i * 0.006]} />
              <meshStandardMaterial color={i === 1 ? '#efe2c8' : tone} roughness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 0.098, 0]}>
            <sphereGeometry args={[0.008, 12, 12]} />
            <meshStandardMaterial color="#d9a227" roughness={0.35} metalness={0.5} />
          </mesh>
        </>
      )}

      {variant === 'plush' && (
        <>
          <mesh position={[0, 0.034, 0]} scale={[1, 1.05, 0.95]} castShadow>
            <sphereGeometry args={[0.03, 18, 18]} />
            <meshStandardMaterial color={tone} roughness={0.92} />
          </mesh>
          <mesh position={[0, 0.068, 0.002]} castShadow>
            <sphereGeometry args={[0.021, 18, 18]} />
            <meshStandardMaterial color={shade(tone, 0.06)} roughness={0.92} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.016, 0.085, 0]} castShadow>
              <sphereGeometry args={[0.0085, 12, 12]} />
              <meshStandardMaterial color={shade(tone, 0.06)} roughness={0.92} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`e${s}`} position={[s * 0.0075, 0.07, 0.0195]}>
              <sphereGeometry args={[0.0028, 8, 8]} />
              <meshStandardMaterial color="#241a14" roughness={0.4} />
            </mesh>
          ))}
        </>
      )}

      {variant === 'dino' && (
        <>
          <mesh position={[0, 0.042, 0]} scale={[1.2, 0.92, 0.9]} castShadow>
            <sphereGeometry args={[0.027, 16, 16]} />
            <meshStandardMaterial color={tone} roughness={0.68} />
          </mesh>
          <mesh position={[0.006, 0.073, 0.024]} castShadow>
            <sphereGeometry args={[0.017, 16, 16]} />
            <meshStandardMaterial color={shade(tone, 0.08)} roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.044, -0.045]} rotation={[Math.PI / 2.2, 0, 0]} castShadow>
            <coneGeometry args={[0.013, 0.06, 10]} />
            <meshStandardMaterial color={tone} roughness={0.68} />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, 0.066 - i * 0.012, -0.008 - i * 0.011]} castShadow>
              <coneGeometry args={[0.006, 0.013, 6]} />
              <meshStandardMaterial color={shade(tone, -0.12)} roughness={0.7} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.017, 0.012, 0.008]} castShadow>
              <boxGeometry args={[0.012, 0.024, 0.016]} />
              <meshStandardMaterial color={tone} roughness={0.7} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`eye${s}`} position={[s * 0.008, 0.076, 0.039]}>
              <sphereGeometry args={[0.0026, 8, 8]} />
              <meshStandardMaterial color="#241a14" roughness={0.4} />
            </mesh>
          ))}
        </>
      )}

      {variant === 'ghost' && (
        <>
          <mesh position={[0, 0.058, 0]} castShadow>
            <sphereGeometry args={[0.031, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial color={tone} roughness={0.35} transparent opacity={0.88} emissive={tone} emissiveIntensity={0.12} />
          </mesh>
          <mesh position={[0, 0.036, 0]} castShadow>
            <cylinderGeometry args={[0.031, 0.031, 0.035, 18]} />
            <meshStandardMaterial color={tone} roughness={0.35} transparent opacity={0.88} />
          </mesh>
          {Array.from({ length: 7 }).map((_, i) => {
            const a = (i / 7) * Math.PI * 2
            return (
              <mesh key={i} position={[Math.cos(a) * 0.028, 0.018, Math.sin(a) * 0.028]} castShadow>
                <sphereGeometry args={[0.009, 10, 10]} />
                <meshStandardMaterial color={tone} roughness={0.35} transparent opacity={0.88} />
              </mesh>
            )
          })}
          {[-1, 1].map((s) => (
            <mesh key={`eye${s}`} position={[s * 0.009, 0.06, 0.027]}>
              <sphereGeometry args={[0.004, 10, 10]} />
              <meshStandardMaterial color="#2b2430" roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, 0.048, 0.031]} scale={[1, 0.75, 0.5]}>
            <sphereGeometry args={[0.004, 10, 10]} />
            <meshStandardMaterial color="#2b2430" roughness={0.4} />
          </mesh>
        </>
      )}

      {variant === 'mushroom' && (
        <>
          <mesh position={[0, 0.035, 0]} castShadow>
            <cylinderGeometry args={[0.012, 0.016, 0.055, 14]} />
            <meshStandardMaterial color="#f1e6d2" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.065, 0]} castShadow>
            <sphereGeometry args={[0.034, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={tone} roughness={0.6} />
          </mesh>
          {[[0, 0.086, 0], [-0.017, 0.078, 0.008], [0.016, 0.077, -0.01], [0.005, 0.08, 0.021]].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]}>
              <sphereGeometry args={[0.0055, 10, 10]} />
              <meshStandardMaterial color="#f7efe0" roughness={0.8} />
            </mesh>
          ))}
          <mesh position={[0, 0.064, 0]}>
            <cylinderGeometry args={[0.033, 0.033, 0.005, 18]} />
            <meshStandardMaterial color={shade(tone, -0.12)} roughness={0.7} />
          </mesh>
        </>
      )}

      {variant === 'rocket' && (
        <>
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.019, 0.022, 0.07, 16]} />
            <meshStandardMaterial color="#eee9de" roughness={0.42} metalness={0.24} />
          </mesh>
          <mesh position={[0, 0.095, 0]} castShadow>
            <coneGeometry args={[0.019, 0.036, 16]} />
            <meshStandardMaterial color={tone} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.06, 0.021]}>
            <circleGeometry args={[0.008, 16]} />
            <meshStandardMaterial color="#4c7f9b" metalness={0.5} roughness={0.2} emissive="#285b75" emissiveIntensity={0.3} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.026, 0.028, 0]} rotation={[0, 0, -s * 0.22]} castShadow>
              <boxGeometry args={[0.014, 0.035, 0.006]} />
              <meshStandardMaterial color={tone} roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, 0.011, 0]}>
            <coneGeometry args={[0.012, 0.022, 12]} />
            <meshStandardMaterial color="#f0a55c" emissive="#e4823c" emissiveIntensity={1.3} roughness={0.5} />
          </mesh>
        </>
      )}

      {variant === 'bird' && (
        <>
          <mesh position={[0, 0.042, 0]} scale={[1, 1.08, 0.92]} castShadow>
            <sphereGeometry args={[0.027, 16, 16]} />
            <meshStandardMaterial color={tone} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.076, 0.004]} castShadow>
            <sphereGeometry args={[0.019, 16, 16]} />
            <meshStandardMaterial color={shade(tone, 0.08)} roughness={0.72} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.024, 0.046, 0]} rotation={[0, 0, s * 0.4]} scale={[0.55, 1, 0.8]} castShadow>
              <sphereGeometry args={[0.019, 14, 14]} />
              <meshStandardMaterial color={shade(tone, -0.1)} roughness={0.75} />
            </mesh>
          ))}
          <mesh position={[0, 0.073, 0.024]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <coneGeometry args={[0.006, 0.016, 8]} />
            <meshStandardMaterial color="#e0a047" roughness={0.55} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={`eye${s}`} position={[s * 0.008, 0.08, 0.017]}>
              <sphereGeometry args={[0.0026, 8, 8]} />
              <meshStandardMaterial color="#241a14" roughness={0.4} />
            </mesh>
          ))}
          {[-1, 1].map((s) => (
            <mesh key={`foot${s}`} position={[s * 0.008, 0.013, 0.009]} castShadow>
              <cylinderGeometry args={[0.0018, 0.0018, 0.014, 6]} />
              <meshStandardMaterial color="#c98b3f" roughness={0.6} />
            </mesh>
          ))}
        </>
      )}

      {variant === 'chess' && (
        <>
          <mesh position={[0, 0.014, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.036, 0.016, 20]} />
            <meshStandardMaterial color={shade(tone, -0.16)} roughness={0.45} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0.045, 0]} castShadow>
            <cylinderGeometry args={[0.014, 0.025, 0.05, 20]} />
            <meshStandardMaterial color={tone} roughness={0.4} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.079, 0]} castShadow>
            <sphereGeometry args={[0.019, 18, 18]} />
            <meshStandardMaterial color={shade(tone, 0.1)} roughness={0.4} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.096, 0]}>
            <sphereGeometry args={[0.006, 12, 12]} />
            <meshStandardMaterial color="#e0c27c" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.031, 0]}>
            <torusGeometry args={[0.019, 0.003, 8, 20]} />
            <meshStandardMaterial color={shade(tone, 0.16)} roughness={0.4} metalness={0.2} />
          </mesh>
        </>
      )}
    </group>
  )
}

export function Plant({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.055, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.043, 0.11, 24]} />
        <meshStandardMaterial color="#b4704f" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.112, 0]}>
        <cylinderGeometry args={[0.057, 0.057, 0.012, 24]} />
        <meshStandardMaterial color="#cd8b66" roughness={0.8} />
      </mesh>
      {Array.from({ length: 7 }).map((_, index) => {
        const angle = (index / 7) * Math.PI * 2
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 0.035, 0.17 + (index % 3) * 0.035, Math.sin(angle) * 0.035]}
            rotation={[Math.cos(angle) * 0.6, 0, Math.sin(angle) * 0.6]}
            scale={[0.9, 1.7, 0.45]}
            castShadow
          >
            <sphereGeometry args={[0.04, 14, 14]} />
            <meshStandardMaterial color={index % 2 ? '#6d8a57' : '#89a36c'} roughness={0.8} />
          </mesh>
        )
      })}
    </group>
  )
}

export function Candle({ position }: { position: [number, number, number] }) {
  const calm = useCalm()
  const flame = useRef<THREE.Mesh>(null)
  const glow = useRef<THREE.PointLight>(null)
  const phase = Math.abs(position[0] * 7 + position[2] * 11) % 6
  useFrame((state) => {
    if (calm) return
    const t = state.clock.elapsedTime * 7 + phase
    const flicker = 1 + Math.sin(t) * 0.09 + Math.sin(t * 2.7) * 0.05
    if (glow.current) glow.current.intensity = 0.55 * flicker
    if (flame.current) {
      flame.current.scale.setScalar(flicker)
      const material = flame.current.material as THREE.MeshStandardMaterial
      material.emissiveIntensity = 2.6 * flicker
    }
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.012, 0]} castShadow>
        <cylinderGeometry args={[0.052, 0.058, 0.024, 24]} />
        <meshStandardMaterial color="#a97c45" metalness={0.45} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.095, 0]} castShadow>
        <cylinderGeometry args={[0.027, 0.029, 0.15, 20]} />
        <meshStandardMaterial color="#f4e8ce" roughness={0.85} />
      </mesh>
      <mesh ref={flame} position={[0, 0.182, 0]}>
        <sphereGeometry args={[0.014, 14, 14]} />
        <meshStandardMaterial color="#ffd27d" emissive="#ffb347" emissiveIntensity={2.6} />
      </mesh>
      <pointLight ref={glow} position={[0, 0.2, 0.02]} intensity={0.55} distance={0.9} color="#ffbe73" />
    </group>
  )
}

export function Frame({ position, texture }: { position: [number, number, number]; texture: THREE.Texture }) {
  return (
    <group position={position} rotation={[-0.07, 0.02, 0.02]}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <boxGeometry args={[0.2, 0.24, 0.016]} />
        <meshStandardMaterial color="#b98c53" roughness={0.55} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.12, 0.009]}>
        <planeGeometry args={[0.16, 0.2]} />
        <meshStandardMaterial map={texture} roughness={0.8} />
      </mesh>
    </group>
  )
}

export function BookStack({ position }: { position: [number, number, number] }) {
  const covers = ['#8b5748', '#5c6b55', '#a98556']
  return (
    <group position={position}>
      {covers.map((color, index) => (
        <group key={color} position={[0, index * 0.036, 0]} rotation={[0, index * 0.14 - 0.1, 0]}>
          <mesh position={[0, 0.006, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.2 - index * 0.012, 0.008, 0.148 - index * 0.006]} />
            <meshStandardMaterial color={color} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.018, 0.001]} castShadow>
            <boxGeometry args={[0.192 - index * 0.012, 0.018, 0.14 - index * 0.006]} />
            <meshStandardMaterial color="#efe1c6" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.03, 0]} castShadow>
            <boxGeometry args={[0.2 - index * 0.012, 0.008, 0.148 - index * 0.006]} />
            <meshStandardMaterial color={color} roughness={0.72} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function DiscOnStand({ position, tone = '#c46a4a' }: { position: [number, number, number]; tone?: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.007, 0.012]} castShadow receiveShadow>
        <boxGeometry args={[0.165, 0.014, 0.085]} />
        <meshStandardMaterial color="#b9bec2" roughness={0.35} metalness={0.45} />
      </mesh>
      <mesh position={[0, 0.07, -0.008]} rotation={[-0.2, 0, 0]}>
        <boxGeometry args={[0.155, 0.13, 0.005]} />
        <meshPhysicalMaterial color="#e3ebef" transparent opacity={0.3} roughness={0.1} metalness={0} />
      </mesh>
      <group position={[0, 0.072, -0.002]} rotation={[Math.PI / 2 - 0.2, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.074, 0.074, 0.0016, 48]} />
          <meshStandardMaterial color="#aab6bd" metalness={0.88} roughness={0.16} />
        </mesh>
        <mesh position={[0, 0.0013, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.0018, 32]} />
          <meshStandardMaterial color={tone} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.0024, 0]}>
          <cylinderGeometry args={[0.006, 0.006, 0.002, 12]} />
          <meshStandardMaterial color="#2a2622" />
        </mesh>
      </group>
    </group>
  )
}

export function CartridgeRow({ position }: { position: [number, number, number] }) {
  const carts = [
    { tone: '#cf4438', w: 0.052, h: 0.072 },
    { tone: '#c9a227', w: 0.046, h: 0.064 },
    { tone: '#3f5f8a', w: 0.05, h: 0.07 },
  ]
  return (
    <group position={position}>
      {carts.map((cart, index) => (
        <group key={index} position={[index * 0.062, 0, index % 2 ? -0.014 : 0]} rotation={[0, index * 0.16 - 0.12, 0]}>
          <mesh position={[0, cart.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[cart.w, cart.h, 0.014]} />
            <meshStandardMaterial color="#d8d3c6" roughness={0.62} />
          </mesh>
          <mesh position={[0, cart.h * 0.62, 0.008]}>
            <boxGeometry args={[cart.w * 0.84, cart.h * 0.42, 0.002]} />
            <meshStandardMaterial color={cart.tone} roughness={0.6} />
          </mesh>
          <mesh position={[0, cart.h - 0.008, 0.001]}>
            <boxGeometry args={[cart.w * 0.9, 0.006, 0.016]} />
            <meshStandardMaterial color="#8e897d" roughness={0.5} metalness={0.3} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function CaseStack({ position }: { position: [number, number, number] }) {
  const cases = ['#2f3a44', '#7a3a34', '#3d4a3c', '#2a2b33']
  return (
    <group position={position}>
      {cases.map((color, index) => (
        <group key={index} position={[index * 0.004, index * 0.016, 0]} rotation={[0, index * 0.09 - 0.12, 0]}>
          <mesh position={[0, 0.007, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.175, 0.014, 0.13]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.0075, 0.0655]}>
            <boxGeometry args={[0.15, 0.01, 0.002]} />
            <meshStandardMaterial color="#e8dfcc" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.0125, 0.0655]}>
            <boxGeometry args={[0.15, 0.002, 0.0022]} />
            <meshStandardMaterial color={color} roughness={0.5} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function VinylCorner({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <group position={[-0.02, 0, -0.01]} rotation={[0, 0.12, -0.08]}>
        <mesh position={[0, 0.155, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 0.3, 0.012]} />
          <meshStandardMaterial color="#8d5b3f" roughness={0.75} />
        </mesh>
        <mesh position={[0.14, 0.155, 0.004]} rotation={[0, 0, 0.06]}>
          <boxGeometry args={[0.012, 0.28, 0.01]} />
          <meshStandardMaterial color="#e6d8bd" roughness={0.8} />
        </mesh>
      </group>
      <group position={[0.06, 0, 0.02]} rotation={[0, -0.16, 0.05]}>
        <mesh position={[0, 0.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.3, 0.3, 0.012]} />
          <meshStandardMaterial color="#38505c" roughness={0.75} />
        </mesh>
      </group>
      <group position={[0.1, 0.152, 0.035]} rotation={[Math.PI / 2, 0, 0.1]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.13, 0.13, 0.0022, 48]} />
          <meshStandardMaterial color="#171412" roughness={0.4} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.0016, 0]}>
          <cylinderGeometry args={[0.044, 0.044, 0.0028, 32]} />
          <meshStandardMaterial color="#d9a05e" roughness={0.6} />
        </mesh>
      </group>
    </group>
  )
}

export function Decor({ kind, position, art }: { kind: string; position: [number, number, number]; art: THREE.Texture }) {
  if (kind === 'candle') return <Candle position={position} />
  if (kind === 'frame') return <Frame position={position} texture={art} />
  if (kind === 'stack') return <BookStack position={position} />
  if (kind === 'disc') return <DiscOnStand position={position} />
  if (kind === 'carts') return <CartridgeRow position={position} />
  if (kind === 'cases') return <CaseStack position={position} />
  if (kind === 'vinyl') return <VinylCorner position={position} />
  return <Plant position={position} />
}

/* ------------------------------------------------------------------ */
/*  Things beside the cabinet                                         */
/* ------------------------------------------------------------------ */
export function FloorLamp({ position }: { position: [number, number, number] }) {
  const cable = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.03, 0),
        new THREE.Vector3(0.16, 0.012, 0.05),
        new THREE.Vector3(0.34, 0.008, 0.02),
        new THREE.Vector3(0.46, 0.006, -0.04),
      ]),
    [],
  )
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.19, 0.04, 28]} />
        <meshStandardMaterial color="#8d6b43" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.016, 0.016, 1.55, 12]} />
        <meshStandardMaterial color="#8d6b43" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.64, 0]} castShadow>
        <coneGeometry args={[0.19, 0.24, 28, 1, true]} />
        <meshStandardMaterial color="#f0dfc2" emissive="#ffb877" emissiveIntensity={0.22} side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
      {/* the halo you can see, and the pool of light the shade throws on the boards */}
      <sprite position={[0, 1.59, 0.01]} scale={[1.28, 1.28, 1]}>
        <spriteMaterial map={glowTexture()} transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0.08]}>
        <planeGeometry args={[2.1, 2.1]} />
        <meshBasicMaterial map={glowTexture()} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} color="#ffd6a4" />
      </mesh>
      <pointLight position={[0, 1.55, 0]} intensity={1.35} distance={4} color="#ffbe7f" />
      {/* the cable nobody hides */}
      <mesh castShadow>
        <tubeGeometry args={[cable, 24, 0.0055, 6, false]} />
        <meshStandardMaterial color="#2c241d" roughness={0.9} />
      </mesh>
    </group>
  )
}

export function Stool({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.24, 0.24, 0.045, 28]} />
        <meshStandardMaterial color="#9a7248" roughness={0.65} />
      </mesh>
      {[0, 1, 2].map((index) => (
        <mesh key={index} position={[Math.cos((index / 3) * Math.PI * 2) * 0.15, 0.2, Math.sin((index / 3) * Math.PI * 2) * 0.15]} castShadow>
          <cylinderGeometry args={[0.018, 0.014, 0.4, 10]} />
          <meshStandardMaterial color="#7b5836" roughness={0.7} />
        </mesh>
      ))}
      <BookStack position={[0, 0.45, 0]} />
    </group>
  )
}

export function RecordCrate({ position }: { position: [number, number, number] }) {
  const sleeves = ['#8b5748', '#5c6b55', '#a98556', '#4f6274', '#b06a4a', '#6d5a76', '#c3a05e']
  return (
    <group position={position}>
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.44, 0.18, 0.34]} />
        <meshStandardMaterial color="#8a6239" roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.181, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.4, 0.3]} />
        <meshStandardMaterial color="#2c2119" roughness={0.95} />
      </mesh>
      {sleeves.map((color, index) => {
        const x = -0.17 + index * 0.055
        return (
          <mesh key={index} position={[x, 0.235, -0.02]} rotation={[0, 0, -0.12 + (index % 3) * 0.02]} castShadow>
            <boxGeometry args={[0.006, 0.3, 0.3]} />
            <meshStandardMaterial color={color} roughness={0.8} />
          </mesh>
        )
      })}
      <mesh position={[0, 0.035, 0.171]}>
        <boxGeometry args={[0.36, 0.03, 0.004]} />
        <meshStandardMaterial color="#f0e6d2" roughness={0.7} />
      </mesh>
    </group>
  )
}

export function Armchair({ position, wing = false }: { position: [number, number, number]; wing?: boolean }) {
  const cloth = wing ? '#6c7184' : '#9a7155'
  const trim = wing ? '#565d70' : '#7d593f'
  return (
    <group position={position} rotation={[0, -0.3, 0]}>
      <mesh position={[0, 0.39, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.62, 0.13, 0.56]} />
        <meshStandardMaterial color={cloth} roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.47, 0.01]} castShadow>
        <boxGeometry args={[0.5, 0.05, 0.44]} />
        <meshStandardMaterial color={wing ? '#838aa0' : '#b18a69'} roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.68, -0.25]} rotation={[-0.14, 0, 0]} castShadow>
        <boxGeometry args={[0.6, 0.56, 0.13]} />
        <meshStandardMaterial color={cloth} roughness={0.94} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 0.3, 0.53, 0]} castShadow>
            <boxGeometry args={[0.09, 0.28, 0.56]} />
            <meshStandardMaterial color={trim} roughness={0.9} />
          </mesh>
          {wing && (
            <mesh position={[side * 0.27, 0.75, -0.19]} rotation={[0, side * 0.2, side * 0.12]} castShadow>
              <boxGeometry args={[0.1, 0.42, 0.16]} />
              <meshStandardMaterial color={trim} roughness={0.9} />
            </mesh>
          )}
        </group>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} position={[sx * 0.24, 0.15, sz * 0.2]} castShadow>
            <cylinderGeometry args={[0.022, 0.018, 0.3, 10]} />
            <meshStandardMaterial color="#6d4c31" roughness={0.7} />
          </mesh>
        )),
      )}
      <mesh position={[0.16, 0.62, 0.13]} rotation={[0.25, 0, -0.3]} castShadow>
        <boxGeometry args={[0.15, 0.02, 0.2]} />
        <meshStandardMaterial color="#c9a86f" roughness={0.8} />
      </mesh>
    </group>
  )
}

export function SideTable({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.47, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.028, 28]} />
        <meshStandardMaterial color="#a37b50" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.235, 0]} castShadow>
        <cylinderGeometry args={[0.026, 0.034, 0.45, 14]} />
        <meshStandardMaterial color="#8a6540" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.17, 0.04, 24]} />
        <meshStandardMaterial color="#8a6540" roughness={0.7} />
      </mesh>
      <mesh position={[-0.05, 0.505, 0]} rotation={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.14, 0.025, 0.1]} />
        <meshStandardMaterial color="#7a5b7b" roughness={0.85} />
      </mesh>
      {/* the cup lives on the little table with the other things you can move */}
    </group>
  )
}

export function Globe({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.18, 0.04, 24]} />
        <meshStandardMaterial color="#6f4f33" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.014, 0.56, 10]} />
        <meshStandardMaterial color="#9b7548" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.66, 0]} castShadow>
        <sphereGeometry args={[0.2, 24, 20]} />
        <meshStandardMaterial color="#6d8b83" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.66, 0]} rotation={[0, 0, 0.3]}>
        <torusGeometry args={[0.207, 0.008, 8, 36]} />
        <meshStandardMaterial color="#c8a364" metalness={0.55} roughness={0.4} />
      </mesh>
      {[[0.06, 0.75, 0.16], [-0.11, 0.59, 0.15], [0.13, 0.6, -0.1]].map((p, index) => (
        <mesh key={index} position={p as [number, number, number]} scale={[1, 0.6, 0.35]}>
          <sphereGeometry args={[0.05, 12, 10]} />
          <meshStandardMaterial color="#9aab7b" roughness={0.85} />
        </mesh>
      ))}
    </group>
  )
}

export function Clock({ position, hour = null }: { position: [number, number, number]; hour?: number | null }) {
  const hourHand = useRef<THREE.Group>(null)
  const minuteHand = useRef<THREE.Group>(null)
  useFrame(() => {
    const now = new Date()
    const h = hour === null ? now.getHours() + now.getMinutes() / 60 : hour
    const m = hour === null ? now.getMinutes() + now.getSeconds() / 60 : (hour % 1) * 60
    if (hourHand.current) hourHand.current.rotation.y = -((h % 12) / 12) * Math.PI * 2
    if (minuteHand.current) minuteHand.current.rotation.y = -(m / 60) * Math.PI * 2
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.2, 0.04, 24]} />
        <meshStandardMaterial color="#705035" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.4, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.03, 0.75, 12]} />
        <meshStandardMaterial color="#705035" roughness={0.65} />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.19, 0.06, 28]} />
        <meshStandardMaterial color="#8b623c" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.882, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.158, 28]} />
        <meshStandardMaterial color="#f5edda" roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => {
        const a = (n / 12) * Math.PI * 2
        return (
          <mesh key={n} position={[Math.sin(a) * 0.135, 0.886, Math.cos(a) * 0.135]}>
            <boxGeometry args={[0.008, 0.004, 0.02]} />
            <meshStandardMaterial color="#4b3928" />
          </mesh>
        )
      })}
      <group ref={hourHand} position={[0, 0.895, 0]}>
        <mesh position={[0, 0, 0.05]}><boxGeometry args={[0.008, 0.004, 0.1]} /><meshStandardMaterial color="#3a2a1d" /></mesh>
      </group>
      <group ref={minuteHand} position={[0, 0.897, 0]}>
        <mesh position={[0, 0, 0.073]}><boxGeometry args={[0.005, 0.004, 0.146]} /><meshStandardMaterial color="#3a2a1d" /></mesh>
      </group>
    </group>
  )
}

export function Pouf({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.13, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.26, 0.26, 28]} />
        <meshStandardMaterial color="#b58a70" roughness={0.96} />
      </mesh>
      <mesh position={[0, 0.267, 0]}>
        <cylinderGeometry args={[0.24, 0.26, 0.012, 28]} />
        <meshStandardMaterial color="#c39b81" roughness={0.96} />
      </mesh>
      {[[0.08, 0.274, 0.06], [-0.09, 0.274, 0.02], [0.02, 0.274, -0.1]].map((p, index) => (
        <mesh key={index} position={p as [number, number, number]}>
          <sphereGeometry args={[0.011, 10, 10]} />
          <meshStandardMaterial color="#8f6a54" roughness={0.8} />
        </mesh>
      ))}
    </group>
  )
}

/** the furniture itself — placed at the origin, the wrapper decides where it stands */
export function SidePiece({ kind }: { kind: SideProp }) {
  const at: [number, number, number] = [0, 0, 0]
  if (kind === 'none') return null
  if (kind === 'plant') return <Sway amount={0.018} rate={0.32}><Plant position={at} scale={3.1} /></Sway>
  if (kind === 'lamp') return <FloorLamp position={at} />
  if (kind === 'stool') return <Stool position={at} />
  if (kind === 'crate') return <RecordCrate position={[0, 0, 0.06]} />
  if (kind === 'stack') return <group scale={2.6}><BookStack position={at} /></group>
  if (kind === 'armchair') return <Armchair position={at} />
  if (kind === 'wingback') return <Armchair position={at} wing />
  if (kind === 'sideTable') return <SideTable position={at} />
  if (kind === 'globe') return <Globe position={at} />
  if (kind === 'clock') return <Clock position={at} />
  return <Pouf position={at} />
}

const SHIFT_LIMIT = { x: 1.1, z: 1.3 }

/** where a dragged piece of furniture lands, clamped to the floor beside the case */
export function propShiftAfterDrag(shift: [number, number], dx: number, dz: number): [number, number] {
  return [
    Math.max(-SHIFT_LIMIT.x, Math.min(SHIFT_LIMIT.x, Math.round((shift[0] + dx) * 50) / 50)),
    Math.max(-SHIFT_LIMIT.z, Math.min(SHIFT_LIMIT.z, Math.round((shift[1] + dz) * 50) / 50)),
  ]
}

/** a piece of furniture you can take hold of and move across the floor */
