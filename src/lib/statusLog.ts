import type { Item } from '../types'

/** one line in the life of an object: when it changed state, and to what */
export type StatusEntry = { status: string; at: string }

/** kept on the object, so a JSON export carries the history with it */
export function statusLog(item: Item): StatusEntry[] {
  return (item as Item & { statusLog?: StatusEntry[] }).statusLog ?? []
}

/** a change is only a change when the state really moved */
export function withStatus(item: Item, status: string, at: string): Item {
  if (!status || item.status === status) return item
  const log = [...statusLog(item), { status, at }].slice(-30)
  return { ...item, status, statusLog: log } as Item
}

/** read the history out of an older save that never had it */
/** test-only: exposed so tests can reset caches and state */
export function statusStarted(item: Item): string | null {
  return statusLog(item)[0]?.at ?? item.addedAt ?? null
}
