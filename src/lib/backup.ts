import { KEYS } from './keys'
import { readJson, readRaw, writeJson, writeRaw } from './storage'
import { LIMITS } from '../config'

/** everything lives in one browser, so a copy is the only insurance there is */
export const BACKUP_EVERY_DAYS = LIMITS.backupEveryDays
export const LAST_EXPORT_KEY = KEYS.lastExport
export const SNOOZE_KEY = KEYS.backupSnooze
const DAY = 86_400_000

export function readLastExport(): string | null {
  return readRaw(LAST_EXPORT_KEY)
}

export function markExported(iso = new Date().toISOString()): void {
  writeRaw(LAST_EXPORT_KEY, iso)
}

export function snoozeBackup(until: number): void {
  writeJson(SNOOZE_KEY, until)
}

export function daysSinceExport(now = Date.now()): number | null {
  const last = readLastExport()
  if (!last) return null
  const time = Date.parse(last)
  if (Number.isNaN(time)) return null
  return Math.floor((now - time) / DAY)
}

/** true when there is something to lose and no recent copy of it */
export function backupDue(items: number, now = Date.now()): boolean {
  if (items <= 0) return false
  const snoozed = Number(readJson<number>(SNOOZE_KEY, 0))
  if (Number.isFinite(snoozed) && snoozed > now) return false
  const days = daysSinceExport(now)
  return days === null || days >= BACKUP_EVERY_DAYS
}
