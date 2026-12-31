import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type TouchEvent, type WheelEvent as ReactWheelEvent } from 'react'
import {
  Bookmark, Check, ChevronLeft, ChevronRight, Disc3, Download, ExternalLink, Grid, Keyboard, List, Loader2, Maximize, Minimize,
  Minus, Pause, Play, Plus, Quote, Repeat, Repeat1, RotateCw, Search, Settings, Shuffle, SkipBack, SkipForward, Trash2,
  Volume2, VolumeX, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import type { Item, MediaAttachment, MediaRole } from '../types'
import { count, t } from '../lib/i18n'
import { Dialog } from './ui/Dialog'
import './MediaViewer.css'
import { getMediaBlob } from '../lib/mediaStore'
import { readSourceBytes, readSourceText, viewerActionLabel, viewerModeFor, type MediaViewerMode } from '../lib/media'
import { parseEpub, type EpubBook, type EpubTocEntry } from '../lib/epub'
import { parseComicArchive, type ComicPage } from '../lib/comic'
import {
  addReaderBookmark, clearReaderOverride, comicRange, countWords, findTextMatches, formatClock, markdownToHtml, nextReaderFit, nextReaderTheme,
  normalizeComicIndex, plainTextFromHtml, plainTextToHtml, READER_DEFAULT, readReaderSettings, readReadingState, readerOverrideKey, readingKey, readingMinutes,
  removeReaderBookmark, resolveReaderSettings, saveReaderOverride, saveReaderSettings, saveReadingState, stepReaderSize, type ReaderBookmark, type ReaderDirection,
  type ReaderFit, type ReaderFont, type ReaderSettings, type ReaderTheme, type ReaderWidth, type ReadingState,
} from '../lib/reader'

type LoadedSource = { attachment: MediaAttachment; url: string; blob?: Blob }
type ProgressHandler = (percent: number) => void
type Panel = 'contents' | 'search' | 'bookmarks' | 'settings' | 'shortcuts' | 'note' | null
type SearchResult = { key: string; title: string; snippet: string; count?: number; chapterIndex?: number; index?: number; occurrence?: number }

const READER_THEMES: ReaderTheme[] = ['paper', 'sepia', 'dark', 'night', 'green']
const READER_THEME_LABELS: Record<ReaderTheme, string> = { paper: 'Paper', sepia: 'Sepia', dark: 'Dark', night: 'Night', green: 'Green' }
const READER_FONTS: { value: ReaderFont; label: string }[] = [
  { value: 'serif', label: 'Serif' },
  { value: 'sans', label: 'Sans' },
  { value: 'literary', label: 'Literary' },
  { value: 'mono', label: 'Monospace' },
]
const READER_FONT_STACKS: Record<ReaderFont, string> = {
  serif: "Georgia, 'Times New Roman', serif",
  sans: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  literary: "'Playfair Display', Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
}

function typingTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  if (!element) return false
  return element.tagName === 'INPUT' || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT' || element.isContentEditable
}

function setScrollPosition(element: HTMLElement, top: number) {
  const previous = element.style.scrollBehavior
  element.style.scrollBehavior = 'auto'
  element.scrollTop = top
  element.style.scrollBehavior = previous
}

function controlTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  return Boolean(element && typeof element.closest === 'function' && element.closest('button,a,[role="button"]'))
}

function viewerControl(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  return Boolean(element && typeof element.closest === 'function' && element.closest('button,a,input,select,textarea,label,[role="button"],.media-reader-nav,.media-comic-tools'))
}

function ViewerError({ text, onClose }: { text: string; onClose: () => void }) {
  return (
    <div className="media-error" role="alert">
      <p>{text}</p>
      <button type="button" className="outline-btn" onClick={onClose}>{t('Close')}</button>
    </div>
  )
}

function PanelShell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const panel = ref.current
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true })
    return () => {
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true })
    }
  }, [])
  return (
    <aside ref={ref} tabIndex={-1} className="media-panel" aria-label={title}>
      <header className="media-panel-head">
        <strong>{title}</strong>
        <button type="button" className="media-tool" aria-label={t('Close panel')} onClick={onClose}><X size={16} /></button>
      </header>
      <div className="media-panel-body">{children}</div>
    </aside>
  )
}

