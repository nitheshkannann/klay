import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import type { Project } from '../config/projects'
import { Poster } from './WorkCarousel'
import PrimaryButton from './PrimaryButton'
import { smoothScrollTo } from '../animation/smoothScroll'
import { useBreakpoint } from '../hooks/useBreakpoint'
import { useReducedMotion } from '../hooks/useReducedMotion'

gsap.registerPlugin(ScrollTrigger)

/**
 * The second half of the Work film (after the carousel → gallery):
 *   INDEX  — a pinned list of the projects on the left; scrolling moves the arrow down it, and the right side shows the
 *            active project's posters in its own motion style: ring, single, roll, field, reveal, trail.
 *   STACK  — every poster collapses into one fanned stack while a big line slides past behind it, then the call to action.
 * One scroll timeline drives it all; a time loop adds the idle motion (spinning, drifting) while it is on screen.
 */

const MODES = ['Ring', 'Single', 'Roll', 'Field', 'Reveal', 'Trail'] as const
const SLOTS = 28                     // posters in the stage, reused by every mode
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
function rnd(n: number) { const x = Math.sin(n * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x) }

type Pose = { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; o: number; clip?: number }
const HIDDEN: Pose = { x: 0, y: 0, z: -600, rx: 0, ry: 0, rz: 0, s: 0.6, o: 0 }

/** Where poster slot `i` sits in mode `m` at time `t` (seconds) — all in px around the stage centre. */
function poseFor(m: number, i: number, t: number, S: number): Pose {
  switch (MODES[m % MODES.length]) {
    case 'Ring': {                                    // tilted ring seen from above, spinning
      if (i >= 14) return HIDDEN
      const a = (i / 14) * Math.PI * 2 + t * 0.45, r = S * (S < 80 ? 1.65 : 2.1)   // tighter on phones
      return { x: Math.sin(a) * r, y: Math.cos(a) * r * 0.42 - S * 0.1, z: Math.cos(a) * r * 0.75, rx: -18, ry: (a * 180) / Math.PI, rz: 0, s: 0.7, o: 1 }
    }
    case 'Single': {                                  // one big poster, two peeking behind, gently breathing
      if (i >= 3) return HIDDEN
      const k = [0, -1, 1][i]
      return { x: k * S * 0.32, y: Math.sin(t * 0.8) * 6 + Math.abs(k) * 10, z: -Math.abs(k) * 120, rx: 0, ry: k * -8, rz: k * 4 + Math.sin(t * 0.6) * 1.2, s: 2.2, o: 1 }
    }
    case 'Roll': {                                    // a four-sided drum rolling over: one big poster at a time, the next rolls up into view
      if (i >= 4) return HIDDEN
      const sc = 1.9, r = (S * 4 / 3) * sc / 2      // faces exactly meet: r = half the poster height
      const ang = i * 90 + t * 38                     // degrees
      const rad = (ang * Math.PI) / 180, c = Math.cos(rad)
      return { x: 0, y: -Math.sin(rad) * r, z: c * r - r, rx: ang, ry: 0, rz: 0, s: sc, o: c > 0.05 ? 1 : 0 }
    }
    case 'Field': {                                   // a drifting cloud of small posters in depth
      const dx = (rnd(i) - 0.5) * S * 4.2, dy = (rnd(i + 40) - 0.5) * S * 2.6, dz = (rnd(i + 80) - 0.5) * 700
      return { x: dx + Math.sin(t * 0.4 + i) * 14, y: dy + Math.cos(t * 0.33 + i * 1.7) * 12, z: dz, rx: (rnd(i + 3) - 0.5) * 30, ry: (rnd(i + 5) - 0.5) * 40 + Math.sin(t * 0.3 + i) * 6, rz: (rnd(i + 7) - 0.5) * 24, s: 0.42, o: 1 }
    }
    case 'Reveal': {                                  // one poster wiped open from the centre line
      if (i >= 1) return HIDDEN
      return { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 2.2, o: 1, clip: 1 }
    }
    default: {                                        // Trail: posters follow each other along a figure-eight
      if (i >= 12) return HIDDEN
      const u = t * 0.5 - i * 0.16
      return { x: Math.sin(u) * S * 1.6, y: Math.sin(u * 2) * S * 0.55, z: -i * 22, rx: 0, ry: Math.cos(u) * 25, rz: Math.cos(u * 2) * 10, s: 0.8 - i * 0.025, o: 1 - i * 0.06 }
    }
  }
}
/** The closing stack: everything fanned into one pile. */
function stackPose(i: number, S: number): Pose {
  if (i >= 12) return { ...HIDDEN, z: -200 }
  const k = i - 5.5
  return { x: k * 5, y: -Math.abs(k) * 2, z: -i * 3, rx: 0, ry: 0, rz: k * 3.2, s: 1.15 + S * 0, o: 1 }
}

