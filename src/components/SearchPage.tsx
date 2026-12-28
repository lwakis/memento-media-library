import { useDeferredValue, useMemo, type ReactNode } from 'react'
import { Quote, Search } from 'lucide-react'
import type { Item } from '../types'
import { buildSearchIndex, searchLibrary } from '../lib/search'
import { Cover } from './shelf'
import { RichText } from './RichText'
import { creatorOf } from '../lib/display'
import { count, t } from '../lib/i18n'

type Props = {
  items: Item[]
  query: string
  onOpen: (item: Item) => void
  renderCard: (item: Item) => ReactNode
  onClear: () => void
  history?: string[]
  onQuery?: (value: string) => void
}

/** one query, the whole archive: objects on top, the lines you kept underneath */
export function SearchPage({ items, query, onOpen, renderCard, onClear, history = [], onQuery }: Props) {
  const deferredQuery = useDeferredValue(query)
  const trimmed = deferredQuery.trim()
  const index = useMemo(() => buildSearchIndex(items), [items])
  const result = useMemo(() => searchLibrary(items, trimmed, index), [items, trimmed, index])

  return (
    <div className="library-page search-page">
      <div className="page-intro">
        <div className="eyebrow">{t('THE ARCHIVE / SEARCH')}</div>
        <h1>
          {trimmed ? (
            <>
              {t('Results for ')}<em>“{trimmed}”</em>
            </>
          ) : (
            <>
              {t('What are you ')}<em>{t('looking for?')}</em>
            </>
          )}
        </h1>
        <p>
          {trimmed
            ? `${count(result.items.length, 'objects')} · ${count(result.notes.length, 'notes')}`
            : t('Search titles, authors, series, labels, genres and the lines you kept — from any screen.')}
        </p>
      </div>

      {!trimmed && (
        <div className="empty-state search-hint">
          <Search size={28} />
          <h3>{t('Start typing at the top.')}</h3>
          <p>{t('Press ⌘K (or /) anywhere to jump here. Every shelf, every note, one box.')}</p>
          {history.length > 0 && onQuery && (
            <div className="filter-pills search-history">
              <span>{t('Recent searches')}</span>
              {history.slice(0, 6).map((entry) => (
                <button key={entry} className="on" onClick={() => onQuery(entry)}>{entry}</button>
              ))}
            </div>
          )}
        </div>
      )}

      {trimmed && result.items.length > 0 && <div className="library-grid">{result.items.map(renderCard)}</div>}

      {trimmed && result.notes.length > 0 && (
        <section className="search-notes">
          <div className="section-heading">
            <div>
              <h2>{t('Lines you kept')}</h2>
              <p>{count(result.notes.length, 'notes')} {t('that mention')} “{trimmed}”.</p>
            </div>
          </div>
          <div className="notes-list">
            {result.notes.map(({ item, note }) => (
              <article
                key={`${item.id}-${note.id}`}
                className={note.quote ? 'note-row is-quote' : 'note-row'}
                onClick={(event) => { if ((event.target as HTMLElement).closest('button')) return; onOpen(item) }}
              >
                <button type="button" className="sr-only" onClick={() => onOpen(item)}>{t('Open')} {item.title}</button>
                <Quote size={14} />
                <div>
                  <p className={note.quote ? 'note-text quote' : 'note-text'}><RichText text={note.text} items={items} onOpen={onOpen} /></p>
                  <span className="note-meta">
                    {item.title} · {creatorOf(item)}
                    {note.at ? ` · ${note.at}` : ''}
                  </span>
                </div>
                <Cover item={item} className="note-cover" />
              </article>
            ))}
          </div>
        </section>
      )}

      {trimmed && result.items.length === 0 && result.notes.length === 0 && (
        <div className="empty-state">
          <Search size={28} />
          <h3>{t('Nothing matched ')}“{trimmed}”.</h3>
          <p>{t('Try part of a title, an author, a label, or a line you remember.')}</p>
          <div className="empty-state-actions">
            <button className="outline-btn" onClick={onClear}>
              {t('Clear search')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
