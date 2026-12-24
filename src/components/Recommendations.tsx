import type { Item } from '../types'
import { recommend } from '../lib/recommend'
import { Cover } from './shelf'
import { t } from '../lib/i18n'

/** The librarian has read your shelves, not the internet. */
export function Recommendations({ items, onOpen }: { items: Item[]; onOpen: (item: Item) => void }) {
  const picks = recommend(items, 4)
  if (!picks.length) return null
  return (
    <section className="featured-section recommend-section">
      <div className="section-heading">
        <div>
          <div className="eyebrow">{t('FROM YOUR OWN SHELVES')}</div>
          <h2>{t('For you, next.')}</h2>
          <p>{t('Picked from what you already own, based on what you loved.')}</p>
        </div>
      </div>
      <div className="recommend-row">
        {picks.map((pick) => (
          <button key={pick.item.id} className="recommend-card" onClick={() => onOpen(pick.item)}>
            <Cover item={pick.item} />
            <span>
              <b>{pick.item.title}</b>
              <small>{t('Because you liked')} {pick.why}</small>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
