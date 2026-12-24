import { useMemo, useState } from 'react'
import { Quote } from 'lucide-react'
import type { Item, Note } from '../types'
import { compareText } from '../lib/text'
import { formatNoteDate } from '../lib/notes'
import { Cover } from './shelf'
import { creatorOf } from '../lib/display'
import { t } from '../lib/i18n'
import { SearchField } from './ui/Field'
import { RichText } from './RichText'

type Row = { item: Item; note: Note }

const GROUPS: { id: string; label: string; kinds: string[] }[] = [
  { id: 'all', label: 'Everything', kinds: [] },
  { id: 'books', label: 'Books & manga', kinds: ['Book', 'Manga', 'Comic'] },
  { id: 'screen', label: 'Films & TV', kinds: ['Movie', 'TV Series', 'Anime'] },
  { id: 'games', label: 'Games', kinds: ['Game'] },
  { id: 'music', label: 'Music', kinds: ['Music Album'] },
]

/** every line you ever kept, in one place — the card is where you change one */
export function NotesBoard({ items, onOpen }: { items: Item[]; onOpen: (item: Item) => void }) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('all')

  const rows = useMemo<Row[]>(() => {
    const flat: Row[] = []
    items.forEach((item) => (item.notes || []).forEach((note) => flat.push({ item, note })))
    return flat.sort((a, b) => { const x = b.note.added || ''; const y = a.note.added || ''; return (x < y ? -1 : x > y ? 1 : 0) || compareText(a.item.title, b.item.title) })
  }, [items])

  const shown = useMemo(() => {
    const chosen = GROUPS.find((entry) => entry.id === group)
    const needle = query.trim().toLowerCase()
    return rows.filter(({ item, note }) => {
      if (chosen && chosen.kinds.length && !chosen.kinds.includes(item.kind)) return false
      if (!needle) return true
      return `${note.text} ${note.at || ''} ${item.title} ${item.creator}`.toLowerCase().includes(needle)
    })
  }, [rows, group, query])

  const quotes = rows.filter(({ note }) => note.quote).length

  return (
    <div className="notes-page">
      <div className="page-intro">
        <div className="eyebrow">{t('THE ARCHIVE / NOTES')}</div>
        <h1>{t('Everything you ')}<em>{t('kept.')}</em></h1>
        <p>{t('Lines you underlined, thoughts you did not want to lose — gathered from every shelf.')}</p>
      </div>

      <div className="notes-summary">
        <div><b>{rows.length}</b><span>{t('NOTES KEPT')}</span></div>
        <div><b>{quotes}</b><span>{t('QUOTES')}</span></div>
        <div><b>{new Set(rows.map(({ item }) => item.id)).size}</b><span>{t('OBJECTS WITH NOTES')}</span></div>
      </div>

      <div className="notes-toolbar">
        <div className="notes-search">
          <SearchField
            label={t('Search your notes')}
            value={query}
            onChange={setQuery}
            placeholder={t('Search inside your notes…')}
          />
        </div>
        <div className="filter-pills">
          {GROUPS.map((entry) => (
            <button key={entry.id} className={group === entry.id ? 'on' : ''} onClick={() => setGroup(entry.id)}>
              {t(entry.label)}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="empty-state">
          <Quote size={28} />
          <h3>{rows.length === 0 ? t('No notes yet.') : t('Nothing matches that.')}</h3>
          <p>{rows.length === 0 ? t('Open anything on your shelves and keep the first line.') : t('Try another word, or widen the filter.')}</p>
        </div>
      ) : (
        <ul className="notes-board">
          {shown.map(({ item, note }) => (
            <li key={`${item.id}-${note.id}`}>
              <article className={note.quote ? 'note-row is-quote' : 'note-row'} onClick={(event) => { if ((event.target as HTMLElement).closest('button')) return; onOpen(item) }}>
                <button type="button" className="sr-only" onClick={() => onOpen(item)}>{t('Open')} {item.title}</button>
                <Cover item={item} className="note-cover" />
                <span className="note-row-body">
                  <span className="note-row-head">
                    <b>{item.title}</b>
                    <em>{creatorOf(item)}</em>
                  </span>
                  <span className="note-row-text">
                    {note.quote && <Quote size={12} aria-hidden="true" />}
                    <RichText text={note.text} items={items} onOpen={onOpen} />
                  </span>
                  <span className="note-row-meta">
                    {note.at ? <span>{note.at}</span> : null}
                    <span>{note.quote ? t('Quote') : t('Note')}</span>
                    <span>{formatNoteDate(note.added)}</span>
                  </span>
                </span>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
