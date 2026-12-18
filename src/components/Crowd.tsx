import { useEffect, useRef } from 'react'

/**
 * Hero crowd: one dense, jumbled throng of cartoon people (glasses, moustaches, eye patches, headscarves, hats…) in grey-toned
 * line art. Everyone wanders left or right at their own pace, so people pass each other in opposite directions; nearer people
 * are bigger and brighter, far ones fade into the background. They bob as they walk, blink, and lean toward the pointer.
 *
 * Performance: each person is drawn ONCE into a small off-screen sprite (re-drawn only on resize or theme change); every frame
 * is then just one drawImage per person on a single canvas. The loop only runs while the crowd is on screen and the tab is
 * visible. Reduced motion → one still frame.
 */

const rng = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

const W = 1400, H = 340          // design space; the canvas covers it like SVG "xMidYMax slice"
const N = 168                    // people
const LOOP = W + 240             // a walker crosses this width, then re-enters from the other side off-screen
const BX = -8, BY = 0, BW = 116, BH = 160   // a person's local bounding box (units)

type P = { x0: number; y: number; s: number; dir: number; speed: number; depth: number; hair: number; acc: number; mouth: number; nose: number; skin: number; bobT: number; bobA: number; ph: number; k: number; tilt: number; tiltT: number; blinkT: number; mir: boolean }

function makePeople(): P[] {
  const r = rng(23)
  return Array.from({ length: N }, () => {
    const depth = r()
    const speed = r() < 0.18 ? 2 + r() * 5 : 8 + r() * 30      // a few nearly stand still, the rest stroll at different paces
    const s = 0.56 + depth * 0.46 + (r() - 0.5) * 0.1
    return {
      x0: r() * LOOP, y: -14 + depth * 214 + (r() - 0.5) * 22, s, dir: r() < 0.5 ? 1 : -1, speed, depth,
      hair: Math.floor(r() * 11), acc: Math.floor(r() * 9), mouth: Math.floor(r() * 4), nose: Math.floor(r() * 3), skin: r(),
      bobT: 0.3 + (1 - Math.min(1, speed / 38)) * 0.35 + r() * 0.1, bobA: (1.6 + r() * 2.6) * s, ph: r() * 10, k: 3 + r() * 4,
      tilt: (r() - 0.5) * 4, tiltT: 3.5 + r() * 3.5, blinkT: 3.5 + r() * 4, mir: r() < 0.5,
    }
  }).sort((a, b) => a.y - b.y)                                   // paint back to front
}

// ── drawing a person (local units; head centre 50,52) ──
type Fill = 'face' | 'line' | 'hair' | 'shade' | null
type Op = { k: 'p'; d: string } | { k: 'c'; x: number; y: number; r: number } | { k: 'e'; x: number; y: number; rx: number; ry: number } | { k: 'r'; x: number; y: number; w: number; h: number; r: number }
type Draw = [Op, Fill, number /* stroke width, 0 = none */]
const pth = (d: string): Op => ({ k: 'p', d }), cir = (x: number, y: number, r: number): Op => ({ k: 'c', x, y, r }), ell = (x: number, y: number, rx: number, ry: number): Op => ({ k: 'e', x, y, rx, ry }), rct = (x: number, y: number, w: number, h: number, r: number): Op => ({ k: 'r', x, y, w, h, r })
const SHORT = 'M23 50 C20 22 36 18 50 18 C64 18 80 22 77 50 C72 38 62 33 50 33 C38 33 28 38 23 50Z'
const HAIR: Op[][] = [
  [pth(SHORT)],
  [cir(30, 30, 11), cir(42, 22, 11), cir(56, 22, 11), cir(69, 30, 11), cir(23, 43, 9), cir(77, 43, 9)],
  [pth(SHORT), cir(50, 12, 9)],
  [pth('M23 48 C19 20 38 14 50 14 C62 14 81 20 77 48 C72 34 62 30 50 30 C38 30 28 34 23 48Z'), pth('M24 46 C20 70 18 100 12 124 L32 124 C30 100 30 76 33 56'), pth('M76 46 C80 70 82 100 88 124 L68 124 C70 100 70 76 67 56')],
  [pth('M22 46 C19 16 36 11 50 11 C64 11 81 16 78 46Z'), rct(19, 43, 62, 11, 5.5), cir(50, 8, 5.5)],
  [],
  [pth('M24 50 L20 28 L32 34 L35 16 L45 28 L52 12 L59 28 L68 16 L70 34 L80 28 L76 50 C72 38 62 33 50 33 C38 33 28 38 24 50Z')],
  [pth('M30 34 C29 12 71 12 70 34Z'), ell(50, 34, 34, 6)],
  [pth('M22 52 C16 14 40 6 50 6 C60 6 84 14 78 52 C80 70 76 84 70 92 L30 92 C24 84 20 70 22 52Z')],
  [pth('M23 50 C20 24 36 20 50 20 C64 20 80 24 77 50 C72 40 62 36 50 36 C38 36 28 40 23 50Z'), pth('M20 38 C40 14 66 14 82 40 L82 30 C70 8 32 8 20 30Z')],
  [pth('M22 52 C16 28 28 14 50 14 C72 14 84 28 78 52 C76 40 70 30 50 30 C32 30 24 40 22 52Z')],
]

