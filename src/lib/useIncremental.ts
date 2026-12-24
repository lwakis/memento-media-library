import { useEffect, useRef, useState } from 'react'

/**
 * Renders a long list a screenful at a time.
 * A hundred and sixty cards with cover art all mounted at once makes the first
 * paint and every hover noticeably heavier, so the rest arrive as you scroll.
 */
export function useIncremental(total: number, resetKey: string, step = 36) {
  const [shown, setShown] = useState(step)
  const sentinel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setShown(step)
  }, [resetKey, total, step])

  useEffect(() => {
    const node = sentinel.current
    if (!node || shown >= total) return
    if (typeof IntersectionObserver === 'undefined') {
      setShown(total)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShown((value) => Math.min(total, value + step))
      },
      { rootMargin: '400px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [shown, total, step])

  return { shown: Math.min(shown, total), sentinel }
}
