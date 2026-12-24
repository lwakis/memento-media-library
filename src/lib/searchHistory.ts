/** Recent queries are a convenience, not a profile: local and capped. */
import { KEYS } from './keys'
import { clearList, readList, saveList } from './listStore'

export const HISTORY_KEY = KEYS.searchHistory

const isText = (entry: unknown): entry is string => typeof entry === 'string'

export function readHistory(): string[] {
  return readList(HISTORY_KEY, isText).slice(0, 12)
}

export function pushHistory(query: string, history = readHistory()): string[] {
  const clean = (query ?? '').trim()
  if (clean.length < 2) return history
  return [clean, ...history.filter((entry) => entry.toLowerCase() !== clean.toLowerCase())].slice(0, 12)
}

export function saveHistory(history: string[]): boolean {
  return saveList(HISTORY_KEY, history)
}

export function clearHistory(): void {
  clearList(HISTORY_KEY)
}