function ReaderSettingsPanel({ settings, mode, hasOverride, onChange, onReset, onRemember, onForget, onClose }: {
  settings: ReaderSettings
  mode: MediaViewerMode | null
  hasOverride: boolean
  onChange: (patch: Partial<ReaderSettings>) => void
  onReset: () => void
  onRemember: () => void
  onForget: () => void
  onClose: () => void
}) {
  const textMode = mode === 'epub' || mode === 'text'
  const visualMode = mode === 'comic' || mode === 'image'
  const mangaMode = settings.direction === 'rtl' && settings.spread && settings.coverOffset && !settings.vertical
  const setDirection = (direction: ReaderDirection) => {
    if (direction === 'ltr' && mangaMode) onChange({ direction, spread: false, coverOffset: false })
    else onChange({ direction })
  }
  const directionButtons = (
    <div className="media-segmented" role="group" aria-label={t('Reading direction')}>
      <button type="button" className={settings.direction === 'ltr' ? 'on' : ''} aria-pressed={settings.direction === 'ltr'} onClick={() => setDirection('ltr')}>{t('Left to right')}</button>
      <button type="button" className={settings.direction === 'rtl' ? 'on' : ''} aria-pressed={settings.direction === 'rtl'} onClick={() => setDirection('rtl')}>{t('Right to left')}</button>
    </div>
  )
  return (
    <PanelShell title={t('Reader settings')} onClose={onClose}>
      <section className="media-setting-section">
        <h3 className="media-setting-heading">{t('Background')}</h3>
        <div className="media-theme-swatches" role="group" aria-label={t('Background')}>
          {READER_THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              className={`media-theme-swatch theme-${theme} ${settings.theme === theme ? 'on' : ''}`.trim()}
              aria-pressed={settings.theme === theme}
              onClick={() => onChange({ theme })}
            >
              <span className="media-theme-dot" aria-hidden="true" />
              {t(READER_THEME_LABELS[theme])}
            </button>
          ))}
        </div>
      </section>
      {textMode && (
        <section className="media-setting-section">
          <h3 className="media-setting-heading">{t('Text')}</h3>
          <label className="media-setting">
            <span>{t('Font')}</span>
            <select value={settings.font} onChange={(event) => onChange({ font: event.target.value as ReaderFont })}>
              {READER_FONTS.map((font) => <option key={font.value} value={font.value}>{t(font.label)}</option>)}
            </select>
          </label>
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
        </section>
      )}
      {visualMode && (
        <section className="media-setting-section">
          <h3 className="media-setting-heading">{t('Comics and manga')}</h3>
          <div className="media-setting-group">
            <span className="media-setting-label">{t('Reading direction')}</span>
            {directionButtons}
          </div>
          <div className="media-setting-group">
            <span className="media-setting-label">{t('Page layout')}</span>
            <div className="media-segmented" role="group" aria-label={t('Page layout')}>
              <button type="button" className={!settings.spread ? 'on' : ''} aria-pressed={!settings.spread} disabled={settings.vertical} onClick={() => onChange({ spread: false })}>{t('Single page')}</button>
              <button type="button" className={settings.spread ? 'on' : ''} aria-pressed={settings.spread} disabled={settings.vertical} onClick={() => onChange({ spread: true })}>{t('Two-page spread')}</button>
            </div>
          </div>
          <label className="media-check">
            <input type="checkbox" checked={settings.coverOffset} disabled={settings.vertical || !settings.spread} onChange={(event) => onChange({ coverOffset: event.target.checked })} />
            <span>{t('First page alone')}</span>
          </label>
          <label className="media-check">
            <input type="checkbox" checked={settings.vertical} onChange={(event) => onChange({ vertical: event.target.checked })} />
            <span>{t('Vertical scroll')}</span>
          </label>
          <label className="media-check">
            <input
              type="checkbox"
              checked={mangaMode}
              onChange={(event) => onChange(event.target.checked
                ? { direction: 'rtl', spread: true, coverOffset: true, vertical: false }
                : { direction: 'ltr', spread: false, coverOffset: false })}
            />
            <span>{t('Manga mode')}</span>
          </label>
          <p className="media-panel-note">{t('Manga mode reads right to left with a two-page spread and a standalone cover. Choose Left to right for standard reading.')}</p>
          <label className="media-setting">
            <span>{t('Page fit')}</span>
            <select value={settings.fit} onChange={(event) => onChange({ fit: event.target.value as ReaderFit })}>
              <option value="width">{t('Fit width')}</option>
              <option value="page">{t('Fit page')}</option>
              <option value="original">{t('Original size')}</option>
            </select>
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
          <p className="media-panel-note">{t('Tap left or right to turn pages, center to hide controls.')}</p>
        </section>
      )}
      {textMode && (
        <section className="media-setting-section">
          <h3 className="media-setting-heading">{t('Reading settings')}</h3>
          <div className="media-setting-group">
            <span className="media-setting-label">{t('Reading direction')}</span>
            {directionButtons}
          </div>
        </section>
      )}
      <section className="media-setting-section">
        <h3 className="media-setting-heading">{t('This series')}</h3>
        {hasOverride ? (
          <>
            <p className="media-panel-note">{t('This series keeps its own direction and layout.')}</p>
            <button type="button" className="outline-btn" onClick={onForget}>{t('Use the default settings')}</button>
          </>
        ) : (
          <>
            <p className="media-panel-note">{t('Direction, spread and layout are shared by every book. Remember them for this series to keep its own.')}</p>
            <button type="button" className="outline-btn" onClick={onRemember}>{t('Remember for this series')}</button>
          </>
        )}
      </section>
      <button type="button" className="outline-btn media-reset" onClick={onReset}>{t('Reset settings')}</button>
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
      ['G', t('Pages')],
      ['S', t('Reader settings')],
      ['M', t('Manga mode')],
      ['V', t('Vertical scroll')],
      ['H', t('Hide controls')],
      ['P', t('Play / pause')],
    )
  }
  if (mode === 'epub' || mode === 'text' || mode === 'comic' || mode === 'image') {
    rows.push(['B', t('Add bookmark')])
  }
  if (mode === 'audio' || mode === 'video') {
    rows.push(
      ['Space', t('Play / pause')],
      ['← / →', `${t('Back 10 seconds')} / ${t('Forward 10 seconds')}`],
      ['Shift + ← / →', t('Previous / Next')],
      ['N / P', `${t('Next track')} / ${t('Previous track')}`],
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

function NotePanel({ mode, page, chapter, initialText, onSave, onClose }: {
  mode: MediaViewerMode | null
  page: number
  chapter: string
  initialText: string
  onSave: (text: string, options: { quote: boolean; at: string }) => void
  onClose: () => void
}) {
  const [text, setText] = useState(initialText)
  const [quote, setQuote] = useState(mode === 'epub' || mode === 'text')
  const [at, setAt] = useState(mode === 'comic' || mode === 'image' ? `${t('Page')} ${page + 1}` : chapter)
  const save = () => {
    if (!text.trim()) return
    onSave(text.trim(), { quote, at })
    setText('')
  }
  return (
    <PanelShell title={t('Note or quote')} onClose={onClose}>
      <textarea className="media-note-text" value={text} onChange={(event) => setText(event.target.value)} placeholder={t('What did you notice?')} aria-label={t('A note or a quote')} autoFocus />
      {mode === 'comic' || mode === 'image'
        ? <p className="media-panel-note">{at}</p>
        : <input className="media-note-at" value={at} onChange={(event) => setAt(event.target.value)} placeholder={t('Page, chapter or timecode')} aria-label={t('Where it is')} />}
      {(mode === 'epub' || mode === 'text') && (
        <button type="button" className={`note-toggle ${quote ? 'on' : ''}`} aria-pressed={quote} onClick={() => setQuote(!quote)}><Quote size={12} /> {t('Quote')}</button>
      )}
      <button type="button" className="outline-btn" disabled={!text.trim()} onClick={save}><Check size={14} /> {t('Save note')}</button>
    </PanelShell>
  )
}

function ContentsPanel({ mode, toc, pages, current, bookmarked, onPick, onClose }: {
  mode: MediaViewerMode | null
  toc: EpubTocEntry[]
  pages: ComicPage[]
  current: number
  bookmarked: Set<number>
  onPick: (index: number) => void
  onClose: () => void
}) {
  const isEpub = mode === 'epub'
  const [jump, setJump] = useState('')
  const jumpToPage = () => {
    const page = Number(jump)
    if (!Number.isFinite(page) || page < 1 || page > pages.length) return
    onPick(Math.round(page) - 1)
    setJump('')
  }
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
        <>
          <p className="media-panel-note">{count(pages.length, 'pages')}</p>
          <form className="media-page-jump" onSubmit={(event) => { event.preventDefault(); jumpToPage() }}>
            <label>
              <span>{t('Go to page')}</span>
              <input type="number" min={1} max={pages.length} value={jump} onChange={(event) => setJump(event.target.value)} />
            </label>
            <button type="submit" className="outline-btn">{t('Go')}</button>
          </form>
          <div className="media-page-grid">
            {pages.map((page, at) => (
              <button
                key={`${page.url}-${at}`}
                type="button"
                className={`${at === current ? 'on' : ''} ${bookmarked.has(at) ? 'bookmarked' : ''}`.trim()}
                aria-label={`${t('Page')} ${at + 1}`}
                aria-current={at === current ? 'page' : undefined}
                onClick={() => onPick(at)}
              >
                <img src={page.url} alt="" loading="lazy" />
                {bookmarked.has(at) && <span className="media-page-bookmark" aria-hidden="true"><Bookmark size={10} /></span>}
                <span>{at + 1}</span>
              </button>
            ))}
          </div>
        </>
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

function highlightElement(root: HTMLElement, query: string, occurrence = 0): HTMLElement | null {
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
  let chosen: HTMLElement | null = null
  let matchIndex = 0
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
      if (matchIndex === occurrence) chosen = mark
      matchIndex += 1
      from = at + needle.length
    }
    textNode.parentNode?.replaceChild(fragment, textNode)
  }
  return chosen ?? first
}

function EpubReader({ book, index, onIndexChange, scroll, scrollNonce, onScroll, highlight, settings, panelOpen }: {
  book: EpubBook
  index: number
  onIndexChange: (next: number) => void
  scroll: number
  scrollNonce: number
  onScroll: (ratio: number) => void
  highlight: string
  settings: ReaderSettings
  panelOpen: boolean
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const articleRef = useRef<HTMLElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const pendingAnchor = useRef<string | null>(null)
  const chapter = book.chapters[index] ?? book.chapters[0]
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(book.chapters.length - 1, next))
    if (clamped !== index) onIndexChange(clamped)
  }
  const scrollToAnchor = (raw: string) => {
    const root = articleRef.current
    if (!root || !raw) return
    let id = raw
    try { id = decodeURIComponent(raw) } catch { /* keep the raw fragment */ }
    const target = root.id === id ? root : Array.from(root.querySelectorAll('[id]')).find((entry) => entry.id === id) ?? null
    if (!target || typeof target.scrollIntoView !== 'function') return
    try { target.scrollIntoView({ block: 'start' }) } catch { /* jsdom has no layout */ }
  }
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const max = Math.max(0, element.scrollHeight - element.clientHeight)
    setScrollPosition(element, max * scroll)
  }, [index, scrollNonce])
  useLayoutEffect(() => {
    const root = articleRef.current
    if (!root) return
    const first = highlightElement(root, highlight)
    if (first && typeof first.scrollIntoView === 'function') {
      try { first.scrollIntoView({ block: 'center' }) } catch { /* jsdom has no layout */ }
    }
  }, [chapter?.html, highlight, scrollNonce])
  useLayoutEffect(() => {
    const anchor = pendingAnchor.current
    if (!anchor) return
    pendingAnchor.current = null
    scrollToAnchor(anchor)
  }, [chapter?.html])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (typingTarget(event.target) || panelOpen) return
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
  const onTouchStart = (event: TouchEvent) => {
    if (event.touches.length !== 1) { touch.current = null; return }
    const first = event.touches[0]
    if (!first) { touch.current = null; return }
    touch.current = { x: first.clientX, y: first.clientY ?? 0 }
  }
  const onTouchEnd = (event: TouchEvent) => {
    const start = touch.current
    touch.current = null
    if (!start) return
    if (window.getSelection()?.toString().trim()) return
    const end = event.changedTouches[0]
    if (!end) return
    const dx = end.clientX - start.x
    const dy = (end.clientY ?? start.y) - start.y
    if (Math.abs(dx) <= 50 || Math.abs(dx) <= Math.abs(dy)) return
    const rtl = settings.direction === 'rtl'
    if (rtl ? dx > 0 : dx < 0) go(index + 1)
    else go(index - 1)
  }
  return (
    <div className="media-reader">
      <div className="media-reader-scroll" ref={scrollRef} tabIndex={0} onScroll={handleScroll} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <article
          ref={articleRef}
          className="media-epub"
          onClick={(event) => {
            const target = event.target as HTMLElement
            const anchor = target.closest('a')
            if (!anchor) return
            event.preventDefault()
            const href = anchor.getAttribute('href') || ''
            const targetPath = anchor.getAttribute('data-epub-target')
            if (targetPath) {
              const found = book.chapters.findIndex((entry) => entry.path.toLowerCase() === targetPath.toLowerCase())
              if (found >= 0) {
                const section = anchor.getAttribute('data-epub-anchor')
                if (found === index) {
                  if (section) scrollToAnchor(section)
                } else {
                  pendingAnchor.current = section
                  go(found)
                }
              }
              return
            }
            if (href.startsWith('#')) scrollToAnchor(href.slice(1))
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

function TextReader({ text, markdown, scroll, scrollNonce, onScroll, highlight, highlightOccurrence }: {
  text: string
  markdown: boolean
  scroll: number
  scrollNonce: number
  onScroll: (ratio: number) => void
  highlight: string
  highlightOccurrence: number
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const articleRef = useRef<HTMLElement>(null)
  const html = useMemo(() => markdown ? markdownToHtml(text) : plainTextToHtml(text), [markdown, text])
  useLayoutEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const max = Math.max(0, element.scrollHeight - element.clientHeight)
    setScrollPosition(element, max * scroll)
  }, [scrollNonce])
  useLayoutEffect(() => {
    const root = articleRef.current
    if (!root) return
    const first = highlightElement(root, highlight, highlightOccurrence)
    if (first && typeof first.scrollIntoView === 'function') {
      try { first.scrollIntoView({ block: 'center' }) } catch { /* jsdom has no layout */ }
    }
  }, [html, highlight, highlightOccurrence, scrollNonce])
  const handleScroll = () => {
    const element = scrollRef.current
    if (!element) return
    const max = Math.max(1, element.scrollHeight - element.clientHeight)
    onScroll(Math.max(0, Math.min(1, element.scrollTop / max)))
  }
  return (
    <div className="media-reader">
      <div className="media-reader-scroll" ref={scrollRef} tabIndex={0} onScroll={handleScroll}>
        <article ref={articleRef} className={`media-text ${markdown ? 'media-markdown' : ''}`.trim()} dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <div className="media-reader-nav">
        <span>{t('Text')} · {countWords(text)} {t('words')}</span>
        <small>{t('Reading time')}: {readingMinutes(text)} {t('minutes')}</small>
      </div>
    </div>
  )
}

type ComicTouch = {
  startX: number
  startY: number
  startTime: number
  panX: number
  panY: number
  moved: boolean
  pinch?: { distance: number; zoom: number; midX: number; midY: number; panX: number; panY: number }
}

function ComicReader({ pages, title, index, onIndexChange, fit, direction, spread, autoAdvance, coverOffset, vertical, panelOpen, onToggleManga, onToggleVertical, onOpenPages, onOpenSettings, onToggleChrome }: {
  pages: ComicPage[]
  title: string
  index: number
  onIndexChange: (next: number) => void
  fit: ReaderFit
  direction: ReaderDirection
  spread: boolean
  autoAdvance: number
  coverOffset: boolean
  vertical: boolean
  panelOpen: boolean
  onToggleManga?: () => void
  onToggleVertical?: () => void
  onOpenPages?: () => void
  onOpenSettings?: () => void
  onToggleChrome?: () => void
}) {
  const [zoom, setZoom] = useState(1)
  const [rotate, setRotate] = useState(0)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [playing, setPlaying] = useState(false)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const pageRefs = useRef<(HTMLImageElement | null)[]>([])
  const visibleRef = useRef(index)
  const touch = useRef<ComicTouch | null>(null)
  const drag = useRef<{ pointerId: number; startX: number; startY: number; panX: number; panY: number } | null>(null)
  const changeRef = useRef(onIndexChange)
  changeRef.current = onIndexChange
  const spreadActive = spread && !vertical
  const range = comicRange(index, spreadActive, coverOffset, pages.length)
  const start = vertical ? Math.max(0, Math.min(pages.length - 1, index)) : range.start
  const step = vertical ? 1 : range.step
  const page = pages[start] ?? pages[0]
  const canPan = !vertical && (zoom > 1 || rotate % 180 !== 0)
  const go = (next: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, next))
    if (clamped !== index) onIndexChange(clamped)
  }
  const goNext = () => go(start + step)
  const goPrev = () => go(start - step)
  const scrollToPage = (at: number) => {
    const stage = stageRef.current
    const element = pageRefs.current[at]
    if (!stage || !element) return
    if (typeof element.scrollIntoView === 'function') element.scrollIntoView({ block: 'start' })
    else stage.scrollTop = element.offsetTop
  }
  useEffect(() => { setZoom(1); setRotate(0); setPan({ x: 0, y: 0 }); setPlaying(false); visibleRef.current = index }, [pages])
  useEffect(() => { setZoom(1); setRotate(0); setPan({ x: 0, y: 0 }) }, [index])
  useEffect(() => {
    if (!playing || pages.length <= 1) return
    const delay = autoAdvance > 0 ? autoAdvance : 5
    const timer = window.setInterval(() => {
      const next = start + step
      if (next >= pages.length) { setPlaying(false); return }
      changeRef.current(next)
    }, delay * 1000)
    return () => window.clearInterval(timer)
  }, [playing, autoAdvance, start, step, pages.length])
  useEffect(() => {
    if (vertical || typeof Image === 'undefined') return
    for (const offset of [-step * 2, -step, step, step * 2]) {
      const neighbor = pages[start + offset]
      if (neighbor) {
        const image = new Image()
        image.src = neighbor.url
      }
    }
  }, [start, pages, step, vertical])
  useLayoutEffect(() => {
    if (!vertical) { visibleRef.current = index; return }
    visibleRef.current = index
    scrollToPage(index)
  }, [vertical, pages])
  useLayoutEffect(() => {
    if (!vertical) { visibleRef.current = index; return }
    if (visibleRef.current === index) return
    visibleRef.current = index
    scrollToPage(index)
  }, [vertical, index])
  const onStageScroll = () => {
    if (!vertical) return
    const stage = stageRef.current
    if (!stage) return
    const stageRect = stage.getBoundingClientRect()
    const center = stageRect.top + stageRect.height / 2
    let best = 0
    let bestDist = Infinity
    pageRefs.current.forEach((element, at) => {
      if (!element) return
      const rect = element.getBoundingClientRect()
      const dist = center < rect.top ? rect.top - center : center > rect.bottom ? center - rect.bottom : 0
      if (dist < bestDist) { bestDist = dist; best = at }
    })
    if (best !== visibleRef.current) {
      visibleRef.current = best
      onIndexChange(best)
    }
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (typingTarget(event.target)) return
      const key = event.key
      const lower = key.toLowerCase()
      if (panelOpen && lower !== 'g' && lower !== 's') return
      if (controlTarget(event.target) && (key === ' ' || key === 'Enter')) return
      const rtl = direction === 'rtl'
      if (key === 'ArrowLeft') { event.preventDefault(); if (rtl) goNext(); else goPrev() }
      else if (key === 'ArrowRight') { event.preventDefault(); if (rtl) goPrev(); else goNext() }
      else if (key === 'ArrowDown' || key === 'PageDown' || key === ' ') { event.preventDefault(); goNext() }
      else if (key === 'ArrowUp' || key === 'PageUp') { event.preventDefault(); goPrev() }
      else if (key === 'Home') { event.preventDefault(); go(0) }
      else if (key === 'End') { event.preventDefault(); go(pages.length - 1) }
      else if (key === '+' || key === '=') { if (vertical) return; event.preventDefault(); setZoom((value) => Math.min(4, Math.round((value + 0.25) * 100) / 100)) }
      else if (key === '-') { if (vertical) return; event.preventDefault(); setZoom((value) => Math.max(1, Math.round((value - 0.25) * 100) / 100)) }
      else if (key === '0') { if (vertical) return; event.preventDefault(); setZoom(1); setPan({ x: 0, y: 0 }) }
      else if (lower === 'r') { if (vertical) return; event.preventDefault(); setRotate((value) => (value + 90) % 360) }
      else if (lower === 'p') { event.preventDefault(); setPlaying((value) => !value) }
      else if (lower === 'g') { event.preventDefault(); onOpenPages?.() }
      else if (lower === 's') { event.preventDefault(); onOpenSettings?.() }
      else if (lower === 'm') { event.preventDefault(); onToggleManga?.() }
      else if (lower === 'v') { event.preventDefault(); onToggleVertical?.() }
      else if (lower === 'h') { event.preventDefault(); onToggleChrome?.() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  if (!page) return <div className="media-error" role="alert"><p>{t('No pages found.')}</p></div>
  const visible = vertical ? pages : pages.slice(start, start + range.count)
  const counter = vertical
    ? `${index + 1} / ${pages.length}`
    : visible.length > 1 ? `${start + 1}–${start + visible.length} / ${pages.length}` : `${start + 1} / ${pages.length}`
  const percent = Math.round(((start + 1) / pages.length) * 100)
  const atStart = vertical ? index <= 0 : start <= 0
  const atEnd = vertical ? index >= pages.length - 1 : start + step >= pages.length
  const transform = `${pan.x || pan.y ? `translate(${pan.x}px, ${pan.y}px) ` : ''}rotate(${rotate}deg) scale(${zoom})`
  const zoomBy = (delta: number) => setZoom((value) => Math.max(1, Math.min(4, Math.round((value + delta) * 100) / 100)))
  const resetZoom = () => { setZoom(1); setPan({ x: 0, y: 0 }) }
  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (viewerControl(event.target)) { touch.current = null; return }
    const touches = event.touches
    if (!vertical && touches.length >= 2) {
      const a = touches[0]
      const b = touches[1]
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      touch.current = {
        startX: a.clientX, startY: a.clientY, startTime: Date.now(), panX: pan.x, panY: pan.y, moved: true,
        pinch: { distance, zoom, midX: (a.clientX + b.clientX) / 2, midY: (a.clientY + b.clientY) / 2, panX: pan.x, panY: pan.y },
      }
      return
    }
    const first = touches[0]
    if (!first) return
    touch.current = { startX: first.clientX, startY: first.clientY ?? 0, startTime: Date.now(), panX: pan.x, panY: pan.y, moved: false }
  }
  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (vertical) return
    const state = touch.current
    if (!state) return
    const touches = event.touches
    if (touches.length >= 2 && state.pinch) {
      const a = touches[0]
      const b = touches[1]
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      const ratio = state.pinch.distance > 0 ? distance / state.pinch.distance : 1
      setZoom(Math.max(1, Math.min(4, Math.round(state.pinch.zoom * ratio * 100) / 100)))
      const midX = (a.clientX + b.clientX) / 2
      const midY = (a.clientY + b.clientY) / 2
      setPan({ x: state.pinch.panX + (midX - state.pinch.midX), y: state.pinch.panY + (midY - state.pinch.midY) })
      state.moved = true
      return
    }
    const first = touches[0]
    if (!first) return
    const dx = first.clientX - state.startX
    const dy = (first.clientY ?? 0) - state.startY
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) state.moved = true
    if (canPan) setPan({ x: state.panX + dx, y: state.panY + dy })
  }
  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const state = touch.current
    touch.current = null
    if (!state || state.pinch) return
    const end = event.changedTouches[0]
    if (!end) return
    const dx = end.clientX - state.startX
    const dy = (end.clientY ?? state.startY) - state.startY
    const elapsed = Date.now() - state.startTime
    if (vertical) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && elapsed < 500) onToggleChrome?.()
      return
    }
    if (canPan) return
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      const rtl = direction === 'rtl'
      if (rtl ? dx > 0 : dx < 0) goNext()
      else goPrev()
      return
    }
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && elapsed < 500) {
      const rect = event.currentTarget.getBoundingClientRect()
      const width = rect.width || window.innerWidth || 1
      const x = end.clientX - rect.left
      const rtl = direction === 'rtl'
      if (x < width * 0.3) { if (rtl) goNext(); else goPrev() }
      else if (x > width * 0.7) { if (rtl) goPrev(); else goNext() }
      else onToggleChrome?.()
    }
  }
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (vertical || event.pointerType === 'touch' || !canPan || viewerControl(event.target)) return
    drag.current = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, panX: pan.x, panY: pan.y }
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state || state.pointerId !== event.pointerId) return
    setPan({ x: state.panX + event.clientX - state.startX, y: state.panY + event.clientY - state.startY })
  }
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null
  }
  const onWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    if (vertical || !(event.ctrlKey || event.metaKey || event.altKey) || viewerControl(event.target)) return
    event.preventDefault()
    zoomBy(event.deltaY < 0 ? 0.25 : -0.25)
  }
  const onDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (vertical || viewerControl(event.target)) return
    if (zoom > 1) resetZoom()
    else { setZoom(2); setPan({ x: 0, y: 0 }) }
  }
  return (
    <div
      className={`media-comic fit-${fit} dir-${direction} ${spreadActive ? 'spread' : ''} ${vertical ? 'vertical' : ''} ${canPan ? 'can-pan' : ''}`.trim()}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => { touch.current = null }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
      onDoubleClick={onDoubleClick}
    >
      <div className="media-comic-stage" ref={stageRef} onScroll={onStageScroll}>
        {vertical
          ? pages.map((entry, at) => (
            <img
              key={`${entry.url}-${at}`}
              ref={(element) => { pageRefs.current[at] = element }}
              src={entry.url}
              alt={`${title} — ${entry.name}`}
              draggable={false}
              loading={at === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          ))
          : visible.map((entry, at) => (
            <img
              key={`${entry.url}-${at}`}
              src={entry.url}
              alt={`${title} — ${entry.name}`}
              draggable={false}
              decoding="async"
              style={{ transform }}
            />
          ))}
      </div>
      <div className="media-reader-nav">
        <button type="button" className="outline-btn" onClick={goPrev} disabled={atStart}>
          <ChevronLeft size={14} /> {t('Previous')}
        </button>
        <div className="media-reader-status">
          <span>{counter}</span>
          <small>{percent}%</small>
          <input type="range" aria-label={t('Page')} min={1} max={pages.length} value={start + 1} onChange={(event) => go(Number(event.target.value) - 1)} />
        </div>
        <button type="button" className="outline-btn" onClick={goNext} disabled={atEnd}>
          {t('Next')} <ChevronRight size={14} />
        </button>
      </div>
      <div className="media-comic-tools">
        {!vertical && (
          <>
            <button type="button" className="media-tool" aria-label={t('Zoom out')} onClick={() => zoomBy(-0.25)}><ZoomOut size={14} /></button>
            <button type="button" className="media-tool" aria-label={t('Zoom in')} onClick={() => zoomBy(0.25)}><ZoomIn size={14} /></button>
            <button type="button" className="media-tool" aria-label={t('Reset zoom')} onClick={resetZoom}>{Math.round(zoom * 100)}%</button>
            <button type="button" className="media-tool" aria-label={t('Rotate')} onClick={() => setRotate((value) => (value + 90) % 360)}><RotateCw size={14} /></button>
          </>
        )}
        <button type="button" className="media-tool" aria-label={playing ? t('Pause') : t('Play')} aria-pressed={playing} onClick={() => setPlaying((value) => !value)}>{playing ? <Pause size={14} /> : <Play size={14} />}</button>
        <a className="media-tool" href={page.url} download={page.name} aria-label={t('Download')}><Download size={14} /></a>
      </div>
    </div>
  )
}

