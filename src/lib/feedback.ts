/* ------------------------------------------------------------------ */
/*  Small sounds for small actions. No files to load: a page turn, a    */
/*  purr and a chair creak are all shaped from a few WebAudio nodes.     */
/* ------------------------------------------------------------------ */

export type Cue = 'page' | 'purr' | 'chair' | 'bell'

type NodeLike = {
  connect: (node: NodeLike) => NodeLike
  frequency: { value: number; setValueAtTime: (v: number, t: number) => void; exponentialRampToValueAtTime: (v: number, t: number) => void }
  gain: { setValueAtTime: (v: number, t: number) => void; exponentialRampToValueAtTime: (v: number, t: number) => void }
  start: (t: number) => void
  stop: (t: number) => void
  buffer?: unknown
  type?: string
}

type ContextLike = {
  currentTime: number
  sampleRate: number
  state?: string
  destination: NodeLike
  resume?: () => Promise<void>
  createGain: () => NodeLike
  createOscillator: () => NodeLike
  createBiquadFilter: () => NodeLike
  createBufferSource: () => NodeLike
  createBuffer: (channels: number, length: number, rate: number) => { getChannelData: (channel: number) => Float32Array }
}

let cached: ContextLike | null = null

/** forget the cached context — useful when the audio device changes (and in tests) */
/** test-only: exposed so tests can reset caches and state */
export function resetAudio(): void {
  cached = null
}

/** the browser may not have WebAudio, or the visitor may have muted the room */
export function audioContext(): ContextLike | null {
  if (typeof window === 'undefined') return null
  const scope = window as unknown as { webkitAudioContext?: new () => ContextLike; AudioContext?: new () => ContextLike }
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext
  if (!Ctor) return null
  try {
    cached ??= new Ctor()
    if (cached.state === 'suspended') void cached.resume?.()
    return cached
  } catch {
    return null
  }
}

/** play one cue; returns false when sound is off or the browser cannot play it */
export function playCue(cue: Cue, enabled = true): boolean {
  if (!enabled) return false
  const ctx = audioContext()
  if (!ctx) return false
  const now = ctx.currentTime
  const gain = ctx.createGain()
  gain.connect(ctx.destination)

  if (cue === 'page') {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12))
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 1800
    gain.gain.setValueAtTime(0.09, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12)
    source.connect(filter).connect(gain)
    source.start(now)
    source.stop(now + 0.13)
    return true
  }

  if (cue === 'bell') {
    /* two overtones, struck together, so it reads as a small brass bell */
    ;[880, 1320].forEach((frequency, index) => {
      const osc = ctx.createOscillator()
      const chime = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(frequency, now)
      chime.gain.setValueAtTime(0.0001, now)
      chime.gain.exponentialRampToValueAtTime(index ? 0.022 : 0.05, now + 0.012)
      chime.gain.exponentialRampToValueAtTime(0.0001, now + (index ? 0.9 : 1.5))
      osc.connect(chime).connect(gain)
      osc.start(now)
      osc.stop(now + 1.6)
    })
    gain.gain.setValueAtTime(1, now)
    return true
  }

  const oscillator = ctx.createOscillator()
  oscillator.type = cue === 'purr' ? 'sine' : 'triangle'
  const start = cue === 'purr' ? 72 : 130
  const end = cue === 'purr' ? 58 : 58
  oscillator.frequency.setValueAtTime(start, now)
  oscillator.frequency.exponentialRampToValueAtTime(end, now + 0.2)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(cue === 'purr' ? 0.06 : 0.045, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
  oscillator.connect(gain)
  oscillator.start(now)
  oscillator.stop(now + 0.24)
  return true
}
