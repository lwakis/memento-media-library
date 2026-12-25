import { useRef, useState, type ChangeEvent } from 'react'
import { Link2, Loader2, Paperclip, Trash2 } from 'lucide-react'
import type { MediaAttachment, MediaRole } from '../types'
import { t, count } from '../lib/i18n'
import { formatBytes } from '../lib/storageEstimate'
import {
  MEDIA_ACCEPT, MEDIA_ROLES, attachmentFromFile, attachmentFromUrl, isDuplicateAttachment, roleLabel,
} from '../lib/media'
import { putMediaBlob } from '../lib/mediaStore'

type Props = {
  attachments: MediaAttachment[]
  kind: string
  onChange: (next: MediaAttachment[]) => void
  notify?: (text: string, tone?: 'error') => void
}

/** Attach the visitor's own copy: local files or a direct link, never fetched on their behalf. */
export function MediaSourceField({ attachments, kind, onChange, notify }: Props) {
  const [url, setUrl] = useState('')
  const [urlRole, setUrlRole] = useState<MediaRole | 'auto'>('auto')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const addFiles = async (files: File[]) => {
    if (!files.length) return
    setBusy(true)
    const added: MediaAttachment[] = []
    for (const file of files) {
      const attachment = attachmentFromFile(file, kind)
      if (isDuplicateAttachment([...attachments, ...added], attachment)) continue
      const ok = await putMediaBlob(attachment.id, file)
      if (ok) added.push(attachment)
      else notify?.(`${t('Could not store')} ${file.name}`, 'error')
    }
    if (added.length) onChange([...attachments, ...added])
    setBusy(false)
  }

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    void addFiles(files)
  }

  const addUrl = () => {
    const candidate = attachmentFromUrl(url, kind, urlRole)
    if (!candidate) {
      notify?.(t('That link is not valid'), 'error')
      return
    }
    if (isDuplicateAttachment(attachments, candidate)) {
      notify?.(t('Already attached'), 'error')
      return
    }
    onChange([...attachments, candidate])
    setUrl('')
    setUrlRole('auto')
  }

  const remove = (id: string) => onChange(attachments.filter((entry) => entry.id !== id))

  return (
    <div className="media-source-field">
      <div className="media-source-head">
        <span className="panel-label">{t('Your copy')}</span>
        <span className="media-source-count">{attachments.length ? count(attachments.length, 'files') : t('No source attached yet')}</span>
      </div>
      <p className="media-source-note">{t('Attach your own files or a direct link. They stay in this browser and are never uploaded or fetched automatically.')}</p>
      <div className="media-source-actions">
        <button type="button" className="outline-btn" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? <Loader2 size={14} className="spin" /> : <Paperclip size={14} />}
          {busy ? t('Adding…') : t('Add files')}
        </button>
        <input ref={fileRef} className="sr-only" type="file" multiple accept={MEDIA_ACCEPT} aria-label={t('Add media files')} onChange={onFileChange} />
      </div>
      <div className="media-source-url">
        <input aria-label={t('Media URL')} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/book.epub" />
        <select aria-label={t('Source type')} value={urlRole} onChange={(event) => setUrlRole(event.target.value as MediaRole | 'auto')}>
          <option value="auto">{t('Auto')}</option>
          {MEDIA_ROLES.map((role) => <option key={role} value={role}>{t(roleLabel(role))}</option>)}
        </select>
        <button type="button" className="outline-btn" onClick={addUrl}><Link2 size={14} /> {t('Add URL')}</button>
      </div>
      {attachments.length > 0 && (
        <ul className="media-source-list" aria-label={t('Attached sources')}>
          {attachments.map((attachment) => (
            <li key={attachment.id}>
              <span className="media-source-role">{t(roleLabel(attachment.role))}</span>
              <span className="media-source-name">
                <b>{attachment.name}</b>
                <small>{attachment.storage === 'url' ? attachment.url : formatBytes(attachment.size)}</small>
              </span>
              <button type="button" className="text-link" aria-label={`${t('Remove')} ${attachment.name}`} onClick={() => remove(attachment.id)}>
                <Trash2 size={12} /> {t('Remove')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
