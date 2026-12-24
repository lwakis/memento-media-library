import { useState } from 'react'
import { Check, Pencil, Plus, Quote, Trash2, X } from 'lucide-react'
import type { Note } from '../types'
import { addNote, formatNoteDate, removeNote, updateNote } from '../lib/notes'
import { count, t } from '../lib/i18n'
import { RichText } from './RichText'
import type { Item } from '../types'

export function NotesPanel({ notes = [], onChange, items = [], onOpen }: { notes?: Note[]; onChange: (next: Note[]) => void; items?: Item[]; onOpen?: (item: Item) => void }) {
  const [text, setText] = useState('')
  const [at, setAt] = useState('')
  const [quote, setQuote] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState({ text: '', at: '', quote: false })

  const keep = () => {
    const next = addNote(notes, text, { quote, at })
    if (next === notes) return
    onChange(next)
    setText('')
    setAt('')
    setQuote(false)
  }

  const beginEdit = (note: Note) => {
    setEditing(note.id)
    setDraft({ text: note.text, at: note.at || '', quote: !!note.quote })
  }

  const saveEdit = (id: string) => {
    const next = updateNote(notes, id, draft)
    if (next === notes) return
    onChange(next)
    setEditing(null)
  }

  const newest = [...notes].reverse()

  return (
    <div className="notes-panel">
      <div className="notes-head">
        <span className="panel-label">{t('NOTES & QUOTES')}</span>
        <em>{notes.length ? `${count(notes.length, 'notes')} ${t('kept')}` : t('nothing kept yet')}</em>
      </div>

      {newest.length > 0 && (
        <ul className="note-list">
          {newest.map((note) => (
            <li className={note.quote ? 'note is-quote' : 'note'} key={note.id}>
              {note.quote && <Quote size={12} className="note-mark" aria-hidden="true" />}
              {editing === note.id ? (
                <div className="note-edit">
                  <textarea
                    value={draft.text}
                    onChange={(event) => setDraft({ ...draft, text: event.target.value })}
                    aria-label={t('Edit this note')}
                    autoFocus
                  />
                  <div className="note-composer-row">
                    <input
                      value={draft.at}
                      onChange={(event) => setDraft({ ...draft, at: event.target.value })}
                      placeholder={t('Page, chapter or timecode')}
                      aria-label={t('Where this one is')}
                    />
                    <button
                      type="button"
                      className={`note-toggle ${draft.quote ? 'on' : ''}`}
                      aria-pressed={draft.quote}
                      aria-label={t('Mark as a quote')}
                      onClick={() => setDraft({ ...draft, quote: !draft.quote })}
                    >
                      <Quote size={12} /> {t('Quote')}
                    </button>
                    <button type="button" className="note-keep" aria-label={t('Save note')} onClick={() => saveEdit(note.id)}>
                      <Check size={14} /> {t('Save')}
                    </button>
                    <button type="button" className="note-cancel" aria-label={t('Cancel edit')} onClick={() => setEditing(null)}>
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p><RichText text={note.text} items={items} onOpen={onOpen} /></p>
                  <div className="note-meta">
                    <span>{note.quote ? t('Quote') : t('Note')}{note.at ? ` · ${note.at}` : ''}</span>
                    <span>{formatNoteDate(note.added)}</span>
                    <button type="button" aria-label={t('Edit note')} onClick={() => beginEdit(note)}>
                      <Pencil size={12} />
                    </button>
                    <button type="button" aria-label={t('Remove note')} onClick={() => onChange(removeNote(notes, note.id))}>
                      <Trash2 size={12} />
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="note-composer">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={quote ? t('A line worth keeping…') : t('What did you think?')}
          aria-label={t('A note or a quote')}
        />
        <div className="note-composer-row">
          <input value={at} onChange={(event) => setAt(event.target.value)} placeholder={t('Page, chapter or timecode')} aria-label={t('Where it is')} />
          <button type="button" className={`note-toggle ${quote ? 'on' : ''}`} aria-pressed={quote} onClick={() => setQuote(!quote)}>
            <Quote size={12} /> {t('Quote')}
          </button>
          <button type="button" className="note-keep" onClick={keep} disabled={!text.trim()}>
            <Plus size={14} /> {t('Keep it')}
          </button>
        </div>
      </div>
    </div>
  )
}
