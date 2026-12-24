/**
 * The order the library can be shown in.
 *
 * One list drives the menu, the saved views and the address bar, so a view saved
 * with “Rating high” keeps working when the labels are translated: the value is
 * the English label itself, and the same string is the key.
 */
import type { Item } from '../types'
import { addedAtOf } from './dates'
import { compareText } from './text'

export const SORTS = ['Recently added', 'Title A–Z', 'Title Z–A', 'Author A–Z', 'Rating high', 'Rating low', 'Year new', 'Year old']

export function compareBy(sort: string) {
  switch (sort) {
    case 'Title A–Z': return (a: Item, b: Item) => compareText(a.title, b.title)
    case 'Title Z–A': return (a: Item, b: Item) => compareText(b.title, a.title)
    case 'Author A–Z': return (a: Item, b: Item) => compareText(a.creator, b.creator) || compareText(a.title, b.title)
    case 'Rating high': return (a: Item, b: Item) => b.rating - a.rating
    case 'Rating low': return (a: Item, b: Item) => a.rating - b.rating
    case 'Year new': return (a: Item, b: Item) => (Number(b.year) || 0) - (Number(a.year) || 0)
    case 'Year old': return (a: Item, b: Item) => (Number(a.year) || 0) - (Number(b.year) || 0)
    default: return (a: Item, b: Item) => { const x = addedAtOf(a), y = addedAtOf(b); return x < y ? 1 : x > y ? -1 : 0 }
  }
}
