/**
 * The room as a list.
 *
 * The shelves are a 3D scene: beautiful, and completely out of reach for a keyboard
 * or a screen reader. This is the same room written out — every shelf in order,
 * every object on it as a button, arrow keys walking the list and Enter opening the
 * card. It is also the fastest way to find something when you already know its name.
 */
import { useEffect, useRef } from 'react'
import type { Item, Shelf } from '../types'
import { t, tp } from '../lib/i18n'
import { creatorOf } from '../lib/display'

type Props = {
  shelves: Shelf[]
  items: Item[]
  onOpen: (item: Item) => void
  onClose: () => void
}

export function RoomList({ shelves, items, onOpen, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null)
  const byId = new Map(items.map((item) => [item.id, item]))
  const onAShelf = new Set(shelves.flatMap((shelf) => shelf.ids))
  const rest = items.filter((item) => !onAShelf.has(item.id))

  /* focus lands in the list the moment it opens, so the keyboard is already inside */
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('button[data-room-entry]')?.focus()
  }, [])

  const walk = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (!step && event.key !== 'Home' && event.key !== 'End') return
    const entries = Array.from(panel.current?.querySelectorAll<HTMLElement>('button[data-room-entry]') ?? [])
    const at = entries.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? entries.length - 1 : Math.max(0, Math.min(entries.length - 1, at + step))
    entries[next]?.focus()
  }

  const row = (item: Item) => (
    <li key={item.id}>
      <button data-room-entry onClick={() => onOpen(item)} aria-label={`${item.title} — ${creatorOf(item)}`}>
        <span>{item.title}</span>
        <small>{creatorOf(item)}</small>
      </button>
    </li>
  )

  return (
    <div className="room-list-panel" ref={panel} role="region" aria-label={t('The room as a list')} onKeyDown={walk}>
      <div className="room-list-head">
        <div>
          <span className="eyebrow">{t('THE ROOM')}</span>
          <h2>{t('Every shelf, written out')}</h2>
        </div>
        <button className="outline-btn" onClick={onClose}>{t('Back to the room')}</button>
      </div>
      <div className="room-list-body">
        {shelves.map((shelf) => {
          const onIt = shelf.ids.map((id) => byId.get(id)).filter(Boolean) as Item[]
          return (
            <section key={shelf.id} aria-label={shelf.name}>
              <h3>
                {shelf.name}
                <span>{onIt.length} {tp('objects', onIt.length)}</span>
              </h3>
              {onIt.length > 0 ? <ul>{onIt.map(row)}</ul> : <p className="empty-note">{t('An empty shelf — room for what comes next.')}</p>}
            </section>
          )
        })}
        {rest.length > 0 && (
          <section aria-label={t('Not on a shelf yet')}>
            <h3>
              {t('Not on a shelf yet')}
              <span>{rest.length} {tp('objects', rest.length)}</span>
            </h3>
            <ul>{rest.map(row)}</ul>
          </section>
        )}
      </div>
    </div>
  )
}
