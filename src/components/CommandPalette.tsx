import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Dialog } from './ui/Dialog'
import { SearchField } from './ui/Field'
import { filterCommands, type Command } from '../lib/commands'
import { t } from '../lib/i18n'

/** Everything the app can do, one keystroke away. */
export function CommandPalette({ open, commands, onClose }: { open: boolean; commands: Command[]; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const shown = useMemo(() => filterCommands(commands, query), [commands, query])

  useEffect(() => {
    if (!open) { setQuery(''); setActive(0) }
  }, [open])

  /* the active row can sit below the fold on a long list */
  useEffect(() => {
    if (!open) return
    const row = listRef.current?.children[active] as HTMLElement | undefined
    row?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active, query])

  const run = (command: Command) => {
    onClose()
    command.run()
  }

  /* the whole dialog listens, so typing in the field and arrowing through the list are one gesture */
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!shown.length) return
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive((index) => (index + 1) % shown.length) }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((index) => (index - 1 + shown.length) % shown.length) }
    else if (event.key === 'Home') { event.preventDefault(); setActive(0) }
    else if (event.key === 'End') { event.preventDefault(); setActive(shown.length - 1) }
    else if (event.key === 'Enter') { event.preventDefault(); run(shown[Math.min(active, shown.length - 1)]) }
  }

  return (
    <Dialog open={open} onClose={onClose} label={t('Command palette')} className="form-modal command-palette" showClose initialFocus={inputRef}>
      <div className="modal-head">
        <div>
          <div className="eyebrow">{t('COMMANDS')}</div>
          <h2>{t('Where to next?')}</h2>
        </div>
      </div>
      <div onKeyDown={onKey}>
        <SearchField
          label={t('Find a command')}
          value={query}
          onChange={(value) => { setQuery(value); setActive(0) }}
          placeholder={t('Type a command or a screen…')}
          inputRef={inputRef}
        />
        <ul ref={listRef} className="work-list command-list" role="listbox" aria-label={t('Commands')}>
          {shown.map((command, index) => (
            <li key={command.id} role="presentation">
              <button type="button" role="option" aria-selected={index === active} className={`command-row ${index === active ? 'on' : ''}`} onClick={() => run(command)}>
                <span><b>{t(command.label)}</b><small>{t(command.hint)}</small></span>
                <em>{t(command.group)}</em>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="empty-note">{t('No command matches that.')}</li>}
        </ul>
      </div>
    </Dialog>
  )
}
