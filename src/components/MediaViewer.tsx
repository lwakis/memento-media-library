import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type TouchEvent } from 'react'
import {
  Bookmark, ChevronLeft, ChevronRight, Download, ExternalLink, Grid, Keyboard, List, Loader2, Maximize, Minimize,
  Minus, Pause, Play, Plus, Repeat, Repeat1, RotateCw, Search, Settings, Shuffle, SkipBack, SkipForward, Trash2,
  Volume2, VolumeX, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import type { Item, MediaAttachment, MediaRole } from '../types'
import { count, t } from '../lib/i18n'
import { Dialog } from './ui/Dialog'
import { getMediaBlob } from '../lib/mediaStore'
import { readSourceBytes, readSourceText, viewerActionLabel, viewerModeFor, type MediaViewerMode } from '../lib/media'
import { parseEpub, type EpubBook, type EpubTocEntry } from '../lib/epub'
import { parseComicArchive, type ComicPage } from '../lib/comic'
import {
  addReaderBookmark, countWords, findTextMatches, formatClock, markdownToHtml, nextReaderFit, nextReaderTheme,
  plainTextFromHtml, plainTextToHtml, readReaderSettings, readReadingState, readingKey, readingMinutes,
  removeReaderBookmark, saveReaderSettings, saveReadingState, stepReaderSize, type ReaderBookmark, type ReaderDirection,
  type ReaderFit, type ReaderFont, type ReaderSettings, type ReaderTheme, type ReaderWidth, type ReadingState,
} from '../lib/reader'

type LoadedSource = { attachment: MediaAttachment; url: string; blob?: Blob }
type ProgressHandler = (percent: number) => void
type Panel = 'contents' | 'search' | 'bookmarks' | 'settings' | 'shortcuts' | null
type SearchResult = { key: string; title: string; snippet: string; count?: number; chapterIndex?: number; index?: number }

function ViewerError({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div className="media-error" role="alert">
      <p>{text}</p>
      <button type="button" className="outline-btn" onClick={onClose}>{t('Close')}</button>
    </div>
  )
}

function PanelShell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <aside className="media-panel" aria-label={title}>
      <header className="media-panel-head">
        <strong>{title}</strong>
        <button type="button" className="media-tool" aria-label={t('Close panel')} onClick={onClose}><X size={16} /></button>
      </header>
      <div className="media-panel-body">{children}</div>
    </aside>
  )
}

function ReaderSettingsPanel({ settings, mode, onChange, onClose }: {
  settings: ReaderSettings
  mode: MediaViewerMode | null
  onChange: (patch: Partial<ReaderSettings>) => void
  onClose: () => void
}) {
  const textMode = mode === 'epub' || mode === 'text'
  const visualMode = mode === 'comic' || mode === 'image'
  return (
    <PanelShell title={t('Reader settings')} onClose={onClose}>
      <div className="media-setting-group">
        <span className="media-setting-label">{t('Theme')}</span>
        <div className="media-segmented">
          {(['paper', 'sepia', 'dark'] as ReaderTheme[]).map((theme) => (
            <button
              key={theme}
              type="button"
              className={settings.theme === theme ? 'on' : ''}
              aria-pressed={settings.theme === theme}
              onClick={() => onChange({ theme })}
            >
              {t(theme === 'paper' ? 'Paper' : theme === 'sepia' ? 'Sepia' : 'Dark')}
            </button>
          ))}
        </div>
      </div>
      {textMode && (
        <>
          <label className="media-setting">
            <span>{t('Text size')}</span>
            <input type="range" min={80} max={160} step={10} value={settings.size} onChange={(event) => onChange({ size: Number(event.target.value) })} />
            <small>{settings.size}%</small>
          </label>
          <label className="media-setting">
            <span>{t('Line height')}</span>
            <input type="range" min={1.4} max={2.2} step={0.1} value={settings.lineHeight} onChange={(event) => onChange({ lineHeight: Number(event.target.value) })} />
            <small>{settings.lineHeight.toFixed(1)}</small>
          </label>
          <label className="media-setting">
            <span>{t('Font')}</span>
            <select value={settings.font} onChange={(event) => onChange({ font: event.target.value as ReaderFont })}>
              <option value="serif">{t('Serif')}</option>
              <option value="sans">{t('Sans')}</option>
            </select>
          </label>
          <label className="media-setting">
            <span>{t('Text width')}</span>
            <select value={settings.width} onChange={(event) => onChange({ width: event.target.value as ReaderWidth })}>
              <option value="narrow">{t('Narrow')}</option>
              <option value="wide">{t('Wide')}</option>
            </select>
          </label>
          <label className="media-check">
            <input type="checkbox" checked={settings.justify} onChange={(event) => onChange({ justify: event.target.checked })} />
            <span>{t('Justify text')}</span>
          </label>
        </>
      )}
      {visualMode && (
        <>
          <label className="media-setting">
            <span>{t('Page fit')}</span>
            <select value={settings.fit} onChange={(event) => onChange({ fit: event.target.value as ReaderFit })}>
              <option value="width">{t('Fit width')}</option>
              <option value="page">{t('Fit page')}</option>
              <option value="original">{t('Original size')}</option>
            </select>
          </label>
          <label className="media-check">
            <input type="checkbox" checked={settings.spread} onChange={(event) => onChange({ spread: event.target.checked })} />
            <span>{t('Two-page spread')}</span>
          </label>
          <label className="media-setting">
            <span>{t('Auto-advance')}</span>
            <select value={settings.autoAdvance} onChange={(event) => onChange({ autoAdvance: Number(event.target.value) })}>
              <option value={0}>{t('Off')}</option>
              <option value={3}>{t('3 seconds')}</option>
              <option value={5}>{t('5 seconds')}</option>
              <option value={10}>{t('10 seconds')}</option>
            </select>
          </label>
        </>
      )}
      {(textMode || visualMode) && (
        <label className="media-setting">
          <span>{t('Reading direction')}</span>
          <select value={settings.direction} onChange={(event) => onChange({ direction: event.target.value as ReaderDirection })}>
            <option value="ltr">{t('Left to right')}</option>
            <option value="rtl">{t('Right to left')}</option>
          </select>
        </label>
      )}
    </PanelShell>
  )
}

