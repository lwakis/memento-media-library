import { X } from 'lucide-react'
import { usePresence } from '../lib/usePresence'
import { Dialog } from './ui/Dialog'
import { t } from '../lib/i18n'

const KEYS: [string, string][] = [
  ['⌘K / Ctrl K', 'Jump to search, from anywhere'],
  ['⌘P / Ctrl P', 'Open the command palette'],
  ['/', 'The same, without a modifier'],
  ['?', 'This list'],
  ['Esc', 'Close a card, a form, a panel — or clear the search'],
  ['⌘Z / Ctrl Z', 'Undo the last change on the room screen — a moved shelf or a dragged cup'],
  ['S', 'Sit down in the room'],
  ['← ↑ ↓ →', 'Move between the cards of a grid'],
]

export function Shortcuts({ open, onClose }: { open: boolean; onClose: () => void }) {
  const view = usePresence(open)
  if (!view.shown) return null
  return (
    <Dialog open={open} onClose={onClose} label={t('Keyboard shortcuts')} className="form-modal shortcuts-box">
      <div className="modal-head">
        <div>
          <div className="eyebrow">{t('QUICK HANDS')}</div>
          <h2>{t('Keyboard shortcuts')}</h2>
        </div>
        <button className="close-btn" aria-label={t('Close')} onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <ul className="shortcut-list">
        {KEYS.map(([keys, what]) => (
          <li key={keys}>
            <kbd>{keys}</kbd>
            <span>{t(what)}</span>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