function personOps(p: P): Draw[] {
  const scarf = p.hair === 8, o: Draw[] = []
  o.push([pth('M-2 158 C-2 114 24 98 50 98 C76 98 102 114 102 158Z'), 'face', 2.4])
  o.push([pth(p.acc % 3 === 0 ? 'M38 100 L50 118 L62 100' : p.acc % 3 === 1 ? 'M30 106 C40 122 60 122 70 106' : 'M44 100 L50 108 L56 100Z'), null, 2.4])
  o.push([rct(42, 74, 16, 28, 6), 'face', 2.4])
  if (scarf) HAIR[8].forEach((h) => o.push([h, 'hair', 2.4]))
  else { o.push([cir(22, 54, 5.5), 'face', 2.4]); o.push([cir(78, 54, 5.5), 'face', 2.4]) }
  o.push([ell(50, 52, scarf ? 22 : 27, scarf ? 26 : 30), 'face', 2.4])
  o.push([pth('M66 26 C86 36 84 72 60 80 C74 68 76 44 66 26Z'), 'shade', 0])
  if (p.acc === 5) o.push([pth('M24 56 C24 86 76 86 76 56 C72 74 28 74 24 56Z'), 'line', 2.4])
  if (!scarf) HAIR[p.hair].forEach((h) => o.push([h, 'hair', 2.4]))
  o.push([cir(40, 53, 3), 'line', 0]); o.push([cir(60, 53, 3), 'line', 0])
  o.push([pth('M33 44 Q40 40 47 44 M53 44 Q60 40 67 44'), null, 3])
  o.push([pth(p.nose === 0 ? 'M50 54 C47 62 47 64 52 64' : p.nose === 1 ? 'M50 54 L46 65 H54' : 'M47 64 Q50 67 53 64'), null, 2])
  o.push([pth(p.mouth === 0 ? 'M40 72 Q50 80 60 72' : p.mouth === 1 ? 'M42 73 H58' : p.mouth === 2 ? 'M41 71 Q50 85 59 71Z' : 'M42 75 Q50 70 58 75'), p.mouth === 2 ? 'line' : null, 2])
  if (p.acc === 1) { o.push([cir(40, 53, 8.5), null, 2.2]); o.push([cir(60, 53, 8.5), null, 2.2]); o.push([pth('M48.5 52 H51.5'), null, 2.2]) }
  if (p.acc === 2) { o.push([rct(30, 47, 17, 10, 4), 'line', 0]); o.push([rct(53, 47, 17, 10, 4), 'line', 0]) }
  if (p.acc === 3) o.push([pth('M38 66 C42 62 48 64 50 66 C52 64 58 62 62 66 C58 70 52 69 50 68 C48 69 42 70 38 66Z'), 'line', 2.4])
  if (p.acc === 4) { o.push([ell(60, 53, 9, 7.5), 'line', 2.4]); o.push([pth('M30 38 L72 50'), null, 2]) }
  return o
}

