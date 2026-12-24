import { ArrowRight, Check } from 'lucide-react'
import type { Item } from '../types'
import { nextUnread, seriesName, siblings, volumeNumber, volumesAfter } from '../lib/series'
import { count, t } from '../lib/i18n'

export function SeriesLinks({ item, items, onOpen }: { item: Item; items: Item[]; onOpen: (item: Item) => void }) {
  const name = seriesName(item)
  if (!name) return null
  const run = siblings(items, item)
  const next = nextUnread(items, item)
  const after = volumesAfter(items, item)
  const alone = run.length === 1

  return (
    <div className="series-links">
      <div className="series-head">
        <span className="panel-label">{t('IN THIS RUN')}</span>
        <b>{name}</b>
        <em>{alone ? `${t('only volume')} ${volumeNumber(item) ?? '—'} ${t('on your shelf')}` : `${count(run.length, 'volumes')} ${t('on your shelf')}`}</em>
      </div>
      {!alone && (
        <div className="series-run">
          {run.map((volume) => (
            <button
              key={volume.id}
              className={volume.id === item.id ? 'on' : ''}
              onClick={() => onOpen(volume)}
              title={`${volume.title} — ${t(volume.status)}`}
            >
              <span>{volumeNumber(volume) ?? '—'}</span>
              <b>{volume.title}</b>
              {volume.status === 'Completed' ? <Check size={12} /> : <i>{t(volume.status)}</i>}
            </button>
          ))}
        </div>
      )}
      {next && (
        <button className="series-next" onClick={() => onOpen(next)}>
          {t('Next up:')} <b>{next.title}</b> <ArrowRight size={12} />
        </button>
      )}
      {!alone && !after.length && <p className="series-done">{t('This is the furthest volume on your shelf.')}</p>}
      {!alone && after.length > 0 && !next && <p className="series-done">{t('Everything after this one is read.')}</p>}
    </div>
  )
}
