import { useLayoutEffect, useMemo, useRef } from 'react'
import { TONES, usePosterSrc } from './posterArt'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import type { Project } from '../config/projects'
import { useBreakpoint } from '../hooks/useBreakpoint'
import { useReducedMotion } from '../hooks/useReducedMotion'

gsap.registerPlugin(ScrollTrigger)

/**
 * Scroll-driven 3D project carousel (CSS 3D, no WebGL):
 *   1. the posters fly in from a scatter and stand like fins around a ring,
 *   2. the ring spins (scroll + a slow drift),
 *   3. every poster lifts off and flies into a tilted, flat 3D gallery wall, and the heading appears beneath it.
 * Posters are decorative (aria-hidden); the readable project list lives below the scene.
 */

// ── posters ──────────────────────────────────────────────────────────────────────────────────────────
// Drawn once to a bitmap (see posterArt.ts); a project's `image` (screenshot) becomes the poster's artwork.
export function Poster({ p, n, v }: { p: Project; n: number; v: number }) {
  const src = usePosterSrc(p, n, v)
  return src
    ? <img src={src} alt="" draggable={false} decoding="async" className="block h-full w-full" />
    : <div className="h-full w-full" style={{ background: TONES[v % TONES.length].bg }} />
}

// ── geometry ─────────────────────────────────────────────────────────────────────────────────────────
type Pose = { x: number; y: number; z: number; rx: number; ry: number; rz: number }
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => { const t = clamp01(x); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const D = Math.PI / 180
const wrap180 = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180
function rnd(seed: number) { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

// phases, in scroll progress of the pinned scene
const ASSEMBLE = [0, 0.18], SPIN_END = 0.5, FLY = [0.5, 0.8], HEAD = 0.8

export default function WorkCarousel({ projects, heading, text }: { projects: Project[]; heading: string; text: string }) {
  const bp = useBreakpoint()
  const reduced = useReducedMotion()
  const mobile = bp === 'mobile'
  const N = mobile ? 24 : 40
  const COLS = mobile ? 6 : 10
  const ROWS = Math.ceil(N / COLS)
  const W = mobile ? 82 : bp === 'tablet' ? 124 : 144
  const H = Math.round(W * 4 / 3)

  const wrap = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const shades = useRef<(HTMLDivElement | null)[]>([])

  // per-card constants
  const plan = useMemo(() => {
    const r0 = W * 0.9, rc = r0 + W / 2           // fins: inner edge at r0, plane along the radius
    const gap = W * 0.12, gx = W + gap, gy = H + gap
    const PRX = 52 * D, PRZ = -11 * D             // gallery plane: tipped back and turned, like a wall of prints seen from below
    const cx = Math.cos(PRX), sx = Math.sin(PRX), cz = Math.cos(PRZ), sz = Math.sin(PRZ)
    return Array.from({ length: N }, (_, i) => {
      const th = (i / N) * 360
      const col = i % COLS, row = Math.floor(i / COLS)
      // gallery: point on the plane, rotated by Rx·Rz (same order CSS applies rotateX then rotateZ)
      const px = (col - (COLS - 1) / 2) * gx + (row % 2) * gx * 0.35, py = (row - (ROWS - 1) / 2) * gy
      const x1 = px * cz - py * sz, y1 = px * sz + py * cz
      const gal: Pose = { x: x1, y: y1 * cx - H * 0.9, z: y1 * sx - W * 3.4, rx: 52, ry: 0, rz: -11 }   // pushed back: a band across the top, not a wall in your face
      const sc: Pose = {
        x: (rnd(i) - 0.5) * 1800, y: (rnd(i + 50) - 0.5) * 1100 - 200, z: (rnd(i + 99) - 0.5) * 900 - 300,
        rx: (rnd(i + 7) - 0.5) * 220, ry: th + 90 + (rnd(i + 3) - 0.5) * 240, rz: (rnd(i + 11) - 0.5) * 160,
      }
      return { th, rc, gal, sc, d: rnd(i + 21), lift: 120 + rnd(i + 33) * 160 }
    })
  }, [N, COLS, ROWS, W, H])

  useLayoutEffect(() => {
    const st = stage.current!, hd = head.current!
    const state = { p: reduced ? 1 : 0, drift: 0 }
    let raf = 0, last = performance.now(), visible = false
    const vh = () => window.innerHeight
    const pose: Pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }

    const render = () => {
      const p = state.p
      const spin = Math.min(p, SPIN_END) * 300 + state.drift          // degrees
      const tilt = lerp(-14, 0, ease((p - FLY[0]) / (FLY[1] - FLY[0])))  // look down on the ring, flat for the wall
      const lift = lerp(0, -vh() * (mobile ? 0.2 : 0.24), ease((p - FLY[0]) / (FLY[1] - FLY[0]))) // the wall settles high
      st.style.transform = `translate3d(0, ${lift.toFixed(1)}px, 0) rotateX(${tilt.toFixed(2)}deg)`
      for (let i = 0; i < N; i++) {
        const el = cards.current[i], c = plan[i]
        if (!el) continue
        const ta = ease((p - ASSEMBLE[0] - c.d * 0.07) / (ASSEMBLE[1] - ASSEMBLE[0] - 0.07))
        const tg = ease((p - FLY[0] - c.d * 0.12) / (FLY[1] - FLY[0] - 0.12))
        const a = (c.th + spin) * D
        const ringRy = c.th + spin + 90
        // scatter → ring
        pose.x = lerp(c.sc.x, Math.sin(a) * c.rc, ta)
        pose.y = lerp(c.sc.y, 0, ta)
        pose.z = lerp(c.sc.z, Math.cos(a) * c.rc, ta)
        pose.rx = lerp(c.sc.rx, 0, ta); pose.ry = lerp(c.sc.ry, ringRy, ta); pose.rz = lerp(c.sc.rz, 0, ta)
        // ring → gallery (spin is frozen by now, so the shortest-turn angle is stable)
        if (tg > 0) {
          const arc = Math.sin(Math.PI * tg)
          pose.x = lerp(pose.x, c.gal.x, tg)
          pose.y = lerp(pose.y, c.gal.y, tg) - arc * c.lift
          pose.z = lerp(pose.z, c.gal.z, tg) + arc * c.lift * 0.6
          pose.ry = lerp(pose.ry, pose.ry - wrap180(pose.ry), tg)
          pose.rx = lerp(pose.rx, c.gal.rx, tg); pose.rz = lerp(pose.rz, c.gal.rz, tg)
        }
        el.style.transform = `translate3d(${pose.x.toFixed(1)}px,${pose.y.toFixed(1)}px,${pose.z.toFixed(1)}px) rotateY(${pose.ry.toFixed(2)}deg) rotateX(${pose.rx.toFixed(2)}deg) rotateZ(${pose.rz.toFixed(2)}deg)`
        // light falls off as a fin turns edge-on
        const sh = shades.current[i]
        if (sh) sh.style.opacity = ((1 - Math.abs(Math.cos(pose.ry * D))) * 0.55 * (1 - tg)).toFixed(3)
      }
      const h = clamp01((p - HEAD) / 0.12)
      hd.style.opacity = String(h)
      hd.style.transform = `translateY(${((1 - h) * 40).toFixed(1)}px)`
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      if (state.p > 0.1 && state.p < SPIN_END - 0.02) state.drift += dt * 9        // slow idle spin while the ring is up
      render()
      raf = visible ? requestAnimationFrame(tick) : 0
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf && !reduced) { last = performance.now(); raf = requestAnimationFrame(tick) }
    })
    io.observe(wrap.current!)

    if (reduced) { render(); return () => io.disconnect() }
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: wrap.current!, start: 'top top', end: () => `+=${vh() * (mobile ? 2.2 : 2.8)}`,
        pin: true, scrub: 0.8, anticipatePin: 1, refreshPriority: 1, invalidateOnRefresh: true,
        onUpdate: (s) => { state.p = s.progress },
      })
    }, wrap)
    render()
    return () => { io.disconnect(); cancelAnimationFrame(raf); ctx.revert() }
  }, [plan, N, mobile, reduced])

  const fontSize = W / 10
  return (
    <div ref={wrap} className="relative h-[100svh] w-full overflow-hidden bg-midnight">
      <div className="absolute inset-0" style={{ perspective: mobile ? '900px' : '1400px', perspectiveOrigin: '50% 40%' }} aria-hidden>
        <div ref={stage} className="absolute left-1/2 top-[46%] h-0 w-0" style={{ transformStyle: 'preserve-3d' }}>
          {plan.map((_, i) => {
            const p = projects[i % projects.length]
            return (
              <div key={i} ref={(el) => { cards.current[i] = el }} className="absolute"
                style={{ width: W, height: H, left: -W / 2, top: -H / 2, fontSize, willChange: 'transform' }}>
                <div className="absolute inset-0 overflow-hidden rounded-[0.35em]">
                  <Poster p={p} n={i % projects.length} v={i} />
                  <div ref={(el) => { shades.current[i] = el }} className="pointer-events-none absolute inset-0 bg-black opacity-0" />
                </div>
              </div>
            )
          })}
        </div>
      </div>
      {/* heading appears under the gallery wall, like the reel's "Start with…" */}
      <div ref={head} className="absolute inset-x-0 bottom-[9%] z-10 px-5 opacity-0 md:bottom-[10%] md:px-10">
        <div className="mx-auto max-w-[1600px]">
          <h2 id="work-title" className="text-[clamp(2.4rem,6vw,5.6rem)] font-extrabold leading-[0.98] tracking-tight">{heading}</h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">{text}</p>
        </div>
      </div>
    </div>
  )
}
