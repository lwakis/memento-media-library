import type { Dispatch, RefObject, SetStateAction } from 'react'
import { Check, Plus, ScanLine, Search, X } from 'lucide-react'
import type { Item, Kind, Shelf } from '../types'
import { types } from '../data/collection'
import { t } from '../lib/i18n'
import { FIELD_LABELS, hasIssues, type DraftIssues } from '../lib/validate'
import { Cover } from './shelf'
import { PasteButton } from './PasteButton'
import { DetailLookup } from './DetailLookup'
import { CoverField } from './CoverField'
import { MediaSourceField } from './MediaSourceField'
import { TagEditor } from './TagEditor'

/** The three faces of one sheet: a shelf, the list that fills it, and the object itself. */
export type Sheet = 'add' | 'edit' | 'shelf' | 'fill'

const STATUSES = ['Want to read', 'Reading', 'Completed', 'Want to watch', 'Watching', 'Playing', 'Backlog', 'Dropped', 'In rotation']
const RATINGS = [0, 1, 2, 3, 4, 5]
const FORMATS = ['Hardback', 'Paperback', 'Ebook', 'Audiobook', 'Box set', 'Vinyl', 'Blu-ray', 'DVD', 'Cartridge', 'Other']

type Props = {
  sheet: Sheet
  leaving: boolean
  formRef: RefObject<HTMLDivElement>
  onClose: () => void
  /* the shelf form — only passed when that face is open */
  shelfEdit?: string | null
  shelfName?: string
  onShelfName?: (value: string) => void
  shelfDesc?: string
  onShelfDesc?: (value: string) => void
  onSaveShelf?: () => void
  /* the fill-shelf list */
  pickQuery?: string
  onPickQuery?: (value: string) => void
  currentShelf?: Shelf
  pickMatches?: Item[]
  onToggleOnShelf?: (id: string) => void
  items: Item[]
  /* the object form — only passed when that face is open */
  draft?: Partial<Item>
  onDraft?: Dispatch<SetStateAction<Partial<Item>>>
  issues?: DraftIssues
  dupe?: Item | null
  scanSupported?: boolean
  onScan?: () => void
  onPasteError?: () => void
  onOpenDupe?: (item: Item) => void
  onSaveDraft?: (another?: boolean) => void
  onNotify?: (text: string, tone?: 'error') => void
}

