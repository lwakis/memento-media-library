import { useEffect, useRef, useState } from 'react'
import { Check, CloudRain, Coffee, Disc3, Flame, Trees, Volume2, VolumeX } from 'lucide-react'
import { AMBIENCE, AMBIENCE_KINDS, createAmbience, readAmbience, type Ambience, type AmbienceEngine } from '../lib/ambience'
import { usePresence } from '../lib/usePresence'
import { t } from '../lib/i18n'
import { KEYS } from '../lib/keys'
import { readRaw, writeRaw } from '../lib/storage'

const ICONS = {
  off: VolumeX,
  rain: CloudRain,
  fire: Flame,
  vinyl: Disc3,
  cafe: Coffee,
  forest: Trees,
}

const KIND_KEY = KEYS.ambience
const VOLUME_KEY = KEYS.ambienceVolume

const readKind = readAmbience

const readVolume = () => {
  const stored = readRaw(VOLUME_KEY)
  if (stored === null) return 0.6
  const value = Number(stored)
  return Number.isFinite(value) && value >= 0 && value <= 1 ? value : 0.6
}

/** a small player that lives above the pages, so the sound follows you around */
export function AmbiencePlayer({ onKindChange, duck = 1 }: { onKindChange?: (kind: Ambience) => void; duck?: number } = {}) {
  const [kind, setKind] = useState<Ambience>(readKind)
  const [volume, setVolumeValue] = useState(readVolume)
  const [open, setOpen] = useState(false)
  const [started, setStarted] = useState(false)
  const engineRef = useRef<AmbienceEngine | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const quiet = Number.isFinite(duck) ? Math.max(0, Math.min(1, duck)) : 1

  const engine = () => {
    if (!engineRef.current) engineRef.current = createAmbience()
    return engineRef.current
  }
  const supported = engine().isSupported()

  useEffect(() => () => engineRef.current?.dispose(), [])
  useEffect(() => {
    const sync = () => { setKind(readKind()); setVolumeValue(readVolume()) }
    window.addEventListener('memento-preferences', sync)
    return () => window.removeEventListener('memento-preferences', sync)
  }, [])
  /* the focus timer lowers the room's sound without changing the saved volume */
  useEffect(() => { engine().setVolume(volume * quiet) }, [volume, quiet])
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    const onPointer = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const choose = async (next: Ambience) => {
    setKind(next)
    onKindChange?.(next)
    writeRaw(KIND_KEY, next)
    if (next === 'off') {
      engine().stop()
      setStarted(false)
      return
    }
    const playing = await engine().play(next)
    setStarted(playing)
    if (!playing) {
      /* keep the choice, but make it clear nothing is playing */
      setStarted(false)
    }
  }

  const changeVolume = (next: number) => {
    setVolumeValue(next)
    engine().setVolume(next * quiet)
    writeRaw(VOLUME_KEY, String(next))
  }

  const toggle = () => {
    if (!open && kind !== 'off' && !started) void choose(kind)
    setOpen(!open)
  }

  const Icon = ICONS[kind]
  const pop = usePresence(open || null)

  return (
    <div className="ambience" ref={rootRef}>
      <button
        className={`ambience-btn ${kind !== 'off' ? 'on' : ''}`}
        aria-label={open ? t('Close ambient sound') : t('Ambient sound')}
        aria-expanded={open}
        title={kind === 'off' ? t('Ambient sound') : `${t(AMBIENCE[kind].label)}${started ? '' : ` · ${t('tap to resume')}`}`}
        onClick={toggle}
      >
        <Icon size={16} />
        {kind !== 'off' && <i className={`ambience-dot ${started ? 'on' : ''}`} aria-hidden="true" />}
      </button>

      {pop.shown && (
          <div className={`ambience-pop ${pop.leaving ? 'leaving' : ''}`}>
            <div className="ambience-head">
              <b>{t('THE SOUND OF THE ROOM')}</b>
              <small>{t('Stay a while.')}</small>
            </div>
            <div className="ambience-list">
              {AMBIENCE_KINDS.map((entry) => {
                const EntryIcon = ICONS[entry]
                return (
                  <button
                    key={entry}
                    className={`ambience-option ${kind === entry ? 'on' : ''}`}
                    aria-pressed={kind === entry}
                    onClick={() => choose(entry)}
                  >
                    <EntryIcon size={14} />
                    <span>
                      {t(AMBIENCE[entry].label)}
                      <small>{t(AMBIENCE[entry].note)}</small>
                    </span>
                    {kind === entry && <Check size={14} />}
                  </button>
                )
              })}
            </div>
            <label className="ambience-volume">
              <Volume2 size={14} />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                aria-label={t('Ambient volume')}
                onChange={(event) => changeVolume(Number(event.target.value))}
              />
              <b>{Math.round(volume * 100)}%</b>
            </label>
            {!supported && <p className="ambience-note">{t('This browser has no Web Audio, so the room stays quiet.')}</p>}
            {supported && kind !== 'off' && !started && <p className="ambience-note">{t('Tap play again to let the sound through.')}</p>}
          </div>
      )}
    </div>
  )
}
