import { useEffect, useMemo, useRef, useState } from 'react'
import { Maximize, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react'
import type { Item, MediaAttachment } from '../types'
import { t } from '../lib/i18n'
import { getMediaBlob } from '../lib/mediaStore'
import { formatClock, readReadingState, readingKey, saveReadingState } from '../lib/reader'

type LoadedTrack = { attachment: MediaAttachment; url: string }

/** a compact record player that lives over the room, so the turntable stays in view */
export function RoomPlayer({ item, autoPlay = false, onClose, onOpenViewer, onProgress }: {
  item: Item
  autoPlay?: boolean
  onClose: () => void
  onOpenViewer?: () => void
  onProgress?: (percent: number) => void
}) {
  const media = useMemo(() => (item.media ?? []).filter((entry) => entry.role === 'audio'), [item.media])
  const [tracks, setTracks] = useState<LoadedTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState('')
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>('off')
  const [shuffle, setShuffle] = useState(false)
  const mediaRef = useRef<HTMLAudioElement | null>(null)
  const wantPlay = useRef(autoPlay)
  const lastSaveRef = useRef(0)

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []
    setLoading(true)
    setTracks([])
    setSelectedId('')
    void (async () => {
      const loaded: LoadedTrack[] = []
      for (const attachment of media) {
        if (attachment.storage === 'url' && attachment.url) {
          loaded.push({ attachment, url: attachment.url })
          continue
        }
        const blob = await getMediaBlob(attachment.id)
        if (!blob) continue
        const url = URL.createObjectURL(blob)
        urls.push(url)
        loaded.push({ attachment, url })
      }
      if (cancelled) {
        urls.forEach((url) => URL.revokeObjectURL(url))
        return
      }
      setTracks(loaded)
      setSelectedId(loaded[0]?.attachment.id ?? '')
      setLoading(false)
    })()
    return () => {
      cancelled = true
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [item.id, media])

  const active = tracks.find((track) => track.attachment.id === selectedId) ?? tracks[0]
  const activeId = active?.attachment.id ?? ''
  const stateKey = active ? readingKey(item.id, active.attachment.id) : ''
  const index = tracks.indexOf(active)
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(tracks.length - 1, next))
    if (clamped === index) return
    setSelectedId(tracks[clamped].attachment.id)
    onProgress?.(Math.round(((clamped + 1) / tracks.length) * 100))
  }
  const goRandom = () => {
    if (tracks.length < 2) return
    let next = index
    while (next === index) next = Math.floor(Math.random() * tracks.length)
    setSelectedId(tracks[next].attachment.id)
    onProgress?.(Math.round(((next + 1) / tracks.length) * 100))
  }

  useEffect(() => {
    setCurrentTime(0)
    setDuration(0)
    setPlaying(false)
    const element = mediaRef.current
    if (!element || !active) return
    element.volume = volume
    element.muted = muted
    if (wantPlay.current) {
      try {
        const result = element.play()
        if (result && typeof result.catch === 'function') void result.catch(() => {})
      } catch { /* autoplay may be refused */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId])

  useEffect(() => () => {
    const element = mediaRef.current
    if (!element || !stateKey) return
    const time = Number.isFinite(element.currentTime) ? element.currentTime : 0
    saveReadingState(stateKey, { time, trackId: activeId })
  }, [stateKey, activeId])

  useEffect(() => {
    if (!active || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    try {
      if (typeof MediaMetadata !== 'undefined') {
        session.metadata = new MediaMetadata({ title: active.attachment.name, artist: item.title, album: item.title })
      }
      session.playbackState = playing ? 'playing' : 'paused'
      session.setActionHandler('play', () => {
        wantPlay.current = true
        const element = mediaRef.current
        if (element) {
          try {
            const result = element.play()
            if (result && typeof result.catch === 'function') void result.catch(() => {})
          } catch { /* ignore */ }
        }
      })
      session.setActionHandler('pause', () => { wantPlay.current = false; mediaRef.current?.pause() })
      session.setActionHandler('previoustrack', () => go(index - 1))
      session.setActionHandler('nexttrack', () => { if (shuffle) goRandom(); else go(index + 1) })
      session.setActionHandler('seekbackward', () => {
        const element = mediaRef.current
        if (element) element.currentTime = Math.max(0, (element.currentTime || 0) - 10)
      })
      session.setActionHandler('seekforward', () => {
        const element = mediaRef.current
        if (element) element.currentTime = Math.min(element.duration || Infinity, (element.currentTime || 0) + 10)
      })
    } catch { /* unsupported action */ }
    return () => {
      try {
        session.setActionHandler('play', null)
        session.setActionHandler('pause', null)
        session.setActionHandler('previoustrack', null)
        session.setActionHandler('nexttrack', null)
        session.setActionHandler('seekbackward', null)
        session.setActionHandler('seekforward', null)
      } catch { /* ignore */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, item.title, index, tracks.length, shuffle, playing])

  if (loading) {
    return <div className="room-player room-player-empty" role="status"><span>{t('Opening…')}</span></div>
  }
  if (!active) {
    return (
      <div className="room-player room-player-empty" role="alert">
        <span>{t('No playable source is attached.')}</span>
        <button type="button" className="room-player-close" aria-label={t('Close room player')} onClick={onClose}><X size={14} /></button>
      </div>
    )
  }

  const saveTime = () => {
    const element = mediaRef.current
    if (!element || !stateKey) return
    const time = Number.isFinite(element.currentTime) ? element.currentTime : 0
    saveReadingState(stateKey, { time, trackId: active.attachment.id })
  }
  const playPause = () => {
    const element = mediaRef.current
    if (!element) return
    if (element.paused) {
      wantPlay.current = true
      try {
        const result = element.play()
        if (result && typeof result.catch === 'function') void result.catch(() => {})
      } catch { /* autoplay may be refused */ }
    } else {
      wantPlay.current = false
      element.pause()
    }
  }
  const seek = (next: number) => {
    const element = mediaRef.current
    if (!element) return
    const max = Number.isFinite(element.duration) && element.duration > 0 ? element.duration : duration
    const value = Math.max(0, Math.min(max || 0, next))
    element.currentTime = value
    setCurrentTime(value)
  }
  const ended = () => {
    saveTime()
    if (repeat === 'one') {
      const element = mediaRef.current
      if (element) {
        element.currentTime = 0
        try {
          const result = element.play()
          if (result && typeof result.catch === 'function') void result.catch(() => {})
        } catch { /* ignore */ }
      }
      return
    }
    if (repeat === 'all' || index < tracks.length - 1) {
      if (shuffle) goRandom()
      else if (index < tracks.length - 1) go(index + 1)
      else go(0)
      return
    }
    wantPlay.current = false
    onProgress?.(100)
  }
  const cycleRepeat = () => setRepeat((value) => value === 'off' ? 'all' : value === 'all' ? 'one' : 'off')
  const toggleMute = () => {
    setMuted((value) => {
      const next = !value
      if (mediaRef.current) mediaRef.current.muted = next
      return next
    })
  }
  const changeVolume = (value: number) => {
    setVolume(value)
    if (mediaRef.current) {
      mediaRef.current.volume = value
      if (value > 0 && muted) {
        mediaRef.current.muted = false
        setMuted(false)
      }
    }
  }
  const handleLoadedMetadata = () => {
    const element = mediaRef.current
    if (!element) return
    const nextDuration = Number.isFinite(element.duration) ? element.duration : 0
    setDuration(nextDuration)
    element.volume = volume
    element.muted = muted
    const saved = stateKey ? readReadingState(stateKey) : null
    const resume = saved?.time ?? 0
    if (resume > 5 && (!nextDuration || resume < nextDuration - 5)) {
      element.currentTime = resume
      setCurrentTime(resume)
    }
  }
  const handleTimeUpdate = () => {
    const element = mediaRef.current
    if (!element) return
    setCurrentTime(element.currentTime || 0)
    const now = Date.now()
    if (now - lastSaveRef.current > 5000) {
      lastSaveRef.current = now
      saveTime()
    }
  }
  const repeatLabel = repeat === 'off' ? t('Repeat off') : repeat === 'all' ? t('Repeat all') : t('Repeat one')

  return (
    <div className="room-player" role="region" aria-label={t('Room player')}>
      <div className={`room-player-disc ${playing ? 'spinning' : ''}`} aria-hidden="true">
        {item.cover ? <img src={item.cover} alt="" /> : <span className="room-player-label" />}
      </div>
      <div className="room-player-body">
        <div className="room-player-head">
          <span className="eyebrow">{t('ON THE TURNTABLE')}</span>
          <button type="button" className="room-player-close" aria-label={t('Close room player')} onClick={onClose}><X size={14} /></button>
        </div>
        <strong className="room-player-title">{item.title}</strong>
        <span className="room-player-track">{active.attachment.name}</span>
        <div className="room-player-progress">
          <span>{formatClock(currentTime)}</span>
          <input
            type="range"
            aria-label={t('Track position')}
            min={0}
            max={Math.max(1, Math.round(duration || 0))}
            step={1}
            value={Math.min(Math.round(currentTime), Math.max(1, Math.round(duration || 0)))}
            onChange={(event) => seek(Number(event.target.value))}
          />
          <span>{formatClock(duration)}</span>
        </div>
        <div className="room-player-controls">
          <button type="button" className="room-player-btn" aria-label={t('Previous track')} onClick={() => go(index - 1)} disabled={index === 0}><SkipBack size={14} /></button>
          <button type="button" className="room-player-btn room-player-play" aria-label={playing ? t('Pause') : t('Play')} onClick={playPause}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
          <button type="button" className="room-player-btn" aria-label={t('Next track')} onClick={() => go(index + 1)} disabled={index === tracks.length - 1}><SkipForward size={14} /></button>
          <button type="button" className="room-player-btn" aria-label={t('Shuffle')} aria-pressed={shuffle} onClick={() => setShuffle((value) => !value)}><span aria-hidden="true">⇄</span></button>
          <button type="button" className="room-player-btn" aria-label={repeatLabel} onClick={cycleRepeat}><span aria-hidden="true">{repeat === 'one' ? '↻1' : '↻'}</span></button>
          <button type="button" className="room-player-btn" aria-label={muted ? t('Unmute') : t('Mute')} onClick={toggleMute}>{muted ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
          <input type="range" aria-label={t('Sound volume')} min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(event) => changeVolume(Number(event.target.value))} />
          {onOpenViewer && <button type="button" className="room-player-btn" aria-label={t('Open full player')} onClick={onOpenViewer}><Maximize size={14} /></button>}
        </div>
      </div>
      <audio
        ref={(element) => { mediaRef.current = element }}
        key={activeId}
        src={active.url}
        preload="metadata"
        onEnded={ended}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onPlay={() => setPlaying(true)}
        onPause={() => { setPlaying(false); saveTime() }}
      />
    </div>
  )
}
