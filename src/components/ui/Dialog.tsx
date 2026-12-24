import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { X } from 'lucide-react'
import { usePresence } from '../../lib/usePresence'
import { useFocusTrap } from '../../lib/useFocusTrap'
import { t } from '../../lib/i18n'

/**
 * The single overlay contract: backdrop click closes, Escape closes, focus is
 * trapped while open, aria-modal is set, and the exit animation is preserved.
 * Variants (sheet, side card) only change the class name.
 */
export function Dialog({
  open,
  onClose,
  label,
  children,
  className = '',
  backdropClassName = '',
  role = 'dialog',
  showClose = false,
  initialFocus,
}: {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
  className?: string
  backdropClassName?: string
  role?: 'dialog' | 'alertdialog'
  showClose?: boolean
  initialFocus?: RefObject<HTMLElement | null>
}) {
  const view = usePresence(open)
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref, open, initialFocus)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onClose()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, onClose])

  if (!view.shown) return null
  return (
    <div
      className={`modal-backdrop ${backdropClassName} ${view.leaving ? 'leaving' : ''}`.trim()}
      aria-hidden={view.leaving || undefined}
      onClick={onClose}
    >
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-label={label}
        className={className}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        {showClose ? (
          <button className="close-btn dialog-close" aria-label={t('Close')} onClick={onClose}>
            <X size={20} />
          </button>
        ) : null}
        {children}
      </div>
    </div>
  )
}
