import { useEffect, useRef, type ReactNode } from 'react'

const PAD = 110       // room (px) around the button for the tendrils + blur
const REACH = 150     // pointer must be within this distance of the button to wake it
const MAX_LEN = 88    // tendrils only stretch a short way
const N = 5           // tendrils
const STEP = 2.4      // spacing of the blobs that make up a tendril

type T = { off: number; spring: number; w: number; side: number; k: number; tx: number; ty: number; phase: number; len: number }

/**
 * "Symbiote" button: when the pointer comes near, thick lime goo bulges out of the button and
 * stretches a short way toward it in tapering, writhing tendrils with whip-thin tips.
 * Drawn as many overlapping blobs, then thresholded with an SVG goo filter so they melt into the button.
 * Lime = the button's own colour (lime stays on buttons only). Fine pointers only; off for touch / reduced motion.
 */
export default function GooButton({ children, className = '' }: { children: ReactNode; className?: string }) {
  const wrap = useRef<HTMLSpanElement>(null)
  const cv = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = wrap.current, canvas = cv.current
    if (!el || !canvas) return
    if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) { canvas.style.display = 'none'; return }
    const ctx = canvas.getContext('2d')!
    const color = getComputedStyle(el).getPropertyValue('--color-lime').trim() || '#c6f432'
    const ts: T[] = Array.from({ length: N }, (_, i) => ({
      off: (i - (N - 1) / 2) * 0.3, spring: 0.09 + (i % 3) * 0.04, w: 7 + (i % 3) * 1.8, side: i % 2 ? 1 : -1,
      k: 0, tx: 0, ty: 0, phase: i * 1.9, len: 0.62 + ((i * 37) % 10) / 26,
    }))
    let W = 0, H = 0, dpr = 1, raf = 0, mx = -9999, my = -9999, running = false, lastT = 0

    const size = () => {
      const r = el.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = (W + PAD * 2) * dpr; canvas.height = (H + PAD * 2) * dpr
    }
    size(); const ro = new ResizeObserver(size); ro.observe(el)

    const frame = (now: number) => {
      const dt = Math.min(48, now - lastT || 16) / 16.67; lastT = now
      const r = el.getBoundingClientRect()
      const cx = W / 2, cy = H / 2
      const px = mx - r.left, py = my - r.top
      const ex = Math.max(Math.abs(px - cx) - W / 2, 0), ey = Math.max(Math.abs(py - cy) - H / 2, 0)
      const edgeDist = Math.hypot(ex, ey)
      const near = edgeDist > 3 && edgeDist < REACH
      const ang = Math.atan2(py - cy, px - cx)
      const pull = Math.min(MAX_LEN, edgeDist * 0.8 + 30)        // closer pointer → longer (still short) reach

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W + PAD * 2, H + PAD * 2)
      ctx.translate(PAD, PAD); ctx.fillStyle = color
      const blob = (x: number, y: number, rad: number) => { ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.2832); ctx.fill() }
      let alive = false, kmax = 0
      ts.forEach((t) => { t.k += ((near ? 1 : 0) - t.k) * Math.min(1, 0.11 * dt * (near ? 1 : 0.8)); kmax = Math.max(kmax, t.k) })
      if (kmax < 0.01 && !near) { running = false; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); return }

      // the button's body (so tendrils fuse with it through the goo filter) + a bulge swelling toward the pointer
      ctx.beginPath(); ctx.roundRect(-1, -1, W + 2, H + 2, 9); ctx.fill()
      const dx0 = Math.cos(ang), dy0 = Math.sin(ang)
      const s0 = Math.min(Math.abs(dx0) > 1e-4 ? (W / 2) / Math.abs(dx0) : 1e9, Math.abs(dy0) > 1e-4 ? (H / 2) / Math.abs(dy0) : 1e9)
      blob(cx + dx0 * (s0 - 2), cy + dy0 * (s0 - 2), 15 * kmax * (1 + 0.12 * Math.sin(now / 240)))

      ts.forEach((t, i) => {
        const a = ang + t.off * (0.7 + 0.3 * Math.min(1, edgeDist / 90)) + Math.sin(now / 520 + t.phase) * 0.06
        const dx = Math.cos(a), dy = Math.sin(a)
        const s = Math.min(Math.abs(dx) > 1e-4 ? (W / 2) / Math.abs(dx) : 1e9, Math.abs(dy) > 1e-4 ? (H / 2) / Math.abs(dy) : 1e9)
        const ax = cx + dx * (s - 5), ay = cy + dy * (s - 5)
        const len = pull * t.len * t.k * (0.9 + 0.1 * Math.sin(now / 300 + t.phase))
        const gx = ax + dx * len, gy = ay + dy * len
        if (t.k < 0.01) { t.tx = ax; t.ty = ay; if (!near) return }
        alive = true
        t.tx += (gx - t.tx) * Math.min(1, t.spring * dt); t.ty += (gy - t.ty) * Math.min(1, t.spring * dt)  // tip lags → bend
        const vx = t.tx - ax, vy = t.ty - ay, L = Math.hypot(vx, vy) || 1, nx = -vy / L, ny = vx / L
        const bend = t.side * L * 0.18
        const count = Math.max(2, Math.floor(L / STEP))
        for (let j = 0; j <= count; j++) {
          const u = j / count, env = Math.sin(Math.PI * Math.min(1, u * 1.15))
          // writhing grows toward the tip; the very end whips
          const writhe = Math.sin(now / 170 + t.phase + u * 7) * (2 + u * 7) * t.k + Math.sin(now / 90 + t.phase * 2 + u * 11) * u * u * 3 * t.k
          const o = env * bend + writhe * (0.35 + u)
          const x = ax + vx * u + nx * o, y = ay + vy * u + ny * o
          // thick, flowing root → thin whip at the tip; pointy last stretch
          const rad = (t.w * (1 - u) ** 1.35 + 1.1) * Math.min(1, t.k * 1.5) * (1 + 0.1 * Math.sin(now / 200 + i + u * 9))
          blob(x, y, rad)
        }
      })
      if (alive || near) raf = requestAnimationFrame(frame); else { running = false }
    }
    const start = () => { if (!running) { running = true; lastT = 0; raf = requestAnimationFrame(frame) } }
    const move = (e: PointerEvent) => {
      mx = e.clientX; my = e.clientY
      const r = el.getBoundingClientRect()
      if (mx > r.left - REACH && mx < r.right + REACH && my > r.top - REACH && my < r.bottom + REACH) start()
    }
    const leave = () => { mx = my = -9999 }
    addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerleave', leave)
    return () => { removeEventListener('pointermove', move); document.removeEventListener('pointerleave', leave); cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  return (
    <span ref={wrap} className={`relative inline-flex ${className}`}>
      <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
        <filter id="goo-venom" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </svg>
      <canvas ref={cv} aria-hidden className="pointer-events-none absolute z-0" style={{ left: -PAD, top: -PAD, width: `calc(100% + ${PAD * 2}px)`, height: `calc(100% + ${PAD * 2}px)`, filter: 'url(#goo-venom)' }} />
      <span className="relative z-10 inline-flex [&>*]:w-full">{children}</span>
    </span>
  )
}
