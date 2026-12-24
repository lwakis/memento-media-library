/**
 * Procedural textures for the room: wood, plaster, paper, cloth, spines and covers.
 * Every pixel is drawn on a canvas at runtime — nothing here is downloaded.
 */
import * as THREE from 'three'
import type { Item } from '../types'
import { hashOf, platformOf } from './config'
import type { Season, SkyMood } from './config'

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  draw(ctx, w, h)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 16
  return texture
}

/** deterministic noise: the same finish or sky looks the same on every visit */
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seedFrom(text: string) {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/* static room textures are reused across visits; per-book covers and spines are not
   cached here because their canvases are large and belong to one shelf at a time */
const TEXTURES = new Map<string, THREE.Texture>()
const TEXTURE_LIMIT = 40
function cachedTexture(key: string, make: () => THREE.Texture) {
  const hit = TEXTURES.get(key)
  if (hit) return hit
  const texture = make()
  TEXTURES.set(key, texture)
  if (TEXTURES.size > TEXTURE_LIMIT) {
    const oldest = TEXTURES.keys().next().value
    if (oldest !== undefined) TEXTURES.delete(oldest)
  }
  return texture
}

export function clearTextureCache(): void {
  TEXTURES.clear()
}

export function shade(hex: string, amount: number) {
  return '#' + new THREE.Color(hex).offsetHSL(0, 0, amount).getHexString()
}

export function woodTexture(base: string, dark: string, light: string) {
  const rand = seeded(seedFrom('woodTexture:'+String(base)+":"+String(dark)+":"+String(light)))
  return cachedTexture('woodTexture:'+String(base)+":"+String(dark)+":"+String(light), () => canvasTexture(512, 512, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h)
    gradient.addColorStop(0, light)
    gradient.addColorStop(0.45, base)
    gradient.addColorStop(1, dark)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 120; i++) {
      const y = rand() * h
      ctx.strokeStyle = `rgba(30,16,7,${0.03 + rand() * 0.09})`
      ctx.lineWidth = 0.6 + rand() * 2.2
      ctx.beginPath()
      ctx.moveTo(0, y)
      for (let x = 0; x <= w; x += 26) {
        ctx.lineTo(x, y + Math.sin(x * 0.015 + i) * 4 + (rand() - 0.5) * 2)
      }
      ctx.stroke()
    }
    for (let i = 0; i < 3; i++) {
      const x = 60 + rand() * (w - 120)
      const y = 60 + rand() * (h - 120)
      ctx.strokeStyle = 'rgba(28,14,6,.16)'
      for (let r = 6; r < 26; r += 5) {
        ctx.beginPath()
        ctx.ellipse(x, y, r, r * 0.45, 0.3, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    const sheen = ctx.createLinearGradient(0, 0, w, 0)
    sheen.addColorStop(0, 'rgba(255,232,190,0)')
    sheen.addColorStop(0.5, 'rgba(255,232,190,.08)')
    sheen.addColorStop(1, 'rgba(255,232,190,0)')
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, w, h)
  }))
}

