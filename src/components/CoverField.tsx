import { useRef, useState } from 'react'
import { Image as ImageIcon, Loader2 } from 'lucide-react'
import { canLookUp, coverSourceLabel, coverSourcesLabel, findCovers, type CoverCandidate } from '../lib/covers'
import { t } from '../lib/i18n'

type Props = {
  value: string
  title: string
  author: string
  kind: string
  onChange: (url: string) => void
}

/** a thumbnail that steps down to the full image before giving up on a candidate */
function CoverThumb({ candidate, onDead }: { candidate: CoverCandidate; onDead: () => void }) {
  const [src, setSrc] = useState(candidate.thumb)
  const [stepped, setStepped] = useState(candidate.thumb === candidate.url)

  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => {
        if (stepped) onDead()
        else {
          setSrc(candidate.url)
          setStepped(true)
        }
      }}
    />
  )
}

export function CoverField({ value, title, author, kind, onChange }: Props) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle')
  const [results, setResults] = useState<CoverCandidate[]>([])
  const [dead, setDead] = useState<string[]>([])
  /* the button disables itself on the next paint; a ref also stops a double click */
  const busy = useRef(false)

  const supported = canLookUp(kind)
  const alive = results.filter((cover) => !dead.includes(cover.id))
  const ready = title.trim().length > 0

  const look = async () => {
    if (!ready || busy.current) return
    busy.current = true
    setStatus('loading')
    setDead([])
    try {
      const found = await findCovers({ title, author, kind })
      setResults(found)
      setStatus('done')
    } finally {
      busy.current = false
    }
  }

  return (
    <div className="cover-field">
      <label>
        {t('Cover image URL')}
        <input value={value} onChange={(event) => onChange(event.target.value)} placeholder="https://..." />
      </label>

      {supported && (
        <div className="cover-find" aria-busy={status === 'loading'}>
          <button type="button" className="cover-find-btn" onClick={look} disabled={!ready || status === 'loading'}>
            {status === 'loading' ? <Loader2 size={14} className="spin" /> : <ImageIcon size={14} />}
            {status === 'loading' ? t('Looking…') : t('Find cover')}
          </button>
          <span className="cover-find-hint">
            {ready ? t(coverSourcesLabel(kind)) : t('Add a title first')}
          </span>
        </div>
      )}

      {supported && status === 'done' && alive.length > 0 && (
        <div className="cover-grid" aria-label={t('Cover suggestions')}>
          {alive.map((cover) => (
            <button
              type="button"
              key={cover.id}
              className={`cover-pick ${value === cover.url ? 'on' : ''}`}
              onClick={() => onChange(cover.url)}
              aria-label={`${t('Use cover:')} ${cover.title}${cover.author ? ` — ${cover.author}` : ''}`}
              title={`${cover.title}${cover.author ? ` — ${cover.author}` : ''}`}
            >
              <CoverThumb candidate={cover} onDead={() => setDead((list) => [...list, cover.id])} />
              <small>{cover.year || coverSourceLabel(cover.source)}</small>
            </button>
          ))}
        </div>
      )}

      {supported && status === 'done' && alive.length === 0 && (
        <p className="cover-empty">{t('Nothing found for')} “{title}”. {t('Try adding the author, or paste a URL.')}</p>
      )}
    </div>
  )
}
