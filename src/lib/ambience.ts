/* ------------------------------------------------------------------ */
/*  A small, self-contained soundscape. No files to download: the       */
/*  noise is generated in the browser and shaped into five rooms.       */
/* ------------------------------------------------------------------ */

import { KEYS } from './keys'
import { readRaw } from './storage'

export type Ambience = 'off' | 'rain' | 'fire' | 'vinyl' | 'cafe' | 'forest'

export const AMBIENCE: Record<Ambience, { label: string; note: string }> = {
  off: { label: 'Quiet', note: 'Let the room be silent.' },
  rain: { label: 'Rain', note: 'Soft rain on a window.' },
  fire: { label: 'Fireplace', note: 'A low crackle, somewhere nearby.' },
  vinyl: { label: 'Vinyl', note: 'Warm hiss and the odd pop.' },
  cafe: { label: 'Café', note: 'A murmur with cups and spoons.' },
  forest: { label: 'Forest', note: 'Leaves, wind and a bird now and then.' },
}

export const AMBIENCE_KINDS = Object.keys(AMBIENCE) as Ambience[]

/** the sound chosen on a previous visit, if it was a real choice */
export function readAmbience(): Ambience {
  const value = readRaw(KEYS.ambience)
  return value && Object.prototype.hasOwnProperty.call(AMBIENCE, value) ? value as Ambience : 'off'
}

type Filter = { type: BiquadFilterType; freq: number; q?: number }
type Recipe = {
  colour: 'white' | 'brown'
  filters: Filter[]
  level: number
  drift?: { rate: number; depth: number }
  spark?: { every: number; freq: number; peak: number; decay: number; type: OscillatorType }
}

/** each one is the same machine with a different set of knobs */
const RECIPES: Record<Exclude<Ambience, 'off'>, Recipe> = {
  rain: {
    colour: 'white',
    filters: [{ type: 'lowpass', freq: 1900 }, { type: 'highpass', freq: 380 }],
    level: 0.42,
    drift: { rate: 0.09, depth: 420 },
  },
  fire: {
    colour: 'brown',
    filters: [{ type: 'lowpass', freq: 760 }, { type: 'highpass', freq: 90 }],
    level: 0.55,
    drift: { rate: 0.17, depth: 210 },
    spark: { every: 620, freq: 780, peak: 0.09, decay: 0.055, type: 'triangle' },
  },
  vinyl: {
    colour: 'brown',
    filters: [{ type: 'highpass', freq: 620 }, { type: 'lowpass', freq: 5200 }],
    level: 0.3,
    drift: { rate: 0.05, depth: 160 },
    spark: { every: 1400, freq: 2400, peak: 0.035, decay: 0.018, type: 'square' },
  },
  cafe: {
    colour: 'brown',
    filters: [{ type: 'bandpass', freq: 480, q: 0.7 }],
    level: 0.5,
    drift: { rate: 0.22, depth: 180 },
    spark: { every: 1800, freq: 1650, peak: 0.05, decay: 0.13, type: 'sine' },
  },
  forest: {
    colour: 'white',
    filters: [{ type: 'highpass', freq: 1500 }, { type: 'lowpass', freq: 6400 }],
    level: 0.3,
    drift: { rate: 0.13, depth: 900 },
    spark: { every: 2600, freq: 2900, peak: 0.045, decay: 0.1, type: 'sine' },
  },
}

type Graph = { stop: () => void }
type ContextCtor = new () => AudioContext

export type AmbienceEngine = {
  /** start a soundscape; an unsupported browser simply answers false */
  play: (kind: Ambience) => Promise<boolean>
  stop: () => void
  setVolume: (value: number) => void
  dispose: () => void
  isSupported: () => boolean
  current: () => Ambience
}

/** three seconds of noise, looped — brown noise is just white with a memory */
function noiseBuffer(ctx: AudioContext, colour: Recipe['colour']): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 3)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1
    if (colour === 'brown') {
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.4
    } else {
      data[i] = white * 0.5
    }
  }
  return buffer
}

function buildGraph(ctx: AudioContext, kind: Exclude<Ambience, 'off'>, master: GainNode): Graph {
  const recipe = RECIPES[kind]
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer(ctx, recipe.colour)
  source.loop = true

  let tail: AudioNode = source
  const filters = recipe.filters.map((filter) => {
    const node = ctx.createBiquadFilter()
    node.type = filter.type
    node.frequency.value = filter.freq
    if (filter.q !== undefined) node.Q.value = filter.q
    tail.connect(node)
    tail = node
    return node
  })

  const level = ctx.createGain()
  level.gain.value = recipe.level
  tail.connect(level)
  level.connect(master)

  let drift: OscillatorNode | undefined
  if (recipe.drift) {
    drift = ctx.createOscillator()
    drift.frequency.value = recipe.drift.rate
    const depth = ctx.createGain()
    depth.gain.value = recipe.drift.depth
    drift.connect(depth)
    depth.connect(filters[0].frequency)
    drift.start()
  }

  source.start()

  let timer: ReturnType<typeof setInterval> | undefined
  if (recipe.spark) {
    const spark = recipe.spark
    timer = setInterval(() => {
      if (ctx.state !== 'running') return
      const now = ctx.currentTime
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = spark.type
      osc.frequency.setValueAtTime(spark.freq * (0.8 + Math.random() * 0.4), now)
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(spark.peak, now + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + spark.decay)
      osc.connect(gain)
      gain.connect(master)
      osc.start(now)
      osc.stop(now + spark.decay + 0.02)
    }, spark.every)
  }

  return {
    stop() {
      if (timer) clearInterval(timer)
      try {
        source.stop()
      } catch {
        /* a source that never started has nothing to stop */
      }
      drift?.stop()
      source.disconnect()
      level.disconnect()
      filters.forEach((filter) => filter.disconnect())
    },
  }
}

/** one engine for the whole visit — the sound keeps playing as pages change */
export function createAmbience(ctor?: ContextCtor): AmbienceEngine {
  const Ctx: ContextCtor | undefined =
    ctor ?? (globalThis.AudioContext as ContextCtor | undefined) ?? ((globalThis as { webkitAudioContext?: ContextCtor }).webkitAudioContext)

  let ctx: AudioContext | undefined
  let master: GainNode | undefined
  let graph: Graph | undefined
  let kind: Ambience = 'off'
  let volume = 0.6

  const silence = () => {
    graph?.stop()
    graph = undefined
    kind = 'off'
  }

  const setVolume = (value: number) => {
    volume = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0))
    if (master) {
      if (typeof master.gain.setTargetAtTime === 'function') master.gain.setTargetAtTime(volume, ctx?.currentTime ?? 0, 0.04)
      else master.gain.value = volume
    }
  }

  return {
    async play(next) {
      if (next === 'off') {
        silence()
        return false
      }
      if (!Ctx) return false
      if (!ctx) {
        ctx = new Ctx()
        master = ctx.createGain()
        master.gain.value = volume
        master.connect(ctx.destination)
      }
      if (ctx.state === 'suspended') await ctx.resume()
      silence()
      if (!ctx || !master) return false
      graph = buildGraph(ctx, next, master)
      kind = next
      return true
    },
    stop: silence,
    setVolume,
    dispose() {
      silence()
      if (ctx) {
        void ctx.close()
        ctx = undefined
        master = undefined
      }
    },
    isSupported: () => Boolean(Ctx),
    current: () => kind,
  }
}
