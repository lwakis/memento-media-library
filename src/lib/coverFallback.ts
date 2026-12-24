/**
 * Offline-safe cover artwork. The previous fallback pointed at Unsplash, so the
 * "offline fallback" failed whenever the network did. These SVG data URIs are
 * generated locally from the item's own spine colour and title.
 */
const escapeXml = (value: string) =>
  value.replace(/[<>&"']/g, (char) => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;',
  }[char] as string))

const safeColor = (value: string) => (/^#[0-9a-f]{3,8}$/i.test(value) ? value : '#6d5438')

function initials(title: string): string {
  return title.trim().split(/\s+/).slice(0, 3).map((word) => word[0] ?? '').join('').toUpperCase().slice(0, 3) || 'M'
}

function spineSvg(title: string, color: string): string {
  const label = escapeXml(initials(title))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" role="img" aria-label="${escapeXml(title)} cover"><rect width="200" height="300" rx="6" fill="${safeColor(color)}"/><rect x="12" y="12" width="176" height="276" rx="3" fill="none" stroke="rgba(255,238,201,.5)" stroke-width="2"/><text x="100" y="168" fill="#f7e9cd" font-family="Georgia,serif" font-size="64" text-anchor="middle">${label}</text></svg>`
}

export const coverFallback = `data:image/svg+xml,${encodeURIComponent(spineSvg('Memento', '#6d5438'))}`

/** A per-item local stand-in, used when a remote cover fails to load. */
export function localSpine(title: string, color: string): string {
  return `data:image/svg+xml,${encodeURIComponent(spineSvg(title || 'Memento', color))}`
}
