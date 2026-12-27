import type { MediaAttachment, MediaRole } from '../types'

/** what the file picker accepts; the browser still lets the visitor choose anything */
export const MEDIA_ACCEPT = '.epub,.pdf,.txt,.md,.markdown,.cbz,.zip,.cbr,.mp3,.m4a,.aac,.ogg,.wav,.flac,.opus,.mp4,.m4v,.webm,.mov,.mkv,.jpg,.jpeg,.png,.webp,.gif,.avif,.bmp'

export const MEDIA_ROLES: MediaRole[] = ['epub', 'pdf', 'comic', 'text', 'image', 'audio', 'video', 'link', 'other']

export type MediaViewerMode = 'epub' | 'pdf' | 'comic' | 'text' | 'image' | 'audio' | 'video' | 'link'

const IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp'])
const AUDIO_EXT = new Set(['mp3', 'm4a', 'aac', 'ogg', 'wav', 'flac', 'opus'])
const VIDEO_EXT = new Set(['mp4', 'm4v', 'webm', 'mov', 'mkv'])
const TEXT_EXT = new Set(['txt', 'md', 'markdown'])

const MIME_BY_EXT: Record<string, string> = {
  epub: 'application/epub+zip',
  pdf: 'application/pdf',
  cbz: 'application/zip',
  zip: 'application/zip',
  cbr: 'application/vnd.comicbook-rar',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  bmp: 'image/bmp',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  flac: 'audio/flac',
  opus: 'audio/opus',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
}

const ROLE_LABELS: Record<MediaRole, string> = {
  epub: 'EPUB',
  pdf: 'PDF',
  comic: 'Comic',
  text: 'Text',
  image: 'Image',
  audio: 'Audio',
  video: 'Video',
  link: 'Link',
  other: 'File',
}

export function roleLabel(role: MediaRole): string {
  return ROLE_LABELS[role] || ROLE_LABELS.other
}