export function SheetModal({
  sheet, leaving, formRef, onClose,
  shelfEdit, shelfName, onShelfName, shelfDesc, onShelfDesc, onSaveShelf,
  pickQuery, onPickQuery, currentShelf, pickMatches, onToggleOnShelf, items,
  draft = {}, onDraft, issues = {}, dupe = null, scanSupported = false, onScan, onPasteError, onOpenDupe, onSaveDraft, onNotify,
}: Props) {
  const eyebrow = sheet === 'shelf'
    ? (shelfEdit ? 'EDIT THIS SHELF' : 'MAKE ROOM')
    : sheet === 'fill' ? 'FILL THIS SHELF' : 'GROW YOUR ARCHIVE'
  const heading = sheet === 'shelf'
    ? (shelfEdit ? 'A little reshuffle.' : 'A new little room.')
    : sheet === 'fill' ? 'Choose what goes here.' : sheet === 'edit' ? 'Refine this memory.' : 'What are we adding?'

  const set = (patch: Partial<Item>) => onDraft?.((current) => ({ ...current, ...patch }))
  const setCustom = (index: number, patch: { label?: string; value?: string }) =>
    onDraft?.((current) => ({
      ...current,
      customFields: (current.customFields ?? []).map((field, at) => (at === index ? { ...field, ...patch } : field)),
    }))

  return (
    <div className={`modal-backdrop ${leaving ? 'leaving' : ''}`} aria-hidden={leaving || undefined} onClick={onClose}>
      <div ref={formRef} role="dialog" aria-modal="true" aria-labelledby="form-title" className="form-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="eyebrow">{t(eyebrow)}</div>
            <h2 id="form-title">{t(heading)}</h2>
          </div>
          <button className="close-btn" aria-label={t('Close')} onClick={onClose}><X size={20} /></button>
        </div>

        {sheet === 'shelf' ? (
          <div className="form-fields">
            <label>{t('Shelf name')}<input value={shelfName ?? ''} onChange={(event) => onShelfName?.(event.target.value)} placeholder={t('e.g. Films for rainy days')} /></label>
            <label>{t('A little description')}<input value={shelfDesc ?? ''} onChange={(event) => onShelfDesc?.(event.target.value)} placeholder={t('What belongs here?')} /></label>
            <button className="add-btn full" onClick={onSaveShelf}>{shelfEdit ? t('Save changes') : t('Create shelf')}</button>
          </div>
        ) : sheet === 'fill' ? (
          <div className="fill-modal">
            <div className="fill-search">
              <Search size={16} />
              <input value={pickQuery ?? ''} onChange={(event) => onPickQuery?.(event.target.value)} placeholder={t('Search your collection…')} autoFocus />
            </div>
            <p className="fill-hint">
              <b>{currentShelf?.ids.length ?? 0}</b> {t('on')} {currentShelf?.name ?? t('this shelf')}. {t('Click an object to add or remove it — changes save as you go.')}
            </p>
            <div className="fill-list">
              {(pickMatches ?? []).map((item) => {
                const on = !!currentShelf?.ids.includes(item.id)
                return (
                  <button key={item.id} className={`fill-row ${on ? 'on' : ''}`} onClick={() => onToggleOnShelf?.(item.id)}>
                    <Cover item={item} />
                    <span className="fill-row-text"><b>{item.title}</b><small>{item.creator} · {item.kind}</small></span>
                    <span className="fill-check">{on ? <Check size={14} /> : <Plus size={14} />}</span>
                  </button>
                )
              })}
              {items.length === 0 && <p className="empty-note">{t('Your archive is empty. Add an object first, or restore the sample archive.')}</p>}
              {items.length > 0 && (pickMatches ?? []).length === 0 && <p className="empty-note">{t('No objects match')} “{pickQuery ?? ''}”.</p>}
            </div>
            <div className="fill-actions"><button className="add-btn full" onClick={onClose}>{t('Done')}</button></div>
          </div>
        ) : (
          <div className="form-fields">
            {hasIssues(issues) && (
              <div className="form-errors" role="alert">
                {(Object.entries(issues) as [string, string][]).map(([field, message]) => (
                  <p key={field}><b>{t(FIELD_LABELS[field] ?? field)}:</b> {t(message)}</p>
                ))}
              </div>
            )}
            <label>{t('Title')}<input id="field-title" value={draft.title || ''} onChange={(event) => set({ title: event.target.value })} placeholder={t('Title of the work')} /></label>
            <PasteButton
              onPaste={(pasted) => onDraft?.((current) => ({
                ...current,
                title: pasted.title || current.title || '',
                creator: pasted.creator || current.creator || '',
                isbn: pasted.isbn || current.isbn,
                detail: pasted.url ? [current.detail, pasted.url].filter(Boolean).join('\n') : current.detail,
              }))}
              onError={onPasteError}
            />
            <DetailLookup draft={draft} kind={draft.kind || 'Book'} onFill={(patch) => onDraft?.((current) => ({ ...current, ...patch }))} />
            <div className="field-pair">
              <label>{t('Media type')}<select value={draft.kind || 'Book'} onChange={(event) => set({ kind: event.target.value as Kind })}>{types.map((kind) => <option key={kind} value={kind}>{t(kind)}</option>)}</select></label>
              <label>{t('Year')}<input id="field-year" value={draft.year || ''} onChange={(event) => set({ year: event.target.value })} placeholder="2026" /></label>
            </div>
            <label>{t('Author / creator')}<input value={draft.creator || ''} onChange={(event) => set({ creator: event.target.value })} placeholder={t('Who made it?')} /></label>
            <CoverField value={draft.cover || ''} title={draft.title || ''} author={draft.creator || ''} kind={draft.kind || 'Book'} onChange={(url) => set({ cover: url })} />
            <MediaSourceField attachments={draft.media ?? []} kind={draft.kind || 'Book'} onChange={(media) => set({ media: media.length ? media : undefined })} notify={onNotify} />
            <div className="field-pair">
              <label>{t('Status')}<select value={draft.status || 'Want to read'} onChange={(event) => set({ status: event.target.value })}>{STATUSES.map((status) => <option key={status} value={status}>{t(status)}</option>)}</select></label>
              <label>{t('Personal rating')}<select value={draft.rating || 0} onChange={(event) => set({ rating: Number(event.target.value) })}>{RATINGS.map((n) => <option key={n} value={n}>{n === 0 ? t('Not rated') : `${n} / 5`}</option>)}</select></label>
            </div>
            <div className="field-pair">
              <label>{t('Pages')}<input id="field-pages" value={draft.pages || ''} onChange={(event) => set({ pages: event.target.value })} placeholder="412 / 604" /></label>
              <label>{t('Genre')}<input value={draft.genre || ''} onChange={(event) => set({ genre: event.target.value })} placeholder={t('e.g. Science fiction')} /></label>
            </div>
            <label>{t('Genres (comma separated)')}<input value={(draft.genres ?? []).join(', ')} onChange={(event) => set({ genres: event.target.value.split(',').map((part) => part.trim()).filter(Boolean).slice(0, 6) })} /></label>
            <div className="field-pair">
              <label>{t('Series')}<input value={draft.series || ''} onChange={(event) => set({ series: event.target.value })} placeholder="e.g. Berserk" /></label>
              <label>{t('Volume')}<input type="number" min="1" value={draft.volume ?? ''} onChange={(event) => set({ volume: event.target.value ? Number(event.target.value) : undefined })} placeholder="1" /></label>
            </div>
            <details className="more-details">
              <summary>{t('More details')}</summary>
              <div className="field-pair">
                <label>
                  {t('ISBN')}
                  <input id="field-isbn" value={draft.isbn || ''} onChange={(event) => set({ isbn: event.target.value })} placeholder="9780143127796" />
                  {scanSupported && <button type="button" className="text-link scan-btn" onClick={onScan}><ScanLine size={12} /> {t('Scan barcode')}</button>}
                </label>
                <label>{t('Publisher')}<input value={draft.publisher || ''} onChange={(event) => set({ publisher: event.target.value })} placeholder={t('Who printed it')} /></label>
              </div>
              <div className="field-pair">
                <label>{t('Format')}<select value={draft.format || ''} onChange={(event) => set({ format: event.target.value || undefined })}><option value="">{t('Not set')}</option>{FORMATS.map((format) => <option key={format} value={format}>{t(format)}</option>)}</select></label>
                <label>{t('Language of the edition')}<input value={draft.language || ''} onChange={(event) => set({ language: event.target.value })} placeholder="e.g. English" /></label>
              </div>
              <div className="field-pair">
                <label>{t('Where it lives')}<input value={draft.location || ''} onChange={(event) => set({ location: event.target.value })} placeholder={t('e.g. Living room, top shelf')} /></label>
                <label>{t('Lent to')}<input value={draft.loanedTo || ''} onChange={(event) => set({ loanedTo: event.target.value })} placeholder={t('Who has it?')} /></label>
              </div>
              <div className="field-pair">
                <label>{t('What it cost')}<input id="field-price" value={draft.price || ''} onChange={(event) => set({ price: event.target.value })} placeholder={t('e.g. 18 €')} /></label>
                <span className="field-spacer" />
              </div>
              <div className="custom-fields">
                <span className="panel-label">{t('Custom fields')}</span>
                {(draft.customFields ?? []).map((field, index) => (
                  <div className="custom-row" key={`${index}-${field.label}`}>
                    <input aria-label={t('Field name')} placeholder={t('Field name')} value={field.label} onChange={(event) => setCustom(index, { label: event.target.value })} />
                    <input aria-label={t('Value')} placeholder={t('Value')} value={field.value} onChange={(event) => setCustom(index, { value: event.target.value })} />
                    <button className="text-link" onClick={() => onDraft?.((current) => ({ ...current, customFields: (current.customFields ?? []).filter((_, at) => at !== index) }))}>{t('Remove')}</button>
                  </div>
                ))}
                <button className="text-link" onClick={() => onDraft?.((current) => ({ ...current, customFields: [...(current.customFields ?? []), { label: '', value: '' }] }))}><Plus size={12} /> {t('Add a field')}</button>
              </div>
            </details>
            <div className="form-tags">
              <span>{t('Tags')}</span>
              <TagEditor tags={draft.tags} library={items} onChange={(next) => set({ tags: next })} />
            </div>
            <div className="field-pair">
              <label>{t('Started')}<input type="date" value={draft.started || ''} onChange={(event) => set({ started: event.target.value })} /></label>
              <label>{t('Finished')}<input type="date" value={draft.finished || ''} onChange={(event) => set({ finished: event.target.value })} /></label>
            </div>
            <label>{t('Description')}<textarea value={draft.detail || ''} onChange={(event) => set({ detail: event.target.value })} placeholder={t('A note about this one...')} /></label>
            {dupe && (
              <div className="dupe-note" role="alert">
                <span>“{dupe.title}” {t('is already in your archive.')}</span>
                <button className="text-link" onClick={() => onOpenDupe?.(dupe)}>{t('Open it')}</button>
                <button className="text-link" onClick={() => onSaveDraft?.(true)}>{t('Add another copy')}</button>
              </div>
            )}
            <button className="add-btn full" onClick={() => onSaveDraft?.()}><Check size={14} /> {sheet === 'edit' ? t('Save changes') : t('Add to archive')}</button>
          </div>
        )}
      </div>
    </div>
  )
}
