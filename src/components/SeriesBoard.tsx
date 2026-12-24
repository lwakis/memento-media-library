import type { Item } from '../types'
import { seriesGroups } from '../lib/series'
import { count, t } from '../lib/i18n'

export function SeriesBoard({ items, onOpen }: { items: Item[]; onOpen: (item: Item) => void }) {
  const groups = seriesGroups(items, 2)
  if (!groups.length) return null

  return (
    <section className="series-board">
      <div className="section-heading">
        <div>
          <h2>{t('Series you are collecting')}</h2>
          <p>{t('Runs with more than one volume on your shelf.')}</p>
        </div>
        <span className="year-pill">{count(groups.length, 'runs')}</span>
      </div>
      <div className="series-grid">
        {groups.map((group) => (
          <button key={group.key} className="series-card" onClick={() => onOpen(group.next || group.volumes[0])}>
            <span className="series-card-top">
              <b>{group.name}</b>
              <em>{t('read')} {group.read} {t('of')} {group.volumes.length}</em>
            </span>
            <span className="series-dots" aria-hidden="true">
              {group.volumes.map((volume) => (
                <i key={volume.id} className={volume.status === 'Completed' ? 'read' : ''} />
              ))}
            </span>
            <span className="series-card-foot">
              {group.missing.length
                ? `${t('Missing')} ${group.missing.slice(0, 4).map((n) => `${t('vol.')} ${n}`).join(', ')}${group.missing.length > 4 ? '…' : ''}`
                : `${t('All')} ${count(group.volumes.length, 'volumes')} ${t('on the shelf')}`}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