export function extensionOf(nameOrUrl: string): string {
  const clean = (nameOrUrl || '').split(/[?#]/)[0]
  const base = clean.split('/').pop() || ''
  const dot = base.lastIndexOf('.')
  return dot >= 0 ? base.slice(dot + 1).toLowerCase() : ''
}

export function mimeForName(name: string): string {
  return MIME_BY_EXT[extensionOf(name)] || ''
}

export function isImageName(name: string): boolean {
  return IMAGE_EXT.has(extensionOf(name))
}

export function roleForFile(name: string, mime = '', kind = 'Book'): MediaRole {
  const ext = extensionOf(name)
  const type = (mime || '').toLowerCase()
  if (ext === 'epub' || type.includes('epub')) return 'epub'
  if (ext === 'pdf' || type.includes('pdf')) return 'pdf'
  if (ext === 'cbz' || ext === 'zip' || ext === 'cbr' || type.includes('comicbook') || type.includes('zip')) return 'comic'
  if (IMAGE_EXT.has(ext) || type.startsWith('image/')) return 'image'
  if (AUDIO_EXT.has(ext) || type.startsWith('audio/')) return 'audio'
  if (VIDEO_EXT.has(ext) || type.startsWith('video/')) return 'video'
  if (TEXT_EXT.has(ext) || type.startsWith('text/')) return 'text'
  return kind === 'Game' ? 'link' : 'other'
}

export function roleForUrl(url: string, kind = 'Book'): MediaRole {
  const role = roleForFile(url, mimeForName(url), kind)
  if (role !== 'other') return role
  if (kind === 'Movie' || kind === 'TV Series' || kind === 'Anime') return 'video'
  if (kind === 'Music Album') return 'audio'
  return 'link'
}

let counter = 0
function nextId(): string {
  counter += 1
  return `media-${Date.now().toString(36)}-${counter.toString(36)}`
}

export function attachmentFromFile(file: { name: string; type?: string; size?: number }, kind = 'Book'): MediaAttachment {
  const name = (file.name || '').trim() || 'Untitled'
  const mime = file.type || mimeForName(name)
  return {
    id: nextId(),
    name,
    mime,
    size: typeof file.size === 'number' && file.size > 0 ? file.size : 0,
    role: roleForFile(name, mime, kind),
    storage: 'local',
    addedAt: new Date().toISOString(),
  }
}

function safeName(url: URL): string {
  const last = url.pathname.split('/').filter(Boolean).pop() || url.hostname
  try {
    return decodeURIComponent(last)
  } catch {
    return last
  }
}

export function attachmentFromUrl(url: string, kind = 'Book', role: MediaRole | 'auto' = 'auto', name = ''): MediaAttachment | null {
  const clean = (url || '').trim()
  if (!/^https?:\/\//i.test(clean)) return null
  let parsed: URL
  try {
    parsed = new URL(clean)
  } catch {
    return null
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
  const resolved = role && role !== 'auto' ? role : roleForUrl(clean, kind)
  return {
    id: nextId(),
    name: name.trim() || safeName(parsed),
    mime: mimeForName(clean) || (resolved === 'link' ? 'text/uri-list' : ''),
    size: 0,
    role: resolved,
    storage: 'url',
    url: clean,
    addedAt: new Date().toISOString(),
  }
}

export function isDuplicateAttachment(list: MediaAttachment[], candidate: MediaAttachment): boolean {
  if (candidate.storage === 'url') {
    return list.some((entry) => entry.storage === 'url' && entry.url === candidate.url)
  }
  return list.some((entry) => entry.storage === 'local' && entry.name === candidate.name && entry.size === candidate.size && entry.role === candidate.role)
}

export function normalizeMedia(raw: unknown): MediaAttachment[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const clean: MediaAttachment[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const row = entry as Record<string, unknown>
    if (typeof row.id !== 'string' || typeof row.name !== 'string') continue
    const storage = row.storage === 'url' ? 'url' : 'local'
    const url = storage === 'url' && typeof row.url === 'string' ? row.url : undefined
    if (storage === 'url' && !url) continue
    const role = typeof row.role === 'string' && MEDIA_ROLES.includes(row.role as MediaRole) ? row.role as MediaRole : 'other'
    clean.push({
      id: row.id,
      name: row.name,
      mime: typeof row.mime === 'string' ? row.mime : '',
      size: typeof row.size === 'number' && row.size > 0 ? row.size : 0,
      role,
      storage,
      ...(url ? { url } : {}),
      addedAt: typeof row.addedAt === 'string' ? row.addedAt : '',
    })
  }
  return clean.length ? clean : undefined
}

export function viewerModeFor(attachments?: MediaAttachment[]): MediaViewerMode | null {
  if (!attachments?.length) return null
  const has = (role: MediaRole) => attachments.some((entry) => entry.role === role)
  if (has('epub')) return 'epub'
  if (has('pdf')) return 'pdf'
  if (has('comic')) return 'comic'
  if (has('video')) return 'video'
  if (has('audio')) return 'audio'
  if (has('image')) return 'image'
  if (has('text')) return 'text'
  if (has('link') || has('other')) return 'link'
  return null
}

export function viewerActionLabel(mode: MediaViewerMode | null): string {
  if (mode === 'epub' || mode === 'pdf' || mode === 'comic' || mode === 'text') return 'Read'
  if (mode === 'video') return 'Watch'
  if (mode === 'audio') return 'Listen'
  return 'Open'
}

export function viewerContinueLabel(mode: MediaViewerMode | null): string {
  if (mode === 'epub' || mode === 'pdf' || mode === 'comic' || mode === 'text') return 'Continue reading'
  if (mode === 'video') return 'Continue watching'
  if (mode === 'audio') return 'Continue listening'
  return 'Continue'
}

export async function readSourceBytes(source: { blob?: Blob; url: string }): Promise<ArrayBuffer> {
  if (source.blob) return source.blob.arrayBuffer()
  const response = await fetch(source.url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.arrayBuffer()
}

export async function readSourceText(source: { blob?: Blob; url: string }): Promise<string> {
  if (source.blob) return source.blob.text()
  const response = await fetch(source.url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.text()
}

export function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}
