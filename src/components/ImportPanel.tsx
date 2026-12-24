import { useState, type ChangeEvent } from 'react'
import { Check, Upload } from 'lucide-react'
import type { Item } from '../types'
import { importCsv, type ImportResult, type ImportSource } from '../lib/importers'
import { count, t } from '../lib/i18n'
import { readFileText } from '../lib/files'

export function ImportPanel({ onImport }: { onImport: (incoming: Item[], source: ImportSource) => string }) {
  const [preview, setPreview] = useState<{ result: ImportResult; name: string } | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const result = importCsv(await readFileText(file))
      setPreview({ result, name: file.name })
      setError('')
      setStatus('')
    } catch (problem) {
      setPreview(null)
      setStatus('')
      setError(problem instanceof Error ? problem.message : t('That file could not be read'))
    }
  }

  const commit = () => {
    if (!preview) return
    setStatus(onImport(preview.result.items, preview.result.source))
    setPreview(null)
  }

  const source = preview?.result.source === 'letterboxd' ? 'films' : 'books'

  return (
    <div className="import-panel" id="bring-a-shelf">
      <p>
        {t('Bring a shelf over from')} <b>Goodreads</b> {t('or')} <b>Letterboxd</b>. {t('Export the CSV from either service, drop it here, and Memento keeps your ratings, reviews, tags and read dates.')}
      </p>
      <label className="outline-btn import-file">
        <Upload size={14} /> {t('Choose a CSV')}
        <input type="file" accept="text/csv,.csv" aria-label={t('Import a Goodreads or Letterboxd CSV')} onChange={read} />
      </label>

      {preview && (
        <div className="import-preview">
          <div className="import-preview-head">
            <span className="panel-label">{preview.result.source === 'goodreads' ? 'GOODREADS' : 'LETTERBOXD'}</span>
            <b>{preview.name}</b>
          </div>
          <p>
            <b>{preview.result.items.length}</b> {count(preview.result.items.length, source)} {t('ready')}
            {preview.result.skipped > 0 ? ` · ${count(preview.result.skipped, 'rows')} ${t('skipped')}` : ''}
          </p>
          <ul>
            {preview.result.items.slice(0, 3).map((item) => (
              <li key={item.id}>
                {item.title} <span>{item.creator}</span>
              </li>
            ))}
            {preview.result.items.length > 3 && <li className="more">{t('and')} {preview.result.items.length - 3} {t('more…')}</li>}
          </ul>
          <button className="add-btn" onClick={commit} disabled={preview.result.items.length === 0}>
            <Upload size={14} /> {t('Add to archive')}
          </button>
        </div>
      )}

      {error && <p className="import-error" role="alert">{error}</p>}
      {status && (
        <p className="import-status">
          <Check size={14} /> {status}
        </p>
      )}
    </div>
  )
}
