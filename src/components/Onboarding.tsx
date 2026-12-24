import { useEffect, useState } from 'react'
import { BookPlus, Download, Flag, Upload, X } from 'lucide-react'
import { t } from '../lib/i18n'
import { Dialog } from './ui/Dialog'

const STEPS = [
  { icon: BookPlus, title: 'Add your first object', body: 'Give a book, film, game or record a card of its own. Everything else grows from there.' },
  { icon: Upload, title: 'Bring a shelf over', body: 'Already track things in Goodreads or Letterboxd? Import the CSV and skip the typing.' },
  { icon: Download, title: 'Make a copy', body: 'Everything lives in this browser. Export a JSON file now and then — it is the only real backup.' },
  { icon: Flag, title: 'Set a goal', body: 'A yearly target turns the archive into a habit. You can change it whenever you like.' },
] as const

/** A four-step guide shown once per browser. It never blocks the app for long. */
export function Onboarding({
  open,
  sample = false,
  onClose,
  onFinish,
  onAdd,
  onImport,
  onBackup,
  onGoal,
}: {
  open: boolean
  /** the shelves already hold the sample archive — say so instead of pretending they are empty */
  sample?: boolean
  onClose: () => void
  onFinish: () => void
  onAdd: () => void
  onImport: () => void
  onBackup: () => void
  onGoal: () => void
}) {
  const [step, setStep] = useState(0)
  useEffect(() => { if (open) setStep(0) }, [open])
  if (!open) return null
  const current = STEPS[step]
  const Icon = current.icon
  const body = step === 0 && sample
    ? t('The shelves are showing a sample archive. Add your own first object, or clear the sample and start empty.')
    : t(current.body)
  const next = () => {
    if (step === STEPS.length - 1) {
      onFinish()
      onAdd()
    } else {
      setStep((value) => value + 1)
    }
  }
  return (
    <Dialog open={open} onClose={onClose} label={t('Welcome guide')} className="onboarding-card">
        <button className="close-btn" aria-label={t('Skip guide')} onClick={onClose}><X size={16} /></button>
        <div className="eyebrow">{t('FIRST STEPS')} · {step + 1} / {STEPS.length}</div>
        <Icon size={28} aria-hidden="true" />
        <h2>{t(current.title)}</h2>
        <p>{body}</p>
        <div className="onboarding-hints">
          <button className="text-link" onClick={onImport}>{t('Go to import →')}</button>
          <button className="text-link" onClick={onBackup}>{t('Download a backup now')}</button>
          <button className="text-link" onClick={onGoal}>{t('Go to goal →')}</button>
        </div>
        <div className="onboarding-actions">
          <button className="text-link" onClick={onClose}>{t('Skip guide')}</button>
          <button className="add-btn" onClick={next}>{step === STEPS.length - 1 ? t('Start adding') : t('Next')}</button>
        </div>
    </Dialog>
  )
}
