import { lowPowerDevice } from './device'

/* ------------------------------------------------------------------ */
/*  Comfort — how much the room is allowed to move.                    */
/*  A room that breathes is lovely on a fast laptop and unbearable on  */
/*  a slow one, and some people would rather nothing moved at all.     */
/* ------------------------------------------------------------------ */

/** the visitor asked the system for less movement */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/**
 * A machine that will struggle with soft shadows, depth of field and a
 * thousand drifting specks. Deliberately conservative: only the clearly
 * small devices are called weak, everything else gets the full room.
 */
export function isWeakDevice(): boolean {
  return lowPowerDevice()
}

/**
 * Calm is on when the visitor asked for it, when the system asks for less
 * motion, or when the machine is small enough that the effects would cost
 * more than they give.
 */
export function calmFor(
  choice: boolean,
  env: { reducedMotion?: boolean; weak?: boolean } = {},
): boolean {
  const reduced = env.reducedMotion ?? prefersReducedMotion()
  const weak = env.weak ?? isWeakDevice()
  return choice || reduced || weak
}
