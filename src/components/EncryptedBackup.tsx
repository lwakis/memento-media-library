import { useState, type ChangeEvent } from 'react'
import { Lock, Upload } from 'lucide-react'
import { decryptBackup, diffArchives, encryptBackup, type Diff } from '../lib/backupCrypto'
import { t } from '../lib/i18n'
import { downloadText } from '../lib/download'
import { readFileText } from '../lib/files'

/** A backup only the passphrase opens, with a preview of what changes before it lands. */
export function EncryptedBackup({ archive, onRestore }: { archive: unknown; onRestore: (archive: unknown) => void }) {
  const [passphrase, setPassphrase] = useState('')
  const [status, setStatus] = useState('')
  const [preview, setPreview] = useState<{ incoming: unknown; diff: Diff } | null>(null)

  const exportBox = async () => {
    if (passphrase.length < 6) { setStatus(t('Use at least six characters')); return }
    try {
      const box = await encryptBackup(JSON.stringify(archive), passphrase)
      downloadText('memento-encrypted.json', JSON.stringify(box), 'application/json')
      setStatus(t('Encrypted backup saved'))
    } catch {
      setStatus(t('This browser cannot encrypt — export a plain archive instead'))
    }
  }

  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const box = JSON.parse(await readFileText(file))
      const plain = await decryptBackup(box, passphrase)
      const incoming = JSON.parse(plain)
      setPreview({ incoming, diff: diffArchives(archive, incoming) })
      setStatus('')
    } catch {
      setPreview(null)
      setStatus(t('Could not open that backup — check the passphrase'))
    }
  }

  const apply = () => {
    if (!preview) return
    onRestore(preview.incoming)
    setPreview(null)
    setStatus(t('Encrypted backup restored'))
  }

  return (
    <div className="encrypted-backup">
      <div className="archive-actions">
        <input type="password" aria-label={t('Backup passphrase')} placeholder={t('Backup passphrase')} value={passphrase} onChange={(event) => setPassphrase(event.target.value)} />
        <button className="outline-btn" onClick={() => void exportBox()}><Lock size={14} /> {t('Export encrypted')}</button>
        <label className="outline-btn archive-import">
          <Upload size={14} /> {t('Import encrypted…')}
          <input type="file" accept="application/json,.json" aria-label={t('Import encrypted backup')} onChange={read} />
        </label>
      </div>
      {status && <p className="archive-note" role="status">{status}</p>}
      {preview && (
        <div className="encrypted-preview">
          <p>
            {t('This backup changes')}: <b>+{preview.diff.added.length}</b> {t('new')}, <b>-{preview.diff.removed.length}</b> {t('removed')}, <b>~{preview.diff.changed.length}</b> {t('changed')}.
          </p>
          <button className="add-btn" onClick={apply}>{t('Restore this backup')}</button>
        </div>
      )}
    </div>
  )
}