function ShortcutsPanel({ mode, onClose }: { mode: MediaViewerMode | null; onClose: () => void }) {
  const rows: [string, string][] = [
    ['Esc', t('Close')],
    ['F', t('Fullscreen')],
    ['?', t('Reader shortcuts')],
  ]
  if (mode === 'epub' || mode === 'text') {
    rows.push(['← / →', t('Previous / Next')], ['PageUp / PageDown', t('Previous / Next')])
  }
  if (mode === 'comic' || mode === 'image') {
    rows.push(
      ['← / →', t('Previous / Next')],
      ['PageUp / PageDown', t('Previous / Next')],
      ['Home / End', t('First / last page')],
      ['+ / −', t('Zoom')],
      ['0', t('Reset zoom')],
      ['R', t('Rotate')],
      ['Space', t('Next')],
    )
  }
  if (mode === 'audio' || mode === 'video') {
    rows.push(
      ['Space', t('Play / pause')],
      ['← / →', `${t('Back 10 seconds')} / ${t('Forward 10 seconds')}`],
      ['Shift + ← / →', t('Previous / Next')],
      ['M', t('Mute')],
    )
  }
  return (
    <PanelShell title={t('Reader shortcuts')} onClose={onClose}>
      <dl className="media-shortcuts">
        {rows.map(([keys, label]) => (
          <div key={keys}><dt><kbd>{keys}</kbd></dt><dd>{label}</dd></div>
        ))}
      </dl>
    </PanelShell>
  )
}

function SearchPanel({ mode, query, onQueryChange, results, onPick, onClear, onClose }: {
  mode: MediaViewerMode | null
  query: string
  onQueryChange: (value: string) => void
  results: SearchResult[]
  onPick: (result: SearchResult) => void
  onClear: () => void
  onClose: () => void
}) {
  const title = mode === 'epub' ? t('Search in book') : t('Search in text')
  return (
    <PanelShell title={title} onClose={onClose}>
      <div className="media-search-row">
        <input autoFocus aria-label={title} value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder={t('Search')} />
        {query && <button type="button" className="media-tool" aria-label={t('Clear search')} onClick={onClear}><X size={14} /></button>}
      </div>
      {query.trim() && <p className="media-panel-note">{count(results.length, 'matches')}</p>}
      {query.trim() && !results.length && <p className="media-panel-empty">{t('No matches.')}</p>}
      <ul className="media-result-list">
        {results.map((result) => (
          <li key={result.key}>
            <button type="button" onClick={() => onPick(result)}>
              <b>{result.title}</b>
              <small>{result.snippet}</small>
              {result.count ? <span>{count(result.count, 'matches')}</span> : null}
            </button>
          </li>
        ))}
      </ul>
    </PanelShell>
  )
}

function BookmarksPanel({ bookmarks, onAdd, onJump, onRemove, onClose }: {
  bookmarks: ReaderBookmark[]
  onAdd: () => void
  onJump: (bookmark: ReaderBookmark) => void
  onRemove: (id: string) => void
  onClose: () => void
}) {
  return (
    <PanelShell title={t('Bookmarks')} onClose={onClose}>
      <button type="button" className="outline-btn media-bookmark-add" onClick={onAdd}><Bookmark size={14} /> {t('Add bookmark')}</button>
      {!bookmarks.length
        ? <p className="media-panel-empty">{t('No bookmarks yet.')}</p>
        : (
          <ul className="media-bookmark-list">
            {bookmarks.map((bookmark) => (
              <li key={bookmark.id}>
                <button type="button" className="media-bookmark-jump" onClick={() => onJump(bookmark)}>{bookmark.label}</button>
                <button type="button" className="media-tool" aria-label={`${t('Remove bookmark')} ${bookmark.label}`} onClick={() => onRemove(bookmark.id)}><Trash2 size={14} /></button>
              </li>
            ))}
          </ul>
        )}
    </PanelShell>
  )
}

function ContentsPanel({ mode, toc, pages, current, onPick, onClose }: {
  mode: MediaViewerMode | null
  toc: EpubTocEntry[]
  pages: ComicPage[]
  current: number
  onPick: (index: number) => void
  onClose: () => void
}) {
  const isEpub = mode === 'epub'
  return (
    <PanelShell title={isEpub ? t('Contents') : t('Pages')} onClose={onClose}>
      {isEpub ? (
        toc.length ? (
          <ol className="media-toc-list">
            {toc.map((entry, at) => (
              <li key={`${entry.chapterIndex}-${at}`}>
                <button type="button" className={entry.chapterIndex === current ? 'on' : ''} onClick={() => onPick(entry.chapterIndex)}>{entry.title}</button>
              </li>
            ))}
          </ol>
        ) : <p className="media-panel-empty">{t('No contents.')}</p>
      ) : pages.length ? (
        <div className="media-page-grid">
          {pages.map((page, at) => (
            <button key={`${page.url}-${at}`} type="button" className={at === current ? 'on' : ''} aria-label={`${t('Page')} ${at + 1}`} onClick={() => onPick(at)}>
              <img src={page.url} alt="" loading="lazy" />
              <span>{at + 1}</span>
            </button>
          ))}
        </div>
      ) : <p className="media-panel-empty">{t('No pages found.')}</p>}
    </PanelShell>
  )
}

function clearHighlights(root: HTMLElement) {
  root.querySelectorAll('mark.reader-hit').forEach((mark) => {
    const parent = mark.parentNode
    if (!parent) return
    parent.replaceChild(document.createTextNode(mark.textContent || ''), mark)
    parent.normalize()
  })
}

function highlightElement(root: HTMLElement, query: string): HTMLElement | null {
  clearHighlights(root)
  const needle = query.trim().toLowerCase()
  if (!needle) return null
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  let node = walker.nextNode()
  while (node) {
    nodes.push(node as Text)
    node = walker.nextNode()
  }
  let first: HTMLElement | null = null
  for (const textNode of nodes) {
    const text = textNode.nodeValue || ''
    const lower = text.toLowerCase()
    if (!lower.includes(needle)) continue
    const fragment = document.createDocumentFragment()
    let from = 0
    while (from < text.length) {
      const at = lower.indexOf(needle, from)
      if (at < 0) {
        fragment.appendChild(document.createTextNode(text.slice(from)))
        break
      }
      if (at > from) fragment.appendChild(document.createTextNode(text.slice(from, at)))
      const mark = document.createElement('mark')
      mark.className = 'reader-hit'
      mark.textContent = text.slice(at, at + needle.length)
      fragment.appendChild(mark)
      if (!first) first = mark
      from = at + needle.length
    }
    textNode.parentNode?.replaceChild(fragment, textNode)
  }
  return first
}

