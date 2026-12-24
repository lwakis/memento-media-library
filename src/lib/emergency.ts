/**
 * The last copy that still works when the app itself will not render.
 * It reads the same localStorage keys the app writes and downloads a plain
 * archive file, without importing React, the store or anything else.
 */
import { KEYS } from './keys'
import { readRaw } from './storage'
import { downloadBlob } from './download'

export const EMERGENCY_KEYS = { items: KEYS.items, shelves: KEYS.shelves, room: KEYS.room } as const

export function emergencyPayload(): string | null {
  try {
    const items = JSON.parse(readRaw(EMERGENCY_KEYS.items) || 'null')
    if (!Array.isArray(items)) return null
    const shelves = JSON.parse(readRaw(EMERGENCY_KEYS.shelves) || 'null')
    const room = JSON.parse(readRaw(EMERGENCY_KEYS.room) || 'null')
    return JSON.stringify({
      app: 'memento',
      version: 1,
      exportedAt: new Date().toISOString(),
      items,
      shelves: Array.isArray(shelves) ? shelves : [],
      room: room ?? null,
    }, null, 2)
  } catch {
    return null
  }
}

export function emergencyExport(): boolean {
  const payload = emergencyPayload()
  if (!payload) return false
  try {
    downloadBlob('memento-archive.json', new Blob([payload], { type: 'application/json' }))
    return true
  } catch {
    return false
  }
}
