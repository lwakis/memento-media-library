/**
 * The keyboard: search on ⌘K, the palette on ⌘P, undo in the room, and Escape
 * always stepping one layer back — from the palette, to the card, to the room.
 *
 * A single listener on the window, so a dialog that is open can never hide the key
 * that closes it.
 */
import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react'
import type { Item } from '../types'
import type { Navigate } from './useLibraryFilters'

type Options = {
  page: string
  query: string
  modal: string | null
  selectedId: string | null
  customizing: boolean
  sitting: boolean
  zen: boolean
  windowPeek: boolean
  photo: boolean
  tour: boolean
  palette: boolean
  confirm: boolean
  shortcuts: boolean
  diagnostics: boolean
  searchRef: RefObject<HTMLInputElement | null>
  setPalette: Dispatch<SetStateAction<boolean>>
  setShortcuts: Dispatch<SetStateAction<boolean>>
  setDiagnostics: Dispatch<SetStateAction<boolean>>
  setPhoto: Dispatch<SetStateAction<boolean>>
  setZen: Dispatch<SetStateAction<boolean>>
  setWindowPeek: Dispatch<SetStateAction<boolean>>
  setModal: Dispatch<SetStateAction<'add' | 'edit' | 'shelf' | 'fill' | null>>
  setSelected: (item: Item | null) => void
  setSitting: Dispatch<SetStateAction<boolean>>
  setCustomizing: Dispatch<SetStateAction<boolean>>
  finishTour: () => void
  setQuery: Dispatch<SetStateAction<string>>
  setConfirm: (spec: null) => void
  navigate: Navigate
  /* pops the last drag or move in the room; false when there is nothing to undo */
  undoMove: () => boolean
  /* steps back one room look; null when the room has no history */
  undoRoom: () => unknown
  notify: (text: string) => void
  t: (text: string) => string
}

export function useHotkeys(options: Options) {
  const {
    page, query, modal, selectedId, customizing, sitting, zen, windowPeek, photo, tour,
    palette, confirm, shortcuts, diagnostics, searchRef,
    setPalette, setShortcuts, setDiagnostics, setPhoto, setZen, setWindowPeek, setModal, setSelected,
    setSitting, setCustomizing, finishTour, setQuery, setConfirm, navigate, undoMove, undoRoom, notify,
  } = options
  /* the labels are read at the moment the key is pressed, so a language switch
     does not re-register the listener */
  const tRef = useRef(options.t)
  tRef.current = options.t

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = tRef.current
      const el = e.target as HTMLElement | null
      const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); searchRef.current?.select(); return }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); setPalette(v => !v); return }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !typing && page === 'The Room') {
        e.preventDefault()
        if (!undoMove() && undoRoom()) notify(t('Stepped back one look'))
        return
      }
      if (e.key === '/') { if (typing) return; e.preventDefault(); searchRef.current?.focus(); return }
      if (!typing && page === 'The Room' && !modal && !selectedId && !tour && !photo && e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) { setSitting(v => !v); return }
      if (!typing && e.key === '?') { e.preventDefault(); setShortcuts(true); return }
      if (e.key !== 'Escape') return
      if (palette) { setPalette(false); return }
      if (confirm) { setConfirm(null); return }
      if (shortcuts) { setShortcuts(false); return }
      if (diagnostics) { setDiagnostics(false); return }
      if (photo) { setPhoto(false); return }
      if (zen) { setZen(false); return }
      if (windowPeek) { setWindowPeek(false); return }
      if (modal) { setModal(null); return }
      if (selectedId) { setSelected(null); return }
      if (sitting) { setSitting(false); return }
      if (customizing) { setCustomizing(false); return }
      if (tour) { finishTour(); return }
      if (typing) { el?.blur(); return }
      if (query) { setQuery(''); if (page === 'Search') navigate('Search', { q: '', replace: true }); return }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, selectedId, customizing, query, photo, tour, page, sitting, zen, windowPeek, confirm, shortcuts, palette, diagnostics,
    searchRef, setPalette, setShortcuts, setDiagnostics, setPhoto, setZen, setWindowPeek, setModal, setSelected, setSitting, setCustomizing,
    finishTour, setQuery, setConfirm, navigate, undoMove, undoRoom, notify])
}
