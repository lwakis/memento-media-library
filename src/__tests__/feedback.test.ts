import { afterEach, describe, expect, it, vi } from 'vitest'
import { audioContext, playCue, resetAudio } from '../lib/feedback'

type Param = {
  value: number
  setValueAtTime: ReturnType<typeof vi.fn>
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>
}
type Node = {
  connect: ReturnType<typeof vi.fn>
  frequency: Param
  gain: Param
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
  buffer?: unknown
  type?: string
}

const fake = () => {
  const param = (): Param => ({ value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() })
  const node = (): Node => ({
    connect: vi.fn(function (this: Node) { return this }),
    frequency: param(),
    gain: param(),
    start: vi.fn(),
    stop: vi.fn(),
  })
  const context = {
    currentTime: 3,
    sampleRate: 100,
    state: 'suspended',
    destination: node(),
    resume: vi.fn(async () => {}),
    createGain: vi.fn(node),
    createOscillator: vi.fn(node),
    createBiquadFilter: vi.fn(node),
    createBufferSource: vi.fn(node),
    createBuffer: vi.fn((_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) })),
  }
  /* vitest 5 only lets a mock be constructed with `new` when its body is a function or class */
  vi.stubGlobal('AudioContext', vi.fn(function MockAudioContext() { return context }))
  return context
}

describe('small sounds', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    resetAudio()
  })

  it('is silent when asked or when the browser has no audio', () => {
    expect(playCue('page', false)).toBe(false)
    vi.stubGlobal('AudioContext', undefined)
    expect(playCue('page')).toBe(false)
    expect(audioContext()).toBeNull()
  })

  it('makes a short noise burst for a page turn', () => {
    const ctx = fake()
    expect(playCue('page')).toBe(true)
    expect(ctx.createBuffer).toHaveBeenCalledOnce()
    expect(ctx.createBiquadFilter).toHaveBeenCalledOnce()
    expect(ctx.resume).toHaveBeenCalledOnce()
    expect(playCue('page')).toBe(true)
    expect(ctx.createGain).toHaveBeenCalledTimes(2)
  })

  it('makes a low tone for a purr and a chair', () => {
    const ctx = fake()
    expect(playCue('purr')).toBe(true)
    const osc = ctx.createOscillator.mock.results[0].value as Node
    expect(osc.type).toBe('sine')
    expect(osc.start).toHaveBeenCalledWith(3)
    expect(playCue('chair')).toBe(true)
    const chair = ctx.createOscillator.mock.results[1].value as Node
    expect(chair.type).toBe('triangle')
    expect(chair.stop).toHaveBeenCalledWith(3.24)
  })

  it('makes a two-tone bell when a focus session ends', () => {
    const ctx = fake()
    expect(playCue('bell')).toBe(true)
    expect(ctx.createOscillator).toHaveBeenCalledTimes(2)
    const bell = ctx.createOscillator.mock.results[0].value as Node
    expect(bell.type).toBe('sine')
    expect(bell.stop).toHaveBeenCalledWith(4.6)
  })

  it('survives a browser that refuses to build an audio context', () => {
    vi.stubGlobal('AudioContext', vi.fn(function BlockedAudioContext() { throw new Error('blocked') }))
    expect(playCue('chair')).toBe(false)
  })
})