export function wallTexture(color: string) {
  const rand = seeded(seedFrom('wallTexture:'+String(color)))
  return cachedTexture('wallTexture:'+String(color), () => canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '80,55,35'},${rand() * 0.035})`
      ctx.fillRect(rand() * w, rand() * h, 1.5, 1.5)
    }
    for (let x = 0; x < w; x += 128) {
      ctx.fillStyle = 'rgba(255,255,255,.05)'
      ctx.fillRect(x, 0, 1, h)
      ctx.fillStyle = 'rgba(70,45,28,.035)'
      ctx.fillRect(x + 1, 0, 1, h)
    }
  }))
}

export function floorTexture() {
  const rand = seeded(seedFrom('floorTexture'))
  return cachedTexture('floorTexture', () => canvasTexture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#a97c52'
    ctx.fillRect(0, 0, w, h)
    const plankH = 128
    for (let row = 0; row < h / plankH; row++) {
      const y = row * plankH
      const offset = row % 2 ? 180 : 0
      ctx.fillStyle = `rgba(${row % 2 ? '255,235,200' : '70,42,22'},.045)`
      ctx.fillRect(0, y, w, plankH)
      for (let x = -offset; x < w; x += 360) {
        ctx.strokeStyle = 'rgba(58,33,16,.32)'
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x, y + plankH)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(58,33,16,.34)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = `rgba(58,33,16,${0.03 + rand() * 0.06})`
        ctx.lineWidth = 1
        const yy = y + 8 + rand() * (plankH - 16)
        ctx.beginPath()
        ctx.moveTo(0, yy)
        for (let x = 0; x < w; x += 40) ctx.lineTo(x, yy + Math.sin(x * 0.01 + i) * 2)
        ctx.stroke()
      }
    }
  }))
}

export function rugTexture() {
  return cachedTexture('rugTexture', () => canvasTexture(1024, 700, (ctx, w, h) => {
    ctx.fillStyle = '#d9c3a4'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = '#b16a4e'
    ctx.lineWidth = 26
    ctx.strokeRect(26, 26, w - 52, h - 52)
    ctx.strokeStyle = '#8d9a7c'
    ctx.lineWidth = 10
    ctx.strokeRect(62, 62, w - 124, h - 124)
    ctx.strokeStyle = 'rgba(120,80,50,.18)'
    ctx.lineWidth = 2
    for (let x = 90; x < w - 90; x += 34) {
      for (let y = 90; y < h - 90; y += 34) {
        ctx.beginPath()
        ctx.moveTo(x, y - 7)
        ctx.lineTo(x + 7, y)
        ctx.lineTo(x, y + 7)
        ctx.lineTo(x - 7, y)
        ctx.closePath()
        ctx.stroke()
      }
    }
  }))
}

/* ------------------------------------------------------------------ */
/*  What is outside the window                                        */
/* ------------------------------------------------------------------ */
type SkyPalette = {
  top: string
  mid: string
  low: string
  horizon: string
  hill: string
  sun?: string
  moon?: boolean
  stars?: boolean
}

const SKIES: Record<SkyMood, SkyPalette> = {
  day: { top: '#7ba3ca', mid: '#bccdd2', low: '#e3dcc6', horizon: '#f1e2c6', hill: '#8c927a' },
  dusk: { top: '#6a7c9d', mid: '#b9a49b', low: '#e2ad84', horizon: '#f3c592', hill: '#79695a', sun: '#ffd9a0' },
  night: { top: '#182238', mid: '#2b3a55', low: '#4f586b', horizon: '#7d7472', hill: '#33363d', moon: true, stars: true },
}

export function skyTexture(mood: SkyMood, rain = false, season: Season = 'summer') {
  const rand = seeded(seedFrom('skyTexture:'+String(mood)+":"+String(rain)+":"+String(season)))
  const palette = SKIES[mood]
  return cachedTexture('skyTexture:'+String(mood)+":"+String(rain)+":"+String(season), () => canvasTexture(512, 512, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, palette.top)
    sky.addColorStop(0.42, palette.mid)
    sky.addColorStop(0.72, palette.low)
    sky.addColorStop(1, palette.horizon)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)

    if (palette.stars) {
      for (let i = 0; i < 90; i++) {
        const x = rand() * w
        const y = rand() * h * 0.55
        const r = rand() * 1.1 + 0.3
        ctx.fillStyle = `rgba(255,250,235,${0.25 + rand() * 0.6})`
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    if (palette.moon) {
      const mx = w * 0.72
      const my = h * 0.24
      const halo = ctx.createRadialGradient(mx, my, 2, mx, my, 90)
      halo.addColorStop(0, 'rgba(255,246,220,.5)')
      halo.addColorStop(1, 'rgba(255,246,220,0)')
      ctx.fillStyle = halo
      ctx.fillRect(mx - 90, my - 90, 180, 180)
      ctx.fillStyle = '#fdf4dc'
      ctx.beginPath()
      ctx.arc(mx, my, 17, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(210,200,175,.5)'
      ctx.beginPath()
      ctx.arc(mx - 5, my + 4, 3.4, 0, Math.PI * 2)
      ctx.arc(mx + 6, my - 5, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }

    if (palette.sun) {
      const sx = w * 0.28
      const sy = h * 0.74
      const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 190)
      glow.addColorStop(0, 'rgba(255,226,170,.95)')
      glow.addColorStop(0.35, 'rgba(255,196,130,.42)')
      glow.addColorStop(1, 'rgba(255,180,120,0)')
      ctx.fillStyle = glow
      ctx.fillRect(sx - 190, sy - 190, 380, 380)
    }

    /* clouds: heavier and greyer when it rains */
    const cloudCount = rain ? 26 : 14
    for (let i = 0; i < cloudCount; i++) {
      const x = rand() * w
      const y = h * (0.08 + rand() * 0.46)
      const r = 40 + rand() * (rain ? 120 : 90)
      const cloud = ctx.createRadialGradient(x, y, 2, x, y, r)
      cloud.addColorStop(0, rain ? 'rgba(206,210,214,.5)' : 'rgba(255,250,240,.34)')
      cloud.addColorStop(1, rain ? 'rgba(206,210,214,0)' : 'rgba(255,250,240,0)')
      ctx.fillStyle = cloud
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }

    /* a soft line of distant trees so the window has depth, not a white void */
    ctx.fillStyle = palette.hill
    ctx.globalAlpha = 0.28
    ctx.beginPath()
    ctx.moveTo(0, h * 0.78)
    for (let x = 0; x <= w; x += 26) ctx.lineTo(x, h * 0.78 - Math.sin(x * 0.02) * 14 - rand() * 10)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = 1

    /* nearer rooftops, so the view has a middle distance too */
    ctx.fillStyle = palette.hill
    ctx.globalAlpha = 0.2
    for (let i = 0; i < 5; i++) {
      const x = i * (w / 5) + rand() * 20
      const bw = 40 + rand() * 50
      const bh = 26 + rand() * 34
      ctx.fillRect(x, h * 0.86 - bh, bw, bh)
      ctx.beginPath()
      ctx.moveTo(x - 4, h * 0.86 - bh)
      ctx.lineTo(x + bw / 2, h * 0.86 - bh - 16)
      ctx.lineTo(x + bw + 4, h * 0.86 - bh)
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalAlpha = 1

    /* the trees change with the date — a small reason to look out again in June */
    const foliage = season === 'spring' ? '#cfa6b4' : season === 'summer' ? '#5f8060' : season === 'autumn' ? '#bd8445' : '#8c938f'
    ctx.fillStyle = foliage
    ctx.globalAlpha = season === 'winter' ? 0.1 : 0.3
    for (let i = 0; i < 110; i++) {
      const x = rand() * w
      const y = h * (0.7 + rand() * 0.1)
      ctx.beginPath()
      ctx.ellipse(x, y, 8 + rand() * 13, 5 + rand() * 8, rand(), 0, Math.PI * 2)
      ctx.fill()
    }
    if (season === 'winter') {
      ctx.globalAlpha = 0.22
      ctx.strokeStyle = '#4a4f4b'
      ctx.lineWidth = 1.4
      for (let i = 0; i < 18; i++) {
        const x = rand() * w
        const y = h * 0.82
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + (rand() - 0.5) * 26, y - 18 - rand() * 24)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1

    if (rain) {
      ctx.fillStyle = 'rgba(112,124,138,.34)'
      ctx.fillRect(0, 0, w, h)
    }
  }))
}

/** a faint reflection of the lamp and the case, visible when it is dark outside */
export function reflectionTexture() {
  return cachedTexture('reflectionTexture', () => canvasTexture(512, 512, (ctx, w, h) => {
    const glow = ctx.createRadialGradient(w * 0.68, h * 0.28, 4, w * 0.68, h * 0.28, 170)
    glow.addColorStop(0, 'rgba(255,206,140,.5)')
    glow.addColorStop(1, 'rgba(255,206,140,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(255,224,180,.14)'
    for (let i = 0; i < 5; i++) ctx.fillRect(w * 0.06 + i * 34, h * 0.18, 9, h * 0.72)
    ctx.fillStyle = 'rgba(255,224,180,.08)'
    for (let i = 0; i < 6; i++) ctx.fillRect(w * 0.04, h * (0.3 + i * 0.09), w * 0.42, 3)
  }))
}

/** leaf shadows the sill plant throws on the plaster */
export function leafShadowTexture() {
  const rand = seeded(seedFrom('leafShadowTexture'))
  return cachedTexture('leafShadowTexture', () => canvasTexture(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(48,38,24,.22)'
    for (let i = 0; i < 34; i++) {
      const x = rand() * w
      const y = rand() * h
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rand() * Math.PI)
      ctx.beginPath()
      ctx.ellipse(0, 0, 12 + rand() * 24, 5 + rand() * 9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }))
}

/** snow, petals or falling leaves — a thin layer over the glass */
export function seasonTexture(season: Season) {
  const rand = seeded(seedFrom('seasonTexture:'+String(season)))
  return cachedTexture('seasonTexture:'+String(season), () => canvasTexture(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    const count = season === 'winter' ? 95 : season === 'autumn' ? 55 : 70
    for (let i = 0; i < count; i++) {
      const x = rand() * w
      const y = rand() * h
      const r = season === 'winter' ? 1.6 + rand() * 2.6 : 3 + rand() * 5
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rand() * Math.PI * 2)
      if (season === 'winter') {
        ctx.fillStyle = `rgba(255,255,255,${0.45 + rand() * 0.5})`
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill()
      } else {
        ctx.fillStyle = season === 'autumn'
          ? `rgba(198,126,54,${0.5 + rand() * 0.4})`
          : `rgba(241,190,204,${0.5 + rand() * 0.4})`
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
    }
  }))
}

/** a transparent layer of clouds that drifts across the glass */
export function cloudTexture() {
  const rand = seeded(seedFrom('cloudTexture'))
  return cachedTexture('cloudTexture', () => canvasTexture(512, 256, (ctx, w, h) => {
    for (let i = 0; i < 18; i++) {
      const x = rand() * w
      const y = h * (0.1 + rand() * 0.7)
      const r = 26 + rand() * 62
      const cloud = ctx.createRadialGradient(x, y, 1, x, y, r)
      cloud.addColorStop(0, 'rgba(255,252,244,.36)')
      cloud.addColorStop(0.6, 'rgba(255,252,244,.12)')
      cloud.addColorStop(1, 'rgba(255,252,244,0)')
      ctx.fillStyle = cloud
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
  }))
}

/** rain running down the pane — thin streaks, tiled and scrolled */
export function rainTexture() {
  const rand = seeded(seedFrom('rainTexture'))
  return cachedTexture('rainTexture', () => canvasTexture(256, 512, (ctx, w, h) => {
    for (let i = 0; i < 110; i++) {
      const x = rand() * w
      const y = rand() * h
      const len = 18 + rand() * 70
      const grad = ctx.createLinearGradient(0, y, 0, y + len)
      grad.addColorStop(0, 'rgba(226,238,248,0)')
      grad.addColorStop(0.4, `rgba(226,238,248,${0.16 + rand() * 0.24})`)
      grad.addColorStop(1, 'rgba(226,238,248,0)')
      ctx.strokeStyle = grad
      ctx.lineWidth = 0.8 + rand() * 1.1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + (rand() - 0.5) * 3, y + len)
      ctx.stroke()
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(232,242,250,${0.1 + rand() * 0.2})`
      ctx.beginPath()
      ctx.ellipse(rand() * w, rand() * h, 1.4, 2.6, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }))
}