function PlaylistPlayer({ kind, title, itemId, tracks, selectedId, onSelect, onProgress, onFinished }: {
  kind: 'audio' | 'video'
  title: string
  itemId: string
  tracks: LoadedSource[]
  selectedId: string
  onSelect: (id: string) => void
  onProgress?: ProgressHandler
  onFinished?: () => void
}) {
  const active = tracks.find((track) => track.attachment.id === selectedId) ?? tracks[0]
  const mediaRef = useRef<HTMLMediaElement | null>(null)
  const pendingPlayRef = useRef(false)
  const lastSaveRef = useRef(0)
  const [playing, setPlaying] = useState(false)
  const playingRef = useRef(playing)
  playingRef.current = playing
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
    lastSaveRef.current = 0
    setPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    setShowResume(false)
  }, [activeId])
  useEffect(() => {
    const media = mediaRef.current
    if (!media || !stateKey) return
    const save = () => {
      const time = Number.isFinite(media.currentTime) ? media.currentTime : 0
      saveReadingState(stateKey, { time, trackId: activeId })
    }
    const onVisibility = () => { if (document.visibilityState === 'hidden') save() }
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', save)
      document.removeEventListener('visibilitychange', onVisibility)
      save()
    }
  }, [stateKey, activeId])
  if (!active) return <div className="media-error" role="alert"><p>{t('No playable source is attached.')}</p></div>
  const index = tracks.indexOf(active)
  const startPlayback = (media: HTMLMediaElement) => {
    try {
      const result = media.play()
      if (result && typeof result.catch === 'function') void result.catch(() => {})
    } catch { /* autoplay may be refused */ }
  }
  const go = (next: number, autoplay = playingRef.current) => {
    const clamped = Math.max(0, Math.min(tracks.length - 1, next))
    if (clamped === index) return
    pendingPlayRef.current = autoplay
    onSelect(tracks[clamped].attachment.id)
    onProgress?.(Math.round(((clamped + 1) / tracks.length) * 100))
  }
  const goRandom = (autoplay = playingRef.current) => {
    if (tracks.length < 2) return
    let next = index
    while (next === index) next = Math.floor(Math.random() * tracks.length)
    pendingPlayRef.current = autoplay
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
      pendingPlayRef.current = false
      startPlayback(media)
    } else {
      pendingPlayRef.current = false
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
        pendingPlayRef.current = false
        startPlayback(media)
      }
      return
    }
    if (repeat === 'all' || index < tracks.length - 1) {
      if (tracks.length === 1) {
        const media = mediaRef.current
        if (media) {
          media.currentTime = 0
          pendingPlayRef.current = false
          startPlayback(media)
        }
        return
      }
      if (shuffle) goRandom(true)
      else if (index < tracks.length - 1) go(index + 1, true)
      else go(0, true)
      return
    }
    pendingPlayRef.current = false
    setPlaying(false)
    onProgress?.(100)
    onFinished?.()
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
    if (pendingPlayRef.current) {
      pendingPlayRef.current = false
      startPlayback(media)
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
        pendingPlayRef.current = false
        const media = mediaRef.current
        if (media) startPlayback(media)
      })
      session.setActionHandler('pause', () => {
        pendingPlayRef.current = false
        mediaRef.current?.pause()
      })
      session.setActionHandler('previoustrack', () => go(index - 1))
      session.setActionHandler('nexttrack', () => { if (shuffle) goRandom(); else go(index + 1) })
      session.setActionHandler('seekbackward', (details) => seek(-(details?.seekOffset ?? 10)))
      session.setActionHandler('seekforward', (details) => seek(details?.seekOffset ?? 10))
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
  }, [active.attachment.id, active.attachment.name, title, index, tracks.length, shuffle, duration])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (typingTarget(event.target)) return
      if (controlTarget(event.target) && (event.key === ' ' || event.key === 'Enter')) return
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
        ? <audio ref={(element) => { mediaRef.current = element }} key={active.attachment.id} controls preload="metadata" src={active.url} onEnded={ended} onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata} onPlay={() => setPlaying(true)} onPause={(event) => { setPlaying(false); saveTime(); if (mediaRef.current === event.currentTarget) pendingPlayRef.current = false }} />
        : <video ref={(element) => { mediaRef.current = element }} key={active.attachment.id} controls playsInline preload="metadata" src={active.url} onEnded={ended} onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata} onPlay={() => setPlaying(true)} onPause={(event) => { setPlaying(false); saveTime(); if (mediaRef.current === event.currentTarget) pendingPlayRef.current = false }} />}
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
                      aria-current={at === index ? 'true' : undefined}
                      onClick={() => {
                        pendingPlayRef.current = at !== index && playingRef.current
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

export function MediaViewer({ item, onClose, onProgress, onFinished, onListenInRoom, onAddNote, onAddJournal, onReadingSession }: { item: Item; onClose: () => void; onProgress?: ProgressHandler; onFinished?: () => void; onListenInRoom?: () => void; onAddNote?: (text: string, options: { quote?: boolean; at?: string }) => void; onAddJournal?: (page: number, text: string) => void; onReadingSession?: (minutes: number) => void }) {
  const media = useMemo(() => item.media ?? [], [item.media])
  const declaredMode = useMemo(() => viewerModeFor(media), [media])
  const [sources, setSources] = useState<LoadedSource[]>([])
  const [missing, setMissing] = useState<MediaAttachment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const [storedSettings, setStoredSettings] = useState<ReaderSettings>(() => readReaderSettings())
  const settings = useMemo(() => resolveReaderSettings(storedSettings, item), [storedSettings, item])
  const hasOverride = !!storedSettings.overrides?.[readerOverrideKey(item)]
  const [doc, setDoc] = useState<{ epub?: EpubBook; pages?: ComicPage[]; text?: string }>({})
  const [docLoading, setDocLoading] = useState(false)
  const [docError, setDocError] = useState('')
  const [panel, setPanel] = useState<Panel>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [highlight, setHighlight] = useState('')
  const [highlightIndex, setHighlightIndex] = useState(0)
  const [epubIndex, setEpubIndex] = useState(0)
  const [epubScroll, setEpubScroll] = useState(0)
  const [epubNonce, setEpubNonce] = useState(0)
  const [comicIndex, setComicIndex] = useState(0)
  const [textScroll, setTextScroll] = useState(0)
  const [textNonce, setTextNonce] = useState(0)
  const [progressPercent, setProgressPercent] = useState(() => Math.max(0, Math.min(100, Math.round(item.progress ?? 0))))
  const [fullscreen, setFullscreen] = useState(false)
  const [chromeHidden, setChromeHidden] = useState(false)
  const [reading, setReading] = useState<ReadingState>({})
  const [selectedText, setSelectedText] = useState('')
  const lastReported = useRef(-1)
  const lastScrollSaveRef = useRef(0)
  const pendingScrollRef = useRef<{ key: string; patch: Partial<ReadingState> } | null>(null)
  const mode = sources.length ? viewerModeFor(sources.map((source) => source.attachment)) : declaredMode
  const onReadingSessionRef = useRef(onReadingSession)
  onReadingSessionRef.current = onReadingSession
  const modeRef = useRef(mode)
  modeRef.current = mode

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
      let nextSelected = loaded[0]?.attachment.id ?? ''
      const nextMode = loaded.length ? viewerModeFor(loaded.map((source) => source.attachment)) : null
      if (nextMode === 'audio' || nextMode === 'video') {
        const recent = loaded
          .map((source) => ({ id: source.attachment.id, state: readReadingState(readingKey(item.id, source.attachment.id)) }))
          .filter((entry) => entry.state?.updatedAt)
          .sort((a, b) => (b.state?.updatedAt ?? '').localeCompare(a.state?.updatedAt ?? ''))[0]
        if (recent) nextSelected = recent.id
      } else if (nextMode === 'image') {
        const images = loaded.filter((source) => source.attachment.role === 'image')
        if (images.length) {
          const saved = readReadingState(readingKey(item.id, images[0].attachment.id))
          const page = Math.max(0, Math.min(images.length - 1, saved?.page ?? 0))
          setComicIndex(page)
          setReading(saved ?? {})
          setProgressPercent(Math.round(((page + 1) / images.length) * 100))
        }
      }
      setSources(loaded)
      setMissing(gone)
      setSelectedId(nextSelected)
      setLoading(false)
      if (!loaded.length) setError(t('No readable source is attached to this object.'))
    })()
    return () => {
      cancelled = true
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [item.id, media])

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
  const isMarkdown = selected ? /\.(md|markdown)$/i.test(selected.attachment.name) || selected.attachment.mime.toLowerCase().includes('markdown') : false

  useEffect(() => {
    setPanel(null)
    setSearchQuery('')
    setHighlight('')
    setHighlightIndex(0)
    setEpubIndex(0)
    setEpubScroll(0)
    setComicIndex(0)
    setTextScroll(0)
    setProgressPercent(Math.max(0, Math.min(100, Math.round(item.progress ?? 0))))
    lastReported.current = -1
    setChromeHidden(false)
  }, [selected?.attachment.id])

  useEffect(() => {
    setReading(stateKey ? readReadingState(stateKey) ?? {} : {})
  }, [stateKey])

  useEffect(() => {
    lastScrollSaveRef.current = 0
    const flush = () => {
      const pending = pendingScrollRef.current
      if (pending && pending.key === stateKey) {
        saveReadingState(pending.key, pending.patch)
        pendingScrollRef.current = null
      }
    }
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
      flush()
    }
  }, [stateKey])

  useEffect(() => {
    if (!onReadingSessionRef.current) return
    let started: number | null = Date.now()
    let total = 0
    const stop = () => {
      if (started !== null) {
        total += Date.now() - started
        started = null
      }
    }
    const start = () => {
      if (started === null) started = Date.now()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop()
      else start()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      stop()
      const readingMode = ['epub', 'text', 'comic', 'image', 'pdf'].includes(modeRef.current ?? '')
      const minutes = Math.round(total / 60000)
      if (readingMode && minutes >= 1) onReadingSessionRef.current?.(minutes)
    }
  }, [])

  useEffect(() => {
    if (mode !== 'epub' && mode !== 'text') { setSelectedText(''); return }
    const onSelection = () => {
      const selection = window.getSelection()
      const text = selection?.toString().trim() ?? ''
      if (!text) { setSelectedText(''); return }
      const anchor = selection?.anchorNode
      const body = document.querySelector('.media-viewer-body')
      setSelectedText(anchor && body && body.contains(anchor) ? text.slice(0, 2000) : '')
    }
    document.addEventListener('selectionchange', onSelection)
    return () => document.removeEventListener('selectionchange', onSelection)
  }, [mode])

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
          const saved = stateKey ? readReadingState(stateKey) : null
          const chapter = Math.max(0, Math.min(book.chapters.length - 1, saved?.chapter ?? 0))
          setEpubIndex(chapter)
          setEpubScroll(saved?.scroll ?? 0)
          setEpubNonce((value) => value + 1)
          setReading(saved ?? {})
          setProgressPercent(Math.round(((chapter + 1) / book.chapters.length) * 100))
          setDoc({ epub: book })
        } else if (mode === 'comic') {
          const book = await parseComicArchive(await readSourceBytes(selected))
          if (cancelled) { book.urls.forEach((url) => URL.revokeObjectURL(url)); return }
          urls.push(...book.urls)
          const saved = stateKey ? readReadingState(stateKey) : null
          const page = Math.max(0, Math.min(book.pages.length - 1, saved?.page ?? 0))
          setComicIndex(page)
          setReading(saved ?? {})
          setProgressPercent(Math.round(((page + 1) / book.pages.length) * 100))
          setDoc({ pages: book.pages })
        } else {
          const text = await readSourceText(selected)
          if (!cancelled) {
            const saved = stateKey ? readReadingState(stateKey) : null
            const ratio = Math.max(0, Math.min(1, saved?.scroll ?? 0))
            setTextScroll(ratio)
            setTextNonce((value) => value + 1)
            setReading(saved ?? {})
            setProgressPercent(Math.round(ratio * 100))
            setDoc({ text })
          }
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
    if (clamped !== lastReported.current) {
      lastReported.current = clamped
      onProgress?.(clamped)
    }
  }

  const updateReading = (patch: Partial<ReadingState>) => {
    if (!stateKey) return
    pendingScrollRef.current = null
    lastScrollSaveRef.current = 0
    saveReadingState(stateKey, patch)
    setReading(readReadingState(stateKey) ?? {})
  }

  const saveScroll = (patch: Partial<ReadingState>) => {
    if (!stateKey) return
    pendingScrollRef.current = { key: stateKey, patch }
    const now = Date.now()
    if (now - lastScrollSaveRef.current < 500) return
    lastScrollSaveRef.current = now
    saveReadingState(stateKey, patch)
    setReading(readReadingState(stateKey) ?? {})
  }

  const goEpub = (next: number) => {
    if (!doc.epub) return
    setHighlight('')
    setHighlightIndex(0)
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
    const spreadActive = settings.spread && !settings.vertical
    const clamped = Math.max(0, Math.min(pages.length - 1, normalizeComicIndex(next, spreadActive, settings.coverOffset)))
    if (clamped === comicIndex) return
    setComicIndex(clamped)
    updateReading({ page: clamped })
    reportProgress(Math.round(((clamped + 1) / pages.length) * 100))
  }

  const onEpubScroll = (ratio: number) => {
    setEpubScroll(ratio)
    saveScroll({ chapter: epubIndex, scroll: ratio })
    if (doc.epub) reportProgress(((epubIndex + ratio) / doc.epub.chapters.length) * 100)
  }

  const onTextScroll = (ratio: number) => {
    setTextScroll(ratio)
    saveScroll({ scroll: ratio })
    reportProgress(ratio * 100)
  }

  const updateSettings = (patch: Partial<ReaderSettings>) => {
    setStoredSettings((current) => {
      const key = readerOverrideKey(item)
      const next = current.overrides?.[key]
        ? { ...current, overrides: { ...current.overrides, [key]: { ...current.overrides[key], ...patch } } }
        : { ...current, ...patch }
      saveReaderSettings(next)
      return next
    })
  }
  const rememberForSeries = () => {
    setStoredSettings((current) => {
      const effective = resolveReaderSettings(current, item)
      const { overrides: _overrides, ...preferences } = effective
      const next = saveReaderOverride(current, item, preferences)
      saveReaderSettings(next)
      return next
    })
  }
  const forgetSeries = () => {
    setStoredSettings((current) => {
      const next = clearReaderOverride(current, item)
      saveReaderSettings(next)
      return next
    })
  }
  const changeTheme = () => updateSettings({ theme: nextReaderTheme(settings.theme) })
  const changeSize = (delta: number) => updateSettings({ size: stepReaderSize(settings.size, delta) })
  const toggleFit = () => updateSettings({ fit: nextReaderFit(settings.fit) })
  const mangaMode = settings.direction === 'rtl' && settings.spread && settings.coverOffset && !settings.vertical
  const toggleManga = () => updateSettings(mangaMode
    ? { direction: 'ltr', spread: false, coverOffset: false }
    : { direction: 'rtl', spread: true, coverOffset: true, vertical: false })
  const toggleVertical = () => updateSettings({ vertical: !settings.vertical })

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
      const page = normalizeComicIndex(comicIndex, settings.spread && !settings.vertical, settings.coverOffset)
      label = `${t('Page')} ${page + 1}`
      patch = { page }
    } else return
    const entry = addReaderBookmark(stateKey, { label, ...patch })
    if (entry) setReading(readReadingState(stateKey) ?? {})
  }
  const addBookmarkRef = useRef(addBookmark)
  addBookmarkRef.current = addBookmark

  const removeBookmark = (id: string) => {
    if (!stateKey) return
    removeReaderBookmark(stateKey, id)
    setReading(readReadingState(stateKey) ?? {})
  }

  const jumpBookmark = (bookmark: ReaderBookmark) => {
    setHighlight('')
    setHighlightIndex(0)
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
      const source = isMarkdown ? plainTextFromHtml(markdownToHtml(doc.text)) : doc.text
      return findTextMatches(source, query).slice(0, 80).map((match, occurrence) => ({
        key: `m-${match.index}`, title: t('Text'), snippet: match.snippet, index: match.index, occurrence,
      }))
    }
    return []
  }, [mode, doc, searchQuery, isMarkdown])

  const pickSearchResult = (result: SearchResult) => {
    if (mode === 'epub' && doc.epub) {
      const chapterIndex = Math.max(0, Math.min(doc.epub.chapters.length - 1, result.chapterIndex ?? 0))
      setEpubIndex(chapterIndex)
      setEpubScroll(0)
      setEpubNonce((value) => value + 1)
      updateReading({ chapter: chapterIndex, scroll: 0 })
      setHighlight(searchQuery.trim())
      setHighlightIndex(0)
      setPanel(null)
      reportProgress(Math.round(((chapterIndex + 1) / doc.epub.chapters.length) * 100))
      return
    }
    if (mode === 'text' && doc.text !== undefined) {
      const source = isMarkdown ? plainTextFromHtml(markdownToHtml(doc.text)) : doc.text
      const ratio = source.length ? Math.min(1, (result.index ?? 0) / source.length) : 0
      setTextScroll(ratio)
      setTextNonce((value) => value + 1)
      updateReading({ scroll: ratio })
      setHighlight(searchQuery.trim())
      setHighlightIndex(result.occurrence ?? 0)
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
      if (typingTarget(event.target)) return
      if (event.key === '?') {
        event.preventDefault()
        setPanel((current) => current === 'shortcuts' ? null : 'shortcuts')
      } else if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        toggleFullscreen()
      } else if (event.key.toLowerCase() === 'b' && !panel && (mode === 'epub' || mode === 'text' || mode === 'comic' || mode === 'image')) {
        event.preventDefault()
        addBookmarkRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mode, panel])

  useEffect(() => {
    if (!panel) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      setPanel(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [panel])

  const pickerSources = mode === 'epub' ? epubSources
    : mode === 'pdf' ? pdfSources
      : mode === 'comic' ? comicSources
        : mode === 'text' ? textSources
          : []

  const themeLabel = READER_THEME_LABELS[settings.theme]
  const quoteLocation = mode === 'epub' && doc.epub
    ? (doc.epub.chapters[epubIndex]?.title || `${t('Chapter')} ${epubIndex + 1}`)
    : mode === 'text'
      ? (selected?.attachment.name || t('Text'))
      : mode === 'comic' || mode === 'image'
        ? `${t('Page')} ${comicIndex + 1}`
        : ''
  const style = {
    '--reader-scale': settings.size / 100,
    '--reader-line-height': settings.lineHeight,
    '--reader-font': READER_FONT_STACKS[settings.font],
    '--reader-heading-font': settings.font === 'sans' || settings.font === 'mono' ? 'inherit' : "'Playfair Display', Georgia, serif",
    '--reader-width': settings.width === 'wide' ? '960px' : '720px',
    '--reader-justify': settings.justify ? 'justify' : 'left',
    '--reader-direction': settings.direction,
  } as CSSProperties
  const bookmarkedPages = useMemo(() => new Set((reading.bookmarks ?? []).map((entry) => entry.page).filter((page): page is number => typeof page === 'number')), [reading.bookmarks])
  const showProgress = mode === 'epub' || mode === 'text' || mode === 'comic' || mode === 'image' || mode === 'audio' || mode === 'video'
  const comicPages = mode === 'comic' ? doc.pages : mode === 'image' ? imagePages : undefined
  const comicLast = comicPages?.length ? comicPages.length - 1 : -1
  const comicAtEnd = comicLast >= 0 && (comicIndex >= comicLast || (settings.spread && !settings.vertical && comicIndex + 1 >= comicLast))
  const epubAtEnd = !!doc.epub && epubIndex >= doc.epub.chapters.length - 1 && epubScroll >= 0.9
  const textAtEnd = mode === 'text' && textScroll >= 0.9
  const canFinish = mode === 'video' || ((mode === 'comic' || mode === 'image') ? comicAtEnd : mode === 'epub' ? epubAtEnd : mode === 'text' ? textAtEnd : false)
  const canAddReaderNote = (mode === 'comic' || mode === 'image') ? Boolean(onAddJournal) : Boolean(onAddNote)
  return (
    <Dialog open onClose={onClose} label={item.title} className={`media-viewer reader-${settings.theme}${chromeHidden ? ' chrome-hidden' : ''}`} backdropClassName="media-viewer-backdrop">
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
          {mode === 'audio' && onListenInRoom && (
            <button type="button" className="media-tool" onClick={onListenInRoom}><Disc3 size={14} /><span>{t('Listen in the room')}</span></button>
          )}
          {selectedText && onAddNote && (
            <button type="button" className="media-tool" onClick={() => { onAddNote(selectedText, { quote: true, at: quoteLocation }); setSelectedText(''); window.getSelection()?.removeAllRanges() }}><Quote size={14} /><span>{t('Save quote')}</span></button>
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
            <button type="button" className="media-tool" aria-label={t('Reader settings')} aria-pressed={panel === 'settings'} onClick={() => openPanel('settings')}><Settings size={14} /><span>{t('Settings')}</span></button>
          )}
          {(mode === 'epub' || mode === 'text' || mode === 'comic' || mode === 'image') && canAddReaderNote && (
            <button type="button" className="media-tool" aria-label={t('Add a note')} aria-pressed={panel === 'note'} onClick={() => openPanel('note')}><Quote size={14} /></button>
          )}
          {canFinish && item.status !== 'Completed' && (
            <button type="button" className="media-tool" onClick={() => { reportProgress(100); onFinished?.() }}><Check size={14} /><span>{t('Mark finished')}</span></button>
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
                  panelOpen={panel !== null}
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
                  coverOffset={settings.coverOffset}
                  vertical={settings.vertical}
                  panelOpen={panel !== null}
                  onToggleManga={toggleManga}
                  onToggleVertical={toggleVertical}
                  onOpenPages={() => openPanel('contents')}
                  onOpenSettings={() => openPanel('settings')}
                  onToggleChrome={() => setChromeHidden((value) => !value)}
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
            coverOffset={settings.coverOffset}
            vertical={settings.vertical}
            panelOpen={panel !== null}
            onToggleManga={toggleManga}
            onToggleVertical={toggleVertical}
            onOpenPages={() => openPanel('contents')}
            onOpenSettings={() => openPanel('settings')}
            onToggleChrome={() => setChromeHidden((value) => !value)}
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
                  highlightOccurrence={highlightIndex}
                />
              )
        )}
        {!loading && !error && mode === 'pdf' && selected && <PdfView source={selected} />}
        {!loading && !error && mode === 'audio' && (
          <PlaylistPlayer kind="audio" title={item.title} itemId={item.id} tracks={audioSources} selectedId={selectedId} onSelect={setSelectedId} onProgress={reportProgress} />
        )}
        {!loading && !error && mode === 'video' && (
          <PlaylistPlayer kind="video" title={item.title} itemId={item.id} tracks={videoSources} selectedId={selectedId} onSelect={setSelectedId} onProgress={reportProgress} onFinished={onFinished} />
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
          bookmarked={bookmarkedPages}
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
          onQueryChange={(value) => { setSearchQuery(value); setHighlight(''); setHighlightIndex(0) }}
          results={searchResults}
          onPick={pickSearchResult}
          onClear={() => { setSearchQuery(''); setHighlight(''); setHighlightIndex(0) }}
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
        <ReaderSettingsPanel settings={settings} mode={mode} hasOverride={hasOverride} onChange={updateSettings} onReset={() => updateSettings(READER_DEFAULT)} onRemember={rememberForSeries} onForget={forgetSeries} onClose={() => setPanel(null)} />
      )}
      {panel === 'note' && (
        <NotePanel
          mode={mode}
          page={comicIndex}
          chapter={quoteLocation}
          initialText={selectedText}
          onSave={(text, options) => {
            if (mode === 'comic' || mode === 'image') onAddJournal?.(comicIndex, text)
            else onAddNote?.(text, options)
            setSelectedText('')
            window.getSelection()?.removeAllRanges()
            setPanel(null)
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === 'shortcuts' && <ShortcutsPanel mode={mode} onClose={() => setPanel(null)} />}
    </Dialog>
  )
}
