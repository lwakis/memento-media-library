import { KEYS } from './keys'
import { readJson, writeJson } from './storage'

export type ReaderTheme = 'paper' | 'sepia' | 'dark'
export type ReaderFit = 'width' | 'page'
export type ReaderSettings = { theme: ReaderTheme; size: number; fit: ReaderFit }

export const READER_DEFAULT: ReaderSettings = { theme: 'paper', size: 100, fit: 'width' }

const THEMES: ReaderTheme[] = ['paper', 'sepia', 'dark']

export function readReaderSettings(): ReaderSettings {
  const raw = readJson<Partial<ReaderSettings> | null>(KEYS.reader, null)
  if (!raw || typeof raw !== 'object') return { ...READER_DEFAULT }
  const theme = typeof raw.theme === 'string' && THEMES.includes(raw.theme as ReaderTheme) ? raw.theme as ReaderTheme : READER_DEFAULT.theme
  const size = typeof raw.size === 'number' && Number.isFinite(raw.size) ? Math.max(80, Math.min(160, Math.round(raw.size))) : READER_DEFAULT.size
  const fit = raw.fit === 'page' ? 'page' : 'width'
  return { theme, size, fit }
}

export function saveReaderSettings(settings: ReaderSettings): boolean {
  return writeJson(KEYS.reader, settings)
}

export function nextReaderTheme(theme: ReaderTheme): ReaderTheme {
  if (theme === 'paper') return 'sepia'
  if (theme === 'sepia') return 'dark'
  return 'paper'
}

export function stepReaderSize(size: number, delta: number): number {
  return Math.max(80, Math.min(160, size + delta))
}
