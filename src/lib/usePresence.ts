import { useEffect, useRef, useState } from 'react'

/** how long a leaving element stays on screen for its fade-out, in ms */
export const EXIT_MS = 180

/**
 * Keeps a value on screen for one short beat after it goes away, so a dialog
 * can fade out instead of vanishing between two frames.
 *
 * `shown` is the value while it is open, then the last value for `ms`, with
 * `leaving` true so the caller can add the exit class. Pass `open ? value : null`.
 */
export function usePresence<T>(value: T | null | undefined, ms = EXIT_MS): { shown: T | null; leaving: boolean } {
  const [held, setHeld] = useState<T | null>(value ?? null)
  const [leaving, setLeaving] = useState(false)
  const last = useRef<T | null>(value ?? null)

  useEffect(() => {
    if (value) {
      last.current = value
      setHeld(value)
      setLeaving(false)
      return
    }
    if (last.current === null) return
    setLeaving(true)
    const timer = setTimeout(() => {
      last.current = null
      setHeld(null)
      setLeaving(false)
    }, ms)
    return () => clearTimeout(timer)
  }, [value, ms])

  /* while open the live value wins, so the first paint has it without an extra render */
  if (value) return { shown: value, leaving: false }
  return { shown: held, leaving }
}