function EpubReader({ book, index, onIndexChange, scroll, scrollNonce, onScroll, highlight, settings }: {
  book: EpubBook
  index: number
  onIndexChange: (next: number) => void
  scroll: number
  scrollNonce: number
  onScroll: (ratio: number) => void
  highlight: string
  settings: ReaderSettings
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const articleRef = useRef<HTMLElement>(null)
  const touch = useRef<number | null>(null)
  const chapter = book.chapters[index] ?? book.chapters[0]
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(book.chapters.length - 1, next))
    if (clamped !== index) onIndexChange(clamped)
  }
  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const max = Math.max(0, element.scrollHeight - element.clientHeight)
    element.scrollTop = max * scroll
  }, [index, scrollNonce])
  useEffect(() => {
    const root = articleRef.current
    if (!root) return
    const first = highlightElement(root, highlight)
    if (first && typeof first.scrollIntoView === 'function') {
      try { first.scrollIntoView({ block: 'center' }) } catch { /* jsdom has no layout */ }
    }
  }, [chapter?.html, highlight])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.tagName === 'BUTTON' || target.isContentEditable)) return
      const rtl = settings.direction === 'rtl'
      if (event.key === 'ArrowLeft') { event.preventDefault(); go(rtl ? index + 1 : index - 1) }
      else if (event.key === 'ArrowRight') { event.preventDefault(); go(rtl ? index - 1 : index + 1) }
      else if (event.key === 'PageDown') { event.preventDefault(); go(index + 1) }
      else if (event.key === 'PageUp') { event.preventDefault(); go(index - 1) }
      else if (event.key === 'Home') { event.preventDefault(); go(0) }
      else if (event.key === 'End') { event.preventDefault(); go(book.chapters.length - 1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!chapter) return <div className="media-error" role="alert"><p>{t('No pages found.')}</p></div>
  const handleScroll = () => {
    const element = scrollRef.current
    if (!element) return
    const max = Math.max(1, element.scrollHeight - element.clientHeight)
    onScroll(Math.max(0, Math.min(1, element.scrollTop / max)))
  }
  const onTouchStart = (event: TouchEvent) => { touch.current = event.touches[0]?.clientX ?? null }
  const onTouchEnd = (event: TouchEvent) => {
    const start = touch.current
    touch.current = null
    if (start === null) return
    const end = event.changedTouches[0]?.clientX ?? start
    const rtl = settings.direction === 'rtl'
    if (rtl ? end - start > 50 : start - end > 50) go(index + 1)
    else if (rtl ? start - end > 50 : end - start > 50) go(index - 1)
  }
  return (
    <div className="media-reader">
      <div className="media-reader-scroll" ref={scrollRef} onScroll={handleScroll} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <article
          ref={articleRef}
          className="media-epub"
          onClick={(event) => {
            const target = event.target as HTMLElement
            const anchor = target.closest('a')
            if (!anchor) return
            event.preventDefault()
            const targetPath = anchor.getAttribute('data-epub-target')
            if (targetPath) {
              const found = book.chapters.findIndex((entry) => entry.path.toLowerCase() === targetPath.toLowerCase())
              if (found >= 0) go(found)
              return
            }
            const href = anchor.getAttribute('href') || ''
            if (href.startsWith('#')) {
              const id = href.slice(1)
              const element = id ? document.getElementById(id) : null
              if (element && typeof element.scrollIntoView === 'function') {
                try { element.scrollIntoView({ block: 'start' }) } catch { /* jsdom has no layout */ }
              }
            }
          }}
          dangerouslySetInnerHTML={{ __html: chapter.html }}
        />
      </div>
      <div className="media-reader-nav">
        <button type="button" className="outline-btn" onClick={() => go(index - 1)} disabled={index === 0}>
          <ChevronLeft size={14} /> {t('Previous')}
        </button>
        <div className="media-reader-status">
          <span>{chapter.title} · {index + 1} / {book.chapters.length}</span>
          <small>{t('Reading time')}: {readingMinutes(plainTextFromHtml(chapter.html))} {t('minutes')}</small>
        </div>
        <button type="button" className="outline-btn" onClick={() => go(index + 1)} disabled={index === book.chapters.length - 1}>
          {t('Next')} <ChevronRight size={14} />
        </button>
      </div>
    </div>
  )
}

function TextReader({ text, markdown, scroll, scrollNonce, onScroll, highlight }: {
  text: string
  markdown: boolean
  scroll: number
  scrollNonce: number
  onScroll: (ratio: number) => void
  highlight: string
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const articleRef = useRef<HTMLElement>(null)
  const html = useMemo(() => markdown ? markdownToHtml(text) : plainTextToHtml(text), [markdown, text])
  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const max = Math.max(0, element.scrollHeight - element.clientHeight)
    element.scrollTop = max * scroll
  }, [scrollNonce])
  useEffect(() => {
    const root = articleRef.current
    if (!root) return
    const first = highlightElement(root, highlight)
    if (first && typeof first.scrollIntoView === 'function') {
      try { first.scrollIntoView({ block: 'center' }) } catch { /* jsdom has no layout */ }
    }
  }, [html, highlight])
  const handleScroll = () => {
    const element = scrollRef.current
    if (!element) return
    const max = Math.max(1, element.scrollHeight - element.clientHeight)
    onScroll(Math.max(0, Math.min(1, element.scrollTop / max)))
  }
  return (
    <div className="media-reader">
      <div className="media-reader-scroll" ref={scrollRef} onScroll={handleScroll}>
        <article ref={articleRef} className={`media-text ${markdown ? 'media-markdown' : ''}`.trim()} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <div className="media-reader-nav">
        <span>{t('Text')} · {countWords(text)} {t('words')}</span>
        <small>{t('Reading time')}: {readingMinutes(text)} {t('minutes')}</small>
      </div>
    </div>
  )
}

