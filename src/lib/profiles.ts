/** Several small archives in one browser, each with its own shelves and room. */
import { KEYS } from './keys'
import { clearList, saveList } from './listStore'
import { readJson } from './storage'
import { normalizeItems } from './dates'
import { normalizeShelves } from './schema'
import { normalizeRoom, type RoomConfig } from '../room/config'
import type { Item } from '../types'
import type { Shelf } from '../types'

export const PROFILES_KEY = KEYS.profiles
export type Profile = { id: string; name: string; items: Item[]; shelves: Shelf[]; room?: RoomConfig }

const isProfile = (p: unknown): p is Profile => !!p && typeof p === 'object' && !Array.isArray(p)
  && typeof (p as Profile).id === 'string' && typeof (p as Profile).name === 'string'

export function readProfiles(): Profile[] {
  const raw = readJson<unknown>(PROFILES_KEY, [])
  if (!Array.isArray(raw)) return []
  return raw.filter(isProfile).map((profile) => ({
    id: profile.id,
    name: profile.name,
    items: normalizeItems(profile.items),
    shelves: normalizeShelves(profile.shelves),
    ...(profile.room ? { room: normalizeRoom(profile.room) } : {}),
  }))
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
