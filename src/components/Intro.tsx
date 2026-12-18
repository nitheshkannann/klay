import { useEffect, useState } from 'react'
import { site } from '../config/site'

const KEY = 'intro-seen'
const TILT = [-14, 9, -8, 16, -11, 7, -13]
const LAG = [0, 170, 60, 280, 110, 360, 210]
const HIT = 2450   // ms: the moment the spit lands on the logo

// Slime splat geometry (em, measured from the logo's baseline centre; y grows downward). Deterministic.
type Blob = { x: number; y: number; w: number; h: number; rot: number; d: number; c: string }
const LIMES = ['#c6f432', '#b9e82a', '#d3ff4d', '#a8d41c', '#c6f432']
const rnd = (() => { let s = 11; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } })()
const CX = -2.5, CY = -0.55   // where the glob lands (left-of-centre, partway up the letters), so the logo is only partly covered
const pool: [number, number, number, number, number][] = [[0, 0, 0.8, 0.55, 0], [0.45, -0.2, 0.45, 0.32, 40], [-0.4, 0.05, 0.5, 0.36, 60], [0.1, 0.35, 0.4, 0.28, 90]]
// letters that end up partly stained: [index, gradient centre x, y] (the lime spreads from that point and covers only part of the glyph)
const STAINED: Record<number, [string, string]> = { 0: ['72%', '38%'], 1: ['26%', '42%'] }
const BLOBS: Blob[] = [
  ...pool.map(([dx, dy, w, h, d], i) => ({ x: CX + dx, y: CY + dy, w, h, rot: (rnd() - 0.5) * 20, d, c: LIMES[i % LIMES.length] })),
  ...Array.from({ length: 18 }, (_, i) => {
    const a = rnd() * Math.PI * 2, dist = 0.9 + rnd() * 2.2, s = 0.06 + rnd() * 0.18, streak = rnd() < 0.45
    return { x: CX + Math.cos(a) * dist, y: CY + Math.sin(a) * dist * 0.7, w: streak ? s * 2.6 : s, h: s, rot: (a * 180) / Math.PI * 0.5, d: 40 + dist * 55 + rnd() * 120, c: LIMES[i % LIMES.length] }
  }),
]
const DRIPS: [number, number, number, number][] = [[CX - 0.35, 0.3, 1.5, 320], [CX + 0.25, 0.4, 2.0, 440], [CX + 0.7, 0.2, 1.0, 540]]   // [x, top, length, delay]

/** Should the intro play? Once per session, never with reduced motion or when deep-linking to a section. */
export const shouldPlayIntro = () => {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    if (location.hash && location.hash !== '#top') return false
    return !sessionStorage.getItem(KEY)
  } catch { return false }
}

/** Pixel-art zombie head (12×12), mouth shuts, then opens to spit. */
function ZombieHead() {
  return (
    <svg viewBox="0 0 12 12" shapeRendering="crispEdges" className="zombie-svg">
      <rect x="1" y="2" width="10" height="9" fill="#7b9a5b" /><rect x="2" y="1" width="8" height="1" fill="#7b9a5b" />
      <rect x="2" y="1" width="2" height="1" fill="#4d6338" /><rect x="8" y="0" width="2" height="2" fill="#4d6338" /><rect x="5" y="0" width="2" height="1" fill="#4d6338" />
      <rect x="1" y="2" width="1" height="3" fill="#6a8650" /><rect x="10" y="6" width="1" height="4" fill="#6a8650" />
      <rect x="2" y="3" width="3" height="1" fill="#4d6338" /><rect x="7" y="3" width="3" height="1" fill="#4d6338" />
      <rect x="2" y="4" width="3" height="2" fill="#e8f0d8" /><rect x="7" y="4" width="3" height="2" fill="#e8f0d8" />
      <rect x="3" y="5" width="1" height="1" fill="#1b1f14" /><rect x="9" y="4" width="1" height="2" fill="#1b1f14" />
      <rect x="5" y="6" width="2" height="1" fill="#4d6338" />
      <g className="zm-closed"><rect x="3" y="8" width="6" height="1" fill="#1b1f14" /><rect x="4" y="7" width="1" height="1" fill="#4d6338" /></g>
      <g className="zm-open"><rect x="3" y="8" width="6" height="3" fill="#1b1f14" /><rect x="3" y="8" width="1" height="1" fill="#e8f0d8" /><rect x="5" y="8" width="1" height="1" fill="#e8f0d8" /><rect x="7" y="8" width="1" height="1" fill="#e8f0d8" /><rect x="4" y="10" width="2" height="2" fill="#c6f432" /></g>
    </svg>
  )
}

