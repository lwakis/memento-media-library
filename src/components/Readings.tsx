import { useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import type { Item } from '../types'
import { count, t, tp } from '../lib/i18n'
import {
  activeStatusFor, isIsoDay, readingSpeed, readingsOf, removeReading, sessionWords, startAnotherReading, today, updateReading,
} from '../lib/dates'

/**
 * One object can be read more than once. Each pass keeps its own dates, so a second
 * reading no longer overwrites the first.
 */
export function Readings({
  item,
  onChange,
  notify,
}: {
  item: Item
  onChange: (next: Item) => void
  notify: (message: string) => void
}) {
  const words = sessionWords(item.kind)
  const reads = readingsOf(item)
  const speed = readingSpeed(item)
  const last = reads[reads.length - 1]
  const [page, setPage] = useState('')
  const [entry, setEntry] = useState('')

  const addEntry = () => {
    if (!last || !entry.trim()) return
    const journal = [...(last.journal ?? []), { at: today(), page: Math.max(0, Number(page) || 0), text: entry.trim() }]
    onChange(updateReading(item, last.id, { journal }))
    setEntry('');setPage('')
    notify(t('Journal entry added'))
  }

  const finishToday = () => {
    if (!last) return
    const next = updateReading(item, last.id, { finished: today() })
    onChange({ ...next, status: 'Completed', progress: 100 })
    notify(t('Marked as finished today'))
  }

  return (
    <div className="readings">
      <div className="readings-head">
        <span className="panel-label">{t(words.title).toUpperCase()}</span>
        <em>
          {reads.length === 0
            ? t('no dates yet')
            : reads.length === 1
              ? t('first time')
              : `${count(reads.length, 'times')} — ${t('a repeat')}`}
        </em>
      </div>

      {reads.length > 0 && (
        <ul className="reading-list">
          {reads.map((read, index) => (
            <li key={read.id} className={index === reads.length - 1 ? 'reading is-current' : 'reading'}>
              <div className="reading-title">
                <b>
                  {t(words.one)} {index + 1}
                </b>
                {index === reads.length - 1 && <span className="reading-badge">{t('CURRENT')}</span>}
                {read.finished && <Check size={12} className="reading-done" aria-hidden="true" />}
                <button type="button" aria-label={`${t('Remove')} ${t(words.one).toLowerCase()} ${index + 1}`} onClick={() => onChange(removeReading(item, read.id))}>
                  <Trash2 size={12} />
                </button>
              </div>
              <div className="reading-dates">
                <label>
                  <span>{t(words.started)}</span>
                  <input
                    type="date"
                    value={isIsoDay(read.started) ? read.started : ''}
                    aria-label={`${t(words.started)}, ${t(words.one).toLowerCase()} ${index + 1}`}
                    onChange={(event) => onChange(updateReading(item, read.id, { started: event.target.value || undefined }))}
                  />
                </label>
                <label>
                  <span>{t(words.finished)}</span>
                  <input
                    type="date"
                    value={isIsoDay(read.finished) ? read.finished : ''}
                    aria-label={`${t(words.finished)}, ${t(words.one).toLowerCase()} ${index + 1}`}
                    onChange={(event) => onChange(updateReading(item, read.id, { finished: event.target.value || undefined }))}
                  />
                </label>
              </div>
            </li>
          ))}
        </ul>
      )}

      {last && (last.journal?.length ?? 0) > 0 && (
        <ul className="journal-list">
          {last.journal!.map((line, index) => (
            <li key={`${line.at}-${index}`}>
              <span>{line.page > 0 ? `${t('p.')} ${line.page}` : t('note')}</span>
              <p>{line.text}</p>
              <small>{line.at}</small>
            </li>
          ))}
        </ul>
      )}

      {last && (
        <div className="journal-form">
          <input type="number" min={0} aria-label={t('At page')} placeholder={t('At page')} value={page} onChange={(event) => setPage(event.target.value)} />
          <input aria-label={t('A thought at this page')} placeholder={t('A thought at this page')} value={entry} onChange={(event) => setEntry(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') addEntry() }} />
          <button type="button" className="outline-btn" onClick={addEntry}><Plus size={14} /> {t('Add entry')}</button>
        </div>
      )}

      {speed && (
        <p className="reading-speed">
          {count(speed.pages, 'pages')} {t('from the first page to the last, in')} {speed.days} {tp('days', speed.days)}
        </p>
      )}

      <div className="reading-actions">
        {last && !last.finished && (
          <button type="button" className="outline-btn" onClick={finishToday}>
            <Check size={14} /> {t('Finished today')}
          </button>
        )}
        <button
          type="button"
          className="outline-btn"
          onClick={() => {
            const next = startAnotherReading(item)
            onChange({ ...next, status: activeStatusFor(item.kind), progress: 0 })
            notify(`${t(words.one)} ${readingsOf(next).length} ${t('started')}`)
          }}
        >
          <Plus size={14} /> {reads.length ? t(words.add) : `${t('Add the first')} ${t(words.one).toLowerCase()}`}
        </button>
      </div>
    </div>
  )
}
