import { ClipboardPaste } from 'lucide-react'
import { parseClipboard, type Pasted } from '../lib/clipboardAdd'
import { t } from '../lib/i18n'

/** Paste an ISBN, a link or a line — Memento sorts out which one it is. */
export function PasteButton({ onPaste, onError }: { onPaste: (pasted: Pasted) => void; onError?: () => void }) {
  const read = async () => {
    try {
      const text = await navigator.clipboard.readText()
      onPaste(parseClipboard(text))
    } catch {
      onError?.()
    }
  }
  return (
    <button type="button" className="text-link paste-btn" onClick={() => void read()}>
      <ClipboardPaste size={14} /> {t('Paste from clipboard')}
    </button>
  )
}