function ComicReader({ pages, title, index, onIndexChange, fit, direction, spread, autoAdvance }: {
  pages: ComicPage[]
  title: string
  index: number
  onIndexChange: (next: number) => void
  fit: ReaderFit
  direction: ReaderDirection
  spread: boolean
  autoAdvance: number
}) {
  const [zoom, setZoom] = useState(1)
  const [rotate, setRotate] = useState(0)
  const [playing, setPlaying] = useState(false)
  const touch = useRef<number | null>(null)
  const changeRef = useRef(onIndexChange)
  changeRef.current = onIndexChange
  const step = spread ? 2 : 1
  const page = pages[index] ?? pages[0]
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, next))
    if (clamped !== index) onIndexChange(clamped)
  }
  const goNext = () => go(index + step)
  const goPrev = () => go(index - step)
  useEffect(() => { setZoom(1); setRotate(0); setPlaying(false) }, [pages])
  useEffect(() => {
    if (!playing || autoAdvance <= 0 || pages.length <= 1) return
    const timer = window.setInterval(() => {
      const next = index + step
      if (next >= pages.length) { setPlaying(false); return }
      changeRef.current(next)
    }, autoAdvance * 1000)
    return () => window.clearInterval(timer)
  }, [playing, autoAdvance, index, step, pages.length])
  useEffect(() => {
    if (typeof Image === 'undefined') return
    for (const offset of [-step, step, step * 2]) {
      const neighbor = pages[index + offset]
      if (neighbor) {
        const image = new Image()
        image.src = neighbor.url
      }
    }
  }, [index, pages, step])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.tagName === 'BUTTON' || target.isContentEditable)) return
      const rtl = direction === 'rtl'
      if (event.key === 'ArrowLeft') { event.preventDefault(); if (rtl) goNext(); else goPrev() }
      else if (event.key === 'ArrowRight') { event.preventDefault(); if (rtl) goPrev(); else goNext() }
      else if (event.key === 'PageDown' || event.key === ' ') { event.preventDefault(); goNext() }
      else if (event.key === 'PageUp') { event.preventDefault(); goPrev() }
      else if (event.key === 'Home') { event.preventDefault(); go(0) }
      else if (event.key === 'End') { event.preventDefault(); go(pages.length - 1) }
      else if (event.key === '+' || event.key === '=') { event.preventDefault(); setZoom((value) => Math.min(4, Math.round((value + 0.25) * 100) / 100)) }
      else if (event.key === '-') { event.preventDefault(); setZoom((value) => Math.max(1, Math.round((value - 0.25) * 100) / 100)) }
      else if (event.key === '0') { event.preventDefault(); setZoom(1) }
      else if (event.key.toLowerCase() === 'r') { event.preventDefault(); setRotate((value) => (value + 90) % 360) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!page) return <div className="media-error" role="alert"><p>{t('No pages found.')}</p></div>
  const visible = spread ? pages.slice(index, index + 2) : pages.slice(index, index + 1)
  if (direction === 'rtl' && visible.length > 1) visible.reverse()
  const counter = visible.length > 1 ? `${index + 1}–${index + visible.length} / ${pages.length}` : `${index + 1} / ${pages.length}`
  return (
    <div
      className={`media-comic fit-${fit} dir-${direction} ${spread ? 'spread' : ''}`.trim()}
      onTouchStart={(event) => { touch.current = event.touches[0]?.clientX ?? null }}
      onTouchEnd={(event) => {
        const start = touch.current
        touch.current = null
        if (start === null) return
        const end = event.changedTouches[0]?.clientX ?? start
        const rtl = direction === 'rtl'
        if (rtl ? end - start > 50 : start - end > 50) goNext()
        else if (rtl ? start - end > 50 : end - start > 50) goPrev()
      }}
    >
      <div className="media-comic-stage">
        {visible.map((entry, at) => (
          <img
            key={`${entry.url}-${at}`}
            src={entry.url}
            alt={`${title} — ${entry.name}`}
            draggable={false}
            style={{ transform: `rotate(${rotate}deg) scale(${zoom})` }}
          />
        ))}
      </div>
      <div className="media-reader-nav">
        <button type="button" className="outline-btn" onClick={goPrev} disabled={index === 0}>
          <ChevronLeft size={14} /> {t('Previous')}
        </button>
        <div className="media-reader-status">
          <span>{counter}</span>
          <input type="range" aria-label={t('Page')} min={1} max={pages.length} value={index + 1} onChange={(event) => go(Number(event.target.value) - 1)} />
        </div>
        <button type="button" className="outline-btn" onClick={goNext} disabled={index + step >= pages.length}>
          {t('Next')} <ChevronRight size={14} />
        </button>
      </div>
      <div className="media-comic-tools">
        <button type="button" className="media-tool" aria-label={t('Zoom out')} onClick={() => setZoom((value) => Math.max(1, Math.round((value - 0.25) * 100) / 100))}><ZoomOut size={14} /></button>
        <button type="button" className="media-tool" aria-label={t('Zoom in')} onClick={() => setZoom((value) => Math.min(4, Math.round((value + 0.25) * 100) / 100))}><ZoomIn size={14} /></button>
        <button type="button" className="media-tool" aria-label={t('Reset zoom')} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
        <button type="button" className="media-tool" aria-label={t('Rotate')} onClick={() => setRotate((value) => (value + 90) % 360)}><RotateCw size={14} /></button>
        <button type="button" className="media-tool" aria-label={playing ? t('Pause') : t('Play')} aria-pressed={playing} onClick={() => setPlaying((value) => !value)}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>
        <a className="media-tool" href={page.url} download={page.name} aria-label={t('Download')}><Download size={14} /></a>
      </div>
    </div>
  )
}

