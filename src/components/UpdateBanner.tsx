import { RefreshCw, X } from 'lucide-react'
import { t } from '../lib/i18n'

/** Shown when a new service worker has finished installing in the background. */
export function UpdateBanner({ open, onReload, onDismiss }: { open: boolean; onReload: () => void; onDismiss: () => void }) {
  if (!open) return null
  return (
    <div className="shell-notice compact update-banner" role="status" aria-live="polite">
      <RefreshCw size={14} aria-hidden="true" />
      <span>{t('A new version is ready. Reload when you can.')}</span>
      <button className="text-link" onClick={onReload}>{t('Reload')}</button>
      <button className="close-btn" aria-label={t('Dismiss update')} onClick={onDismiss}><X size={14} /></button>
    </div>
  )
}
