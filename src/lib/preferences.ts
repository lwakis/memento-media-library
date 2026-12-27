import { KEYS } from './keys'
import { readJson, readRaw, removeRaw, writeJson, writeRaw } from './storage'

export type ArchivePreferences = {
  theme?: string
  language?: string
  fontScale?: string
  ambience?: string
  ambienceVolume?: string
  goal?: unknown
  wishlist?: unknown
  views?: unknown
  roomLooks?: unknown
  a11y?: unknown
  searchHistory?: unknown
  focusLog?: unknown
  reader?: unknown
  reading?: unknown
}

/** everything the visitor chose or remembered, beside the objects themselves */
export function readPreferences(): ArchivePreferences {
  const prefs: ArchivePreferences = {}
  const raw = (key: string) => {
    const value = readRaw(key)
    return value === null ? undefined : value
  }
  const json = (key: string) => {
    const value = readJson<unknown>(key, null)
    return value === null ? undefined : value
  }
  const theme = raw(KEYS.theme); if (theme !== undefined) prefs.theme = theme
  const language = raw(KEYS.language); if (language !== undefined) prefs.language = language
  const fontScale = raw(KEYS.fontScale); if (fontScale !== undefined) prefs.fontScale = fontScale
  const ambience = raw(KEYS.ambience); if (ambience !== undefined) prefs.ambience = ambience
  const ambienceVolume = raw(KEYS.ambienceVolume); if (ambienceVolume !== undefined) prefs.ambienceVolume = ambienceVolume
  const goal = json(KEYS.goal); if (goal !== undefined) prefs.goal = goal
  const wishlist = json(KEYS.wishlist); if (wishlist !== undefined) prefs.wishlist = wishlist
  const views = json(KEYS.views); if (views !== undefined) prefs.views = views
  const roomLooks = json(KEYS.roomPresets); if (roomLooks !== undefined) prefs.roomLooks = roomLooks
  const a11y = json(KEYS.a11y); if (a11y !== undefined) prefs.a11y = a11y
  const searchHistory = json(KEYS.searchHistory); if (searchHistory !== undefined) prefs.searchHistory = searchHistory
  const focusLog = json(KEYS.focusLog); if (focusLog !== undefined) prefs.focusLog = focusLog
  const reader = json(KEYS.reader); if (reader !== undefined) prefs.reader = reader
  const reading = json(KEYS.reading); if (reading !== undefined) prefs.reading = reading
  return prefs
}

/** write the incoming preferences; the app re-reads them through its normal normalisers */
export function writePreferences(prefs: unknown): boolean {
  if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) return false
  const row = prefs as Record<string, unknown>
  let wrote = false
  const writeString = (key: string, value: unknown) => {
    if (typeof value === 'string') {
      writeRaw(key, value)
      wrote = true
    }
  }
  const writeValue = (key: string, value: unknown) => {
    if (value !== undefined && value !== null) {
      writeJson(key, value)
      wrote = true
    }
  }
  writeString(KEYS.theme, row.theme)
  writeString(KEYS.language, row.language)
  writeString(KEYS.fontScale, row.fontScale)
  writeString(KEYS.ambience, row.ambience)
  writeString(KEYS.ambienceVolume, row.ambienceVolume)
  writeValue(KEYS.goal, row.goal)
  writeValue(KEYS.wishlist, row.wishlist)
  writeValue(KEYS.views, row.views)
  writeValue(KEYS.roomPresets, row.roomLooks)
  writeValue(KEYS.a11y, row.a11y)
  writeValue(KEYS.searchHistory, row.searchHistory)
  writeValue(KEYS.focusLog, row.focusLog)
  writeValue(KEYS.reader, row.reader)
  writeValue(KEYS.reading, row.reading)
  return wrote
}

/** remove every preference key, leaving the archive itself alone */
export function clearPreferences(): void {
  for (const key of [
    KEYS.theme, KEYS.language, KEYS.fontScale, KEYS.ambience, KEYS.ambienceVolume,
    KEYS.goal, KEYS.wishlist, KEYS.views, KEYS.roomPresets, KEYS.a11y,
    KEYS.searchHistory, KEYS.focusLog, KEYS.reader, KEYS.reading,
  ]) removeRaw(key)
}

/** merge reading positions and bookmarks from another archive without touching settings */
export function mergeReadingStates(incoming: unknown): boolean {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return false
  const current = readJson<Record<string, unknown>>(KEYS.reading, {}) ?? {}
  writeJson(KEYS.reading, { ...current, ...(incoming as Record<string, unknown>) })
  return true
}
