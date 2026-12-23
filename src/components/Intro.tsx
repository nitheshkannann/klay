import { useEffect, useRef, useState } from 'react'

const KEY = 'intro-seen'

/** Should the intro play? Once per session, never with reduced motion or when deep-linking to a section. */
export const shouldPlayIntro = () => {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    if (location.hash && location.hash !== '#top') return false
    return !sessionStorage.getItem(KEY)
  } catch { return false }
}

// dev only: ?introAt=2.4 freezes the reveal at 2.4 s, to check a pose
const FREEZE = import.meta.env.DEV ? new URLSearchParams(location.search).get('introAt') : null

type Logo = typeof import('../assets/catLogo')

/* ── the beats, in seconds ── */
const PIXELS = 0.4        // KLAY builds up out of pixels beside the cat
const SWALLOW = 1.75      // KLAY slides behind the cat, letter by letter
const CENTRE = 2.16       // the cat takes the centre of the screen
const WIND = 2.72         // it rears back for the yawn
const DIVE = 3.15         // the camera goes into its mouth
const OPEN = 0.3          // share of the dive after which the site starts to open inside the mouth
const END = 4.6

const RED = '#ec0b25', FUR = '#f7f3e3', INK = '#0b0b0c', LIME = '#c6f432', DEEP = '#8f0616'

/** KLAY in the brand's pixel type, one row per string (so it needs no font to have loaded). */
const WORD: { x: number; w: number; rows: string[] }[] = [
  { x: 0, w: 7, rows: ['##...##', '##..##.', '##.##..', '####...', '#####..', '##.###.', '##..###'] },
  { x: 9, w: 6, rows: ['##....', '##....', '##....', '##....', '##....', '##....', '######'] },
  { x: 16, w: 7, rows: ['..###..', '.##.##.', '##...##', '##...##', '#######', '##...##', '##...##'] },
  { x: 25, w: 6, rows: ['##..##', '##..##', '##..##', '.####.', '..##..', '..##..', '..##..'] },
]
const CELL = 78, GAP = 296, WORD_W = 31 * CELL             // in logo units (the cat tile is SIZE = 1560 units wide)

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const spring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-7.5 * t) * Math.cos(12 * t))
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }

