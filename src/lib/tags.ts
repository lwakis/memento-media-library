import type { Item } from '../types'
import { compareText } from './text'
import { LIMITS } from '../config'

export const MAX_TAGS = LIMITS.maxTags
const MAX_LENGTH = 24

/** one spelling per tag: no hash, no stray spaces, no shouting */
export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .slice(0, MAX_LENGTH)
}

/** "sci-fi, 1990s , #noir" becomes three tags, with the duplicates dropped */
export function splitTags(input: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  input.split(',').forEach((part) => {
    const tag = normalizeTag(part)
    if (!tag || seen.has(tag)) return
    seen.add(tag)
    out.push(tag)
  })
  return out
}

export function addTag(tags: string[] | undefined, raw: string): string[] {
  const list = tags || []
  const tag = normalizeTag(raw)
  if (!tag || list.includes(tag) || list.length >= MAX_TAGS) return list
  return [...list, tag]
}

/** test-only: exposed so tests can reset caches and state */
export function addTags(tags: string[] | undefined, raw: string): string[] {
  return splitTags(raw).reduce((list, tag) => addTag(list, tag), tags || [])
}

export function removeTag(tags: string[] | undefined, tag: string): string[] {
  return (tags || []).filter((value) => value !== tag)
}

export function hasTag(item: Item, tag: string): boolean {
  return (item.tags || []).includes(normalizeTag(tag))
}

export function tagCounts(items: Item[]): Array<[string, number]> {
  const counts = new Map<string, number>()
  items.forEach((item) => {
    (item.tags || []).forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1))
  })
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || compareText(a[0], b[0]))
}

export function topTags(items: Item[], limit = 10): string[] {
  return tagCounts(items).slice(0, limit).map(([tag]) => tag)
}

/** test-only: exposed so tests can reset caches and state */
export function allTags(items: Item[]): string[] {
  return tagCounts(items).map(([tag]) => tag)
}

/** suggestions for the editor: what the rest of the library already uses */
export function tagSuggestions(items: Item[], current: string[] = [], limit = 6): string[] {
  return topTags(items, limit + current.length)
    .filter((tag) => !current.includes(tag))
    .slice(0, limit)
}

/** test-only: exposed so tests can reset caches and state */
export function taggedWith(items: Item[], tag: string): Item[] {
  return items.filter((item) => hasTag(item, tag))
}
