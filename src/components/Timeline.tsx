import { useMemo } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'
import type { Item } from '../types'
import {
  formatMonth, formatShort, readingSpeed, sessionWords, timelineEvents, yearSummary,
  type TimelineEvent,
} from '../lib/dates'
import { count, t } from '../lib/i18n'
import { Cover } from './shelf'
import { YearReview } from './YearReview'

/** the archive's own history — every start and every finish, by year and month */
export function Timeline({ items, onOpen, focusMinutes = 0 }: { items: Item[]; onOpen: (item: Item) => void; focusMinutes?: number }) {
  const events = useMemo(() => timelineEvents(items), [items])
  const years = useMemo(() => yearSummary(items), [items])
  const speeds = useMemo(
    () => items.map((item) => readingSpeed(item)).filter((speed): speed is NonNullable<typeof speed> => !!speed),
    [items],
  )
  const avgSpeed = speeds.length ? Math.round(speeds.reduce((sum, speed) => sum + speed.perDay, 0) / speeds.length) : 0
  const finished = years.reduce((sum, year) => sum + year.finished, 0)

  const label = (event: TimelineEvent) => {
    const words = sessionWords(event.item.kind)
    const verb = t(event.kind === 'started' ? words.started : words.finished)
    return event.pass > 1 ? `${verb} · ${t(words.one).toLowerCase()} ${event.pass}` : verb
  }

  if (!events.length) {
    return (
      <div className="timeline-page">
        <div className="page-intro">
          <div className="eyebrow">{t('THE ARCHIVE / TIMELINE')}</div>
          <h1>{t('The shape of your ')}<em>{t('reading.')}</em></h1>
          <p>{t('Start a book, finish a film, and the dates will gather here.')}</p>
        </div>
        <div className="empty-state">
          <BookOpen size={28} />
          <h3>{t('No dates yet.')}</h3>
          <p>{t('Open something and add a started or finished date — the timeline builds itself from there.')}</p>
        </div>
        <YearReview items={items} focusMinutes={focusMinutes} />
      </div>
    )
  }

  return (
    <div className="timeline-page">
      <div className="page-intro">
        <div className="eyebrow">{t('THE ARCHIVE / TIMELINE')}</div>
        <h1>{t('The shape of your ')}<em>{t('reading.')}</em></h1>
        <p>{t('Every pass through a book, a film or a record — by the dates you actually kept.')}</p>
      </div>

      <div className="timeline-summary">
        <div><b>{finished}</b><span>{t('FINISHED PASSES, ALL TIME')}</span></div>
        <div><b>{events.length}</b><span>{t('DATES ON RECORD')}</span></div>
        <div><b>{avgSpeed || '—'}</b><span>{t('PAGES A DAY, ON AVERAGE')}</span></div>
      </div>

      {years.map((year) => {
        const months = new Map<string, TimelineEvent[]>()
        events
          .filter((event) => event.date.startsWith(year.year))
          .forEach((event) => {
            const key = event.date.slice(0, 7)
            months.set(key, [...(months.get(key) || []), event])
          })
        return (
          <section className="timeline-year" key={year.year}>
            <div className="timeline-year-head">
              <h2>{year.year}</h2>
              <span>
                {year.finished} {t('finished')} · {year.started} {t('started')}
                {year.pages ? ` · ${count(year.pages, 'pages')}` : ''}
              </span>
            </div>
            {[...months.entries()].map(([key, list]) => (
              <div className="timeline-month" key={key}>
                <h3>{formatMonth(`${key}-01`)}</h3>
                <ul>
                  {list.map((event) => (
                    <li key={event.key}>
                      <button className={`timeline-row ${event.kind}`} onClick={() => onOpen(event.item)}>
                        <span className="timeline-date">{formatShort(event.date)}</span>
                        <Cover item={event.item} className="timeline-cover" />
                        <span className="timeline-text">
                          <b>{event.item.title}</b>
                          <small>{label(event)}</small>
                        </span>
                        <span className="timeline-kind">{event.kind === 'finished' ? t('FINISHED') : t('STARTED')}</span>
                        <ArrowRight size={14} className="timeline-arrow" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        )
      })}
      <YearReview items={items} focusMinutes={focusMinutes} />
    </div>
  )
}
