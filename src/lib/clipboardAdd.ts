/** Paste a line from anywhere: an ISBN, a product link, or a title and creator. */
export type Pasted = { isbn: string; url: string; title: string; creator: string }

export function parseClipboard(raw: string): Pasted {
  const text = (raw ?? '').trim()
  const empty: Pasted = { isbn: '', url: '', title: '', creator: '' }
  if (!text) return empty
  const compact = text.replace(/[\s-]/g, '')
  const isbnMatch = compact.match(/^(?:97[89]\d{10}|\d{9}[\dXx])$/)
  if (isbnMatch) return { ...empty, isbn: isbnMatch[0].toUpperCase() }
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean)
  const url = lines.find((line) => /^https?:\/\//i.test(line)) ?? ''
  const words = lines.filter((line) => line !== url)
  const byDash = words[0]?.split(/\s+[—–-]\s+/).filter(Boolean) ?? []
  const title = byDash.length > 1 ? byDash[0] : words[0] ?? ''
  const creator = byDash.length > 1 ? byDash.slice(1).join(' — ') : words.slice(1).join(' — ')
  return { isbn: '', url, title: title.slice(0, 160), creator: creator.slice(0, 120) }
}
