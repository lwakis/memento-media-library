import type { Item } from '../types'
import { addedAtOf, formatLong, lastFinished, passCount, readingSpeed } from '../lib/dates'
import { t, tp } from '../lib/i18n'

/** the quiet facts at the bottom of a card — now with the dates that were already being kept */
export function DetailFacts({ item, shelf }: { item: Item; shelf?: string }) {
  const speed = readingSpeed(item)
  const finished = lastFinished(item)
  const passes = passCount(item)

  return (
    <div className="detail-facts">
      <div>
        <span>{t('ADDED TO ARCHIVE')}</span>
        <b>{formatLong(addedAtOf(item))}</b>
      </div>
      <div>
        <span>{t('PERSONAL RATING')}</span>
        <b>{item.rating ? `${item.rating} / 5` : t('Not rated')}</b>
      </div>
      <div>
        <span>{t('LAST FINISHED')}</span>
        <b>{finished ? formatLong(finished) : t('Not finished yet')}</b>
      </div>
      {speed && (
        <div>
          <span>{t('READING SPEED')}</span>
          <b>
            {speed.perDay} {t('pages a day')} · {speed.days} {tp('days', speed.days)}
          </b>
        </div>
      )}
      <div>
        <span>{t('ON THE SHELF')}</span>
        <b>{shelf ?? t('Not shelved yet')}</b>
      </div>
      <div>
        <span>{t('SERIES RUN')}</span>
        <b>{item.series ? `${item.series}${item.volume ? ` · ${t('Vol.')} ${item.volume}` : ''}` : t('A standalone')}</b>
      </div>
      {passes > 1 && (
        <div>
          <span>{t('PASSES')}</span>
          <b>{passes} {tp('times', passes)}</b>
        </div>
      )}
      {item.publisher && (
        <div>
          <span>{t('PUBLISHER')}</span>
          <b>
            {item.publisher}
            {item.year ? ` · ${item.year}` : ''}
          </b>
        </div>
      )}
      {item.isbn && (
        <div>
          <span>ISBN</span>
          <b>{item.isbn}</b>
        </div>
      )}
      {(item.format || item.language) && (
        <div>
          <span>{t('EDITION')}</span>
          <b>{[item.format, item.language].filter(Boolean).join(' · ')}</b>
        </div>
      )}
      {item.location && (
        <div>
          <span>{t('WHERE IT LIVES')}</span>
          <b>{item.location}</b>
        </div>
      )}
      {item.loanedTo && (
        <div>
          <span>{t('LENT TO')}</span>
          <b>{item.loanedTo}</b>
        </div>
      )}
      {item.price && (
        <div>
          <span>{t('WHAT IT COST')}</span>
          <b>{item.price}</b>
        </div>
      )}
      {!!item.genres?.length && (
        <div>
          <span>{t('GENRES')}</span>
          <b>{item.genres.join(' · ')}</b>
        </div>
      )}
      {item.customFields?.filter((field) => field.label.trim()).map((field, index) => (
        <div key={`${index}-${field.label}`}>
          <span>{field.label.toUpperCase()}</span>
          <b>{field.value || '—'}</b>
        </div>
      ))}
    </div>
  )
}
