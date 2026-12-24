import { useCallback, useRef, useState } from 'react'

/**
 * A small bounded history. A preset or a reset used to be a one-way door, so the
 * room keeps the last few looks and can step back through them.
 *
 * `set(next, false)` is for continuous gestures — dragging a chair should not
 * push sixty entries into the stack.
 */
export function useUndoable<T>(initial: T | (() => T), limit = 24) {
  const [value, setValue] = useState<T>(initial)
  const current = useRef(value)
  const past = useRef<T[]>([])
  const [depth, setDepth] = useState(0)

  const set = useCallback((next: T, record = true) => {
    if (record) {
      past.current = [...past.current.slice(-(limit - 1)), current.current]
      setDepth(past.current.length)
    }
    current.current = next
    setValue(next)
  }, [limit])

  const undo = useCallback(() => {
    const previous = past.current.pop()
    if (previous === undefined) return null
    current.current = previous
    setValue(previous)
    setDepth(past.current.length)
    return previous
  }, [])

  const canUndo = depth > 0

  return { value, set, undo, canUndo }
}
