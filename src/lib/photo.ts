/** turns the live canvas into a framed keepsake: the room, a cream border, a caption */

type Caption = {
  title: string
  sub: string
}

const CREAM = '#f7efe0'
const INK = '#3d2b1d'
const MUTED = '#8a6f52'
const BRASS = '#b78f5b'

/**
 * The WebGL canvas has no padding and no typography, so the photo is composed on
 * a second canvas: a hairline cream frame, the room, and a caption strip.
 * Returns null when the browser gives us no 2D context (jsdom, very old browsers).
 */
export function composePhoto(source: HTMLCanvasElement, caption: Caption): HTMLCanvasElement | null {
  const width = source.width
  const height = source.height
  if (!width || !height) return null

  const margin = Math.round(width * 0.022)
  const titleSize = Math.max(15, Math.round(width * 0.05))
  const kickerSize = Math.max(8, Math.round(width * 0.021))
  const bar = Math.round(titleSize * 2.5)
  const pad = Math.round(width * 0.028)

  const out = document.createElement('canvas')
  out.width = width + margin * 2
  out.height = height + margin * 2 + bar

  const ctx = out.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = CREAM
  ctx.fillRect(0, 0, out.width, out.height)
  ctx.drawImage(source, margin, margin, width, height)

  /* a hairline inside the frame, so the photo reads as a print */
  ctx.strokeStyle = 'rgba(92,66,44,.18)'
  ctx.lineWidth = Math.max(1, Math.round(width * 0.0012))
  ctx.strokeRect(margin + 0.5, margin + 0.5, width - 1, height - 1)

  const left = margin + pad
  const baseline = height + margin + Math.round(bar * 0.74)
  const room = width - pad * 2

  /* the shelf name is the headline; shrink it rather than let it run off the print */
  let size = titleSize
  ctx.font = `italic ${size}px "Playfair Display", Georgia, serif`
  while (ctx.measureText(caption.title).width > room && size > 10) {
    size -= 1
    ctx.font = `italic ${size}px "Playfair Display", Georgia, serif`
  }
  ctx.fillStyle = INK
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(caption.title, left, baseline)

  /* the small line above it: the light and the month */
  ctx.fillStyle = MUTED
  ctx.font = `600 ${kickerSize}px "Inter", system-ui, sans-serif`
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${Math.round(kickerSize * 0.22)}px`
  }
  const kicker = caption.sub.toUpperCase()
  let kick = kickerSize
  ctx.font = `600 ${kick}px "Inter", system-ui, sans-serif`
  while (ctx.measureText(kicker).width > room && kick > 6) {
    kick -= 1
    ctx.font = `600 ${kick}px "Inter", system-ui, sans-serif`
  }
  ctx.fillText(kicker, left, baseline - Math.round(size * 1.28))

  ctx.fillStyle = BRASS
  ctx.fillRect(left, height + margin + Math.round(bar * 0.24), Math.round(width * 0.04), Math.max(1, Math.round(bar * 0.018)))

  return out
}

export function photoFileName(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return `memento-${slug || 'room'}.png`
}

/** download, or hand the file to the phone's share sheet when it has one */
export async function savePhoto(canvas: HTMLCanvasElement, name: string): Promise<'shared' | 'saved' | 'failed'> {
  const blob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob !== 'function') return resolve(null)
    canvas.toBlob((b) => resolve(b), 'image/png')
  })

  const file = blob ? new File([blob], name, { type: 'image/png' }) : null
  const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean }
  if (file && typeof nav.share === 'function' && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'The room' })
      return 'shared'
    } catch {
      /* the user dismissed the sheet — fall through to the download */
    }
  }

  try {
    const url = canvas.toDataURL('image/png')
    if (!url || url === 'data:,') return 'failed'
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    return 'saved'
  } catch {
    return 'failed'
  }
}
