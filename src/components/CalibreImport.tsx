import { useState, type ChangeEvent } from 'react'
import { BookOpen } from 'lucide-react'
import type { Item } from '../types'
import { calibreItems } from '../lib/calibre'
import { t } from '../lib/i18n'
import { readFileText } from '../lib/files'

/** Calibre's CSV export, brought in without retyping a shelf. */
export function CalibreImport({ onImport }: { onImport: (items: Item[]) => void }) {
  const [status, setStatus] = useState('')
  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const items = calibreItems(await readFileText(file))
      setStatus(items.length ? `${items.length} ${t('found')}` : t('No rows found in that CSV'))
      if (items.length) onImport(items)
    } catch {
      setStatus(t('That file could not be read'))
    }
  }
  return (
    <div className="calibre-import">
      <label className="outline-btn archive-import">
        <BookOpen size={14} /> {t('Import Calibre CSV')}
        <input type="file" accept="text/csv,.csv" aria-label={t('Import Calibre CSV')} onChange={read} />
      </label>
      {status && <span className="archive-note">{status}</span>}
    </div>
  )
}
