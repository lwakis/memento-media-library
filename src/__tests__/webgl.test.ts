import { afterEach, describe, expect, it, vi } from 'vitest'
import { hasWebGL } from '../lib/webgl'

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
})
