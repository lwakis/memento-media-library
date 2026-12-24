import { useState } from 'react'
import { Share2 } from 'lucide-react'
import type { Item } from '../types'
import { reviewYears, yearReview } from '../lib/review'
import { readingVelocity } from '../lib/velocity'
import { t } from '../lib/i18n'

/** A year, counted from the archive you already keep — no analytics, no upload. */
export function YearReview({ items, focusMinutes = 0 }: { items: Item[]; focusMinutes?: number }) {
  const years = reviewYears(items)
  const fallback = new Date().getFullYear()
  const [year, setYear] = useState(years[0] ?? fallback)
  const review = yearReview(items, year)
  const pace = readingVelocity(items)
  const summary = `${year}: ${review.finished} ${t('finished')}, ${review.pages} ${t('pages')}, ${review.fiveStars} ${t('five-star favourites')}. ${t('Notes kept')}: ${review.notes}.${focusMinutes ? ` ${t('Focused minutes')}: ${focusMinutes}.` : ''}`

  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: `${year} — Memento`, text: summary })
      else if (navigator.clipboard) await navigator.clipboard.writeText(summary)
    } catch { /* a cancelled share is not an error */ }
  }

  return (
    <div className="activity-card year-review">
      <div className="section-heading">
        <div>
          <h2>{t('The year in review')}</h2>
          <p>{t('What the shelves remember about')} {year}.</p>
        </div>
        <div className="year-review-tools">
          {years.length > 1 && (
            <select aria-label={t('Review year')} value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {years.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          )}
          <button className="outline-btn" onClick={() => void share()}><Share2 size={14} /> {t('Share summary')}</button>
        </div>
      </div>
      <div className="stats-grid review-grid">
        <div className="stat-card"><span>{t('FINISHED')}</span><b>{review.finished}</b><small>{t('in')} {year}</small></div>
        <div className="stat-card"><span>{t('PAGES')}</span><b>{review.pages}</b><small>{t('turned')}</small></div>
        <div className="stat-card"><span>{t('FIVE STARS')}</span><b>{review.fiveStars}</b><small>{t('loved most')}</small></div>
        <div className="stat-card"><span>{t('NOTES')}</span><b>{review.notes}</b><small>{t('kept')}</small></div>
      </div>
      {(review.topGenres.length > 0 || review.topCreators.length > 0) && (
        <div className="review-lists">
          {review.topGenres.length > 0 && <p><b>{t('Genres')}:</b> {review.topGenres.map(([name, count]) => `${name} (${count})`).join(', ')}</p>}
          {review.topCreators.length > 0 && <p><b>{t('Creators')}:</b> {review.topCreators.map(([name, count]) => `${name} (${count})`).join(', ')}</p>}
        </div>
      )}
      <p className="archive-note">
        {pace.perDay > 0
          ? `${t('At this pace you read about')} ${Math.round(pace.perDay)} ${t('pages a day')}${pace.etaDays !== null ? ` — ${t('about')} ${pace.etaDays} ${t('days to finish what is open')}` : ''}.`
          : t('Finish a few more pages and the pace will show up here.')}
      </p>
    </div>
  )
}