/** the sunlight that lands on the floor — a parallelogram with the mullions cut out of it */
export function sunPatchTexture() {
  return cachedTexture('sunPatchTexture', () => canvasTexture(256, 256, (ctx, w, h) => {
    const quad = (grow: number, alpha: number) => {
      ctx.fillStyle = `rgba(255,214,158,${alpha})`
      ctx.beginPath()
      ctx.moveTo(18 - grow, 40 - grow)
      ctx.lineTo(w - 30 + grow, 14 - grow)
      ctx.lineTo(w - 12 + grow, h - 22 + grow)
      ctx.lineTo(34 - grow, h - 6 + grow)
      ctx.closePath()
      ctx.fill()
    }
    for (let i = 7; i >= 0; i--) quad(i * 5, 0.055)
    /* the window bars, subtracted so the patch reads as light through a frame */
    ctx.globalCompositeOperation = 'destination-out'
    for (const [x, wide] of [[0.47, 9], [0.5, 5]] as const) {
      ctx.fillStyle = `rgba(0,0,0,${wide > 6 ? 0.55 : 0.4})`
      ctx.fillRect(w * x, 0, wide, h)
    }
    ctx.fillRect(0, h * 0.52, w, 7)
    ctx.globalCompositeOperation = 'source-over'
  }))
}

