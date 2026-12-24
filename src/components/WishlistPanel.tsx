import { Trash2, Gift } from 'lucide-react'
import type { Wish } from '../lib/wishlist'
import { spin } from '../lib/roulette'
import { t } from '../lib/i18n'

/** Things you would like to own — and a gentle way to pick one. */
export function WishlistPanel({ wishes, onRemove, onPick, onEmpty }: { wishes: Wish[]; onRemove: (id: string) => void; onPick: (wish: Wish) => void; onEmpty: () => void }) {
  const pick = () => {
    const chosen = spin(wishes)
    if (chosen) onPick(chosen)
    else onEmpty()
  }
  return (
    <div className="activity-card wishlist-panel">
      <div className="section-heading">
        <div>
          <h2>{t('The wishlist')}</h2>
          <p>{t('Things you would like to own, kept apart from what is already here.')}</p>
        </div>
        <button className="outline-btn" onClick={pick}><Gift size={14} /> {t('Pick a gift')}</button>
      </div>
      {wishes.length === 0 ? <p className="empty-note">{t('Nothing on the wishlist yet — open anything and add it.')}</p> : (
        <ul className="trash-list wishlist-list">
          {wishes.map((wish) => (
            <li key={wish.id}>
              <span><b>{wish.title}</b><small>{t(wish.kind)}{wish.price ? ` · ${wish.price}` : ''}</small></span>
              <button className="icon-btn" aria-label={`${t('Remove')} ${wish.title}`} onClick={() => onRemove(wish.id)}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
