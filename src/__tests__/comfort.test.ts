import { afterEach, describe, expect, it, vi } from 'vitest'
import { calmFor, isWeakDevice, prefersReducedMotion } from '../lib/comfort'

describe('comfort', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is calm when asked, when the system asks, or when the machine is small', () => {
    expect(calmFor(false, { reducedMotion: false, weak: false })).toBe(false)
    expect(calmFor(true, { reducedMotion: false, weak: false })).toBe(true)
    expect(calmFor(false, { reducedMotion: true, weak: false })).toBe(true)
    expect(calmFor(false, { reducedMotion: false, weak: true })).toBe(true)
  })

  it('reads the reduced motion preference from the browser', () => {
    expect(prefersReducedMotion()).toBe(false)
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(prefersReducedMotion()).toBe(true)
  })

  it('is not calm when the browser has no matchMedia, or it throws', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(prefersReducedMotion()).toBe(false)
    vi.stubGlobal('matchMedia', () => { throw new Error('no media query here') })
    expect(prefersReducedMotion()).toBe(false)
  })

  it('treats a missing navigator as an ordinary machine, and falls back to the browser', () => {
    vi.stubGlobal('navigator', undefined)
    expect(isWeakDevice()).toBe(false)
    expect(calmFor(false)).toBe(false)
  })

  it('calls a machine with few cores or little memory weak', () => {
    vi.stubGlobal('navigator', { hardwareConcurrency: 2, deviceMemory: 8 })
    expect(isWeakDevice()).toBe(true)
    vi.stubGlobal('navigator', { hardwareConcurrency: 8, deviceMemory: 2 })
    expect(isWeakDevice()).toBe(true)
    vi.stubGlobal('navigator', { hardwareConcurrency: 8, deviceMemory: 8 })
    expect(isWeakDevice()).toBe(false)
    vi.stubGlobal('navigator', {})
    expect(isWeakDevice()).toBe(false)
  })
})
