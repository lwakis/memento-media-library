/**
 * How much room the browser says the archive has.
 *
 * `navigator.storage.estimate()` is asynchronous and may be absent, so the value
 * is refreshed quietly when the app opens and when diagnostics are shown; the
 * dialog itself stays synchronous and prints the last known numbers.
 */
export type StorageEstimate = { usage: number; quota: number } | null

let cached: StorageEstimate = null

export function storageEstimate(): StorageEstimate {
  return cached ? { ...cached } : null
}

export function refreshStorageEstimate(): void {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage
  if (!storage?.estimate) return
  void storage.estimate().then(({ usage, quota }) => {
    cached = { usage: usage ?? 0, quota: quota ?? 0 }
  }).catch(() => {
    cached = null
  })
}

export function formatBytes(value: number): string {
  if (value < 1024) return `${value} B`
  const units = ['KiB', 'MiB', 'GiB', 'TiB']
  let size = value / 1024
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit += 1
  }
  const shown = size < 10 ? Math.round(size * 10) / 10 : Math.round(size)
  return `${shown} ${units[unit]}`
}
