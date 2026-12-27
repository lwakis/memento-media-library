import type { Item, Kind, Reading } from '../types'
import { compareText } from './text'
import { normalizeMedia } from './media'

/**
 * The archive used to keep its dates as a short label — "Nov 28" — which is fine to read
 * and useless to sort. Everything here works in ISO days (2026-11-28) and only turns them
 * back into labels when something has to be shown.
 */

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const MONTHS_RU = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек']
const MONTH_NAMES_RU = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
]
const MONTH_NAMES_NOM_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

/** the interface language; English stays the default so stored short dates never change */
let dateLocale: 'en' | 'ru' = 'en'
export function setDateLocale(lang: 'en' | 'ru'): void { dateLocale = lang }
export function getDateLocale(): 'en' | 'ru' { return dateLocale }

/**
 * The day the archive is living in, as an ISO day in the *local* calendar.
 * Using toISOString() here shifted every reading and note one day for users west of UTC.
 */
export function today(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isIsoDay(value?: string): boolean {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

/** "Nov 28" becomes 2026-11-28 — the year the sample archive was written in */
export function isoFromShort(short?: string, year = 2026): string | null {
  if (!short) return null
  const match = /^([A-Za-z]{3,9})\s+(\d{1,2})$/.exec(short.trim())
  if (!match) return null
  const month = MONTHS.findIndex((name) => name.toLowerCase() === match[1].slice(0, 3).toLowerCase())
  const day = Number(match[2])
  if (month < 0 || day < 1 || day > 31) return null
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function parts(iso: string): [number, number, number] | null {
  if (!isIsoDay(iso)) return null
  const [year, month, day] = iso.split('-').map(Number)
  if (!year || !month || !day) return null
  return [year, month, day]
}

/** "Nov 28" / "28 ноя" */
export function formatShort(iso?: string): string {
  const p = iso ? parts(iso) : null
  if (!p) return ''
  return dateLocale === 'ru' ? `${p[2]} ${MONTHS_RU[p[1] - 1]}` : `${MONTHS[p[1] - 1]} ${p[2]}`
}

/** "28 November 2026" / "28 ноября 2026 г." */
export function formatLong(iso?: string): string {
  const p = iso ? parts(iso) : null
  if (!p) return ''
  return dateLocale === 'ru'
    ? `${p[2]} ${MONTH_NAMES_RU[p[1] - 1]} ${p[0]} г.`
    : `${p[2]} ${MONTH_NAMES[p[1] - 1]} ${p[0]}`
}

/** "Thursday, 17 December 2026" / "четверг, 17 декабря 2026 г." — the heading of the home screen */
export function formatDayHeading(date: Date): string {
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const weekday = dateLocale === 'ru'
    ? ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'][date.getDay()]
    : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][date.getDay()]
  const long = formatLong(day)
  const body = dateLocale === 'ru' ? long.replace(/ г\.$/, '') : long
  return `${weekday}, ${body}`.toUpperCase()
}

/** "November 2026" / "Ноябрь 2026" — a month heading on the timeline */
export function formatMonth(iso?: string): string {
  const p = iso ? parts(iso) : null
  if (!p) return ''
  const names = dateLocale === 'ru' ? MONTH_NAMES_NOM_RU : MONTH_NAMES
  return `${names[p[1] - 1]} ${p[0]}`
}

export function yearOf(iso?: string): string | null {
  const p = iso ? parts(iso) : null
  return p ? String(p[0]) : null
}

function stamp(iso: string): number {
  const p = parts(iso)
  if (!p) return 0
  return Date.UTC(p[0], p[1] - 1, p[2])
}

/** whole days from one ISO day to another, never negative */
export function daysBetween(from?: string, to?: string): number | null {
  if (!isIsoDay(from) || !isIsoDay(to)) return null
  return Math.max(0, Math.round((stamp(to!) - stamp(from!)) / 86_400_000))
}

/** when the object arrived — a real ISO day, even for the sample archive */
export function addedAtOf(item: Item): string {
  if (item.addedAt && /^\d{4}-\d{2}-\d{2}/.test(item.addedAt)) return item.addedAt.slice(0, 10)
  return isoFromShort(item.date) || '2026-01-01'
}

export function sortByAdded(items: Item[]): Item[] {
  return [...items].sort((a, b) => { const x = addedAtOf(a); const y = addedAtOf(b); return x < y ? 1 : x > y ? -1 : 0 })
}

/* ---------------------------------------------------------------- readings */

let counter = 0

export function makeReading(started?: string, finished?: string): Reading {
  counter += 1
  return {
    id: `read-${Date.now().toString(36)}-${counter.toString(36)}`,
    started: isIsoDay(started) ? started : undefined,
    finished: isIsoDay(finished) ? finished : undefined,
  }
}

/** every pass through an object, oldest first — including saves that only knew one date */
export function readingsOf(item: Item): Reading[] {
  if (Array.isArray(item.reads) && item.reads.length) return item.reads
  if (item.started || item.finished) {
    return [{ id: `read-${item.id}-1`, started: item.started, finished: item.finished }]
  }
  return []
}

export function latestReading(item: Item): Reading | null {
  const list = readingsOf(item)
  return list.length ? list[list.length - 1] : null
}

/** write the list back, keeping the old single-date fields in step with the latest pass */
export function withReadings(item: Item, reads: Reading[]): Item {
  const clean = reads.map((read) => ({
    ...read,
    started: isIsoDay(read.started) ? read.started : undefined,
    finished: isIsoDay(read.finished) ? read.finished : undefined,
  }))
  const last = clean[clean.length - 1]
  return { ...item, reads: clean.length ? clean : undefined, started: last?.started, finished: last?.finished }
}

export function addReading(item: Item, reading: Reading = makeReading(today())): Item {
  return withReadings(item, [...readingsOf(item), reading])
}

export function updateReading(item: Item, id: string, patch: Partial<Reading>): Item {
  return withReadings(item, readingsOf(item).map((read) => (read.id === id ? { ...read, ...patch } : read)))
}

export function removeReading(item: Item, id: string): Item {
  return withReadings(item, readingsOf(item).filter((read) => read.id !== id))
}

/** the edit form still has a single Started / Finished pair — it writes to the latest pass */
export function withDates(item: Item, started?: string, finished?: string): Item {
  const list = readingsOf(item)
  if (!list.length) {
    if (!started && !finished) return item
    return withReadings(item, [makeReading(started, finished)])
  }
  const last = list[list.length - 1]
  if ((last.started || '') === (started || '') && (last.finished || '') === (finished || '')) return item
  return updateReading(item, last.id, { started, finished })
}

/** a new pass started today, leaving the old one where it was */
export function startAnotherReading(item: Item): Item {
  return addReading(item, makeReading(today()))
}

/** a thought written down while reading a comic or a book, tied to the page */
export function addJournalEntry(item: Item, page: number, text: string, at = today()): Item {
  const clean = text.trim()
  if (!clean) return item
  const entry = { at, page: Math.max(0, Math.round(page)), text: clean }
  const reads = readingsOf(item)
  const last = reads[reads.length - 1]
  if (!last) return withReadings(item, [{ ...makeReading(at), journal: [entry] }])
  return updateReading(item, last.id, { journal: [...(last.journal ?? []), entry] })
}

/** minutes spent in the reader, added to the current pass */
export function addReadingMinutes(item: Item, minutes: number, at = today()): Item {
  const clean = Math.max(1, Math.round(minutes))
  const reads = readingsOf(item)
  const last = reads[reads.length - 1]
  if (!last) return withReadings(item, [{ ...makeReading(at), minutes: clean }])
  return updateReading(item, last.id, { minutes: (last.minutes ?? 0) + clean })
}

/* ---------------------------------------------------------------- progress */

/** "412 / 604" and "Chapter 112 / 349" both give a page and a total */
export function pagesProgress(pages?: string): { read: number; total: number } | null {
  if (!pages) return null
  const numbers = (pages.match(/\d+/g) || []).map(Number).filter((n) => Number.isFinite(n))
  if (!numbers.length) return null
  if (numbers.length === 1) return numbers[0] > 0 ? { read: 0, total: numbers[0] } : null
  const total = numbers[numbers.length - 1]
  if (total <= 0) return null
  return { read: Math.min(Math.max(0, numbers[0]), total), total }
}

export function progressFromPage(page: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((page / total) * 100)))
}

