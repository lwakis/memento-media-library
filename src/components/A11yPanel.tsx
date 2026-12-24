import type { A11y } from '../lib/a11y'
import { t } from '../lib/i18n'

/** Two switches that make the archive easier on the eyes. */
export function A11yPanel({ value, onChange }: { value: A11y; onChange: (next: A11y) => void }) {
  return (
    <div className="a11y-panel">
      <label className="a11y-row">
        <input type="checkbox" checked={value.contrast} onChange={(event) => onChange({ ...value, contrast: event.target.checked })} />
        <span><b>{t('High contrast')}</b><small>{t('Stronger borders and darker text for bright rooms.')}</small></span>
      </label>
      <label className="a11y-row">
        <input type="checkbox" checked={value.readable} onChange={(event) => onChange({ ...value, readable: event.target.checked })} />
        <span><b>{t('Easy-reading type')}</b><small>{t('Wider letter spacing and a simpler face.')}</small></span>
      </label>
    </div>
  )
}
