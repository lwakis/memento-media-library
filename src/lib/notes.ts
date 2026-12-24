import type { Item, Note } from '../types'
import { today as localToday } from './dates'

let counter = 0

/** notes live on the same local calendar day as readings */
export const today = (): string => localToday()

/** keep a note readable: trim the edges, collapse runs of blank lines, cap the length */
export function cleanNoteText(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 2000)
}

export function makeNote(text: string, options: { quote?: boolean; at?: string; added?: string } = {}): Note | null {
  const clean = cleanNoteText(text)
  if (!clean) return null
  counter += 1
  return {
    id: `note-${Date.now().toString(36)}-${counter.toString(36)}`,
    text: clean,
    quote: options.quote ? true : undefined,
    at: options.at?.trim() || undefined,
    added: options.added || today(),
  }
}

/** a blank note changes nothing, so the same list comes back and React can skip the render */
export function addNote(notes: Note[] | undefined, text: string, options: { quote?: boolean; at?: string; added?: string } = {}): Note[] {
  const note = makeNote(text, options)
  if (!note) return notes || []
  return [...(notes || []), note]
}

export function removeNote(notes: Note[] | undefined, id: string): Note[] {
  return (notes || []).filter((note) => note.id !== id)
}

/** change a line you already kept — an empty edit is ignored rather than deleting the note */
export function updateNote(
  notes: Note[] | undefined,
  id: string,
  patch: { text?: string; quote?: boolean; at?: string },
): Note[] {
  const list = notes || []
  const current = list.find((note) => note.id === id)
  if (!current) return list
  const text = patch.text === undefined ? current.text : cleanNoteText(patch.text)
  if (!text) return list
  return list.map((note) =>
    note.id === id
      ? {
          ...note,
          text,
          quote: patch.quote === undefined ? note.quote : patch.quote ? true : undefined,
          at: patch.at === undefined ? note.at : patch.at.trim() || undefined,
        }
      : note,
  )
}

export function countNotes(items: Item[]): { notes: number; quotes: number } {
  let notes = 0
  let quotes = 0
  items.forEach((item) => {
    (item.notes || []).forEach((note) => {
      notes += 1
      if (note.quote) quotes += 1
    })
  })
  return { notes, quotes }
}

/** what a note reads like in a list of search results */
/** test-only: exposed so tests can reset caches and state */
export function noteExcerpt(text: string, limit = 96): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > limit ? `${flat.slice(0, limit - 1).trimEnd()}…` : flat
}

/** search reaches into the notes, so a half-remembered line still finds its book */
/** test-only: exposed so tests can reset caches and state */
export function noteSearchText(item: Item): string {
  return (item.notes || []).map((note) => `${note.text} ${note.at || ''}`).join(' ')
}

export function formatNoteDate(added: string): string {
  const [year, month, day] = added.split('-').map(Number)
  if (!year || !month || !day) return added
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${months[month - 1] || ''} ${day}`.trim()
}
