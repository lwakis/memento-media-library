import type { Item } from '../types'
import { t } from './i18n'

/**
 * Older profiles stored English words as if the visitor had typed them:
 * "Unknown creator", "n.d.", "Unsorted". They are not data, they are a missing
 * value, so they are stored empty now and shown in the language on screen.
 */
export const PLACEHOLDERS = {
  creator: 'Unknown creator',
  year: 'n.d.',
  genre: 'Unsorted',
  subtitle: 'A collection of your own',
} as const

export type PlaceholderField = keyof typeof PLACEHOLDERS

export function isPlaceholder(value: string | undefined, field: PlaceholderField): boolean {
  const clean = (value ?? '').trim()
  return !clean || clean === PLACEHOLDERS[field]
}

export function creatorOf(item: Pick<Item, 'creator'>): string {
  return isPlaceholder(item.creator, 'creator') ? t('Unknown creator') : item.creator
}

export function yearOf(item: Pick<Item, 'year'>): string {
  return isPlaceholder(item.year, 'year') ? t('Year unknown') : item.year
}

export function genreOf(item: Pick<Item, 'genre'>): string {
  return isPlaceholder(item.genre, 'genre') ? t('Unsorted') : item.genre
}

export function subtitleOf(subtitle: string | undefined): string {
  return isPlaceholder(subtitle, 'subtitle') ? t('A collection of your own') : (subtitle ?? '')
}

/** "Ada Lovelace · 1965" without the dot when a part is missing */
export function byline(creator: string, year: string): string {
  return [creator, year].filter(Boolean).join(' · ')
}
