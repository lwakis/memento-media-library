/**
 * Motion and glow shared by the room and its smaller objects: the calm switch,
 * the slow sway of plants and lamps, and the warm halo that marks one book.
 */
import { createContext, useContext, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { canvasTexture } from './textures'

export const CalmContext = createContext(false)
export const useCalm = () => useContext(CalmContext)

export function Sway({
  children,
  amount = 0.025,
  rate = 0.45,
  phase = 0,
  position,
}: {
  children: ReactNode
  amount?: number
  rate?: number
  phase?: number
  position?: [number, number, number]
}) {
  const ref = useRef<THREE.Group>(null)
  const calm = useCalm()
  useFrame((state) => {
    if (!ref.current) return
    if (calm) {
      ref.current.rotation.z = 0
      ref.current.rotation.x = 0
      return
    }
    const t = state.clock.elapsedTime * rate + phase
    ref.current.rotation.z = Math.sin(t) * amount
    ref.current.rotation.x = Math.cos(t * 0.7) * amount * 0.35
  })
  return <group ref={ref} position={position}>{children}</group>
}

/** a soft warm halo, used to mark the one book the room is pointing at */
let GLOW_TEXTURE: THREE.Texture | null = null
export function glowTexture() {
  if (GLOW_TEXTURE) return GLOW_TEXTURE
  GLOW_TEXTURE = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,214,150,.95)')
    g.addColorStop(0.4, 'rgba(255,186,110,.5)')
    g.addColorStop(1, 'rgba(255,170,90,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
  return GLOW_TEXTURE
}
