import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, ChevronRight, Download, ExternalLink, Loader2, Minus, Plus, X } from 'lucide-react'
import type { Item, MediaAttachment, MediaRole } from '../types'
import { t } from '../lib/i18n'
import { Dialog } from './ui/Dialog'
import { getMediaBlob } from '../lib/mediaStore'
import { readSourceBytes, readSourceText, viewerActionLabel, viewerModeFor } from '../lib/media'
import { parseEpub, type EpubBook } from '../lib/epub'
import { parseComicArchive, type ComicPage } from '../lib/comic'
import { nextReaderTheme, readReaderSettings, saveReaderSettings, stepReaderSize, type ReaderFit, type ReaderSettings } from '../lib/reader'

type LoadedSource = { attachment: MediaAttachment; url: string; blob?: Blob }
type ProgressHandler = (percent: number) => void

function ViewerError({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div className="media-error" role="alert">
      <p>{text}</p>
      <button type="button" className="outline-btn" onClick={onClose}>{t('Close')}</button>
    </div>
  )
}

function EpubReader({ book, onProgress }: { book: EpubBook; onProgress?: ProgressHandler }) {
  const [index, setIndex] = useState(0)
  useEffect(() => { setIndex(0) }, [book])
  const chapter = book.chapters[index] ?? book.chapters[0]
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(book.chapters.length - 1, next))
    if (clamped === index) return
    setIndex(clamped)
    onProgress?.(Math.round(((clamped + 1) / book.chapters.length) * 100))
  }
  return (
    <div className="media-reader">
      <article
        className="media-epub"
        onClick={(event) => {
          const target = event.target as HTMLElement
          if (target.closest('a')) event.preventDefault()
        }}
        dangerouslySetInnerHTML={{ __html: chapter.html }}
      />
      <div className="media-reader-nav">
        <button type="button" className="outline-btn" onClick={() => go(index - 1)} disabled={index === 0}>
          <ChevronLeft size={14} /> {t('Previous')}
        </button>
        <span>{chapter.title} · {index + 1} / {book.chapters.length}</span>
        <button type="button" className="outline-btn" onClick={() => go(index + 1)} disabled={index === book.chapters.length - 1}>
          {t('Next')} <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}

function TextReader({ text }: { text: string }) {
  return <article className="media-text">{text}</article>
}

function ComicReader({ pages, title, fit, onProgress }: { pages: ComicPage[]; title: string; fit: ReaderFit; onProgress?: ProgressHandler }) {
  const [index, setIndex] = useState(0)
  const touch = useRef<number | null>(null)
  useEffect(() => { setIndex(0) }, [pages])
  const page = pages[index] ?? pages[0]
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, next))
    if (clamped === index) return
    setIndex(clamped)
    onProgress?.(Math.round(((clamped + 1) / pages.length) * 100))
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') go(index - 1)
      if (event.key === 'ArrowRight') go(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!page) return <div className="media-error" role="alert"><p>{t('No pages found.')}</p></div>
  return (
    <div
      className={`media-comic fit-${fit}`}
      onTouchStart={(event) => { touch.current = event.touches[0]?.clientX ?? null }}
      onTouchEnd={(event) => {
        const start = touch.current
        touch.current = null
        if (start === null) return
        const end = event.changedTouches[0]?.clientX ?? start
        if (end - start > 50) go(index - 1)
        else if (start - end > 50) go(index + 1)
      }}
    >
      <img src={page.url} alt={`${title} — ${page.name}`} draggable={false} />
      <div className="media-reader-nav">
        <button type="button" className="outline-btn" onClick={() => go(index - 1)} disabled={index === 0}>
          <ChevronLeft size={14} /> {t('Previous')}
        </button>
        <span>{index + 1} / {pages.length}</span>
        <button type="button" className="outline-btn" onClick={() => go(index + 1)} disabled={index === pages.length - 1}>
          {t('Next')} <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}

