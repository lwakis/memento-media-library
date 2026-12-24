/**
 * Respect the system's “reduce motion” switch.
 *
 * The room is a moving place — the camera flies to a shelf, the fov breathes, the
 * grain drifts. Someone who asked the operating system for less motion should get
 * the room standing still: the camera jumps instead of flying, and the post chain
 * drops its grain and depth of field.
 */
import { useEffect, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(QUERY).matches
  } catch {
    return false
  }
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    let query: MediaQueryList
    try {
      query = window.matchMedia(QUERY)
    } catch {
      return
    }
    const onChange = () => setReduced(query.matches)
    onChange()
    if (query.addEventListener) query.addEventListener('change', onChange)
    else if (query.addListener) query.addListener(onChange)
    return () => {
      if (query.removeEventListener) query.removeEventListener('change', onChange)
      else if (query.removeListener) query.removeListener(onChange)
    }
  }, [])
  return reduced
}
