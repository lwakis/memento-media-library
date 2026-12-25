import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import type { Item } from '../types'
import { canLookUp } from '../lib/covers'
import { t, count } from '../lib/i18n'
import { describeCandidate, fillFrom, findByIsbn, findWorks, normalizeIsbn, sameTitle, type WorkCandidate } from '../lib/details'

type Props = {
  draft: Partial<Item>
  kind: string
  onFill: (patch: Partial<Item>) => void
  /** how long the title line has to be still before we go looking */
  delay?: number
}

type Phase = 'idle' | 'looking' | 'filled' | 'choose' | 'none'

const FIELDS = ['creator', 'year', 'pages', 'genre', 'detail', 'cover'] as const
/* the form stores an empty seat as an empty string; the old English words still count as empty */
const PLACEHOLDERS: Partial<Record<(typeof FIELDS)[number], string>> = {
  creator: '', year: '', genre: '',
}

const PRINT_KINDS = ['Book', 'Manga', 'Comic']

/** nothing to ask for when every seat is already taken */
export function wantsFilling(draft: Partial<Item>): boolean {
  const fields = PRINT_KINDS.includes(draft.kind || 'Book') ? FIELDS : FIELDS.filter((field) => field !== 'pages')
  return fields.some((field) => {
    const value = (draft[field] as string | undefined) || ''
    return !value.trim() || value === PLACEHOLDERS[field]
  })
}

function facts(work: WorkCandidate): string {
  return [work.author, work.year, work.pages ? `${work.pages} ${t('pp')}` : '', work.genre].filter(Boolean).join(' · ')
}

/**
 * Nobody presses anything: type a title, pause, and the card fills itself in.
 * It only ever writes into empty seats, and it only writes on its own when the
 * title matches exactly — otherwise it asks, in one line, whether to look closer.
 */
export function DetailLookup({ draft, kind, onFill, delay = 800 }: Props) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [works, setWorks] = useState<WorkCandidate[]>([])
  const [open, setOpen] = useState(false)
  const [busyKey, setBusyKey] = useState('')
  const [applied, setApplied] = useState('')
  const [note, setNote] = useState('')

  /* what this lookup wrote, and what those fields held before it touched them */
  const mine = useRef<string[]>([])
  const origin = useRef<Partial<Item> | null>(null)
  const opened = useRef(draft.title || '')
  const asked = useRef('')
  const askedIsbn = useRef('')
  const alive = useRef(true)

  const supported = canLookUp(kind)
  const isbnSupported = PRINT_KINDS.includes(kind)
  const title = (draft.title || '').trim()
  const author = (draft.creator || '').trim()

  useEffect(() => () => { alive.current = false }, [])

  const take = async (work: WorkCandidate) => {
    if (!alive.current) return
    setBusyKey(work.key)
    const base: Partial<Item> = { ...draft }
    mine.current.forEach((field) => delete (base as Record<string, unknown>)[field])

    const description = base.detail || work.key.startsWith('/isbn/') ? '' : await describeCandidate(work)
    if (!alive.current) return

    const { patch, filled, fields } = fillFrom(base, work, description)
    if (fields.length && !origin.current) origin.current = { ...draft }

    onFill(patch)
    mine.current = [...mine.current, ...fields]
    setApplied(work.key)
    setBusyKey('')
    setNote(filled.length
      ? `${t('Filled from')} “${work.title}”${work.author ? ` — ${work.author}` : ''} · ${filled.map((label) => t(label)).join(', ')}`
      : `${t('Nothing missing for')} “${work.title}”.`)
    setPhase('filled')
  }

  const look = async (force = false) => {
    if (!supported || !title) return
    const key = `${title.toLowerCase()}|${author.toLowerCase()}`
    if (!force && key === asked.current) return
    asked.current = key

    setPhase('looking')
    setOpen(false)
    const found = await findWorks({ title, author, kind }, { skipCache: force })
    if (!alive.current) return

    setWorks(found)
    if (!found.length) {
      setPhase('none')
      return
    }
    /* an exact title is the only case where writing without being asked is safe */
    if (sameTitle(found[0].title, title)) await take(found[0])
    else setPhase('choose')
  }

  const lookIsbn = async (isbn: string) => {
    askedIsbn.current = isbn
    setPhase('looking')
    setOpen(false)
    const work = await findByIsbn(isbn)
    if (!alive.current) return
    if (!work) {
      setPhase('none')
      return
    }
    await take(work)
  }

  /* an isbn is a sharper question than a title, so it gets asked first */
  useEffect(() => {
    if (!isbnSupported) return
    const isbn = normalizeIsbn(draft.isbn)
    if (!isbn || isbn === askedIsbn.current) return
    if (!wantsFilling(draft)) return
    const timer = setTimeout(() => { void lookIsbn(isbn) }, delay)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.isbn, isbnSupported, delay])

  /* the title line has to be still before we spend a request on it */
  useEffect(() => {
    if (!supported) return
    if (!title || title.length < 3) return
    if (title === (opened.current || '').trim()) return
    if (!wantsFilling(draft)) return
    const timer = setTimeout(() => { void look() }, delay)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, author, supported, delay])

  const undo = () => {
    const patch: Partial<Item> = {}
    mine.current.forEach((field) => {
      patch[field as keyof Item] = (origin.current?.[field as keyof Item] ?? '') as never
    })
    onFill(patch)
    mine.current = []
    origin.current = null
    asked.current = ''
    setApplied('')
    setOpen(false)
    setNote('')
    setPhase('idle')
  }

  if (!supported) return null
  if (phase === 'idle' && !open) return null

  return (
    <div className="detail-lookup">
      {phase === 'looking' && (
        <p className="lookup-note"><Loader2 size={12} className="spin" /> {t('Looking this one up…')}</p>
      )}

      {phase === 'filled' && (
        <p className="lookup-note">
          {note}
          <button type="button" className="lookup-link" onClick={undo}>{t('Undo')}</button>
          {works.length > 1 && (
            <button type="button" className="lookup-link" onClick={() => setOpen((was) => !was)}>
              {open ? t('Hide editions') : count(works.length, 'editions')}
            </button>
          )}
        </p>
      )}

      {phase === 'choose' && (
        <p className="lookup-note">
          {count(works.length, 'matches')} {t('for')} “{title}”
          <button type="button" className="lookup-link" onClick={() => setOpen((was) => !was)}>
            {open ? t('Hide') : t('Choose')}
          </button>
        </p>
      )}

      {phase === 'none' && (
        <p className="lookup-note">
          {t('Nothing found for')} “{title}”
          <button type="button" className="lookup-link" onClick={() => void look(true)}>{t('Try again')}</button>
        </p>
      )}

      {open && works.length > 0 && (
        <div className="work-list" aria-label={t('Matches')} aria-busy={busyKey !== ''}>
          {works.map((work) => (
            <button
              type="button"
              key={work.key}
              className={`work-row ${applied === work.key ? 'on' : ''}`}
              onClick={() => void take(work)}
              disabled={busyKey !== '' && busyKey !== work.key}
            >
              <span className="work-text">
                <b>{work.title}</b>
                <small>{facts(work) || t('no details')}</small>
              </span>
              <span className="work-take">
                {busyKey === work.key ? <Loader2 size={12} className="spin" /> : applied === work.key ? t('used') : t('use')}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