function PlaylistPlayer({ kind, title, itemId, tracks, selectedId, onSelect, onProgress }: {
  kind: 'audio' | 'video'
  title: string
  itemId: string
  tracks: LoadedSource[]
  selectedId: string
  onSelect: (id: string) => void
  onProgress?: ProgressHandler
}) {
  const active = tracks.find((track) => track.attachment.id === selectedId) ?? tracks[0]
  const mediaRef = useRef<HTMLMediaElement | null>(null)
  const lastSaveRef = useRef(0)
  const [playing, setPlaying] = useState(false)
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>('off')
  const [shuffle, setShuffle] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [volume, setVolume] = useState(1)
  const [muted, setMuted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [filter, setFilter] = useState('')
  const [showResume, setShowResume] = useState(false)
  const activeId = active?.attachment.id ?? ''
  const stateKey = active ? readingKey(itemId, active.attachment.id) : ''
  useEffect(() => {
    setPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    setShowResume(false)
  }, [activeId])
  useEffect(() => () => {
    const media = mediaRef.current
    if (!media || !stateKey) return
    const time = Number.isFinite(media.currentTime) ? media.currentTime : 0
    saveReadingState(stateKey, { time, trackId: activeId })
  }, [stateKey, activeId])
  if (!active) return <div className="media-error" role="alert"><p>{t('No playable source is attached.')}</p></div>
  const index = tracks.indexOf(active)
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(tracks.length - 1, next))
    if (clamped === index) return
    onSelect(tracks[clamped].attachment.id)
    onProgress?.(Math.round(((clamped + 1) / tracks.length) * 100))
  }
  const goRandom = () => {
    if (tracks.length < 2) return
    let next = index
    while (next === index) next = Math.floor(Math.random() * tracks.length)
    onSelect(tracks[next].attachment.id)
    onProgress?.(Math.round(((next + 1) / tracks.length) * 100))
  }
  const saveTime = () => {
    const media = mediaRef.current
    if (!media || !stateKey) return
    const time = Number.isFinite(media.currentTime) ? media.currentTime : 0
    saveReadingState(stateKey, { time, trackId: active.attachment.id })
  }
  const playPause = () => {
    const media = mediaRef.current
    if (!media) return
    if (media.paused) {
      try {
        const result = media.play()
        if (result && typeof result.catch === 'function') void result.catch(() => {})
      } catch { /* autoplay may be refused */ }
    } else {
      media.pause()
    }
  }
  const seek = (delta: number) => {
    const media = mediaRef.current
    if (!media) return
    const max = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : duration
    const next = Math.max(0, Math.min(max || 0, (media.currentTime || 0) + delta))
    media.currentTime = next
    setCurrentTime(next)
  }
  const ended = () => {
    saveTime()
    if (repeat === 'one') {
      const media = mediaRef.current
      if (media) {
        media.currentTime = 0
        try {
          const result = media.play()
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
  const changeSpeed = (value: number) => {
    setSpeed(value)
    if (mediaRef.current) mediaRef.current.playbackRate = value
  }
  const startOver = () => {
    const media = mediaRef.current
    if (media) media.currentTime = 0
    setCurrentTime(0)
    setShowResume(false)
    saveReadingState(stateKey, { time: 0, trackId: active.attachment.id })
  }
  const handleLoadedMetadata = () => {
    const media = mediaRef.current
    if (!media) return
    const nextDuration = Number.isFinite(media.duration) ? media.duration : 0
    setDuration(nextDuration)
    media.playbackRate = speed
    media.volume = volume
    media.muted = muted
    const saved = stateKey ? readReadingState(stateKey) : null
    const resume = saved?.time ?? 0
    if (resume > 5 && (!nextDuration || resume < nextDuration - 5)) {
      media.currentTime = resume
      setCurrentTime(resume)
      setShowResume(true)
    } else {
      setShowResume(false)
    }
  }
  const handleTimeUpdate = () => {
    const media = mediaRef.current
    if (!media) return
    setCurrentTime(media.currentTime || 0)
    const now = Date.now()
    if (now - lastSaveRef.current > 5000) {
      lastSaveRef.current = now
      saveTime()
    }
  }
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    try {
      if (typeof MediaMetadata !== 'undefined') {
        session.metadata = new MediaMetadata({ title: active.attachment.name, artist: title, album: title })
      }
      session.setActionHandler('play', () => {
        const media = mediaRef.current
        if (media) {
          try {
            const result = media.play()
            if (result && typeof result.catch === 'function') void result.catch(() => {})
          } catch { /* ignore */ }
        }
      })
      session.setActionHandler('pause', () => { mediaRef.current?.pause() })
      session.setActionHandler('previoustrack', () => go(index - 1))
      session.setActionHandler('nexttrack', () => { if (shuffle) goRandom(); else go(index + 1) })
    } catch { /* unsupported action */ }
    return () => {
      try {
        session.setActionHandler('play', null)
        session.setActionHandler('pause', null)
        session.setActionHandler('previoustrack', null)
        session.setActionHandler('nexttrack', null)
      } catch { /* ignore */ }
    }
  }, [active.attachment.id, active.attachment.name, title, index, tracks.length, shuffle])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.tagName === 'BUTTON' || target.isContentEditable)) return
      if (event.key === ' ') { event.preventDefault(); playPause() }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); if (event.shiftKey) go(index - 1); else seek(-10) }
      else if (event.key === 'ArrowRight') { event.preventDefault(); if (event.shiftKey) go(index + 1); else seek(10) }
      else if (event.key.toLowerCase() === 'm') { event.preventDefault(); toggleMute() }
      else if (event.key.toLowerCase() === 'n') { event.preventDefault(); if (shuffle) goRandom(); else go(index + 1) }
      else if (event.key.toLowerCase() === 'p') { event.preventDefault(); go(index - 1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const filteredTracks = tracks.filter((track) => track.attachment.name.toLowerCase().includes(filter.trim().toLowerCase()))
  const repeatLabel = repeat === 'off' ? t('Repeat off') : repeat === 'all' ? t('Repeat all') : t('Repeat one')
  return (
    <div className={`media-playlist media-${kind}`}>
      {kind === 'audio'
        ? <audio ref={(element) => { mediaRef.current = element }} key={active.attachment.id} controls preload="metadata" src={active.url} onEnded={ended} onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata} onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); saveTime() }} />
        : <video ref={(element) => { mediaRef.current = element }} key={active.attachment.id} controls playsInline preload="metadata" src={active.url} onEnded={ended} onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata} onPlay={() => setPlaying(true)} onPause={() => { setPlaying(false); saveTime() }} />}
      <div className="media-now-playing"><span>{t('Now playing')}</span><b>{active.attachment.name}</b><small>{formatClock(currentTime)} / {formatClock(duration)}</small></div>
      <div className="media-player-controls">
        <button type="button" className="media-tool" aria-label={t('Back 10 seconds')} onClick={() => seek(-10)}><SkipBack size={16} /></button>
        <button type="button" className="media-tool" aria-label={playing ? t('Pause') : t('Play')} onClick={playPause}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
        <button type="button" className="media-tool" aria-label={t('Forward 10 seconds')} onClick={() => seek(10)}><SkipForward size={16} /></button>
        <button type="button" className="media-tool" aria-label={t('Shuffle')} aria-pressed={shuffle} onClick={() => setShuffle((value) => !value)}><Shuffle size={16} /></button>
        <button type="button" className="media-tool" aria-label={repeatLabel} onClick={cycleRepeat}>{repeat === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}</button>
        <select aria-label={t('Playback speed')} value={speed} onChange={(event) => changeSpeed(Number(event.target.value))}>
          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((value) => <option key={value} value={value}>{value}×</option>)}
        </select>
        <button type="button" className="media-tool" aria-label={muted ? t('Unmute') : t('Mute')} onClick={toggleMute}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
        <input type="range" aria-label={t('Sound volume')} min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(event) => changeVolume(Number(event.target.value))} />
        <a className="media-tool" href={active.url} download={active.attachment.name} aria-label={t('Download')}><Download size={16} /></a>
      </div>
      {showResume && <button type="button" className="outline-btn" onClick={startOver}>{t('Start over')}</button>}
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
        <>
          {tracks.length > 5 && (
            <input className="media-track-filter" aria-label={t('Filter tracks')} value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={t('Filter tracks')} />
          )}
          {filteredTracks.length ? (
            <ol className="media-track-list">
              {filteredTracks.map((track) => {
                const at = tracks.indexOf(track)
                return (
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
                )
              })}
            </ol>
          ) : <p className="media-panel-empty">{t('No tracks match.')}</p>}
        </>
      )}
    </div>
  )
}

