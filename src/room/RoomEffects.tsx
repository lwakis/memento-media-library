import { Bloom, DepthOfField, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'

export function RoomEffects({ calm, compact, still }: { calm: boolean; compact: boolean; still: boolean }) {
  if (calm || still) {
    return (
      <EffectComposer multisampling={0}>
        <Vignette offset={0.3} darkness={0.36} />
      </EffectComposer>
    )
  }
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={0.22} luminanceThreshold={0.95} luminanceSmoothing={0.12} radius={0.36} />
      {compact ? <></> : <DepthOfField focusDistance={0.02} focalLength={0.026} bokehScale={0.9} />}
      <Vignette offset={0.3} darkness={0.42} />
      <Noise premultiply blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.028} />
    </EffectComposer>
  )
}
