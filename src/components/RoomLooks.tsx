import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { RoomPreset } from '../lib/roomPresets'
import { t } from '../lib/i18n'

/** Saved room looks: one click between a winter study and a summer studio. */
export function RoomLooks({ presets, onSave, onApply, onRemove }: { presets: RoomPreset[]; onSave: (name: string) => void; onApply: (id: string) => void; onRemove: (id: string) => void }) {
  const [name, setName] = useState('')
  return (
    <div className="room-looks">
      <div className="archive-actions">
        <input aria-label={t('Room look name')} placeholder={t('e.g. Winter study')} value={name} onChange={(event) => setName(event.target.value)} />
        <button className="outline-btn" onClick={() => { if (name.trim()) { onSave(name); setName('') } }}><Plus size={14} /> {t('Save this look')}</button>
      </div>
      {presets.length === 0 ? <p className="archive-note">{t('No saved looks yet — arrange the room, then keep it here.')}</p> : (
        <ul className="trash-list room-look-list">
          {presets.map((preset) => (
            <li key={preset.id}>
              <span><b>{preset.name}</b></span>
              <span className="profile-actions">
                <button className="text-link" onClick={() => onApply(preset.id)}>{t('Apply')}</button>
                <button className="icon-btn" aria-label={`${t('Remove')} ${preset.name}`} onClick={() => onRemove(preset.id)}><Trash2 size={14} /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
