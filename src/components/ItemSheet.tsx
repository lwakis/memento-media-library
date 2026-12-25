import { useState, type Dispatch, type RefObject, type SetStateAction } from 'react'
import type { Item, Kind } from '../types'
import { coverFallback } from '../data/collection'
import { formatShort, today, withDates } from '../lib/dates'
import { normalizeIsbn } from '../lib/details'
import { t } from '../lib/i18n'
import { FIELD_LABELS, hasIssues, validateDraft, type DraftIssues } from '../lib/validate'
import { SheetModal } from './SheetModal'

/**
 * The add/edit sheet owns its draft, validation and duplicate check.
 * Typing stays inside this component, so the archive and the 3D room around it
 * never re-render on every keystroke.
 */
export function ItemSheet({
  sheet,
  initial,
  leaving,
  formRef,
  onClose,
  items,
  scanSupported,
  onSave,
  onOpenDupe,
  notify,
}: {
  sheet: 'add' | 'edit'
  initial: Partial<Item>
  leaving: boolean
  formRef: RefObject<HTMLDivElement>
  onClose: () => void
  items: Item[]
  scanSupported: boolean
  onSave: (entry: Item, isNew: boolean) => void
  onOpenDupe: (item: Item) => void
  notify: (text: string, tone?: 'error') => void
}) {
  const [draft, setDraft] = useState<Partial<Item>>(initial)
  const [issues, setIssues] = useState<DraftIssues>({})
  const [dupe, setDupe] = useState<Item | null>(null)
  const onDraft: Dispatch<SetStateAction<Partial<Item>>> = setDraft

  const scanIsbn = async () => {
    const Detector = (window as unknown as {
      BarcodeDetector?: new (options: { formats: string[] }) => { detect: (source: unknown) => Promise<{ rawValue: string }[]> }
    }).BarcodeDetector
    if (!Detector) { notify(t('Barcode scanning is not available in this browser')); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      try {
        const detector = new Detector({ formats: ['ean_13', 'ean_8', 'isbn'] })
        const video = document.createElement('video')
        video.srcObject = stream
        await video.play()
        const codes = await detector.detect(video)
        const isbn = normalizeIsbn(codes[0]?.rawValue || '')
        if (isbn) { setDraft((current) => ({ ...current, isbn })); notify(`${t('Scanned')} ${isbn}`) }
        else notify(t('No barcode found — try again'))
      } finally {
        /* the camera is a system resource: release it on every path, including failure */
        stream.getTracks().forEach((track) => track.stop())
      }
    } catch { notify(t('Camera access was not granted')) }
  }

  const saveDraft = (force = false) => {
    const title = (draft.title || '').trim()
    const foundIssues = validateDraft(draft)
    if (hasIssues(foundIssues)) {
      setIssues(foundIssues)
      /* say which field is wrong and put the cursor in it, not just "check the form" */
      const first = (Object.keys(foundIssues) as (keyof DraftIssues)[]).find((key) => foundIssues[key])
      if (first) {
        notify(`${t(FIELD_LABELS[first])}: ${t(foundIssues[first]!)}`, 'error')
        window.setTimeout(() => document.getElementById(`field-${first}`)?.focus(), 30)
      }
      return
    }
    setIssues({})
    const kind = (draft.kind || 'Book') as Kind
    if (!draft.id && !force) {
      const twin = items.find((item) => item.title.trim().toLowerCase() === title.toLowerCase() && item.kind === kind)
      if (twin) { setDupe(twin); return }
    }
    const base: Item = {
      id: draft.id || `custom-${Date.now()}`,
      title,
      kind,
      creator: draft.creator || '',
      year: draft.year || '',
      cover: draft.cover || coverFallback,
      spine: draft.spine || '#9b7955',
      status: draft.status || 'Want to read',
      rating: draft.rating || 0,
      detail: draft.detail || '',
      genre: draft.genre || '',
      genres: draft.genres,
      date: draft.date || formatShort(today()),
      progress: draft.progress || 0,
      color: draft.spine || '#9b7955',
      tags: draft.tags?.length ? draft.tags : undefined,
      series: draft.series?.trim() || undefined,
      volume: draft.volume || undefined,
      notes: draft.notes,
      pages: draft.pages || undefined,
      platform: draft.platform,
      addedAt: draft.addedAt || today(),
      reads: draft.reads,
      started: draft.started,
      finished: draft.finished,
      isbn: draft.isbn?.trim() || undefined,
      publisher: draft.publisher?.trim() || undefined,
      language: draft.language?.trim() || undefined,
      format: draft.format?.trim() || undefined,
      location: draft.location?.trim() || undefined,
      loanedTo: draft.loanedTo?.trim() || undefined,
      price: draft.price?.trim() || undefined,
      customFields: draft.customFields?.length ? draft.customFields : undefined,
      media: draft.media?.length ? draft.media : undefined,
    }
    /* the form keeps one pair of dates — it writes them into the latest reading */
    const entry = withDates(base, draft.started, draft.finished)
    onSave(entry, !draft.id)
  }

  return (
    <SheetModal
      sheet={sheet}
      leaving={leaving}
      formRef={formRef}
      onClose={onClose}
      items={items}
      draft={draft}
      onDraft={onDraft}
      issues={issues}
      dupe={dupe}
      scanSupported={scanSupported}
      onScan={() => void scanIsbn()}
      onPasteError={() => notify(t('Clipboard is not available here'), 'error')}
      onOpenDupe={onOpenDupe}
      onSaveDraft={saveDraft}
      onNotify={notify}
    />
  )
}
