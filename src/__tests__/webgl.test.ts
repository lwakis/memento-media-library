import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let webgl: typeof import('../lib/webgl')

beforeEach(async () => {
  vi.resetModules()
  webgl = await import('../lib/webgl')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the WebGL check', () => {
  it('says no in a browser without WebGL', () => {
    expect(webgl.hasWebGL()).toBe(false)
  })

  it('says yes when a context comes back', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never)
    expect(webgl.hasWebGL()).toBe(true)
  })

  it('says no when the browser throws instead of answering', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(webgl.hasWebGL()).toBe(false)
  })

  it('says no when there is no document at all', () => {
    vi.stubGlobal('document', undefined)
    expect(webgl.hasWebGL()).toBe(false)
    expect(webgl.isSoftwareRenderer()).toBe(false)
  })

  it('recognises a software renderer', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
      getParameter: () => 'SwiftShader',
    } as never)
    expect(webgl.isSoftwareRenderer()).toBe(true)
  })

  it('reads the plain renderer name when the debug extension is missing', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: () => null,
      getParameter: () => 'llvmpipe',
    } as never)
    expect(webgl.isSoftwareRenderer()).toBe(true)
  })

  it('treats an empty renderer name as software', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: () => null,
      getParameter: () => '',
    } as never)
    expect(webgl.isSoftwareRenderer()).toBe(true)
  })

  it('does not call a hardware renderer software', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }),
      getParameter: () => 'NVIDIA GeForce RTX',
    } as never)
    expect(webgl.isSoftwareRenderer()).toBe(false)
  })

  it('says no when there is no context to inspect', () => {
    expect(webgl.isSoftwareRenderer()).toBe(false)
  })

  it('caches the software answer after the first look', () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      getExtension: () => null,
      getParameter: () => 'SwiftShader',
    } as never)
    expect(webgl.isSoftwareRenderer()).toBe(true)
    expect(webgl.isSoftwareRenderer()).toBe(true)
    expect(getContext).toHaveBeenCalledTimes(1)
  })

  it('falls back quietly when the renderer query throws', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(webgl.isSoftwareRenderer()).toBe(false)
  })
})
