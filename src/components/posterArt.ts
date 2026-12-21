import { useEffect, useState } from 'react'
import type { Project } from '../config/projects'

/**
 * Poster artwork drawn ONCE onto a canvas and cached as an image URL.
 * The 3D scenes move dozens of posters every frame; as HTML (text, outlined type, gradient grids) Chrome had to repaint
 * them whenever their on-screen size changed, which dropped frames. A bitmap is just re-sampled by the GPU.
 * Monochrome on purpose: the palette keeps colour for buttons only.
 */
export const TONES = [
  { bg: '#0f0f10', fg: '#f4f4f4', mid: '#3a3a3d' },
  { bg: '#ececea', fg: '#111111', mid: '#b9b9b6' },
  { bg: '#6d6d70', fg: '#ffffff', mid: '#8e8e92' },
  { bg: '#fafaf8', fg: '#0f0f10', mid: '#d6d6d3' },
  { bg: '#1c1c1e', fg: '#e9e9e9', mid: '#4a4a4d' },
  { bg: '#cfcfcc', fg: '#141414', mid: '#a3a3a0' },
]

const PW = 420, PH = 560, U = PW / 10           // canvas size; U = 1em of the original HTML poster
const cache = new Map<string, string>()
let fontsReady: Promise<unknown> | null = null
const whenFonts = () => (fontsReady ??= (document.fonts?.ready ?? Promise.resolve()).then(() =>
  Promise.all([
    document.fonts.load(`900 ${U * 4}px "Inter Full"`), document.fonts.load(`800 ${U}px "Inter Full"`),
    document.fonts.load(`400 ${U}px "Inter Full"`), document.fonts.load(`${U}px "Press Start 2P"`),
  ]).catch(() => {})))

const INTER = '"Inter Full", Inter, system-ui, sans-serif'

