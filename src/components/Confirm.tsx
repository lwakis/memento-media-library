import { usePresence } from '../lib/usePresence'
import { Dialog } from './ui/Dialog'
import { Button } from './ui/Button'
import { t } from '../lib/i18n'

export type ConfirmSpec = {
  title: string
  body: string
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  /** an optional safe action shown next to Cancel, e.g. export before a destructive step */
  extraLabel?: string
  onExtra?: () => void
  onConfirm: () => void
}

/** one question before something cannot be taken back */
export function Confirm({ spec, onCancel }: { spec: ConfirmSpec | null; onCancel: () => void }) {
  const view = usePresence(spec)
  if (!view.shown) return null
  const current = view.shown
  return (
    <Dialog
      open={!!spec}
      onClose={onCancel}
      label={t(current.title)}
      role="alertdialog"
      className="confirm-box"
      backdropClassName="confirm-backdrop"
    >
      <h2>{t(current.title)}</h2>
      <p>{t(current.body)}</p>
      <div className="confirm-actions">
        <Button variant="outline" onClick={onCancel}>{t(current.cancelLabel ?? 'Cancel')}</Button>
        {current.extraLabel && current.onExtra ? (
          <Button
            variant="outline"
            onClick={() => {
              const run = current.onExtra!
              run()
              onCancel()
            }}
          >
            {t(current.extraLabel)}
          </Button>
        ) : null}
        <Button
          variant={current.danger ? 'danger' : 'primary'}
          onClick={() => {
            const run = current.onConfirm
            onCancel()
            run()
          }}
        >
          {t(current.confirmLabel)}
        </Button>
      </div>
    </Dialog>
  )
}