/** Cards are laid out this much larger and scaled back down, so a poster brought close to the viewer stays crisp. */
const SHARP = 1.6

export default function WorkIndex({ projects, ctaLabel, ctaTo }: { projects: Project[]; ctaLabel: string; ctaTo: string }) {
  const bp = useBreakpoint()
  const reduced = useReducedMotion()
  const mobile = bp === 'mobile'
  const S = mobile ? 72 : bp === 'tablet' ? 96 : 120          // base poster width (px)
  const n = projects.length
  const [active, setActive] = useState(0)

  const wrap = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const inner = useRef<(HTMLDivElement | null)[]>([])
  const listRef = useRef<HTMLDivElement>(null)
  const marquee = useRef<HTMLDivElement>(null)
  const cta = useRef<HTMLDivElement>(null)
  const stateRef = useRef({ p: 0, active: 0 })

  // Scroll budget: one beat per project, then the stack. `pe` = where the index ends (0..1).
  const pe = n / (n + 1.6)
  const slots = useMemo(() => Array.from({ length: SLOTS }, (_, i) => i), [])

  useLayoutEffect(() => {
    if (reduced) return
    const st = stateRef.current
    let raf = 0, visible = false, t0 = performance.now()
    const cur: Pose[] = slots.map(() => ({ ...HIDDEN }))

    const render = (now: number) => {
      const t = (now - t0) / 1000
      const p = st.p
      const ip = clamp01(p / pe) * n                         // 0..n through the index
      const a = Math.min(n - 1, Math.floor(ip))
      const local = ip - a                                   // progress inside this project's beat
      const enter = smooth(local / 0.22)                     // first part of each beat: the new mode arrives
      const sp = smooth((p - pe) / (1 - pe) / 0.45)          // stack phase 0..1
      if (a !== st.active) { st.active = a; setActive(a) }
      // the stage is the right 58% on desktop / the top band on mobile; the closing stack sits in the middle of the screen
      const stageShift = mobile ? 0 : window.innerWidth * 0.21
      const stageDrop = mobile ? window.innerHeight * 0.21 : 0

      for (const i of slots) {
        const el = cards.current[i]; if (!el) continue
        const prevM = a - 1
        let tg = poseFor(a, i, t, S)
        if (enter < 1 && prevM >= 0) {
          const from = poseFor(prevM, i, t, S)
          tg = mix(from, tg, enter)
        } else if (enter < 1) tg = mix(HIDDEN, tg, enter)
        if (sp > 0) { const sk = stackPose(i, S); sk.x -= stageShift; sk.y += stageDrop; tg = mix(tg, sk, sp) }
        // light smoothing so mode changes glide instead of snapping
        const c = cur[i], k = 0.18
        c.x = lerp(c.x, tg.x, k); c.y = lerp(c.y, tg.y, k); c.z = lerp(c.z, tg.z, k)
        c.rx = lerp(c.rx, tg.rx, k); c.ry = lerp(c.ry, tg.ry, k); c.rz = lerp(c.rz, tg.rz, k)
        c.s = lerp(c.s, tg.s, k); c.o = lerp(c.o, tg.o, k)
        el.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,${c.z.toFixed(1)}px) rotateY(${c.ry.toFixed(1)}deg) rotateX(${c.rx.toFixed(1)}deg) rotateZ(${c.rz.toFixed(1)}deg) scale(${(c.s / SHARP).toFixed(4)})`
        el.style.opacity = c.o < 0.01 ? '0' : c.o.toFixed(3)
        el.style.visibility = c.o < 0.01 ? 'hidden' : 'visible'
        // Reveal mode: wipe from the centre line (clip-path), timed with the beat
        const inn = inner.current[i]
        if (inn) {
          const isReveal = MODES[a % MODES.length] === 'Reveal' && i === 0 && sp === 0
          const w = isReveal ? smooth((local - 0.05) / 0.27) : 1      // fully open by the point a click on the list lands on
          inn.style.clipPath = w >= 1 ? '' : `inset(0 ${(50 - w * 50).toFixed(1)}% 0 ${(50 - w * 50).toFixed(1)}%)`
        }
      }
      // closing: the line slides right → left behind the stack, then the CTA appears
      const mq = marquee.current
      if (mq) {
        const m = clamp01((p - pe) / (1 - pe))
        mq.style.opacity = String(smooth(m / 0.15))
        mq.style.transform = `translate3d(${lerp(35, -75, m).toFixed(2)}%, -50%, 0)`
      }
      const lst = listRef.current
      if (lst) { lst.style.opacity = String(1 - sp); lst.style.transform = `translateX(${(-sp * 40).toFixed(1)}px)` }
      if (cta.current) { const c = smooth(((p - pe) / (1 - pe) - 0.55) / 0.2); cta.current.style.opacity = String(c); cta.current.style.transform = `translateY(${((1 - c) * 24).toFixed(1)}px)`; cta.current.style.pointerEvents = c > 0.5 ? 'auto' : 'none' }
      raf = visible ? requestAnimationFrame(render) : 0
    }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf) raf = requestAnimationFrame(render) })
    io.observe(wrap.current!)
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: wrap.current!, start: 'top top', end: () => `+=${window.innerHeight * (n * 0.75 + 1.4)}`,
        pin: true, scrub: 0.6, anticipatePin: 1, refreshPriority: 0, invalidateOnRefresh: true,
        onUpdate: (s) => { st.p = s.progress },
      })
    }, wrap)
    return () => { io.disconnect(); cancelAnimationFrame(raf); ctx.revert() }
  }, [slots, n, pe, S, reduced, mobile])

  /** Jump the scroll to a project's beat (clicking a list item). */
  const goTo = (i: number) => {
    const sp = wrap.current?.parentElement
    if (!sp) return
    const top = sp.getBoundingClientRect().top + window.scrollY
    const len = window.innerHeight * (n * 0.75 + 1.4)
    smoothScrollTo(top + len * pe * ((i + 0.35) / n))
  }

  const p = projects[active]
  const W = Math.round(S * SHARP), H = Math.round(W * 4 / 3)

  if (reduced) {
    return (
      <div className="px-5 py-20 md:px-10">
        <ol className="mx-auto grid max-w-[1600px] gap-10 md:grid-cols-2">
          {projects.map((q, i) => (
            <li key={i} className="flex gap-6">
              <div className="h-40 w-30 shrink-0 overflow-hidden rounded" style={{ width: 120, fontSize: 12 }}><Poster p={q} n={i} v={i} /></div>
              <Details p={q} i={i} n={n} />
            </li>
          ))}
        </ol>
        <div className="mt-14 flex justify-center"><PrimaryButton to={ctaTo} size="lg">{ctaLabel}</PrimaryButton></div>
      </div>
    )
  }

  return (
    <div ref={wrap} className="relative h-[100svh] w-full overflow-hidden bg-midnight">
      {/* closing line (behind the stack) */}
      <div ref={marquee} aria-hidden className="pointer-events-none absolute left-0 top-1/2 whitespace-nowrap text-[clamp(2.6rem,7vw,7rem)] font-extrabold tracking-tight text-ink/85 opacity-0">
        Built from scratch. Never from a template.
      </div>
      {/* stage (right side on desktop, top half on mobile) */}
      <div aria-hidden className="absolute inset-x-0 top-[6%] h-[46%] md:inset-y-0 md:left-[42%] md:right-0 md:top-0 md:h-auto"
        style={{ perspective: mobile ? '800px' : '1300px' }}>
        <div className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transformStyle: 'preserve-3d' }}>
          {slots.map((i) => {
            const proj = projects[(active + (i % 3 === 0 ? 0 : i)) % n]
            return (
              <div key={i} ref={(el) => { cards.current[i] = el }} className="absolute"
                style={{ width: W, height: H, left: -W / 2, top: -H / 2, fontSize: W / 10, willChange: 'transform, opacity', opacity: 0 }}>
                <div ref={(el) => { inner.current[i] = el }} className="h-full w-full overflow-hidden rounded-[0.35em]">
                  <Poster p={proj} n={(active + (i % 3 === 0 ? 0 : i)) % n} v={active * 7 + i} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* the index */}
      <div ref={listRef} className="absolute inset-x-0 bottom-[5%] px-5 md:inset-y-0 md:left-0 md:right-auto md:flex md:pt-[76px] md:pb-4 md:w-[42%] md:flex-col md:justify-center md:pl-10">
        <p className="mb-5 flex items-center gap-4 text-xs font-medium uppercase tracking-[0.28em] text-muted md:mb-8">
          <span className="text-ink">02</span><span className="h-px w-10 bg-line" /><span>Selected work</span>
        </p>
        <ol className="space-y-0.5 md:space-y-1" aria-label="Projects">
          {projects.map((q, i) => (
            <li key={i}>
              <button type="button" onClick={() => goTo(i)} aria-current={i === active ? 'true' : undefined}
                className={`group flex items-center gap-3 text-left text-[clamp(1.25rem,min(3vw,5.2vh),2.9rem)] font-bold leading-[1.15] tracking-tight transition-[color,transform] duration-300 ${i === active ? 'translate-x-0 text-ink' : 'text-muted/45 hover:text-muted'}`}>
                <ArrowRight aria-hidden className={`h-[0.8em] w-[0.8em] shrink-0 transition-[opacity,width] duration-300 ${i === active ? 'opacity-100' : 'w-0 opacity-0'}`} />
                {q.category}
              </button>
            </li>
          ))}
        </ol>
        <div aria-live="polite" className="mt-5 max-w-md md:mt-[min(2.5rem,4vh)]">
          <div key={active} className="crew-in-r"><Details p={p} i={active} n={n} compact={mobile} /></div>
        </div>
      </div>

      <div ref={cta} className="absolute inset-x-0 bottom-[10%] flex justify-center opacity-0">
        <PrimaryButton to={ctaTo} size="lg">{ctaLabel}</PrimaryButton>
      </div>
    </div>
  )
}

function mix(a: Pose, b: Pose, t: number): Pose {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), rx: lerp(a.rx, b.rx, t), ry: lerp(a.ry, b.ry, t), rz: lerp(a.rz, b.rz, t), s: lerp(a.s, b.s, t), o: lerp(a.o, b.o, t) }
}

function Details({ p, i, n, compact }: { p: Project; i: number; n: number; compact?: boolean }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.22em] text-muted">
        {String(i + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
        {p.placeholder && <span className="ml-3 rounded border border-line px-1.5 py-0.5 text-[10px] tracking-[0.2em]">Placeholder</span>}
      </p>
      <h3 className="mt-2 text-xl font-bold tracking-tight md:text-2xl">{p.name}</h3>
      {!compact && <p className="mt-2 leading-relaxed text-muted">{p.description}</p>}
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Technology stack">
        {p.stack.map((t) => <li key={t} className="rounded-full border border-line px-3 py-1 text-xs text-muted">{t}</li>)}
      </ul>
      {(p.url || p.caseStudyUrl) && (
        <div className="mt-3 flex gap-4 text-sm">
          {p.url && <a href={p.url} className="inline-flex items-center gap-1 text-ink underline-offset-4 hover:underline" target="_blank" rel="noreferrer">Visit <ArrowUpRight size={14} /></a>}
          {p.caseStudyUrl && <a href={p.caseStudyUrl} className="inline-flex items-center gap-1 text-ink underline-offset-4 hover:underline">Case study <ArrowUpRight size={14} /></a>}
        </div>
      )}
    </div>
  )
}