function draw(p: Project, n: number, v: number, shot?: HTMLImageElement | null): string {
  const t = TONES[v % TONES.length]
  const idx = String(n + 1).padStart(2, '0')
  const c = document.createElement('canvas'); c.width = PW; c.height = PH
  const g = c.getContext('2d')!
  const spacing = (em: number) => { (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${em}px` }
  g.fillStyle = t.bg; g.fillRect(0, 0, PW, PH)
  g.fillStyle = t.fg; g.strokeStyle = t.fg; g.textBaseline = 'top'
  const x8 = PW * 0.08
  if (shot) {   // real project: its screenshot is the artwork, framed like the other posters
    const x = x8, y = PH * 0.06, w = PW - 2 * x8, h = PH * 0.57
    const s = Math.max(w / shot.naturalWidth, h / shot.naturalHeight)
    const sw = w / s, sh = h / s, sx = (shot.naturalWidth - sw) / 2, sy = 0
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, U * 0.35); g.clip()
    g.drawImage(shot, sx, sy, sw, sh, x, y, w, h)
    g.restore()
    g.lineWidth = 1; g.strokeStyle = t.mid; g.beginPath(); g.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, U * 0.35); g.stroke()
  } else switch (v % 6) {
    case 0: {   // big outlined index + rule
      g.font = `900 ${U * 4.4}px ${INTER}`; g.lineWidth = U * 0.04 * 4.4 * 0.5; spacing(0)
      g.strokeText(idx, x8, PH * 0.06)
      g.fillRect(x8, PH * 0.52, PW - 2 * x8, U * 0.08)
      break
    }
    case 1: {   // solid ellipse
      g.beginPath(); g.ellipse(PW / 2, PH * 0.34, PW * 0.39, PH * 0.31, 0, 0, Math.PI * 2); g.fill()
      break
    }
    case 2: {   // grid + block
      const x0 = x8, y0 = PH * 0.08, w = PW - 2 * x8, h = PH * (1 - 0.08 - 0.34), step = U * 1.4
      g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip()
      g.fillStyle = t.mid
      for (let x = x0; x < x0 + w; x += step) g.fillRect(Math.round(x), y0, 1, h)
      for (let y = y0; y < y0 + h; y += step) g.fillRect(x0, Math.round(y), w, 1)
      g.fillStyle = t.fg; g.fillRect(x0 + w * 0.1, y0 + h * (1 - 0.12 - 0.44), w * 0.44, h * 0.44)
      g.restore()
      break
    }
    case 3: {   // barcode bars
      const ws = [5, 2, 8, 3, 6, 2, 9, 4, 3], w = PW - 2 * x8, gap = w * 0.03
      const unit = (w - gap * (ws.length - 1)) / ws.reduce((a, b) => a + b, 0)
      let x = x8
      ws.forEach((k, i) => { if (i % 2 === 0) g.fillRect(x, PH * 0.1, k * unit, PH * 0.46); x += k * unit + gap })
      break
    }
    case 4: {   // bowl (lower half of an ellipse)
      const x0 = x8, y0 = PH * 0.08, w = PW - 2 * x8, h = PH * 0.48
      g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip()
      g.beginPath(); g.ellipse(x0 + w / 2, y0, w / 2, h, 0, 0, Math.PI * 2); g.fill()
      g.restore()
      break
    }
    default: {  // giant initial
      g.font = `900 ${U * 8.5}px ${INTER}`; spacing(-U * 0.4)
      g.fillText(p.category.charAt(0), PW * 0.06, -PH * 0.04 + U * 0.6)
    }
  }
  // footer: category line, project name, stack + KLAY
  g.textBaseline = 'alphabetic'
  const by = PH * 0.93
  g.globalAlpha = 0.6
  g.font = `${U * 0.42}px "Press Start 2P", monospace`; spacing(0)
  const klayW = g.measureText('KLAY').width
  g.textAlign = 'right'; g.fillText('KLAY', PW - x8, by); g.textAlign = 'left'
  // stack line: never runs into the KLAY mark (ellipsis when it would)
  g.font = `400 ${U * 0.5}px ${INTER}`; spacing(U * 0.5 * 0.2)
  const room = PW - 2 * x8 - klayW - U * 0.7
  let stack = p.stack.slice(0, 2).join(' · ').toUpperCase()
  if (g.measureText(stack).width > room) { while (stack.length > 1 && g.measureText(stack + '…').width > room) stack = stack.slice(0, -1).trimEnd(); stack += '…' }
  g.fillText(stack, x8, by)
  g.globalAlpha = 1; g.font = `800 ${U * 1.25}px ${INTER}`; spacing(-U * 0.03)
  fitText(g, p.name, x8, by - U * 0.85, PW - 2 * x8)
  g.globalAlpha = 0.7; g.font = `400 ${U * 0.62}px ${INTER}`; spacing(U * 0.62 * 0.18)
  g.fillText(`${idx} — ${p.category}`.toUpperCase(), x8, by - U * 2.25, PW - 2 * x8)
  g.globalAlpha = 1
  return c.toDataURL('image/png')
}

/** Shrinks the font until the line fits (long project names). */
function fitText(g: CanvasRenderingContext2D, s: string, x: number, y: number, max: number) {
  let size = parseFloat(g.font.match(/(\d+(\.\d+)?)px/)![1])
  while (g.measureText(s).width > max && size > 8) { size -= 1; g.font = g.font.replace(/\d+(\.\d+)?px/, `${size}px`) }
  g.fillText(s, x, y)
}

export function posterKey(p: Project, n: number, v: number) { return `${p.name}|${p.category}|${p.stack.join(',')}|${p.image ?? ''}|${n}|${p.image ? 0 : v % 6}|${v % TONES.length}` }

const shots = new Map<string, Promise<HTMLImageElement | null>>()
/** Loads (once) a same-origin project screenshot for drawing; null if it fails, so the generic artwork is used. */
const loadShot = (src: string) => {
  let pr = shots.get(src)
  if (!pr) { pr = new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src }); shots.set(src, pr) }
  return pr
}

/** Image URL for a poster (null until fonts are ready on first use; cached afterwards). */
export function usePosterSrc(p: Project, n: number, v: number): string | null {
  const key = posterKey(p, n, v)
  const [src, setSrc] = useState<string | null>(() => cache.get(key) ?? null)
  useEffect(() => {
    const hit = cache.get(key)
    if (hit) { setSrc(hit); return }
    let dead = false
    Promise.all([whenFonts(), p.image ? loadShot(p.image) : null]).then(([, shot]) => {
      if (dead) return
      let url = cache.get(key)
      if (!url) { url = draw(p, n, v, shot); cache.set(key, url) }
      setSrc(url)
    })
    return () => { dead = true }
  }, [key, p, n, v])
  return src
}
