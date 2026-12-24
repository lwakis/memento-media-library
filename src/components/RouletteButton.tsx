import { Dices } from 'lucide-react'
import type { Item } from '../types'
import { rouletteOptions, spin } from '../lib/roulette'
import { t } from '../lib/i18n'

/** One honest answer to “what now?” */
export function RouletteButton({ items, onPick, onEmpty }: { items: Item[]; onPick: (item: Item) => void; onEmpty: () => void }) {
  const roll = () => {
    const picked = spin(rouletteOptions(items))
    if (picked) onPick(picked)
    else onEmpty()
  }
  return (
    <button className="outline-btn roulette-btn" onClick={roll}>
      <Dices size={14} /> {t('Pick for me')}
    </button>
  )
}
