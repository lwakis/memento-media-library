/**
 * The last copy that still works when the app itself will not render.
 * It reads the same localStorage keys the app writes and downloads a plain
 * archive file, without importing React, the store or anything else.
 */
export const EMERGENCY_KEYS = { items: 'memento-items', shelves: 'memento-shelves', room: 'memento-room' } as const

export function emergencyPayload(): string | null {
  try {
    const items = JSON.parse(localStorage.getItem(EMERGENCY_KEYS.items) || 'null')
    if (!Array.isArray(items)) return null
    const shelves = JSON.parse(localStorage.getItem(EMERGENCY_KEYS.shelves) || 'null')
    const room = JSON.parse(localStorage.getItem(EMERGENCY_KEYS.room) || 'null')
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
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'memento-archive.json'
    link.click()
    URL.revokeObjectURL(url)
    return true
  } catch {
    return false
  }
}