/** one speck of dust, seen against the light */
let MOTE_TEXTURE: THREE.Texture | null = null
export function moteTexture() {
  if (MOTE_TEXTURE) return MOTE_TEXTURE
  MOTE_TEXTURE = canvasTexture(32, 32, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,244,220,.95)')
    g.addColorStop(0.45, 'rgba(255,236,200,.45)')
    g.addColorStop(1, 'rgba(255,230,190,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
  return MOTE_TEXTURE
}

let STEAM_TEXTURE: THREE.Texture | null = null
export function steamTexture() {
  if (STEAM_TEXTURE) return STEAM_TEXTURE
  STEAM_TEXTURE = canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,250,240,.6)')
    g.addColorStop(0.5, 'rgba(255,248,236,.22)')
    g.addColorStop(1, 'rgba(255,248,236,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  })
  return STEAM_TEXTURE
}

let PAW_TEXTURE: THREE.Texture | null = null
/** one soft paw, used as a sprite that fades out of the rug */
export function pawTexture() {
  if (PAW_TEXTURE) return PAW_TEXTURE
  PAW_TEXTURE = canvasTexture(64, 64, (ctx) => {
    const pad = (x: number, y: number, rx: number, ry: number) => {
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(96,68,48,.5)'
    pad(32, 39, 13, 10)
    pad(17, 24, 6, 7)
    pad(28, 18, 6, 7)
    pad(40, 19, 6, 7)
    pad(50, 27, 5, 6)
  })
  return PAW_TEXTURE
}


export function curtainTexture() {
  return cachedTexture('curtainTexture', () => canvasTexture(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e6d6bf'
    ctx.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x += 26) {
      const fold = ctx.createLinearGradient(x, 0, x + 26, 0)
      fold.addColorStop(0, 'rgba(120,92,64,.22)')
      fold.addColorStop(0.45, 'rgba(255,246,230,.18)')
      fold.addColorStop(1, 'rgba(120,92,64,.26)')
      ctx.fillStyle = fold
      ctx.fillRect(x, 0, 26, h)
    }
    ctx.fillStyle = 'rgba(120,92,64,.16)'
    ctx.fillRect(0, h - 22, w, 22)
  }))
}