/** Builds the frame painter: `draw(t)` paints the reveal at time t (seconds). Everything is vector, so it is sharp at any zoom. */
function makePainter(ctx: CanvasRenderingContext2D, W: number, H: number, dpr: number, L: Logo, bg: string, fg: string) {
  const S = L.SIZE, [MX, MY] = L.THROAT
  const ink = new Path2D(L.INK_D), fur = new Path2D(L.FUR_D), mouth = new Path2D(L.MOUTH_D), tongue = new Path2D(L.TONGUE_D), teeth = new Path2D(L.TEETH_D)
  const tile = new Path2D(); tile.roundRect(0, 0, S, S, S * 0.15)
  const LINE = S * 0.03, frame = new Path2D(); frame.roundRect(LINE / 2, LINE / 2, S - LINE, S - LINE, S * 0.135)

  // px per logo unit: the lockup, the cat alone in the centre, and deep enough that the open mouth clears the whole screen
  const lockW = S + GAP + WORD_W
  const uLock = Math.min((0.8 * W) / lockW, (0.42 * H) / S, 0.21)
  const uCat = Math.min((0.56 * W) / S, (0.46 * H) / S)
  const HOLE = 0.93                                          // the hole stops just inside the lips, so they keep their ink line
  const uEnd = (Math.hypot(W, H) / 2 / (L.CLEAR * HOLE)) * 1.12

  /** Mouth-shaped ring at k (0 = a point in the throat, 1 = the whole mouth). */
  const ring = (k: number, fill: string | null) => {
    if (k <= 0) return
    ctx.save(); ctx.translate(MX, MY); ctx.scale(k, k); ctx.translate(-MX, -MY)
    if (fill) { ctx.fillStyle = fill; ctx.fill(mouth) } else { ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000'; ctx.fill(mouth) }
    ctx.restore()
  }

  return (t: number) => {
    const p = clamp((t - DIVE) / (END - DIVE))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)

    // ── where the cat is ──
    const c = smooth(CENTRE, CENTRE + 0.58, t)
    const u0 = uLock * Math.pow(uCat / uLock, c)
    const lockX = W / 2 - (lockW * uLock) / 2 + (S * uLock) / 2
    const catX = lockX + (W / 2 - lockX) * c, catY = H / 2
    const wind = smooth(WIND, WIND + 0.32, t) * (1 - smooth(0, 0.22, p))
    // it gulps as each letter arrives behind it
    let gulp = 0
    for (let i = 0; i < 4; i++) { const g = t - (SWALLOW + 0.4 + i * 0.065); if (g > 0) gulp += 0.05 * Math.exp(-9 * g) * Math.sin(22 * g) }
    const pop = spring(t - 0.05)
    const tremble = wind * Math.sin(t * 95) * 0.006
    const rot = (1 - clamp(pop)) * -0.35 + wind * -0.075 + tremble + smooth(0, 1, p) * 0.16
    const sx = pop * (1 + gulp) * (1 - wind * 0.1), sy = pop * (1 + gulp * 0.6) * (1 - wind * 0.02)

    // ── comic speed lines while it winds up and the dive starts (behind everything but the background) ──
    const rush = smooth(WIND + 0.05, DIVE + 0.1, t) * (1 - smooth(0.55, 0.8, p))
    if (rush > 0.01) {
      const f = Math.floor(t * 14), R = Math.hypot(W, H) / 2 + 20, n = 64
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.fillStyle = fg
      for (let i = 0; i < n; i++) {
        const a = ((i + hash(i + f * 7) * 0.9) / n) * Math.PI * 2, w = (0.004 + hash(i * 3 + f) * 0.016) * rush
        const r0 = R * (1.02 - rush * (0.2 + 0.3 * hash(i * 5 + f * 3)))
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0)
        ctx.lineTo(Math.cos(a - w) * R * 1.1, Math.sin(a - w) * R * 1.1); ctx.lineTo(Math.cos(a + w) * R * 1.1, Math.sin(a + w) * R * 1.1); ctx.fill()
      }
      ctx.restore()
    }

    // ── KLAY: pixels snap in, then each letter shoots left and vanishes behind the cat ──
    if (t > PIXELS && t < SWALLOW + 0.7) {
      ctx.save(); ctx.translate(catX, catY); ctx.scale(u0, u0); ctx.fillStyle = fg
      WORD.forEach((l, li) => l.rows.forEach((row, ry) => {
        const q = clamp((t - SWALLOW - li * 0.065 - ry * 0.004) / 0.42)
        if (q >= 1) return
        const back = Math.sin(Math.min(1, q / 0.35) * Math.PI) * 0.4 * CELL          // a small pull to the right first
        const e = q * q * q, home = S / 2 + GAP + l.x * CELL
        const x0 = home + back - e * (home + (l.w * CELL) / 2)                            // ends centred behind the cat
        const smear = 1 + 7 * q * q * (1 - q)                                             // stretches with speed
        for (let i = 0; i < row.length; i++) {
          if (row[i] !== '#') continue
          let run = 1; while (row[i + run] === '#') run++
          for (let k = 0; k < run; k++) {
            const s = q > 0 ? 1 : clamp(spring((t - PIXELS - (l.x + i + k) * 0.011 - hash(li * 91 + ry * 13 + i + k) * 0.22) * 1.5), 0, 1.25)
            if (s <= 0) continue
            const w = CELL * s * (k === run - 1 ? smear : 1), o = (CELL * (1 - s)) / 2
            ctx.fillRect(x0 + (i + k) * CELL + o - 0.5, (ry - 3.5) * CELL + o - 0.5, w + 1, CELL * s + 1)
          }
          i += run - 1
        }
      }))
      ctx.restore()
    }

    // ── the cat ──
    if (pop <= 0) return
    // the dive: zoom grows exponentially (constant speed to the eye) with a slow start, aimed at the throat
    const zoom = u0 * Math.pow(uEnd / uCat, Math.pow(p, 1.75))
    const ca = Math.cos(rot), sa = Math.sin(rot), ox = (MX - S / 2) * u0 * sx, oy = (MY - S / 2) * u0 * sy
    const aim = 1 - smooth(0, 0.55, p)
    const mx = W / 2 + (catX + ox * ca - oy * sa - W / 2) * aim, my = H / 2 + (catY + ox * sa + oy * ca - H / 2) * aim
    ctx.save()
    ctx.translate(mx, my); ctx.rotate(rot); ctx.scale(zoom * sx, zoom * sy); ctx.translate(-MX, -MY)
    ctx.save(); ctx.clip(tile)
    ctx.fillStyle = RED; ctx.fillRect(0, 0, S, S)
    ctx.fillStyle = FUR; ctx.fill(fur, 'evenodd')
    ctx.fillStyle = INK; ctx.fill(ink, 'evenodd')
    ctx.restore()
    ctx.strokeStyle = INK; ctx.lineWidth = LINE; ctx.stroke(frame)

    if (p > 0) {
      // down the throat: mouth-shaped rings rush past, and through the last one is the website itself
      const at = (from: number, dur: number) => { const v = clamp((p - from) / dur); return HOLE * v * v * (3 - 2 * v) }
      ctx.save(); ctx.clip(mouth)
      ring(at(0.06, 0.5), DEEP); ring(at(0.13, 0.52), INK); ring(at(0.19, 0.54), LIME); ring(at(0.24, 0.56), INK); ring(at(OPEN, 0.6), null)
      ctx.strokeStyle = INK; ctx.lineWidth = 56; ctx.stroke(mouth)          // the lips keep their ink line (half of it is clipped away)
      ctx.restore()
      // tongue and teeth stay in front as the camera passes them
      ctx.lineJoin = 'round'; ctx.strokeStyle = INK
      ctx.lineWidth = 22; ctx.stroke(tongue); ctx.fillStyle = RED; ctx.fill(tongue, 'evenodd')
      ctx.lineWidth = 14; ctx.stroke(teeth); ctx.fillStyle = FUR; ctx.fill(teeth)
    }
    ctx.restore()
  }
}

