import type { Item } from '../types'
import { normalizeIsbn } from './details'

/** small guardrails at the point of entry — a large CSV should not turn into a large mess */

export const FIELD_LABELS: Record<string, string> = { title: 'Title', year: 'Year', isbn: 'ISBN', price: 'Price', pages: 'Pages' }

export type DraftIssues = {
  title?: string
  year?: string
  isbn?: string
  price?: string
  pages?: string
}

export function validYear(value?: string): boolean {
  if (!value?.trim()) return true
  return /^(1[0-9]{3}|20[0-9]{2}|2100)$/.test(value.trim())
}

export function validPrice(value?: string): boolean {
  if (!value?.trim()) return true
  return /^(?:[€$£¥]\s*)?\d+(?:[.,]\d{1,2})?(?:\s*[€$£¥])?$/.test(value.trim())
}

export function validPages(value?: string): boolean {
  if (!value?.trim()) return true
  return /^\d+(?:\s*\/\s*\d+)?$/.test(value.trim())
}

function isbn10(digits: string): boolean {
  if (digits.length !== 10) return false
  let sum = 0
  for (let i = 0; i < 9; i += 1) sum += Number(digits[i]) * (10 - i)
  const last = digits[9] === 'X' ? 10 : Number(digits[9])
  return Number.isFinite(last) && (sum + last) % 11 === 0
}

function isbn13(digits: string): boolean {
  if (digits.length !== 13 || !/^\d+$/.test(digits)) return false
  let sum = 0
  for (let i = 0; i < 12; i += 1) sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3)
  return (10 - (sum % 10)) % 10 === Number(digits[12])
}

/** empty is allowed; a filled ISBN has to survive the checksum */
export function validIsbn(value?: string): boolean {
  if (!value?.trim()) return true
  const clean = normalizeIsbn(value)
  if (!clean) return false
  return isbn10(clean) || isbn13(clean)
}

/** a pasted list: keep the good ones, show the rest so nothing disappears silently */
export function parseIsbnList(text: string): { valid: string[]; invalid: string[] } {
  const valid: string[] = []
  const invalid: string[] = []
  for (const token of text.split(/[\s,;]+/).filter(Boolean)) {
    const clean = normalizeIsbn(token)
    if (!clean) { if (!invalid.includes(token)) invalid.push(token); continue }
    if (valid.includes(clean)) continue
    if (validIsbn(clean)) valid.push(clean)
    else if (!invalid.includes(token)) invalid.push(token)
  }
  return { valid, invalid }
}

export function validateDraft(draft: Partial<Item>): DraftIssues {
  const issues: DraftIssues = {}
  if (!(draft.title ?? '').trim()) issues.title = 'A title is needed.'
  if (!validYear(draft.year)) issues.year = 'Use a four-digit year, like 2024.'
  if (!validIsbn(draft.isbn)) issues.isbn = 'That ISBN does not pass its checksum.'
  if (!validPrice(draft.price)) issues.price = 'Use a number, optionally with a currency mark.'
  if (!validPages(draft.pages)) issues.pages = 'Use pages or pages / total.'
  return issues
}

export function hasIssues(issues: DraftIssues): boolean {
  return Object.keys(issues).length > 0
}