export function shaftTexture() {
  return cachedTexture('shaftTexture', () => canvasTexture(128, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(255,238,205,.55)')
    g.addColorStop(0.55, 'rgba(255,230,190,.22)')
    g.addColorStop(1, 'rgba(255,225,180,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }))
}

/* ------------------------------------------------------------------ */
/*  Spine design system                                               */
/* ------------------------------------------------------------------ */
export const hueOf = (hex: string) => {
  const hsl = { h: 0, s: 0, l: 0 }
  try {
    new THREE.Color(hex).getHSL(hsl)
  } catch {
    return 0
  }
  return hsl.h
}

export const SERIF = 'Georgia, "Times New Roman", serif'
export const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif'

function foilRule(ctx: CanvasRenderingContext2D, w: number, y: number, thickness = 2) {
  const grad = ctx.createLinearGradient(0, y, w, y)
  grad.addColorStop(0, 'rgba(255,235,190,.28)')
  grad.addColorStop(0.45, 'rgba(255,242,208,.95)')
  grad.addColorStop(1, 'rgba(255,235,190,.3)')
  ctx.fillStyle = grad
  ctx.fillRect(10, y, w - 20, thickness)
}

export function verticalText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  centerY: number,
  maxSpan: number,
  weight: number,
  family: string,
  startSize: number,
  color: string,
  spacing = 0,
) {
  ctx.save()
  ctx.translate(x, centerY)
  ctx.rotate(-Math.PI / 2)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  let size = startSize
  ctx.font = `${weight} ${size}px ${family}`
  while (ctx.measureText(text).width + spacing * text.length > maxSpan && size > 9) {
    size -= 2
    ctx.font = `${weight} ${size}px ${family}`
  }
  ctx.fillStyle = color
  /* a hint of letterpress, so the title sits in the cloth instead of on top of it */
  ctx.shadowColor = 'rgba(0,0,0,.32)'
  ctx.shadowBlur = 1.4
  ctx.shadowOffsetY = 1
  if (spacing) {
    const chars = [...text]
    const total = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width + spacing, 0)
    let cursor = -total / 2
    ctx.textAlign = 'left'
    chars.forEach((ch) => {
      ctx.fillText(ch, cursor, 0)
      cursor += ctx.measureText(ch).width + spacing
    })
  } else {
    ctx.fillText(text, 0, 0)
  }
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  ctx.restore()
}

export const MANGA_PALETTES = [
  { paper: '#f6ecd8', ink: '#241b15', accent: '#cf3b2f' },
  { paper: '#f2e9d6', ink: '#1f2a33', accent: '#2f7fa8' },
  { paper: '#f8f1df', ink: '#2c2119', accent: '#e0912f' },
  { paper: '#efe6d2', ink: '#241a1a', accent: '#7b5aa6' },
  { paper: '#f4ead5', ink: '#22262a', accent: '#3f8a5c' },
  { paper: '#f7efdd', ink: '#31241c', accent: '#c0554a' },
]

function mangaSpineTexture(item: Item, seed: number, volume = 1) {
  const p = MANGA_PALETTES[seed % MANGA_PALETTES.length]
  return canvasTexture(128, 1024, (ctx, w, h) => {
    const base = ctx.createLinearGradient(0, 0, w, 0)
    base.addColorStop(0, shade(p.paper, -0.12))
    base.addColorStop(0.3, p.paper)
    base.addColorStop(0.72, shade(p.paper, 0.05))
    base.addColorStop(1, shade(p.paper, -0.16))
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)

    /* head band with publisher mark */
    ctx.fillStyle = p.accent
    ctx.fillRect(0, 0, w, 116)
    ctx.fillStyle = 'rgba(252,246,232,.94)'
    ctx.beginPath()
    ctx.arc(w / 2, 44, 21, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = p.accent
    ctx.font = `700 26px ${SANS}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(item.title.slice(0, 1).toUpperCase(), w / 2, 46)
    ctx.fillStyle = 'rgba(252,246,232,.82)'
    ctx.font = `600 12px ${SANS}`
    ctx.fillText('BUNKO', w / 2, 84)
    ctx.fillText('COMICS', w / 2, 100)

    /* volume number */
    ctx.fillStyle = p.accent
    ctx.font = `700 54px ${SANS}`
    ctx.textAlign = 'center'
    ctx.fillText(String(volume).padStart(2, '0'), w / 2, 168)

    /* hairline rules */
    ctx.strokeStyle = 'rgba(60,40,26,.22)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(14, 196)
    ctx.lineTo(w - 14, 196)
    ctx.stroke()

    /* title running up the spine */
    verticalText(ctx, item.title, w / 2 + 3, 520, h - 500, 700, SANS, 52, p.ink)

    /* author, smaller, near the foot */
    verticalText(ctx, item.creator, w / 2 + 2, h - 210, 250, 500, SERIF, 24, 'rgba(46,32,22,.72)')

    /* foot band */
    ctx.fillStyle = p.accent
    ctx.fillRect(0, h - 92, w, 92)
    ctx.fillStyle = 'rgba(252,246,232,.9)'
    ctx.font = `600 13px ${SANS}`
    ctx.fillText('PAPERBACK', w / 2, h - 62)
    ctx.fillRect(18, h - 40, w - 36, 1.5)

    /* worn edge shading */
    const edge = ctx.createLinearGradient(0, 0, w, 0)
    edge.addColorStop(0, 'rgba(60,38,22,.22)')
    edge.addColorStop(0.12, 'rgba(60,38,22,0)')
    edge.addColorStop(0.88, 'rgba(60,38,22,0)')
    edge.addColorStop(1, 'rgba(60,38,22,.26)')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, w, h)
  })
}

function classicSpineTexture(item: Item, _seed: number) {
  return canvasTexture(128, 1024, (ctx, w, h) => {
    const base = ctx.createLinearGradient(0, 0, w, 0)
    base.addColorStop(0, shade(item.spine, -0.18))
    base.addColorStop(0.26, item.spine)
    base.addColorStop(0.6, shade(item.spine, 0.08))
    base.addColorStop(1, shade(item.spine, -0.22))
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)

    foilRule(ctx, w, 74, 2.5)
    foilRule(ctx, w, 86, 1.2)
    foilRule(ctx, w, h - 88, 1.2)
    foilRule(ctx, w, h - 76, 2.5)

    /* publisher imprint: small diamond + initials */
    ctx.save()
    ctx.translate(w / 2, 136)
    ctx.rotate(Math.PI / 4)
    ctx.strokeStyle = 'rgba(250,232,190,.85)'
    ctx.lineWidth = 1.6
    ctx.strokeRect(-9, -9, 18, 18)
    ctx.restore()
    ctx.fillStyle = 'rgba(250,232,190,.9)'
    ctx.font = `600 13px ${SANS}`
    ctx.textAlign = 'center'
    ctx.fillText('EST. 1968', w / 2, 178)

    verticalText(ctx, item.title, w / 2 + 2, 512, h - 470, 500, SERIF, 50, '#f8ecd2', 2)
    verticalText(ctx, item.creator.toUpperCase(), w / 2 + 2, h - 200, 300, 500, SANS, 19, 'rgba(248,236,210,.75)', 1.4)

    if (item.rating >= 5) {
      ctx.fillStyle = 'rgba(244,206,142,.95)'
      ctx.font = `600 15px ${SANS}`
      ctx.fillText('★', w / 2, h - 128)
    }

    const sheen = ctx.createLinearGradient(0, 0, w, 0)
    sheen.addColorStop(0, 'rgba(30,18,10,.28)')
    sheen.addColorStop(0.16, 'rgba(30,18,10,0)')
    sheen.addColorStop(0.84, 'rgba(30,18,10,0)')
    sheen.addColorStop(1, 'rgba(30,18,10,.32)')
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, w, h)
  })
}

function modernSpineTexture(item: Item, seed: number) {
  const accent = seed % 2 ? '#f2e3c8' : '#1d1a17'
  return canvasTexture(128, 1024, (ctx, w, h) => {
    ctx.fillStyle = item.spine
    ctx.fillRect(0, 0, w, h)

    ctx.fillStyle = accent
    ctx.fillRect(0, 0, w, 16)
    ctx.fillRect(0, h - 16, w, 16)

    ctx.save()
    ctx.translate(w / 2, 120)
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(0, 0, 20, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = item.spine
    ctx.font = `800 22px ${SANS}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(item.title.slice(0, 1).toUpperCase(), 0, 1)
    ctx.restore()

    verticalText(ctx, item.title.toUpperCase(), w / 2 + 3, 520, h - 430, 800, SANS, 46, accent, 1.2)
    verticalText(ctx, item.creator, w / 2 + 2, h - 150, 220, 500, SANS, 20, accent)

    const sheen = ctx.createLinearGradient(0, 0, w, 0)
    sheen.addColorStop(0, 'rgba(0,0,0,.3)')
    sheen.addColorStop(0.2, 'rgba(0,0,0,0)')
    sheen.addColorStop(0.8, 'rgba(0,0,0,0)')
    sheen.addColorStop(1, 'rgba(0,0,0,.34)')
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, w, h)
  })
}

