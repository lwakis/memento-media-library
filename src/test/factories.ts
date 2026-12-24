/** Shared, typed test data. Fixtures live in ./fixtures so a change to Item is caught at compile time. */
import type { Item, Shelf } from '../types'
import minimal from './fixtures/items.minimal.json'
import full from './fixtures/items.full.json'
import shelves from './fixtures/shelves.json'

export const minimalItems = minimal as unknown as Item[]
export const fullItems = full as unknown as Item[]
export const shelfFixtures = shelves as unknown as Shelf[]

export function makeItem(patch: Partial<Item> = {}): Item {
  return { ...(minimalItems[0] as Item), ...patch }
}

export function makeFullItem(patch: Partial<Item> = {}): Item {
  return { ...(fullItems[0] as Item), ...patch }
}

export function makeShelf(patch: Partial<Shelf> = {}): Shelf {
  return { ...(shelfFixtures[0] as Shelf), ...patch }
}

/** Seed keys before the app mounts; mirrors the E2E helper. */
export function seedStorage(values: Record<string, string>): void {
  for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value)
}
