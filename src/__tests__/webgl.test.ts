import { afterEach, describe, expect, it, vi } from 'vitest'
import { hasWebGL, isSoftwareRenderer } from '../lib/webgl'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the WebGL check', () => {
  it('says no in a browser without WebGL', () => {
    expect(hasWebGL()).toBe(false)
  })

  it('says yes when a context comes back', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never)
    expect(hasWebGL()).toBe(true)
  })

  it('says no when the browser throws instead of answering', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(hasWebGL()).toBe(false)
  })

  it('recognises a software renderer', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
      getParameter: () => 'SwiftShader',
    } as never)
    expect(isSoftwareRenderer()).toBe(true)
  })
})
