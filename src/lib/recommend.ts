/** A quiet librarian: looks at what you rated highly and points at what you already own. */
import type { Item } from '../types'
import { compareText } from './text'

export type Suggestion = { item: Item; why: string; score: number }

export function recommend(items: Item[], limit = 4): Suggestion[] {
  const loved = items.filter((item) => item.rating >= 4)
  const genreWeight = new Map<string, number>()
  const tagWeight = new Map<string, number>()
  const creatorWeight = new Map<string, number>()
  for (const item of loved) {
    const weight = item.rating === 5 ? 2 : 1
    for (const genre of [item.genre, ...(item.genres ?? [])]) if (genre) genreWeight.set(genre, (genreWeight.get(genre) ?? 0) + weight)
    for (const tag of item.tags ?? []) tagWeight.set(tag, (tagWeight.get(tag) ?? 0) + weight)
    if (item.creator) creatorWeight.set(item.creator, (creatorWeight.get(item.creator) ?? 0) + weight)
  }
  const scored: Suggestion[] = []
  for (const item of items) {
    if (item.status === 'Completed' || item.status === 'Dropped') continue
    if (item.progress && item.progress > 0) continue
    let score = 0
    let why = ''
    for (const genre of [item.genre, ...(item.genres ?? [])]) {
      const weight = genreWeight.get(genre) ?? 0
      if (weight > score) { score = weight; why = genre }
    }
    for (const tag of item.tags ?? []) {
      const weight = tagWeight.get(tag) ?? 0
      if (weight > score) { score = weight; why = `#${tag}` }
    }
    const creator = creatorWeight.get(item.creator ?? '') ?? 0
    if (creator > score) { score = creator; why = item.creator ?? '' }
    if (score > 0) scored.push({ item, why, score: score + (item.rating ?? 0) / 10 })
  }
  return scored.sort((a, b) => b.score - a.score || compareText(a.item.title, b.item.title)).slice(0, limit)
}
