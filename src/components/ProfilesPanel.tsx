import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Profile } from '../lib/profiles'
import { t } from '../lib/i18n'

/** Several small archives in one browser, each with its own shelves. */
export function ProfilesPanel({ profiles, onSave, onLoad, onRemove }: { profiles: Profile[]; onSave: (name: string) => void; onLoad: (id: string) => void; onRemove: (id: string) => void }) {
  const [name, setName] = useState('')
  return (
    <div className="profiles-panel">
      <div className="archive-actions">
        <input aria-label={t('Library name')} placeholder={t('e.g. Home, Kids, Work')} value={name} onChange={(event) => setName(event.target.value)} />
        <button className="outline-btn" onClick={() => { if (name.trim()) { onSave(name); setName('') } }}><Plus size={14} /> {t('Save this library as')}</button>
      </div>
      {profiles.length === 0 ? <p className="archive-note">{t('Only one library so far. Save it under a name to keep a second one beside it.')}</p> : (
        <ul className="trash-list profile-list">
          {profiles.map((profile) => (
            <li key={profile.id}>
              <span><b>{profile.name}</b><small>{profile.items.length} {t('objects')} · {profile.shelves.length} {t('shelves')}</small></span>
              <span className="profile-actions">
                <button className="text-link" onClick={() => onLoad(profile.id)}>{t('Open')}</button>
                <button className="icon-btn" aria-label={`${t('Remove')} ${profile.name}`} onClick={() => onRemove(profile.id)}><Trash2 size={14} /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
