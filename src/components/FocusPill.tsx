import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'
import { t, tp } from '../lib/i18n'

const secondsLeft = (until: number) => Math.max(0, Math.ceil((until - Date.now()) / 1000))

/**
 * The little countdown on the room floor. It ticks on its own once a second so
 * a twenty-five minute session does not re-render the whole archive four times
 * a second just to move the digits.
 */
export function FocusPill({
  phase,
  until,
  sessions,
  onStop,
}: {
  phase: 'work' | 'rest'
  until: number
  sessions: number
  onStop: () => void
}) {
  const [left, setLeft] = useState(() => secondsLeft(until))

  useEffect(() => {
    setLeft(secondsLeft(until))
    const id = window.setInterval(() => setLeft(secondsLeft(until)), 1000)
    return () => window.clearInterval(id)
  }, [until])

  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')

  return (
    <div className="sit-pill focus-pill">
      <Timer size={14} />
      <span>
        {phase === 'work' ? t('Focusing') : t('A short break')} · {mm}:{ss}{' '}
        <b className="focus-count">{sessions} {tp('sessions', sessions)} {t('today')}</b>
      </span>
      <button onClick={onStop}>{t('Stop')}</button>
    </div>
  )
}
