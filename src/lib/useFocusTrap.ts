import { useEffect, type RefObject } from 'react'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * Keeps Tab inside an open dialog and gives focus back to whatever opened it.
 * Without this, tabbing from the last field lands on the page behind the overlay.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active: boolean, initial?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active) return
    const node = ref.current
    if (!node) return
    const opener = document.activeElement as HTMLElement | null

    const visible = () =>
      [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.tabIndex !== -1 && (el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement),
      )

    const first = visible()[0]
    /* a dialog can name the field it wants typed into; otherwise the first control wins */
    const target = initial?.current && node.contains(initial.current) ? initial.current : first ?? node
    target.focus({ preventScroll: true })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const list = visible()
      if (!list.length) {
        event.preventDefault()
        return
      }
      const start = list[0]
      const end = list[list.length - 1]
      const inside = node.contains(document.activeElement)
      if (event.shiftKey && (document.activeElement === start || !inside)) {
        event.preventDefault()
        end.focus()
      } else if (!event.shiftKey && (document.activeElement === end || !inside)) {
        event.preventDefault()
        start.focus()
      }
    }

    node.addEventListener('keydown', onKeyDown)
    return () => {
      node.removeEventListener('keydown', onKeyDown)
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [ref, active, initial])
}
