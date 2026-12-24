/** Things you would like to own, kept apart from the shelves you already have. */
import type { Item } from '../types'
import { KEYS } from './keys'
import { clearList, readList, saveList } from './listStore'

export const WISHLIST_KEY = KEYS.wishlist
export type Wish = { id: string; title: string; kind: string; price: string; added: string }

const isWish = (wish: unknown): wish is Wish => !!wish && typeof wish === 'object' && !Array.isArray(wish)
  && typeof (wish as Wish).id === 'string' && typeof (wish as Wish).title === 'string'
  && typeof (wish as Wish).kind === 'string' && typeof (wish as Wish).price === 'string'
  && typeof (wish as Wish).added === 'string'

export function readWishlist(): Wish[] {
  return readList(WISHLIST_KEY, isWish)
}

export function saveWishlist(list: Wish[]): boolean {
  return saveList(WISHLIST_KEY, list)
}

export function wishFromItem(item: Item): Wish {
  return { id: item.id, title: item.title, kind: item.kind, price: item.price ?? '', added: new Date().toISOString() }
}

export function toggleWish(list: Wish[], item: Item): Wish[] {
  return list.some((wish) => wish.id === item.id) ? list.filter((wish) => wish.id !== item.id) : [...list, wishFromItem(item)]
}

export function clearWishlist(): void {
  clearList(WISHLIST_KEY)
}