function PdfView({ source }: { source: LoadedSource }) {
  return (
    <div className="media-pdf-wrap">
      <div className="media-pdf-tools">
        <a className="outline-btn" href={source.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={14} /> {t('Open in a new tab')}
        </a>
        <a className="outline-btn" href={source.url} download={source.attachment.name}>
          <Download size={14} /> {t('Download')}
        </a>
      </div>
      <iframe title={source.attachment.name} src={source.url} className="media-pdf" allowFullScreen />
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
  const [panel, setPanel] = useState<Panel>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [highlight, setHighlight] = useState('')
  const [epubIndex, setEpubIndex] = useState(0)
  const [epubScroll, setEpubScroll] = useState(0)
  const [epubNonce, setEpubNonce] = useState(0)
  const [comicIndex, setComicIndex] = useState(0)
  const [textScroll, setTextScroll] = useState(0)
  const [textNonce, setTextNonce] = useState(0)
  const [progressPercent, setProgressPercent] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const [reading, setReading] = useState<ReadingState>({})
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
          : mode === 'image' ? imageSources[0]
            : undefined
  const stateKey = selected && (mode === 'epub' || mode === 'text' || mode === 'comic' || mode === 'image')
    ? readingKey(item.id, selected.attachment.id)
    : ''

  useEffect(() => {
    setPanel(null)
    setSearchQuery('')
    setHighlight('')
    setEpubIndex(0)
    setEpubScroll(0)
    setComicIndex(0)
    setTextScroll(0)
    setProgressPercent(0)
  }, [selected?.attachment.id])

  useEffect(() => {
    setReading(stateKey ? readReadingState(stateKey) ?? {} : {})
  }, [stateKey])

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

  useEffect(() => {
    if (!doc.epub) return
    const saved = stateKey ? readReadingState(stateKey) : null
    const chapter = Math.max(0, Math.min(doc.epub.chapters.length - 1, saved?.chapter ?? 0))
    setEpubIndex(chapter)
    setEpubScroll(saved?.scroll ?? 0)
    setEpubNonce((value) => value + 1)
    setReading(saved ?? {})
    setProgressPercent(Math.round(((chapter + 1) / doc.epub.chapters.length) * 100))
  }, [doc.epub, stateKey])

  useEffect(() => {
    if (!doc.pages) return
    const saved = stateKey ? readReadingState(stateKey) : null
    const page = Math.max(0, Math.min(doc.pages.length - 1, saved?.page ?? 0))
    setComicIndex(page)
    setReading(saved ?? {})
    setProgressPercent(Math.round(((page + 1) / doc.pages.length) * 100))
  }, [doc.pages, stateKey])

  useEffect(() => {
    if (mode !== 'image' || !imagePages.length) return
    const saved = stateKey ? readReadingState(stateKey) : null
    const page = Math.max(0, Math.min(imagePages.length - 1, saved?.page ?? 0))
    setComicIndex(page)
    setReading(saved ?? {})
    setProgressPercent(Math.round(((page + 1) / imagePages.length) * 100))
  }, [mode, imagePages, stateKey])

  useEffect(() => {
    if (doc.text === undefined) return
    const saved = stateKey ? readReadingState(stateKey) : null
    setTextScroll(saved?.scroll ?? 0)
    setTextNonce((value) => value + 1)
    setReading(saved ?? {})
    setProgressPercent(Math.round((saved?.scroll ?? 0) * 100))
  }, [doc.text, stateKey])

  const reportProgress = (percent: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)))
    setProgressPercent(clamped)
    onProgress?.(clamped)
  }

  const updateReading = (patch: Partial<ReadingState>) => {
    if (!stateKey) return
    saveReadingState(stateKey, patch)
    setReading(readReadingState(stateKey) ?? {})
  }

  const goEpub = (next: number) => {
    if (!doc.epub) return
    const clamped = Math.max(0, Math.min(doc.epub.chapters.length - 1, next))
    if (clamped === epubIndex) return
    setEpubIndex(clamped)
    setEpubScroll(0)
    setEpubNonce((value) => value + 1)
    updateReading({ chapter: clamped, scroll: 0 })
    reportProgress(Math.round(((clamped + 1) / doc.epub.chapters.length) * 100))
  }

  const goComic = (next: number) => {
    const pages = mode === 'comic' ? doc.pages : imagePages
    if (!pages?.length) return
    const clamped = Math.max(0, Math.min(pages.length - 1, next))
    if (clamped === comicIndex) return
    setComicIndex(clamped)
    updateReading({ page: clamped })
    reportProgress(Math.round(((clamped + 1) / pages.length) * 100))
  }

  const onEpubScroll = (ratio: number) => {
    setEpubScroll(ratio)
    updateReading({ chapter: epubIndex, scroll: ratio })
  }

  const onTextScroll = (ratio: number) => {
    setTextScroll(ratio)
    updateReading({ scroll: ratio })
    reportProgress(ratio * 100)
  }

  const updateSettings = (patch: Partial<ReaderSettings>) => {
    setSettings((current) => {
      const next = { ...current, ...patch }
      saveReaderSettings(next)
      return next
    })
  }
  const changeTheme = () => updateSettings({ theme: nextReaderTheme(settings.theme) })
  const changeSize = (delta: number) => updateSettings({ size: stepReaderSize(settings.size, delta) })
  const toggleFit = () => updateSettings({ fit: nextReaderFit(settings.fit) })

  const openPanel = (next: Panel) => setPanel((current) => current === next ? null : next)

  const addBookmark = () => {
    if (!stateKey) return
    let label = ''
    let patch: Partial<ReaderBookmark> = {}
    if (mode === 'epub' && doc.epub) {
      const chapter = doc.epub.chapters[epubIndex]
      label = chapter?.title || `${t('Page')} ${epubIndex + 1}`
      patch = { chapter: epubIndex, scroll: epubScroll }
    } else if (mode === 'text') {
      label = `${t('Text')} · ${Math.round(textScroll * 100)}%`
      patch = { scroll: textScroll }
    } else if (mode === 'comic' || mode === 'image') {
      label = `${t('Page')} ${comicIndex + 1}`
      patch = { page: comicIndex }
    } else return
    const entry = addReaderBookmark(stateKey, { label, ...patch })
    if (entry) setReading(readReadingState(stateKey) ?? {})
  }

  const removeBookmark = (id: string) => {
    if (!stateKey) return
    removeReaderBookmark(stateKey, id)
    setReading(readReadingState(stateKey) ?? {})
  }

  const jumpBookmark = (bookmark: ReaderBookmark) => {
    if (mode === 'epub' && doc.epub) {
      const chapter = Math.max(0, Math.min(doc.epub.chapters.length - 1, bookmark.chapter ?? 0))
      setEpubIndex(chapter)
      setEpubScroll(bookmark.scroll ?? 0)
      setEpubNonce((value) => value + 1)
      updateReading({ chapter, scroll: bookmark.scroll ?? 0 })
      reportProgress(Math.round(((chapter + 1) / doc.epub.chapters.length) * 100))
    } else if (mode === 'text') {
      const ratio = Math.max(0, Math.min(1, bookmark.scroll ?? 0))
      setTextScroll(ratio)
      setTextNonce((value) => value + 1)
      updateReading({ scroll: ratio })
      reportProgress(Math.round(ratio * 100))
    } else if (mode === 'comic' || mode === 'image') {
      goComic(bookmark.page ?? 0)
    }
    setPanel(null)
  }

  const searchResults = useMemo<SearchResult[]>(() => {
    const query = searchQuery.trim()
    if (!query) return []
    if (mode === 'epub' && doc.epub) {
      const results: SearchResult[] = []
      doc.epub.chapters.forEach((chapter, chapterIndex) => {
        const matches = findTextMatches(plainTextFromHtml(chapter.html), query)
        if (matches.length) {
          results.push({ key: `ch-${chapterIndex}`, title: chapter.title, snippet: matches[0].snippet, count: matches.length, chapterIndex })
        }
      })
      return results
    }
    if (mode === 'text' && doc.text !== undefined) {
      return findTextMatches(doc.text, query).slice(0, 80).map((match) => ({
        key: `m-${match.index}`, title: t('Text'), snippet: match.snippet, index: match.index,
      }))
    }
    return []
  }, [mode, doc, searchQuery])

  const pickSearchResult = (result: SearchResult) => {
    if (mode === 'epub' && doc.epub) {
      const chapterIndex = Math.max(0, Math.min(doc.epub.chapters.length - 1, result.chapterIndex ?? 0))
      setEpubIndex(chapterIndex)
      setEpubScroll(0)
      setEpubNonce((value) => value + 1)
      updateReading({ chapter: chapterIndex, scroll: 0 })
      setHighlight(searchQuery.trim())
      setPanel(null)
      reportProgress(Math.round(((chapterIndex + 1) / doc.epub.chapters.length) * 100))
      return
    }
    if (mode === 'text' && doc.text !== undefined) {
      const ratio = doc.text.length ? Math.min(1, (result.index ?? 0) / doc.text.length) : 0
      setTextScroll(ratio)
      setTextNonce((value) => value + 1)
      updateReading({ scroll: ratio })
      setHighlight(searchQuery.trim())
      setPanel(null)
      reportProgress(Math.round(ratio * 100))
    }
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      if (typeof document.exitFullscreen === 'function') {
        const result = document.exitFullscreen()
        if (result && typeof result.catch === 'function') void result.catch(() => {})
      }
      return
    }
    const element = document.querySelector('.media-viewer') as HTMLElement | null
    if (element && typeof element.requestFullscreen === 'function') {
      const result = element.requestFullscreen()
      if (result && typeof result.catch === 'function') void result.catch(() => {})
    }
  }

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.tagName === 'BUTTON' || target.isContentEditable)) return
      if (event.key === '?') {
        event.preventDefault()
        setPanel((current) => current === 'shortcuts' ? null : 'shortcuts')
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        toggleFullscreen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const pickerSources = mode === 'epub' ? epubSources
    : mode === 'pdf' ? pdfSources
      : mode === 'comic' ? comicSources
        : mode === 'text' ? textSources
          : []

  const themeLabel = settings.theme === 'paper' ? 'Paper' : settings.theme === 'sepia' ? 'Sepia' : 'Dark'
  const style = {
    '--reader-scale': settings.size / 100,
    '--reader-line-height': settings.lineHeight,
    '--reader-font': settings.font === 'sans' ? "system-ui, -apple-system, 'Segoe UI', sans-serif" : "Georgia, 'Times New Roman', serif",
    '--reader-width': settings.width === 'wide' ? '960px' : '720px',
    '--reader-justify': settings.justify ? 'justify' : 'left',
    '--reader-direction': settings.direction,
  } as CSSProperties
  const isMarkdown = selected ? /\.(md|markdown)$/i.test(selected.attachment.name) || selected.attachment.mime.toLowerCase().includes('markdown') : false
  const showProgress = mode === 'epub' || mode === 'text' || mode === 'comic' || mode === 'image' || mode === 'audio' || mode === 'video'
  return (
    <Dialog open onClose={onClose} label={item.title} className={`media-viewer reader-${settings.theme}`} backdropClassName="media-viewer-backdrop">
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
            <button type="button" className="media-tool" onClick={toggleFit}>{t(settings.fit === 'width' ? 'Fit width' : settings.fit === 'page' ? 'Fit page' : 'Original size')}</button>
          )}
          {mode === 'epub' && (
            <button type="button" className="media-tool" aria-label={t('Contents')} aria-pressed={panel === 'contents'} onClick={() => openPanel('contents')}><List size={14} /></button>
          )}
          {(mode === 'comic' || mode === 'image') && (
            <button type="button" className="media-tool" aria-label={t('Pages')} aria-pressed={panel === 'contents'} onClick={() => openPanel('contents')}><Grid size={14} /></button>
          )}
          {(mode === 'epub' || mode === 'text') && (
            <button type="button" className="media-tool" aria-label={mode === 'epub' ? t('Search in book') : t('Search in text')} aria-pressed={panel === 'search'} onClick={() => openPanel('search')}><Search size={14} /></button>
          )}
          {(mode === 'epub' || mode === 'text' || mode === 'comic' || mode === 'image') && (
            <button type="button" className="media-tool" aria-label={t('Bookmarks')} aria-pressed={panel === 'bookmarks'} onClick={() => openPanel('bookmarks')}><Bookmark size={14} /></button>
          )}
          {(mode === 'epub' || mode === 'text' || mode === 'comic' || mode === 'image') && (
            <button type="button" className="media-tool" aria-label={t('Reader settings')} aria-pressed={panel === 'settings'} onClick={() => openPanel('settings')}><Settings size={14} /></button>
          )}
          {selected && (
            <a className="media-tool" href={selected.url} download={selected.attachment.name} aria-label={t('Download file')} title={t('Download file')}><Download size={14} /></a>
          )}
          <button type="button" className="media-tool" aria-label={t('Reader shortcuts')} aria-pressed={panel === 'shortcuts'} onClick={() => openPanel('shortcuts')}><Keyboard size={14} /></button>
          <button type="button" className="media-tool" aria-label={fullscreen ? t('Exit fullscreen') : t('Fullscreen')} onClick={toggleFullscreen}>{fullscreen ? <Minimize size={14} /> : <Maximize size={14} />}</button>
        </div>
      </header>
      {showProgress && (
        <div className="media-progress" role="progressbar" aria-label={t('Reading progress')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPercent}>
          <span style={{ width: `${progressPercent}%` }} />
        </div>
      )}
      <div className={`media-viewer-body media-${mode ?? 'none'} reader-${settings.theme}`} style={style}>
        {loading && <div className="media-loading" role="status"><Loader2 size={18} className="spin" /> {t('Opening…')}</div>}
        {!loading && error && <ViewerError text={error} onClose={onClose} />}
        {!loading && !error && missing.length > 0 && (
          <p className="media-missing">{t('Some files are not in this browser:')} {missing.map((entry) => entry.name).join(', ')}</p>
        )}
        {!loading && !error && mode === 'epub' && (
          docLoading ? <div className="media-loading" role="status"><Loader2 size={18} className="spin" /> {t('Opening…')}</div>
            : docError ? <ViewerError text={docError} onClose={onClose} />
              : doc.epub ? (
                <EpubReader
                  key={selected?.attachment.id}
                  book={doc.epub}
                  index={epubIndex}
                  onIndexChange={goEpub}
                  scroll={epubScroll}
                  scrollNonce={epubNonce}
                  onScroll={onEpubScroll}
                  highlight={highlight}
                  settings={settings}
                />
              ) : null
        )}
        {!loading && !error && mode === 'comic' && (
          docLoading ? <div className="media-loading" role="status"><Loader2 size={18} className="spin" /> {t('Opening…')}</div>
            : docError ? <ViewerError text={docError} onClose={onClose} />
              : doc.pages ? (
                <ComicReader
                  key={selected?.attachment.id}
                  pages={doc.pages}
                  title={item.title}
                  index={comicIndex}
                  onIndexChange={goComic}
                  fit={settings.fit}
                  direction={settings.direction}
                  spread={settings.spread}
                  autoAdvance={settings.autoAdvance}
                />
              ) : null
        )}
        {!loading && !error && mode === 'image' && (
          <ComicReader
            key={selected?.attachment.id}
            pages={imagePages}
            title={item.title}
            index={comicIndex}
            onIndexChange={goComic}
            fit={settings.fit}
            direction={settings.direction}
            spread={settings.spread}
            autoAdvance={settings.autoAdvance}
          />
        )}
        {!loading && !error && mode === 'text' && (
          docLoading ? <div className="media-loading" role="status"><Loader2 size={18} className="spin" /> {t('Opening…')}</div>
            : docError ? <ViewerError text={docError} onClose={onClose} />
              : (
                <TextReader
                  key={selected?.attachment.id}
                  text={doc.text ?? ''}
                  markdown={isMarkdown}
                  scroll={textScroll}
                  scrollNonce={textNonce}
                  onScroll={onTextScroll}
                  highlight={highlight}
                />
              )
        )}
        {!loading && !error && mode === 'pdf' && selected && <PdfView source={selected} />}
        {!loading && !error && mode === 'audio' && (
          <PlaylistPlayer kind="audio" title={item.title} itemId={item.id} tracks={audioSources} selectedId={selectedId} onSelect={setSelectedId} onProgress={reportProgress} />
        )}
        {!loading && !error && mode === 'video' && (
          <PlaylistPlayer kind="video" title={item.title} itemId={item.id} tracks={videoSources} selectedId={selectedId} onSelect={setSelectedId} onProgress={reportProgress} />
        )}
        {!loading && !error && mode === 'link' && <LinkView sources={linkSources} />}
        {!loading && !error && !mode && <ViewerError text={t('This source cannot be opened here.')} onClose={onClose} />}
      </div>
      {panel === 'contents' && (
        <ContentsPanel
          mode={mode}
          toc={doc.epub?.toc ?? []}
          pages={mode === 'comic' ? doc.pages ?? [] : imagePages}
          current={mode === 'epub' ? epubIndex : comicIndex}
          onPick={(index) => {
            if (mode === 'epub') goEpub(index)
            else goComic(index)
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'search' && (
        <SearchPanel
          mode={mode}
          query={searchQuery}
          onQueryChange={(value) => { setSearchQuery(value); if (!value.trim()) setHighlight('') }}
          results={searchResults}
          onPick={pickSearchResult}
          onClear={() => { setSearchQuery(''); setHighlight('') }}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'bookmarks' && (
        <BookmarksPanel
          bookmarks={reading.bookmarks ?? []}
          onAdd={addBookmark}
          onJump={jumpBookmark}
          onRemove={removeBookmark}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'settings' && (
        <ReaderSettingsPanel settings={settings} mode={mode} onChange={updateSettings} onClose={() => setPanel(null)} />
      )}
      {panel === 'shortcuts' && <ShortcutsPanel mode={mode} onClose={() => setPanel(null)} />}
    </Dialog>
  )
}