// ── colours ──
const hex = (s: string): [number, number, number] => { const h = s.trim().replace('#', ''); const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h; return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) as [number, number, number] }
const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((x, i) => Math.round(b[i] + (x - b[i]) * t)).join(',')})`
const mixA = (a: number[], b: number[], t: number) => a.map((x, i) => b[i] + (x - b[i]) * t)

function sprite(p: P, px: number, col: { bg: number[]; face: number[]; line: number[] }): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.ceil(BW * px); c.height = Math.ceil(BH * px)
  const g = c.getContext('2d')!
  const tone = (24 + p.depth * 72) / 100 * (0.9 + p.skin * 0.1)
  const face = mixA(col.face, col.bg, tone)
  const line = mixA(col.line, face, Math.max(0.55, (24 + p.depth * 72) / 100))
  const hairT = p.hair === 8 || p.hair === 4 || p.hair === 7 || p.hair === 9 ? 0.7 : 0.6
  const fills: Record<string, string> = { face: mix(face, face, 1), line: mix(line, line, 1), hair: mix(line, face, hairT), shade: 'rgba(0,0,0,0.1)' }
  g.scale(px, px)
  if (p.mir) { g.translate(100 - BX, -BY); g.scale(-1, 1) }   // mirror about the person's centre line (x = 50)
  else g.translate(-BX, -BY)
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = fills.line
  for (const [op, fill, lw] of personOps(p)) {
    let path: Path2D
    if (op.k === 'p') path = new Path2D(op.d)
    else { path = new Path2D(); if (op.k === 'c') path.arc(op.x, op.y, op.r, 0, Math.PI * 2); else if (op.k === 'e') path.ellipse(op.x, op.y, op.rx, op.ry, 0, 0, Math.PI * 2); else path.roundRect(op.x, op.y, op.w, op.h, op.r) }
    if (fill) { g.fillStyle = fills[fill]; g.fill(path) }
    if (lw) { g.lineWidth = lw; g.stroke(path) }
  }
  ;(c as HTMLCanvasElement & { blink?: [string, string] }).blink = [fills.face, fills.line]
  return c
}

export default function Crowd({ className = '' }: { className?: string }) {
  const root = useRef<HTMLDivElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = root.current, canvas = cv.current
    if (!el || !canvas) return
    const ctx = canvas.getContext('2d')!
    const people = makePeople()
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    let sprites: HTMLCanvasElement[] = []
    let cw = 0, ch = 0, dpr = 1, k = 1, ox = 0, oy = 0
    let raf = 0, visible = false, lx = 0, tx = 0, t0 = performance.now()

    const colours = () => {
      const cs = getComputedStyle(el)
      return { bg: hex(cs.getPropertyValue('--c-bg') || '#0b0b0c'), face: hex(cs.getPropertyValue('--cr-face') || '#dcdcdc'), line: hex(cs.getPropertyValue('--cr-line') || '#161616') }
    }
    const build = () => {
      const r = el.getBoundingClientRect()
      cw = r.width; ch = r.height
      if (!cw || !ch) return
      dpr = Math.min(devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr)
      k = Math.max(cw / W, ch / H); ox = (cw - W * k) / 2; oy = ch - H * k
      const col = colours()
      sprites = people.map((p) => sprite(p, p.s * k * dpr, col))
    }

    const frame = (now: number) => {
      const t = reduce ? 4 : (now - t0) / 1000
      lx += (tx - lx) * 0.08
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      for (let i = 0; i < people.length; i++) {
        const p = people[i], spr = sprites[i]
        if (!spr) continue
        let x = (p.x0 + p.dir * p.speed * t) % LOOP; if (x < 0) x += LOOP
        x = x - 120 - 50 * p.s
        const bob = reduce ? 0 : -Math.abs(Math.sin((t / p.bobT) * Math.PI * 0.5 + p.ph)) * p.bobA
        const ang = ((reduce ? 0 : p.tilt * Math.sin(t / p.tiltT * Math.PI + p.ph) * 0.6) + lx * p.k) * (Math.PI / 180)
        const sx = (ox + x * k) * dpr, sy = (oy + (p.y + bob) * k) * dpr, sc = p.s * k * dpr
        if (sx + BW * sc < 0 || sx + BX * sc > canvas.width) continue        // off-screen
        // rotate about the neck, so people lean/look rather than spin
        const px = sx + 50 * sc, py = sy + 100 * sc
        const cos = Math.cos(ang), sin = Math.sin(ang)
        ctx.setTransform(cos, sin, -sin, cos, px - (cos * px - sin * py), py - (sin * px + cos * py))
        ctx.drawImage(spr, sx + BX * sc, sy + BY * sc)
        // blink: briefly paint the eyes shut
        if (!reduce && p.acc !== 2 && (t + p.ph) % p.blinkT < 0.13) {
          const [fc, lc] = (spr as HTMLCanvasElement & { blink?: [string, string] }).blink!
          ctx.fillStyle = fc; ctx.strokeStyle = lc; ctx.lineWidth = 2 * sc
          for (const ex of p.acc === 4 ? [p.mir ? 60 : 40] : [40, 60]) {
            const exx = p.mir ? 100 - ex : ex
            ctx.beginPath(); ctx.ellipse(sx + exx * sc, sy + 53 * sc, 4.4 * sc, 3.8 * sc, 0, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath(); ctx.moveTo(sx + (exx - 3.6) * sc, sy + 53.5 * sc); ctx.lineTo(sx + (exx + 3.6) * sc, sy + 53.5 * sc); ctx.stroke()
          }
        }
      }
      raf = visible && !reduce && !document.hidden ? requestAnimationFrame(frame) : 0
    }
    const start = () => { if (!raf) raf = requestAnimationFrame(frame) }

    build(); frame(performance.now())

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start() }, { rootMargin: '100px' })
    io.observe(el)
    let rt = 0
    const ro = new ResizeObserver(() => { clearTimeout(rt); rt = window.setTimeout(() => { build(); frame(performance.now()) }, 120) })
    ro.observe(el)
    // the theme flips colours: redraw the sprites synchronously so the theme transition snapshot already has them
    const mo = new MutationObserver(() => { build(); frame(performance.now()) })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const vis = () => { if (!document.hidden && visible) start() }
    document.addEventListener('visibilitychange', vis)
    const host = el.closest('section') ?? el
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2))) }
    if (!reduce) host.addEventListener('pointermove', move as EventListener, { passive: true })
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); mo.disconnect(); clearTimeout(rt); document.removeEventListener('visibilitychange', vis); host.removeEventListener('pointermove', move as EventListener) }
  }, [])

  return (
    <div ref={root} className={`crowd ${className}`} aria-hidden>
      <canvas ref={cv} className="block h-full w-full" />
    </div>
  )
}
