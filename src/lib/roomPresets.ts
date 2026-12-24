/** Saved room looks: one click between a winter study and a summer studio. */
import { KEYS } from './keys'
import { clearList, readList, saveList } from './listStore'
import { normalizeRoom, type RoomConfig } from '../room/config'

export const ROOM_PRESETS_KEY = KEYS.roomPresets
export type RoomPreset = { id: string; name: string; config: RoomConfig }

const isRoomPreset = (entry: unknown): entry is RoomPreset => !!entry && typeof entry === 'object'
  && typeof (entry as RoomPreset).id === 'string' && typeof (entry as RoomPreset).name === 'string'

export function readRoomPresets(): RoomPreset[] {
  return readList(ROOM_PRESETS_KEY, isRoomPreset)
}

export function saveRoomPresets(list: RoomPreset[]): boolean {
  return saveList(ROOM_PRESETS_KEY, list)
}

export function makeRoomPreset(name: string, config: RoomConfig, id = `room-${Date.now()}`): RoomPreset {
  return { id, name: name.trim().slice(0, 40) || 'My room', config: normalizeRoom(config) }
}

export function upsertPreset(list: RoomPreset[], preset: RoomPreset): RoomPreset[] {
  const at = list.findIndex((entry) => entry.id === preset.id)
  if (at < 0) return [...list, preset].slice(-12)
  const next = [...list]
  next[at] = preset
  return next
}

export function clearRoomPresets(): void {
  clearList(ROOM_PRESETS_KEY)
}
