/** A link shared into Memento becomes a draft, not a mystery. */
export type Shared = { title: string; text: string; url: string; kind: string }

export function parseSharedText(text: string): { title: string; creator: string; url: string } {
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean)
  const url = lines.find((line) => /^https?:\/\//i.test(line)) ?? ''
  const named = lines.filter((line) => line !== url)
  const title = named[0] ?? ''
  const creator = named.slice(1).join(' — ').slice(0, 120)
  return { title: title.slice(0, 160), creator, url }
}

export function readShareQuery(search: string): Shared | null {
  if (typeof search !== 'string' || !search) return null
  const params = new URLSearchParams(search.replace(/^\?/, ''))
  const title = (params.get('title') ?? '').trim()
  const text = (params.get('text') ?? '').trim()
  const url = (params.get('url') ?? '').trim()
  const kind = (params.get('kind') ?? '').trim()
  if (!title && !text && !url) return null
  return { title: title.slice(0, 160), text: text.slice(0, 2000), url: url.slice(0, 500), kind }
}

export function sharedDraft(shared: Shared): { title: string; creator: string; detail: string; isbn: string } {
  const parsed = parseSharedText(shared.text)
  const host = shared.url ? (() => { try { return new URL(shared.url).hostname } catch { return '' } })() : ''
  const lines = shared.text.split(/\n+/).map((line) => line.trim()).filter(Boolean)
  const rest = lines.filter((line) => line !== shared.url && line !== parsed.url)
  const title = shared.title || parsed.title || host
  const creator = shared.title && !parsed.creator ? rest[0] ?? '' : parsed.creator
  const isbnSource = (creator || parsed.title).replace(/[\s-]/g, '')
  const isbn = /^\d{10}$|^\d{13}$/.test(isbnSource) ? isbnSource : ''
  const detail = [parsed.url || shared.url, isbn ? '' : creator].filter(Boolean).join('\n').slice(0, 500)
  return { title: title.slice(0, 160), creator: isbn ? '' : creator.slice(0, 120), detail, isbn }
}
