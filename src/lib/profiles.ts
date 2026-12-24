/** Several small archives in one browser, each with its own shelves and room. */
import { KEYS } from './keys'
import { clearList, readList, saveList } from './listStore'
import type { Item } from '../types'
import type { Shelf } from '../types'
import type { RoomConfig } from '../room/config'

export const PROFILES_KEY = KEYS.profiles
export type Profile = { id: string; name: string; items: Item[]; shelves: Shelf[]; room?: RoomConfig }

const isProfile = (p: unknown): p is Profile => !!p && typeof p === 'object'
  && typeof (p as Profile).id === 'string' && typeof (p as Profile).name === 'string'
  && Array.isArray((p as Profile).items)

export function readProfiles(): Profile[] {
  return readList(PROFILES_KEY, isProfile)
}

export function saveProfiles(list: Profile[]): boolean {
  return saveList(PROFILES_KEY, list)
}

export function makeProfile(name: string, items: Item[], shelves: Shelf[], room?: RoomConfig, id = `profile-${Date.now()}`): Profile {
  return { id, name: name.trim().slice(0, 40), items, shelves, room }
}

export function upsertProfile(list: Profile[], profile: Profile): Profile[] {
  const at = list.findIndex((entry) => entry.id === profile.id)
  if (at < 0) return [...list, profile]
  const next = [...list]
  next[at] = profile
  return next
}

export function clearProfiles(): void {
  clearList(PROFILES_KEY)
}
