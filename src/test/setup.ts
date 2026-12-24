import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup, configure } from '@testing-library/react'
import { MockIntersectionObserver } from './intersection'
import { installDictionary } from '../lib/i18n'
import { RU_DICT } from '../lib/i18n.ru'
import { resetStorageState } from '../lib/storage'
import { setWriteDelay } from '../lib/debouncedWrite'

/* lazy chunks can take a moment under a full parallel run */
configure({ asyncUtilTimeout: 5000 })

/* the production app loads this chunk on demand; tests keep the full dictionary ready */
installDictionary(RU_DICT)
/* a unit test asserts the stored value right after the action: no waiting for the timer */
setWriteDelay(0)

/* jsdom has no layout engine, so these browser APIs need a stand-in */
globalThis.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }),
})

Element.prototype.scrollIntoView = vi.fn()

/* the 3D room paints its textures into a 2D canvas; jsdom has no such context */
const gradient = () => ({ addColorStop: () => {} })
const fakeContext = () =>
  new Proxy({} as Record<string | symbol, unknown>, {
    get(target, prop) {
      if (prop in target) return target[prop]
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createPattern') return gradient
      if (prop === 'measureText') return () => ({ width: 10 })
      if (prop === 'getImageData') return (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })
      return () => {}
    },
    set(target, prop, value) {
      target[prop] = value
      return true
    },
  })
HTMLCanvasElement.prototype.getContext = function getContext(type: string) {
  return type === '2d' ? (fakeContext() as unknown as CanvasRenderingContext2D) : null
} as typeof HTMLCanvasElement.prototype.getContext

/* jsdom reports every element as zero-sized; the focus trap filters on that */
Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 1 })
Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get: () => 1 })
window.scrollTo = vi.fn()

afterEach(() => {
  cleanup()
  localStorage.clear()
  resetStorageState()
  MockIntersectionObserver.reset()
  vi.restoreAllMocks()
  document.documentElement.removeAttribute('data-theme')
  /* the route lives in the hash, so one test's screen must not leak into the next */
  window.history.replaceState(null, '', '/')
})
