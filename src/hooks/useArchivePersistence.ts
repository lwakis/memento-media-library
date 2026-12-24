/**
 * One place writes the archive, and it says so when the browser refuses to keep it.
 *
 * Only the part that actually changed is serialised again: a new note rewrites the
 * items, not the shelves and not the room. Bursts of edits collapse into one write;
 * a hidden or closing page flushes the last one.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Item, Shelf } from '../types'
import type { RoomConfig } from '../room/config'
import { writeJson } from '../lib/storage'
import { KEYS } from '../lib/keys'
import { createDebouncedWriter } from '../lib/debouncedWrite'

type Archive = { items: Item[]; shelves: Shelf[]; roomConfig: RoomConfig }

export function useArchivePersistence({ items, shelves, roomConfig }: Archive) {
  const [saveOk, setSaveOk] = useState(true)
  /* “Clear local data” empties the store on purpose: the next run must not put it back */
  const skipWrite = useRef(false)
  const written = useRef<{ items: Item[] | null; shelves: Shelf[] | null; room: RoomConfig | null }>({ items: null, shelves: null, room: null })
  /* the timer writes the newest values, not the ones from the render that started it */
  const latest = useRef({ items, shelves, roomConfig })
  latest.current = { items, shelves, roomConfig }

  const writer = useMemo(() => createDebouncedWriter(() => {
    const current = latest.current
    let ok = true
    if (written.current.items !== current.items) { ok = writeJson(KEYS.items, current.items) && ok; written.current.items = current.items }
    if (written.current.shelves !== current.shelves) { ok = writeJson(KEYS.shelves, current.shelves) && ok; written.current.shelves = current.shelves }
    if (written.current.room !== current.roomConfig) { ok = writeJson(KEYS.room, current.roomConfig) && ok; written.current.room = current.roomConfig }
    setSaveOk(ok)
  }), [setSaveOk])

  useEffect(() => {
    if (skipWrite.current) {
      skipWrite.current = false
      written.current = { items, shelves, room: roomConfig }
      return
    }
    writer.schedule()
  }, [items, shelves, roomConfig, writer])

  useEffect(() => () => writer.dispose(), [writer])

  return { saveOk, setSaveOk, skipWrite, flushSave: writer.flush }
}
