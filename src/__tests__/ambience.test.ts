import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AMBIENCE, AMBIENCE_KINDS, createAmbience } from '../lib/ambience'

class Param {
  value = 0
  setTargetAtTime = vi.fn((value: number) => {
    this.value = value
  })
  setValueAtTime = vi.fn()
  exponentialRampToValueAtTime = vi.fn()
}

class Node {
  connect = vi.fn()
  disconnect = vi.fn()
}

class Source extends Node {
  buffer: unknown = null
  loop = false
  start = vi.fn()
  stop = vi.fn()
}

class Filter extends Node {
  type = ''
  frequency = new Param()
  Q = new Param()
}

class Gain extends Node {
  gain = new Param()
}

class Osc extends Node {
  type = ''
  frequency = new Param()
  start = vi.fn()
  stop = vi.fn()
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  sampleRate = 8000
  currentTime = 0
  state = 'suspended'
  destination = new Node()
  buffers: ReturnType<typeof vi.fn>[] = []
  sources: Source[] = []
  gains: Gain[] = []
  filters: Filter[] = []
  oscillators: Osc[] = []
  createBuffer = vi.fn((_channels: number, length: number, _rate: number) => ({
    getChannelData: () => new Float32Array(length),
  }))
  createBufferSource = vi.fn(() => {
    const node = new Source()
    this.sources.push(node)
    return node
  })
  createGain = vi.fn(() => {
    const node = new Gain()
    this.gains.push(node)
    return node
  })
  createBiquadFilter = vi.fn(() => {
    const node = new Filter()
    this.filters.push(node)
    return node
  })
  createOscillator = vi.fn(() => {
    const node = new Osc()
    this.oscillators.push(node)
    return node
  })
  resume = vi.fn(async () => {
    this.state = 'running'
  })
  close = vi.fn(async () => {})
  constructor() {
    FakeAudioContext.instances.push(this)
  }
}

const Ctor = FakeAudioContext as unknown as new () => AudioContext

describe('the ambience catalogue', () => {
  it('names five soundscapes and a quiet option', () => {
    expect(AMBIENCE_KINDS).toEqual(['off', 'rain', 'fire', 'vinyl', 'cafe', 'forest'])
    for (const kind of AMBIENCE_KINDS) {
      expect(AMBIENCE[kind].label).toBeTruthy()
      expect(AMBIENCE[kind].note).toBeTruthy()
    }
  })
})

describe('the ambience engine', () => {
  beforeEach(() => {
    FakeAudioContext.instances = []
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reports an unsupported browser and stays quiet', async () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)
    const engine = createAmbience()
    expect(engine.isSupported()).toBe(false)
    expect(await engine.play('rain')).toBe(false)
    expect(engine.current()).toBe('off')
  })

  it('uses the older webkit context when that is all there is', () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', Ctor)
    expect(createAmbience().isSupported()).toBe(true)
  })

  it('builds a filtered, drifting noise bed for rain', async () => {
    const engine = createAmbience(Ctor)
    expect(await engine.play('rain')).toBe(true)
    const ctx = FakeAudioContext.instances[0]
    expect(ctx.resume).toHaveBeenCalled()
    expect(ctx.createBufferSource).toHaveBeenCalledOnce()
    expect(ctx.filters).toHaveLength(2)
    expect(ctx.filters[0].type).toBe('lowpass')
    expect(ctx.filters[1].type).toBe('highpass')
    expect(ctx.sources[0].loop).toBe(true)
    expect(ctx.sources[0].start).toHaveBeenCalled()
    expect(ctx.oscillators[0].start).toHaveBeenCalled()
    expect(ctx.oscillators[0].connect).toHaveBeenCalled()
    expect(engine.current()).toBe('rain')
  })

  it('uses brown noise and a crackle for the fire', async () => {
    const engine = createAmbience(Ctor)
    await engine.play('fire')
    const ctx = FakeAudioContext.instances[0]
    const data = ctx.createBuffer.mock.calls[0]
    expect(data[1]).toBe(24000)
    await vi.advanceTimersByTimeAsync(700)
    expect(ctx.oscillators.length).toBeGreaterThan(1)
    expect(ctx.oscillators[1].type).toBe('triangle')
  })

  it('holds the crackle back while the tab is suspended', async () => {
    const engine = createAmbience(Ctor)
    await engine.play('vinyl')
    const ctx = FakeAudioContext.instances[0]
    ctx.state = 'suspended'
    await vi.advanceTimersByTimeAsync(1500)
    expect(ctx.oscillators).toHaveLength(1)
  })

  it('keeps only one soundscape at a time', async () => {
    const engine = createAmbience(Ctor)
    await engine.play('rain')
    const first = FakeAudioContext.instances[0].sources[0]
    await engine.play('cafe')
    expect(first.stop).toHaveBeenCalled()
    expect(FakeAudioContext.instances).toHaveLength(1)
    expect(engine.current()).toBe('cafe')
  })

  it('changes the master volume, including an older gain without setTargetAtTime', async () => {
    const engine = createAmbience(Ctor)
    await engine.play('forest')
    const master = FakeAudioContext.instances[0].gains[0]
    engine.setVolume(0.35)
    expect(master.gain.value).toBe(0.35)
    engine.setVolume(2)
    expect(master.gain.value).toBe(1)
    engine.setVolume(-2)
    expect(master.gain.value).toBe(0)

    // older implementations only expose a plain value
    Object.defineProperty(master.gain, 'setTargetAtTime', { value: undefined })
    engine.setVolume(0.5)
    expect(master.gain.value).toBe(0.5)
  })

  it('stops and closes on dispose, even if a source refuses to stop', async () => {
    const engine = createAmbience(Ctor)
    await engine.play('rain')
    const ctx = FakeAudioContext.instances[0]
    ctx.sources[0].stop.mockImplementation(() => {
      throw new Error('already stopped')
    })
    engine.stop()
    expect(engine.current()).toBe('off')
    engine.dispose()
    expect(ctx.close).toHaveBeenCalled()
    expect(await engine.play('rain')).toBe(true)
  })

  it('goes quiet when asked for no sound', async () => {
    const engine = createAmbience(Ctor)
    await engine.play('rain')
    expect(await engine.play('off')).toBe(false)
    expect(engine.current()).toBe('off')
    expect(FakeAudioContext.instances[0].sources[0].stop).toHaveBeenCalled()
    engine.dispose()
  })
})
