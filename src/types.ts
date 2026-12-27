export type Kind = 'Book' | 'Manga' | 'Movie' | 'TV Series' | 'Game' | 'Music Album' | 'Anime' | 'Comic'

export type MediaRole = 'epub' | 'pdf' | 'comic' | 'text' | 'image' | 'audio' | 'video' | 'link' | 'other'

/** one file or direct link the visitor attached to an object; local blobs live in IndexedDB */
export type MediaAttachment = {
  id: string
  name: string
  mime: string
  size: number
  role: MediaRole
  storage: 'local' | 'url'
  url?: string
  addedAt: string
}

/** one pass through an object — a first read, or the third time you came back to it */
export type Reading = {
  id: string
  started?: string
  finished?: string
  /** pages (or chapters, for manga) at the moment this pass ended */
  pages?: number
  /** minutes spent in the reader during this pass */
  minutes?: number
  /** a page number tied to a thought, so a journal entry can say where it happened */
  page?: number
  note?: string
  comment?: string
  /** short thoughts written down while the pass was still open */
  journal?: { at: string; page: number; text: string }[]
}

/** a line you kept — a thought of your own, or a sentence you did not want to lose */
export type Note = {
  id: string
  text: string
  quote?: boolean
  at?: string
  added: string
}

export type Item = {
  id: string
  title: string
  kind: Kind
  creator: string
  year: string
  cover: string
  spine: string
  status: string
  rating: number
  progress?: number
  detail: string
  genre: string
  /** extra genres, because one word rarely describes a film or a book */
  genres?: string[]
  date: string
  pages?: string
  platform?: string
  color: string
  /** free-form labels, stored lower-case so filtering never depends on typing */
  tags?: string[]
  /** the run this copy belongs to, and where in it it sits */
  series?: string
  volume?: number
  notes?: Note[]
  /** when the object actually arrived — a full ISO date, so the grid can sort by it */
  addedAt?: string
  /** every pass through it, oldest first; the last one is the current read */
  reads?: Reading[]
  /** kept in step with the latest reading, for older saves and for the edit form */
  started?: string
  finished?: string
  /** when an object moved between states, newest last; a ten-line life story */
  statusLog?: { status: string; at: string }[]
  /** the edition: what the barcode says, who printed it, and how you read it */
  isbn?: string
  publisher?: string
  language?: string
  format?: string
  /** where the copy actually is, who borrowed it, and what it cost */
  location?: string
  loanedTo?: string
  price?: string
  /** fields a collector invents for themselves: condition, edition, signature… */
  customFields?: { label: string; value: string }[]
  /** the visitor's own copy: local files or direct links, never fetched automatically */
  media?: MediaAttachment[]
}

export type Shelf = { id: string; name: string; subtitle: string; ids: string[]; tone: string }