function PlaylistPlayer({
  kind, tracks, selectedId, onSelect, onProgress,
}: {
  kind: 'audio' | 'video'
  tracks: LoadedSource[]
  selectedId: string
  onSelect: (id: string) => void
  onProgress?: ProgressHandler
}) {
  const active = tracks.find((track) => track.attachment.id === selectedId) ?? tracks[0]
  if (!active) return <div className="media-error" role="alert"><p>{t('No playable source is attached.')}</p></div>
  const index = tracks.indexOf(active)
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(tracks.length - 1, next))
    if (clamped === index) return
    onSelect(tracks[clamped].attachment.id)
    onProgress?.(Math.round(((clamped + 1) / tracks.length) * 100))
  }
  const ended = () => {
    if (index < tracks.length - 1) go(index + 1)
    else onProgress?.(100)
  }
  return (
    <div className={`media-playlist media-${kind}`}>
      {kind === 'audio'
        ? <audio key={active.attachment.id} controls src={active.url} onEnded={ended} />
        : <video key={active.attachment.id} controls playsInline src={active.url} onEnded={ended} />}
      <div className="media-now-playing"><span>{t('Now playing')}</span><b>{active.attachment.name}</b></div>
      <div className="media-reader-nav">
        <button type="button" className="outline-btn" onClick={() => go(index - 1)} disabled={index === 0}>
          <ChevronLeft size={14} /> {t('Previous')}
        </button>
        <span>{index + 1} / {tracks.length}</span>
        <button type="button" className="outline-btn" onClick={() => go(index + 1)} disabled={index === tracks.length - 1}>
          {t('Next')} <ChevronRight size={14} />
        </button>
      </div>
      {tracks.length > 1 && (
        <ol className="media-track-list">
          {tracks.map((track, at) => (
            <li key={track.attachment.id}>
              <button
                type="button"
                className={at === index ? 'on' : ''}
                onClick={() => {
                  onSelect(track.attachment.id)
                  onProgress?.(Math.round(((at + 1) / tracks.length) * 100))
                }}
              >
                {track.attachment.name}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function PdfView({ source }: { source: LoadedSource }) {
  return (
    <div className="media-pdf-wrap">
      <iframe title={source.attachment.name} src={source.url} className="media-pdf" />
      <a className="outline-btn" href={source.url} target="_blank" rel="noopener noreferrer">
        <ExternalLink size={14} /> {t('Open in a new tab')}
      </a>
    </div>
  )
}

function LinkView({ sources }: { sources: LoadedSource[] }) {
  if (!sources.length) return <div className="media-error" role="alert"><p>{t('No readable source is attached to this object.')}</p></div>
  return (
    <ul className="media-link-list">
      {sources.map((source) => (
        <li key={source.attachment.id}>
          <div><b>{source.attachment.name}</b><small>{source.attachment.url || source.attachment.name}</small></div>
          {source.attachment.storage === 'url' && source.attachment.url
            ? <a className="outline-btn" href={source.attachment.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> {t('Open')}</a>
            : <a className="outline-btn" href={source.url} download={source.attachment.name}><Download size={14} /> {t('Download')}</a>}
        </li>
      ))}
    </ul>
  )
}

export function MediaViewer({ item, onClose, onProgress }: { item: Item; onClose: () => void; onProgress?: ProgressHandler }) {
  const media = useMemo(() => item.media ?? [], [item.media])
  const declaredMode = useMemo(() => viewerModeFor(media), [media])
  const [sources, setSources] = useState<LoadedSource[]>([])
  const [missing, setMissing] = useState<MediaAttachment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [settings, setSettings] = useState<ReaderSettings>(() => readReaderSettings())
  const [doc, setDoc] = useState<{ epub?: EpubBook; pages?: ComicPage[]; text?: string }>({})
  const [docLoading, setDocLoading] = useState(false)
  const [docError, setDocError] = useState('')
  const mode = sources.length ? viewerModeFor(sources.map((source) => source.attachment)) : declaredMode

  useEffect(() => {
    let cancelled = false
    const urls: string[] = []
    setLoading(true)
    setError('')
    setMissing([])
    setSources([])
    setSelectedId('')
    void (async () => {
      const loaded: LoadedSource[] = []
      const gone: MediaAttachment[] = []
      for (const attachment of media) {
        if (attachment.storage === 'url' && attachment.url) {
          loaded.push({ attachment, url: attachment.url })
          continue
        }
        const blob = await getMediaBlob(attachment.id)
        if (!blob) { gone.push(attachment); continue }
        const url = URL.createObjectURL(blob)
        urls.push(url)
        loaded.push({ attachment, url, blob })
      }
      if (cancelled) {
        urls.forEach((url) => URL.revokeObjectURL(url))
        return
      }
      setSources(loaded)
      setMissing(gone)
      setLoading(false)
      if (!loaded.length) setError(t('No readable source is attached to this object.'))
    })()
    return () => {
      cancelled = true
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [item.id, media])

  useEffect(() => {
    if (!sources.length) return
    setSelectedId(sources[0].attachment.id)
  }, [sources])

  const byRole = useMemo(() => {
    const map = new Map<MediaRole, LoadedSource[]>()
    for (const source of sources) {
      const list = map.get(source.attachment.role) ?? []
      list.push(source)
      map.set(source.attachment.role, list)
    }
    return map
  }, [sources])

  const epubSources = byRole.get('epub') ?? []
  const pdfSources = byRole.get('pdf') ?? []
  const comicSources = byRole.get('comic') ?? []
  const imageSources = byRole.get('image') ?? []
  const textSources = byRole.get('text') ?? []
  const audioSources = byRole.get('audio') ?? []
  const videoSources = byRole.get('video') ?? []
  const linkSources = useMemo(() => sources.filter((source) => source.attachment.role === 'link' || source.attachment.role === 'other'), [sources])
  const imagePages = useMemo(() => imageSources.map((source) => ({ name: source.attachment.name, url: source.url })), [imageSources])

  const pick = (list: LoadedSource[]) => list.find((source) => source.attachment.id === selectedId) ?? list[0]
  const selected = mode === 'epub' ? pick(epubSources)
    : mode === 'pdf' ? pick(pdfSources)
      : mode === 'comic' ? pick(comicSources)
        : mode === 'text' ? pick(textSources)
          : undefined

  useEffect(() => {
    if (!mode || !selected) return
    if (mode !== 'epub' && mode !== 'comic' && mode !== 'text') return
    if (mode === 'comic' && selected.attachment.role !== 'comic') return
    let cancelled = false
    const urls: string[] = []
    setDoc({})
    setDocError('')
    setDocLoading(true)
    void (async () => {
      try {
        if (mode === 'epub') {
          const book = await parseEpub(await readSourceBytes(selected))
          if (cancelled) { book.urls.forEach((url) => URL.revokeObjectURL(url)); return }
          urls.push(...book.urls)
          setDoc({ epub: book })
        } else if (mode === 'comic') {
          const book = await parseComicArchive(await readSourceBytes(selected))
          if (cancelled) { book.urls.forEach((url) => URL.revokeObjectURL(url)); return }
          urls.push(...book.urls)
          setDoc({ pages: book.pages })
        } else {
          const text = await readSourceText(selected)
          if (!cancelled) setDoc({ text })
        }
      } catch (err) {
        if (!cancelled) setDocError(err instanceof Error ? err.message : t('Could not open this source.'))
      } finally {
        if (!cancelled) setDocLoading(false)
      }
    })()
    return () => {
      cancelled = true
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [mode, selected])

  const updateSettings = (patch: Partial<ReaderSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch }
      saveReaderSettings(next)
      return next
    })
  }
  const changeTheme = () => updateSettings({ theme: nextReaderTheme(settings.theme) })
  const changeSize = (delta: number) => updateSettings({ size: stepReaderSize(settings.size, delta) })
  const toggleFit = () => updateSettings({ fit: settings.fit === 'width' ? 'page' : 'width' })

  const pickerSources = mode === 'epub' ? epubSources
    : mode === 'pdf' ? pdfSources
      : mode === 'comic' ? comicSources
        : mode === 'text' ? textSources
          : []

  const themeLabel = settings.theme === 'paper' ? 'Paper' : settings.theme === 'sepia' ? 'Sepia' : 'Dark'
  const style = { '--reader-scale': settings.size / 100 } as CSSProperties

  return (
    <Dialog open onClose={onClose} label={item.title} className="media-viewer" backdropClassName="media-viewer-backdrop">
      <header className="media-viewer-bar">
        <button type="button" className="media-viewer-close" aria-label={t('Close')} onClick={onClose}><X size={20} /></button>
        <div className="media-viewer-heading">
          <span className="eyebrow">{mode ? t(viewerActionLabel(mode)) : t('Open')}</span>
          <strong>{item.title}</strong>
        </div>
        <div className="media-viewer-tools">
          {pickerSources.length > 1 && (
            <select aria-label={t('Source')} value={selected?.attachment.id ?? ''} onChange={(event) => setSelectedId(event.target.value)}>
              {pickerSources.map((source) => <option key={source.attachment.id} value={source.attachment.id}>{source.attachment.name}</option>)}
            </select>
          )}
          {(mode === 'epub' || mode === 'text') && (
            <>
              <button type="button" className="media-tool" aria-label={t('Smaller text')} onClick={() => changeSize(-10)}><Minus size={14} /></button>
              <button type="button" className="media-tool" aria-label={t('Larger text')} onClick={() => changeSize(10)}><Plus size={14} /></button>
              <button type="button" className="media-tool" onClick={changeTheme}>{t(themeLabel)}</button>
            </>
          )}
          {(mode === 'comic' || mode === 'image') && (
            <button type="button" className="media-tool" onClick={toggleFit}>{t(settings.fit === 'width' ? 'Fit width' : 'Fit page')}</button>
          )}
        </div>
      </header>
      <div className={`media-viewer-body media-${mode ?? 'none'} reader-${settings.theme}`} style={style}>
        {loading && <div className="media-loading" role="status"><Loader2 size={18} className="spin" /> {t('Opening…')}</div>}
        {!loading && error && <ViewerError text={error} onClose={onClose} />}
        {!loading && !error && missing.length > 0 && (
          <p className="media-missing">{t('Some files are not in this browser:')} {missing.map((entry) => entry.name).join(', ')}</p>
        )}
        {!loading && !error && mode === 'epub' && (
          docLoading ? <div className="media-loading" role="status"><Loader2 size={18} className="spin" /> {t('Opening…')}</div>
            : docError ? <ViewerError text={docError} onClose={onClose} />
              : doc.epub ? <EpubReader book={doc.epub} onProgress={onProgress} /> : null
        )}
        {!loading && !error && mode === 'comic' && (
          docLoading ? <div className="media-loading" role="status"><Loader2 size={18} className="spin" /> {t('Opening…')}</div>
            : docError ? <ViewerError text={docError} onClose={onClose} />
              : doc.pages ? <ComicReader pages={doc.pages} title={item.title} fit={settings.fit} onProgress={onProgress} /> : null
        )}
        {!loading && !error && mode === 'image' && (
          <ComicReader pages={imagePages} title={item.title} fit={settings.fit} onProgress={onProgress} />
        )}
        {!loading && !error && mode === 'text' && (
          docLoading ? <div className="media-loading" role="status"><Loader2 size={18} className="spin" /> {t('Opening…')}</div>
            : docError ? <ViewerError text={docError} onClose={onClose} />
              : <TextReader text={doc.text ?? ''} />
        )}
        {!loading && !error && mode === 'pdf' && selected && <PdfView source={selected} />}
        {!loading && !error && mode === 'audio' && (
          <PlaylistPlayer kind="audio" tracks={audioSources} selectedId={selectedId} onSelect={setSelectedId} onProgress={onProgress} />
        )}
        {!loading && !error && mode === 'video' && (
          <PlaylistPlayer kind="video" tracks={videoSources} selectedId={selectedId} onSelect={setSelectedId} onProgress={onProgress} />
        )}
        {!loading && !error && mode === 'link' && <LinkView sources={linkSources} />}
        {!loading && !error && !mode && <ViewerError text={t('This source cannot be opened here.')} onClose={onClose} />}
      </div>
    </Dialog>
  )
}
