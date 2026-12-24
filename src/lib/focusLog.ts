/** Focus minutes belong to the archive, not just the room's current state. */
import { KEYS } from './keys'
import { clearList, readList, saveList } from './listStore'

export const FOCUS_KEY = KEYS.focusLog
export type FocusEntry = { at: string; minutes: number }

const isFocusEntry = (entry: unknown): entry is FocusEntry => !!entry && typeof entry === 'object'
  && typeof (entry as FocusEntry).at === 'string' && Number.isFinite(Number((entry as FocusEntry).minutes))

export function readFocusLog(): FocusEntry[] {
  return readList(FOCUS_KEY, isFocusEntry)
}

export function addFocusSession(log: FocusEntry[], minutes: number, at = new Date().toISOString()): FocusEntry[] {
  const clean = Math.max(1, Math.round(minutes))
  return [...log, { at, minutes: clean }].slice(-300)
}

export function focusMinutes(log: FocusEntry[], sinceDays = 365): number {
  if (sinceDays <= 0) return 0
  const edge = Date.now() - sinceDays * 86400000
  return log.reduce((sum, entry) => sum + (Date.parse(entry.at) >= edge ? entry.minutes : 0), 0)
}

export function saveFocusLog(log: FocusEntry[]): boolean {
  return saveList(FOCUS_KEY, log)
}

export function clearFocusLog(): void {
  clearList(FOCUS_KEY)
}