/**
 * Launch intro: the logo crawls up out of the ground, a pixel zombie rises, spits a glob of lime slime that
 * lands on the logo and stains it partially, then the screen lifts away. Plays once per session.
 */
export default function Intro() {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>(shouldPlayIntro() ? 'in' : 'done')

  useEffect(() => {
    if (phase === 'done') { document.documentElement.classList.remove('intro-on'); return }
    document.documentElement.classList.add('intro-on')
    const t1 = setTimeout(() => { setPhase('out'); document.documentElement.classList.remove('intro-on') }, HIT + 1900)
    const t2 = setTimeout(() => { setPhase('done'); try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ } }, HIT + 1900 + 800)
    const skip = () => { clearTimeout(t1); setPhase('out'); document.documentElement.classList.remove('intro-on'); setTimeout(() => setPhase('done'), 600) }
    window.addEventListener('keydown', skip, { once: true })
    return () => { clearTimeout(t1); clearTimeout(t2); window.removeEventListener('keydown', skip); document.documentElement.classList.remove('intro-on') }
  }, [phase === 'done']) // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'done') return null
  return (
    <div aria-hidden className={`intro theme-dark-scope fixed inset-0 z-[100] grid place-items-center bg-midnight ${phase === 'out' ? 'intro-out' : ''}`}>
      <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
        <filter id="goo-slime" filterUnits="userSpaceOnUse" x="-900" y="-500" width="1800" height="1000" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="b" />
          <feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" result="shape" />
          <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="3" seed="6" result="noise" />
          <feDisplacementMap in="shape" in2="noise" scale="8" xChannelSelector="R" yChannelSelector="G" result="ragged" />
          <feGaussianBlur in="ragged" stdDeviation="1.4" result="soft" />
          <feSpecularLighting in="soft" surfaceScale="5" specularConstant="1" specularExponent="28" lightingColor="#ffffff" result="spec"><feDistantLight azimuth="235" elevation="48" /></feSpecularLighting>
          <feComposite in="spec" in2="ragged" operator="in" result="shine" />
          <feComposite in="ragged" in2="shine" operator="arithmetic" k1="0" k2="1" k3="0.7" k4="0" />
        </filter>
      </svg>
      <div className="relative z-10 flex font-pixel text-[clamp(2rem,11vw,5.2rem)] leading-none text-ink">
        {site.brandName.split('').map((ch, i) => (
          // each letter claws up out of the ground, stop-motion jerky, crooked, at its own shambling pace
          <span key={i} className="intro-slot">
            <span className={`intro-letter ${STAINED[i] ? 'stained' : ''}`} style={{ ['--r' as string]: `${TILT[i % TILT.length]}deg`, ['--sx' as string]: STAINED[i]?.[0], ['--sy' as string]: STAINED[i]?.[1], animationDelay: `${250 + LAG[i % LAG.length]}ms, ${HIT + LAG[i % LAG.length] / 3}ms, ${HIT + 60}ms` }}>{ch}</span>
          </span>
        ))}
        <span className="intro-zombie" style={{ ['--hit' as string]: `${HIT}ms` }}><ZombieHead /></span>
        <i className="intro-spit" style={{ animationDelay: `${HIT - 430}ms` }} />
        <span aria-hidden className="intro-stain">
          {BLOBS.map((b, i) => <i key={i} className="stain-blob" style={{ left: `${b.x}em`, top: `${b.y}em`, width: `${b.w}em`, height: `${b.h}em`, animationDelay: `${HIT + b.d}ms`, ['--rot' as string]: `${b.rot}deg`, background: b.c }} />)}
          {DRIPS.map(([x, top, h, d], i) => <i key={i} className="stain-drip" style={{ left: `${x}em`, top: `${top}em`, height: `${h}em`, animationDelay: `${HIT + d}ms` }} />)}
        </span>
      </div>
    </div>
  )
}
