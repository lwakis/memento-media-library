import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/**
 * A window over a long grid.
 *
 * `useIncremental` decides how many objects are unlocked; this hook decides which
 * of those are actually in the DOM. Only the rows near the viewport are mounted —
 * a library of five thousand still paints about two screens' worth of cards — and
 * spacers hold the scrollbar where the missing rows would have been.
 */
type Range = { start: number; end: number; top: number; bottom: number }
type Metrics = { columns: number; row: number }

const MIN_ROW = 200

export function useCardWindow(total: number, resetKey: string, overscanRows = 2) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [range, setRange] = useState<Range>({ start: 0, end: Math.min(total, 60), top: 0, bottom: 0 })
  const metricsRef = useRef<Metrics | null>(null)
  const frameRef = useRef<number | null>(null)

  const measure = useCallback(() => {
    const grid = gridRef.current
    if (!grid || total === 0) return
    let metrics = metricsRef.current
    if (!metrics) {
      const style = getComputedStyle(grid)
      const template = style.gridTemplateColumns || ''
      const repeat = template.match(/repeat\(\s*(\d+)\s*,/)
      const columns = repeat ? Math.max(1, Number(repeat[1])) : Math.max(1, template.split(/\s+/).filter(Boolean).length || 5)
      const gap = Number.parseFloat(style.rowGap) || 0
      const card = grid.querySelector<HTMLElement>('.media-card')
      const row = Math.max(MIN_ROW, (card?.offsetHeight || 0) + gap)
      metrics = { columns, row }
      metricsRef.current = metrics
    }
    const { columns, row } = metrics
    const top = grid.getBoundingClientRect().top
    const viewport = typeof globalThis.window === 'undefined' ? 900 : globalThis.window.innerHeight
    const past = Math.max(0, -top)
    const firstRow = Math.max(0, Math.floor(past / row) - overscanRows)
    const lastRow = Math.ceil((past + viewport) / row) + overscanRows
    const rows = Math.ceil(total / columns)
    const start = Math.min(total, firstRow * columns)
    /* never mount fewer than the incremental loader's first screenful */
    const end = Math.min(total, Math.max((lastRow + 1) * columns, 36))
    const next = {
      start,
      end,
      top: firstRow * row,
      bottom: Math.max(0, (rows - Math.ceil(end / columns)) * row),
    }
    setRange((prev) =>
      prev.start === next.start && prev.end === next.end && prev.top === next.top && prev.bottom === next.bottom ? prev : next,
    )
  }, [total, overscanRows])

  const schedule = useCallback(() => {
    if (frameRef.current !== null) return
    frameRef.current = globalThis.requestAnimationFrame(() => {
      frameRef.current = null
      measure()
    })
  }, [measure])

  useLayoutEffect(() => {
    metricsRef.current = null
    measure()
  }, [measure, resetKey])

  useEffect(() => {
    const onResize = () => {
      metricsRef.current = null
      schedule()
    }
    globalThis.window?.addEventListener('scroll', schedule, { passive: true })
    globalThis.window?.addEventListener('resize', onResize)
    return () => {
      globalThis.window?.removeEventListener('scroll', schedule)
      globalThis.window?.removeEventListener('resize', onResize)
      if (frameRef.current !== null) {
        globalThis.cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
    }
  }, [schedule])

  return { ...range, gridRef }
}
