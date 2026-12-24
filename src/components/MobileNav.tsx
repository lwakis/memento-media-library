import { useState } from 'react'
import { Armchair, BookOpen, CalendarDays, CircleHelp, Home, Layers3, Library, MoreHorizontal, Quote, Settings, TrendingUp, X } from 'lucide-react'
import { t } from '../lib/i18n'
import { Dialog } from './ui/Dialog'

const MAIN: { label: string; icon: typeof Home }[] = [
  { label: 'The Room', icon: Armchair },
  { label: 'Home', icon: Home },
  { label: 'Library', icon: BookOpen },
  { label: 'My Shelves', icon: Library },
]

/* no Favorites here: it was removed from the sidebar, and the 5★ toggle does its job */
const MORE: { label: string; icon: typeof Home }[] = [
  { label: 'Smart lists', icon: Layers3 },
  { label: 'Timeline', icon: CalendarDays },
  { label: 'Notes', icon: Quote },
  { label: 'Statistics', icon: TrendingUp },
  { label: 'About', icon: CircleHelp },
  { label: 'Settings', icon: Settings },
]

const LIBRARY = ['Library', 'Books & Manga', 'Movies & TV', 'Games', 'Music']

/** on a phone the sidebar becomes a bar at the bottom and one sheet for the rest */
export function MobileNav({ page, onGo }: { page: string; onGo: (label: string) => void }) {
  const [open, setOpen] = useState(false)
  const active = (label: string) => (label === 'Library' ? LIBRARY.includes(page) : page === label)
  const inMore = MORE.some((entry) => entry.label === page)

  return (
    <nav className="mobile-nav" aria-label={t('Main')}>
      {MAIN.map((entry) => (
        <button key={entry.label} className={`mobile-tab ${active(entry.label) ? 'on' : ''}`} onClick={() => onGo(entry.label)} aria-current={active(entry.label) ? 'page' : undefined}>
          <entry.icon size={20} />
          <span>{t(entry.label === 'My Shelves' ? 'Shelves' : entry.label === 'The Room' ? 'Room' : entry.label)}</span>
        </button>
      ))}
      <button className={`mobile-tab ${inMore || open ? 'on' : ''}`} onClick={() => setOpen(true)} aria-expanded={open}>
        <MoreHorizontal size={20} />
        <span>{t('More')}</span>
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} label={t('More screens')} className="mobile-more" backdropClassName="mobile-more-backdrop">
            <div className="mobile-more-head">
              <span className="eyebrow">{t('MORE OF YOUR ARCHIVE')}</span>
              <button className="close-btn" aria-label={t('Close')} onClick={() => setOpen(false)}>
                <X size={16} />
              </button>
            </div>
            {MORE.map((entry) => (
              <button
                key={entry.label}
                className={`mobile-more-row ${page === entry.label ? 'on' : ''}`}
                onClick={() => {
                  setOpen(false)
                  onGo(entry.label)
                }}
              >
                <entry.icon size={16} />
                {t(entry.label)}
              </button>
            ))}
      </Dialog>
    </nav>
  )
}