export function pageFromProgress(progress: number, total: number): number {
  if (!total || total <= 0) return 0
  return Math.max(0, Math.min(total, Math.round((progress / 100) * total)))
}

/** how fast the last finished pass went — pages a day, from the real dates */
export function readingSpeed(item: Item): { days: number; pages: number; perDay: number; reading: Reading } | null {
  const total = pagesProgress(item.pages)?.total
  if (!total) return null
  const done = [...readingsOf(item)].reverse().find((read) => isIsoDay(read.finished))
  if (!done?.finished || !isIsoDay(done.started)) return null
  const days = Math.max(1, daysBetween(done.started, done.finished) ?? 1)
  return { days, pages: total, perDay: Math.max(1, Math.round(total / days)), reading: done }
}

/* ---------------------------------------------------------------- timeline */

export type TimelineEvent = {
  key: string
  item: Item
  kind: 'started' | 'finished'
  date: string
  /** which pass through the object this was */
  pass: number
}

/** every start and finish in the archive, newest first */
export function timelineEvents(items: Item[]): TimelineEvent[] {
  const events: TimelineEvent[] = []
  items.forEach((item) => {
    readingsOf(item).forEach((read, index) => {
      if (isIsoDay(read.started)) {
        events.push({ key: `${item.id}-${read.id}-start`, item, kind: 'started', date: read.started!, pass: index + 1 })
      }
      if (isIsoDay(read.finished)) {
        events.push({ key: `${item.id}-${read.id}-end`, item, kind: 'finished', date: read.finished!, pass: index + 1 })
      }
    })
  })
  return events.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) || compareText(a.item.title, b.item.title))
}

