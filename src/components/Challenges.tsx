import { useRef, useState, type ChangeEvent } from 'react'
import { Download, Plus, Trash2, Upload } from 'lucide-react'
import type { Item } from '../types'
import { challengeDone, challengeFile, makeChallenge, parseChallenge, type Challenge } from '../lib/challenges'
import { t } from '../lib/i18n'
import { downloadText } from '../lib/download'
import { readFileText } from '../lib/files'

/** A challenge is a small file you can hand to a friend. */
export function Challenges({ items, challenges, onChange }: { items: Item[]; challenges: Challenge[]; onChange: (next: Challenge[]) => void }) {
  const [title, setTitle] = useState('')
  const [tag, setTag] = useState('')
  const [target, setTarget] = useState('12')
  const fileRef = useRef<HTMLInputElement>(null)

  const create = () => {
    if (!title.trim()) return
    onChange([...challenges, makeChallenge(title, tag, Number(target) || 12)])
    setTitle(''); setTag(''); setTarget('12')
  }

  const exportOne = (challenge: Challenge) => {
    downloadText(`memento-challenge-${challenge.id}.json`, challengeFile(challenge), 'application/json')
  }

  const read = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const parsed = parseChallenge(JSON.parse(await readFileText(file)))
      if (parsed) onChange([...challenges, parsed])
    } catch { /* a bad file is simply ignored */ }
  }

  return (
    <div className="activity-card challenges-panel">
      <div className="section-heading">
        <div>
          <h2>{t('Reading challenges')}</h2>
          <p>{t('A target, a tag and a year — import a friend’s file or make your own.')}</p>
        </div>
        <div className="archive-actions">
          <button className="outline-btn" onClick={() => fileRef.current?.click()}><Upload size={14} /> {t('Import challenge')}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label={t('Import challenge')} onChange={read} />
        </div>
      </div>
      <div className="challenge-form">
        <input aria-label={t('Challenge title')} placeholder={t('e.g. Twelve classics')} value={title} onChange={(event) => setTitle(event.target.value)} />
        <input aria-label={t('Challenge tag')} placeholder={t('tag, e.g. classic')} value={tag} onChange={(event) => setTag(event.target.value)} />
        <input aria-label={t('Challenge target')} type="number" min={1} max={365} value={target} onChange={(event) => setTarget(event.target.value)} />
        <button className="add-btn" onClick={create}><Plus size={14} /> {t('Create challenge')}</button>
      </div>
      {challenges.length === 0 ? <p className="empty-note">{t('No challenges yet.')}</p> : (
        <ul className="challenge-list">
          {challenges.map((challenge) => {
            const done = challengeDone(challenge, items)
            const pct = Math.min(100, Math.round(done / challenge.target * 100))
            return (
              <li key={challenge.id}>
                <div className="challenge-head">
                  <span><b>{challenge.title}</b><small>{challenge.tag ? `#${challenge.tag} · ` : ''}{done} / {challenge.target} · {challenge.year}</small></span>
                  <span className="challenge-actions">
                    <button className="icon-btn" aria-label={`${t('Export')} ${challenge.title}`} onClick={() => exportOne(challenge)}><Download size={14} /></button>
                    <button className="icon-btn" aria-label={`${t('Remove')} ${challenge.title}`} onClick={() => onChange(challenges.filter((entry) => entry.id !== challenge.id))}><Trash2 size={14} /></button>
                  </span>
                </div>
                <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={challenge.target} aria-valuenow={done}><i style={{ width: `${pct}%` }} /></div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