function cinemaSpineTexture(item: Item, _seed: number) {
  const platform = item.kind === 'Game' ? platformOf(item) : null
  const accent = platform ? platform.band : item.spine
  return canvasTexture(128, 1024, (ctx, w, h) => {
    const base = ctx.createLinearGradient(0, 0, w, 0)
    base.addColorStop(0, '#151312')
    base.addColorStop(0.4, '#221d19')
    base.addColorStop(1, '#12100f')
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)

    ctx.fillStyle = accent
    ctx.fillRect(0, 0, w, 54)
    ctx.fillStyle = 'rgba(12,10,9,.75)'
    ctx.font = `700 13px ${SANS}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(platform ? platform.label : item.kind === 'Music Album' ? 'VINYL' : 'CINEMA', w / 2, 28)

    verticalText(ctx, item.title, w / 2 + 2, 500, h - 400, 700, SANS, 44, '#f3e6cd')
    verticalText(ctx, item.creator.toUpperCase(), w / 2 + 2, h - 160, 240, 500, SANS, 18, 'rgba(243,230,205,.62)', 1.2)

    /* studio mark */
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    ctx.strokeRect(w / 2 - 17, h - 118, 34, 34)
    ctx.fillStyle = accent
    ctx.font = `700 16px ${SANS}`
    ctx.fillText('HD', w / 2, h - 100)

    const sheen = ctx.createLinearGradient(0, 0, w, 0)
    sheen.addColorStop(0, 'rgba(0,0,0,.34)')
    sheen.addColorStop(0.18, 'rgba(0,0,0,0)')
    sheen.addColorStop(0.82, 'rgba(0,0,0,0)')
    sheen.addColorStop(1, 'rgba(0,0,0,.38)')
    ctx.fillStyle = sheen
    ctx.fillRect(0, 0, w, h)
  })
}

export function spineTexture(item: Item) {
  const seed = hashOf(item.id + item.title)
  switch (item.kind) {
    case 'Manga':
    case 'Comic':
      return mangaSpineTexture(item, seed, 1 + (seed % 9))
    case 'Book':
      return seed % 3 === 0 ? modernSpineTexture(item, seed) : classicSpineTexture(item, seed)
    default:
      return cinemaSpineTexture(item, seed)
  }
}

export function seriesSpineTexture(
  palette: (typeof MANGA_PALETTES)[number],
  volume: number,
  label: string,
  solid: boolean,
) {
  return canvasTexture(96, 768, (ctx, w, h) => {
    const accent = new THREE.Color(palette.accent)
    const paper = new THREE.Color(palette.paper)
    const hsl = { h: 0, s: 0, l: 0 }
    accent.getHSL(hsl)
    const hueShift = (((volume * 37) % 5) - 2) * 0.012

    let bodyColor: THREE.Color
    let inkColor: string
    let bandColor: string
    if (solid) {
      bodyColor = new THREE.Color(palette.accent).offsetHSL(hueShift, -0.2, (volume % 3) * 0.03 - 0.16)
      inkColor = '#f8eed6'
      bandColor = `#${bodyColor.clone().offsetHSL(0, 0, -0.12).getHexString()}`
    } else {
      const paperHsl = { h: 0, s: 0, l: 0 }
      paper.getHSL(paperHsl)
      bodyColor = new THREE.Color().setHSL(paperHsl.h + hueShift, Math.min(paperHsl.s + 0.05, 0.4), 0.82)
      inkColor = palette.ink
      bandColor = `#${accent.getHexString()}`
    }

    const body = ctx.createLinearGradient(0, 0, w, 0)
    body.addColorStop(0, `#${bodyColor.clone().offsetHSL(0, 0, -0.12).getHexString()}`)
    body.addColorStop(0.34, `#${bodyColor.getHexString()}`)
    body.addColorStop(0.76, `#${bodyColor.clone().offsetHSL(0, 0, 0.06).getHexString()}`)
    body.addColorStop(1, `#${bodyColor.clone().offsetHSL(0, 0, -0.14).getHexString()}`)
    ctx.fillStyle = body
    ctx.fillRect(0, 0, w, h)

    /* head band with volume number */
    ctx.fillStyle = bandColor
    ctx.fillRect(0, 0, w, 104)
    ctx.fillStyle = solid ? '#f8eed6' : 'rgba(252,247,235,.95)'
    ctx.font = `700 52px ${SANS}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(volume).padStart(2, '0'), w / 2, 46)
    ctx.font = `600 13px ${SANS}`
    ctx.fillStyle = solid ? 'rgba(248,238,214,.75)' : 'rgba(252,247,235,.8)'
    ctx.fillText('VOL', w / 2, 84)

    /* title */
    verticalText(ctx, label, w / 2 + 2, 400, h - 430, 700, SANS, 36, inkColor)
    verticalText(
      ctx,
      'COLLECTED EDITION',
      w / 2 + 2,
      h - 150,
      200,
      500,
      SERIF,
      14,
      solid ? 'rgba(248,238,214,.62)' : 'rgba(40,28,20,.6)',
    )

    /* foot band */
    if (volume % 3 === 1) {
      ctx.fillStyle = 'rgba(226,178,86,.92)'
      ctx.font = `600 26px ${SANS}`
      ctx.fillText('★', w / 2, 148)
    }

    ctx.fillStyle = bandColor
    ctx.fillRect(0, h - 58, w, 58)
    ctx.fillStyle = solid ? 'rgba(248,238,214,.8)' : 'rgba(252,247,235,.85)'
    ctx.font = `600 12px ${SANS}`
    ctx.fillText('BUNKO', w / 2, h - 30)

    const edge = ctx.createLinearGradient(0, 0, w, 0)
    edge.addColorStop(0, 'rgba(40,26,16,.28)')
    edge.addColorStop(0.16, 'rgba(40,26,16,0)')
    edge.addColorStop(0.84, 'rgba(40,26,16,0)')
    edge.addColorStop(1, 'rgba(40,26,16,.32)')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, w, h)
  })
}

export function coverArtTexture(item: Item) {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, w, h)
    gradient.addColorStop(0, shade(item.color || item.spine, 0.12))
    gradient.addColorStop(0.6, item.color || item.spine)
    gradient.addColorStop(1, shade(item.color || item.spine, -0.22))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)

    ctx.globalAlpha = 0.2
    ctx.strokeStyle = '#fff3d8'
    ctx.lineWidth = 16
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.arc(w * 0.5, h * 0.44, 48 + i * 48, Math.PI * 0.05, Math.PI * 1.15)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(255,246,226,.8)'
    ctx.font = '600 20px Helvetica, Arial, sans-serif'
    ctx.fillText(item.kind.toUpperCase(), w / 2, 54)

    const words = item.title.split(' ')
    const lines: string[] = []
    let line = ''
    ctx.font = '600 44px Georgia, serif'
    words.forEach((word) => {
      const test = line ? `${line} ${word}` : word
      if (ctx.measureText(test).width > w - 90 && line) {
        lines.push(line)
        line = word
      } else line = test
    })
    if (line) lines.push(line)
    ctx.fillStyle = '#fdf3df'
    lines.slice(0, 3).forEach((text, index) => ctx.fillText(text, w / 2, h - 120 - (lines.length - 1 - index) * 50))

    ctx.font = '400 22px Georgia, serif'
    ctx.fillStyle = 'rgba(255,246,226,.72)'
    ctx.fillText(item.creator, w / 2, h - 52)

    ctx.globalAlpha = 0.35
    ctx.strokeStyle = '#2a1a10'
    ctx.lineWidth = 14
    ctx.strokeRect(7, 7, w - 14, h - 14)
    ctx.globalAlpha = 1
  })
}

export function artTexture() {
  return cachedTexture('artTexture', () => canvasTexture(512, 640, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#e7c9a4')
    sky.addColorStop(0.55, '#d8a97f')
    sky.addColorStop(1, '#b47c5c')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(246,225,190,.85)'
    ctx.beginPath()
    ctx.arc(w * 0.62, h * 0.3, 62, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#8d9a7c'
    ctx.beginPath()
    ctx.moveTo(0, h * 0.7)
    ctx.bezierCurveTo(w * 0.25, h * 0.58, w * 0.45, h * 0.78, w, h * 0.64)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#6f7d61'
    ctx.beginPath()
    ctx.moveTo(0, h * 0.82)
    ctx.bezierCurveTo(w * 0.3, h * 0.72, w * 0.6, h * 0.9, w, h * 0.78)
    ctx.lineTo(w, h)
    ctx.lineTo(0, h)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(70,45,28,.18)'
    ctx.fillRect(0, 0, w, 14)
  }))
}

const POSTER_SETS = [
  { paper: '#efe3cc', ink: '#3c2b1e', a: '#c2643f', b: '#6d8a74', title: 'SLOW\nDAYS' },
  { paper: '#e4e7dd', ink: '#243038', a: '#7c93a8', b: '#c9a05a', title: 'NORTH\nLIGHT' },
  { paper: '#f3e6d3', ink: '#402d20', a: '#a8563c', b: '#2f4a52', title: 'QUIET\nROOM' },
  { paper: '#ece4d6', ink: '#2d2a25', a: '#d29a4e', b: '#5c6b55', title: 'FILM\nCLUB' },
]

export function posterTexture(seed: number) {
  const set = POSTER_SETS[seed % POSTER_SETS.length]
  return cachedTexture('posterTexture:'+String(seed), () => canvasTexture(360, 480, (ctx, w, h) => {
    ctx.fillStyle = set.paper
    ctx.fillRect(0, 0, w, h)

    if (seed % 3 === 0) {
      ctx.fillStyle = set.a
      ctx.beginPath()
      ctx.arc(w * 0.5, h * 0.36, w * 0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = set.b
      ctx.fillRect(0, h * 0.62, w, h * 0.14)
    } else if (seed % 3 === 1) {
      ctx.fillStyle = set.b
      for (let i = 0; i < 5; i++) ctx.fillRect(0, h * 0.2 + i * 46, w, 18 - i * 2)
      ctx.strokeStyle = set.a
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.arc(w * 0.5, h * 0.4, w * 0.26, Math.PI * 0.1, Math.PI * 0.9)
      ctx.stroke()
    } else {
      ctx.fillStyle = set.a
      ctx.beginPath()
      ctx.moveTo(0, h * 0.55)
      ctx.bezierCurveTo(w * 0.3, h * 0.3, w * 0.7, h * 0.7, w, h * 0.42)
      ctx.lineTo(w, h * 0.78)
      ctx.lineTo(0, h * 0.78)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = set.b
      ctx.beginPath()
      ctx.arc(w * 0.72, h * 0.24, w * 0.1, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.fillStyle = set.ink
    ctx.textAlign = 'left'
    set.title.split('\n').forEach((line, index) => {
      ctx.font = `700 ${line.length > 6 ? 46 : 54}px ${SANS}`
      ctx.fillText(line, 26, h - 74 + index * 52)
    })
    ctx.font = `500 13px ${SANS}`
    ctx.fillStyle = 'rgba(40,30,22,.55)'
    ctx.fillText('MEMENTO ARCHIVE', 26, h - 26)
    ctx.strokeStyle = 'rgba(40,30,22,.3)'
    ctx.lineWidth = 3
    ctx.strokeRect(8, 8, w - 16, h - 16)
  }))
}

const STICKER_SETS = [
  { bg: '#e9b23c', ink: '#3a2a16' },
  { bg: '#d9694a', ink: '#fdf3e2' },
  { bg: '#6d8a74', ink: '#f4f1e4' },
  { bg: '#5c7d9a', ink: '#f6f1e2' },
  { bg: '#f0e2c8', ink: '#3a2a16' },
]

export function stickerTexture(seed: number) {
  const set = STICKER_SETS[seed % STICKER_SETS.length]
  return cachedTexture('stickerTexture:'+String(seed), () => canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = set.bg
    ctx.beginPath()
    if (seed % 3 === 0) {
      ctx.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2)
    } else if (seed % 3 === 1) {
      const r = w * 0.5
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 - Math.PI / 2
        const radius = i % 2 === 0 ? r : r * 0.72
        ctx.lineTo(w / 2 + Math.cos(angle) * radius, h / 2 + Math.sin(angle) * radius)
      }
      ctx.closePath()
    } else {
      ctx.roundRect(w * 0.08, h * 0.14, w * 0.84, h * 0.72, 26)
    }
    ctx.fill()
    ctx.fillStyle = set.ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `700 ${seed % 3 === 0 ? 62 : 44}px ${SANS}`
    const words = ['READ', 'PLAY', 'LISTEN', 'WATCH', 'KEEP', 'LOOP']
    ctx.fillText(words[seed % words.length], w / 2, h / 2 + 2)
  }))
}

/* ------------------------------------------------------------------ */
/*  Bookcase geometry                                                 */
/* ------------------------------------------------------------------ */