/**
 * Launch logo reveal. The full logo appears (the cat badge springs in, KLAY builds from pixels), KLAY shoots behind the
 * cat and is gone, the cat takes the centre and rears back, then the camera dives into its mouth and the website opens
 * from inside it. Drawn on one canvas over the page; the mouth is a real hole, so what you see through it is the site.
 * Follows the light/dark theme. Plays once per session; any key or tap jumps to the dive.
 */
export default function Intro() {
  const [on, setOn] = useState(() => FREEZE !== null || shouldPlayIntro())
  const cv = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const html = document.documentElement
    if (!on) { html.classList.remove('intro-on'); return }
    html.classList.add('intro-on')
    let raf = 0, dead = false, skipBy = 0, skip = () => {}
    const finish = () => { html.classList.remove('intro-drawn'); try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ } html.classList.remove('intro-on'); setOn(false) }

    import('../assets/catLogo').then((L) => {
      const canvas = cv.current, ctx = canvas?.getContext('2d')
      if (dead) return
      if (!canvas || !ctx) { finish(); return }
      const W = canvas.parentElement!.getBoundingClientRect().width, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = `${W}px`; canvas.style.height = `${H}px`
      const css = getComputedStyle(html)
      const draw = makePainter(ctx, W, H, dpr, L, css.getPropertyValue('--c-bg').trim() || '#f5f1e8', css.getPropertyValue('--c-fg').trim() || '#111')
      const openAt = DIVE + OPEN * (END - DIVE)
      if (FREEZE !== null) { const t = Number(FREEZE); draw(t); Object.assign(window, { __introDraw: draw }); if (t >= openAt) html.classList.remove('intro-on'); return }

      // paint the plain background first: from here the canvas hides the page, so the page can render underneath in advance
      draw(0); html.classList.add('intro-drawn')
      let t0 = 0, now = 0, prev = performance.now(), calm = 0
      const asked = prev
      const tick = (ms: number) => {
        // start once the app has finished booting (three smooth frames in a row, or 1.5 s at most), so the logo never stutters in
        if (!t0) {
          calm = ms - prev < 30 ? calm + 1 : 0; prev = ms
          if (calm < 3 && ms - asked < 1500) { raf = requestAnimationFrame(tick); return }
          t0 = ms
        }
        now = Math.max(0, (ms - t0) / 1000) + skipBy
        if (now >= openAt) html.classList.remove('intro-on')      // the page wakes up (and its entrance plays) as it comes into view
        if (now >= END) { finish(); return }
        draw(now); raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
      skip = () => { if (t0 && now < DIVE) skipBy += DIVE - now }
    }).catch(() => { if (!dead) finish() })

    const onSkip = () => skip()
    window.addEventListener('keydown', onSkip); window.addEventListener('pointerdown', onSkip)
    return () => { dead = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', onSkip); window.removeEventListener('pointerdown', onSkip); html.classList.remove('intro-on', 'intro-drawn') }
  }, [on])

  if (!on) return null
  return <div aria-hidden className="intro fixed inset-0 z-[100] overflow-hidden"><canvas ref={cv} className="block max-w-none" /></div>
}