export type YearSummary = { year: string; finished: number; started: number; pages: number }

/** "read in 2026" — finished and started counts per year, plus the pages that came with them */
export function yearSummary(items: Item[]): YearSummary[] {
  const map = new Map<string, YearSummary>()
  const row = (year: string) => {
    if (!map.has(year)) map.set(year, { year, finished: 0, started: 0, pages: 0 })
    return map.get(year)!
  }
  items.forEach((item) => {
    const pages = pagesProgress(item.pages)?.total ?? 0
    readingsOf(item).forEach((read) => {
      if (isIsoDay(read.started)) row(yearOf(read.started)!).started += 1
      if (isIsoDay(read.finished)) {
        const entry = row(yearOf(read.finished)!)
        entry.finished += 1
        entry.pages += pages
      }
    })
  })
  return [...map.values()].sort((a, b) => compareText(b.year, a.year))
}

/** how many times an object has been read, watched or played */
export function passCount(item: Item): number {
  return readingsOf(item).filter((read) => read.finished || read.started).length
}

/* ---------------------------------------------------------------- status */

export const STATUS_GROUPS: { id: string; label: string; hint: string; statuses: string[] }[] = [
  { id: 'reading', label: 'Reading now', hint: 'Half-read, half-watched, half-played.', statuses: ['Reading', 'Watching', 'Playing', 'In rotation'] },
  { id: 'next', label: 'Up next', hint: 'Waiting for the right evening.', statuses: ['Want to read', 'Want to watch', 'Backlog'] },
  { id: 'done', label: 'Finished', hint: 'Closed covers and end credits.', statuses: ['Completed'] },
  { id: 'dropped', label: 'Dropped', hint: 'Not for you, and that is fine.', statuses: ['Dropped'] },
]

export function statusGroupOf(status?: string): string | null {
  const found = STATUS_GROUPS.find((group) => group.statuses.includes(status || ''))
  return found ? found.id : null
}

/** the words the card uses for a pass through this kind of thing */
export function sessionWords(kind: Kind): { title: string; started: string; finished: string; add: string; one: string } {
  switch (kind) {
    case 'Movie':
    case 'TV Series':
    case 'Anime':
      return { title: 'Viewings', started: 'Started watching', finished: 'Finished watching', add: 'Add another viewing', one: 'Viewing' }
    case 'Game':
      return { title: 'Playthroughs', started: 'Started playing', finished: 'Finished playing', add: 'Add another playthrough', one: 'Playthrough' }
    case 'Music Album':
      return { title: 'Listens', started: 'First heard', finished: 'Last heard', add: 'Add another listen', one: 'Listen' }
    default:
      return { title: 'Readings', started: 'Started reading', finished: 'Finished reading', add: 'Add another reading', one: 'Reading' }
  }
}

/* ---------------------------------------------------------------- loading */

/** older saves only knew a short date and one pair of dates — fill in the rest */
export function normalizeItem(item: Item): Item {
  const reads = readingsOf(item).map((read, index) => ({
    ...read,
    id: read.id || `read-${item.id}-${index + 1}`,
  }))
  const last = reads[reads.length - 1]
  /* the sample archive was written ahead of the day it is read — nothing arrives in the future */
  const arrived = addedAtOf(item)
  const day = arrived > today() ? today() : arrived
  return {
    ...item,
    addedAt: day,
    /* the label on the card follows the day it was sorted by, so the two never disagree */
    date: formatShort(day) || item.date,
    reads: reads.length ? reads : undefined,
    started: last?.started,
    finished: last?.finished,
    media: normalizeMedia(item.media),
  }
}

const isItemLike = (value: unknown): value is Item => !!value && typeof value === 'object' && !Array.isArray(value)
  && typeof (value as Item).id === 'string'
  && typeof (value as Item).title === 'string'
  && typeof (value as Item).kind === 'string'

export function normalizeItems(items: unknown): Item[] {
  return Array.isArray(items) ? items.filter(isItemLike).map(normalizeItem) : []
}

/** the status an object takes when you start it again */
export function activeStatusFor(kind: Kind): string {
  if (kind === 'Movie' || kind === 'TV Series' || kind === 'Anime') return 'Watching'
  if (kind === 'Game') return 'Playing'
  if (kind === 'Music Album') return 'In rotation'
  return 'Reading'
}

/** the last day an object was closed, whichever pass it was */
export function lastFinished(item: Item): string | undefined {
  const done = [...readingsOf(item)].reverse().find((read) => isIsoDay(read.finished))
  return done?.finished
}
