import { useEffect, useState } from 'react'
import { ArrowRight, Compass, MousePointerClick, SlidersHorizontal, X } from 'lucide-react'
import { t } from '../lib/i18n'

const STEPS = [
  {
    icon: Compass,
    title: 'Walk around the room',
    body: 'Drag to look, scroll to move closer. The camera settles on its own.',
  },
  {
    icon: MousePointerClick,
    title: 'Everything is clickable',
    body: 'Click a book, a record or a figurine to open it. Drag the furniture to move it.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Make it yours',
    body: 'Customize holds the bookcase, the light and what stands on every shelf.',
  },
]

type Props = {
  open: boolean
  onClose: () => void
  onFinish: () => void
}

/**
 * The room used to explain itself with one 9px line that never went away.
 * This shows the same three things once, then gets out of the way for good.
 */
export function RoomTour({ open, onClose, onFinish }: Props) {
  const [step, setStep] = useState(0)
  const last = step === STEPS.length - 1
  const Current = STEPS[step].icon

  useEffect(() => {
    if (open) setStep(0)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="room-tour" role="dialog" aria-label={t('A quick look around')} aria-live="polite">
      <button className="tour-close" aria-label={t('Skip the tour')} onClick={onFinish}><X size={14} /></button>
      <div className="tour-icon"><Current size={20} /></div>
      <div className="tour-text">
        <b>{t(STEPS[step].title)}</b>
        <p>{t(STEPS[step].body)}</p>
      </div>
      <div className="tour-foot">
        <div className="tour-dots" aria-hidden="true">
          {STEPS.map((s, i) => <i key={s.title} className={i === step ? 'on' : ''} />)}
        </div>
        <div className="tour-actions">
          <button className="tour-skip" onClick={onFinish}>{t('Skip')}</button>
          <button
            className="tour-next"
            onClick={() => (last ? onFinish() : setStep(step + 1))}
          >
            {last ? t('Start looking') : t('Next')} <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
