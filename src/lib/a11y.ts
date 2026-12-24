/** Accessibility switches travel with the archive, not with the device. */
import { KEYS } from './keys'
import { readJson, writeJson } from './storage'

export const A11Y_KEY = KEYS.a11y
export type A11y = { contrast: boolean; readable: boolean }

export function readA11y(): A11y {
  const raw = readJson<Partial<A11y>>(A11Y_KEY, {})
  return { contrast: raw?.contrast === true, readable: raw?.readable === true }
}

export function saveA11y(value: A11y): boolean {
  return writeJson(A11Y_KEY, value)
}

export function applyA11y(value: A11y): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.contrast = value.contrast ? 'high' : 'normal'
  document.documentElement.dataset.readable = value.readable ? 'on' : 'off'
}
