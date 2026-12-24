/**
 * Coalesce bursts of saves into one write, and never lose the last edit.
 *
 * Typing a note changes the archive on every keystroke; serialising five thousand
 * objects for each of them is wasteful. The writer waits for a short quiet period,
 * but a hidden tab or a closing page flushes it immediately — the draft is never
 * left only in memory.
 *
 * Tests set the delay to zero so an assertion right after an action sees the
 * stored value, just as it did before debouncing existed.
 */
let delayMs = 250
const writers = new Set<() => void>()

export function setWriteDelay(ms: number): void {
  delayMs = Math.max(0, ms)
}

export type DebouncedWriter = {
  /** queue a write; repeated calls before the timer fires collapse into one */
  schedule: () => void
  /** write now, whether or not the timer was pending */
  flush: () => void
  /** flush and stop listening for page lifecycle events */
  dispose: () => void
}

export function createDebouncedWriter(write: () => void): DebouncedWriter {
  let timer: ReturnType<typeof setTimeout> | null = null
  const flush = () => {
    if (timer === null) return
    clearTimeout(timer)
    timer = null
    write()
  }
  const schedule = () => {
    if (delayMs === 0) { write(); return }
    if (timer !== null) clearTimeout(timer)
    timer = setTimeout(() => { timer = null; write() }, delayMs)
  }
  const dispose = () => {
    flush()
    writers.delete(flush)
  }
  writers.add(flush)
  return { schedule, flush, dispose }
}

/** one flush for every live writer, called when the page is put away */
export function flushAllWriters(): void {
  for (const flush of Array.from(writers)) flush()
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushAllWriters)
  window.addEventListener('beforeunload', flushAllWriters)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushAllWriters()
  })
}
