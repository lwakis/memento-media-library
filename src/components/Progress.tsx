import { useState } from 'react'
import type { Item } from '../types'
import { pageFromProgress, pagesProgress, progressFromPage } from '../lib/dates'
import { t } from '../lib/i18n'

/** the slider and the page number say the same thing, whichever one you move */
export function Progress({ item, onChange }: { item: Item; onChange: (patch: Partial<Item>) => void }) {
  const percent = item.progress ?? 0
  const pages = pagesProgress(item.pages)
  const page = pages ? pageFromProgress(percent, pages.total) : 0
  /* while you type, the field keeps what you typed instead of jumping to the rounded page */
  const [typing, setTyping] = useState<string | null>(null)

  return (
    <div className="detail-progress">
      <div>
        <b>{t('Your progress')}</b>
        <span>{percent}%</span>
      </div>
      <div className="progress-track">
        <i style={{ width: `${percent}%` }} />
      </div>
      <input
        type="range"
        min="0"
        max="100"
        value={percent}
        aria-label={t('Progress through this one')}
        onChange={(event) => {
          setTyping(null)
          onChange({ progress: Number(event.target.value) })
        }}
      />
      {pages && (
        <div className="page-progress">
          <label>
            <span>{t('Page')}</span>
            <input
              type="number"
              min="0"
              max={pages.total}
              value={typing ?? page}
              aria-label={t('Page you are on')}
              onBlur={() => setTyping(null)}
              onChange={(event) => {
                setTyping(event.target.value)
                const next = Math.max(0, Math.min(pages.total, Number(event.target.value) || 0))
                onChange({ progress: progressFromPage(next, pages.total) })
              }}
            />
          </label>
          <span className="page-progress-total">{t('of')} {pages.total}</span>
          {percent >= 100 && <span className="page-progress-done">{t('at the last page')}</span>}
        </div>
      )}
    </div>
  )
}
