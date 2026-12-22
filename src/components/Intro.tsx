import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { site } from '../config/site'

const KEY = 'intro-seen'
const FPS = 12                 // stop-motion: every pose is held for 1/12 s
const END = 4600               // ms: the paper tears open
const TEAR = 950               // ms: the two halves pull apart

/** Should the intro play? Once per session, never with reduced motion or when deep-linking to a section. */
export const shouldPlayIntro = () => {
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    if (location.hash && location.hash !== '#top') return false
    return !sessionStorage.getItem(KEY)
  } catch { return false }
}

// the website's palette: cream paper (#F5F1E8), ink (#111), white card stock, the dark theme's near-black, and the button lime as accent
const LIME = '#c6f432', INK = '#111111', CREAM = '#ffffff', CREAM_D = '#e7e2d7', TOP = '#efebe2', PANEL = '#111111', PAPER = '#f5f1e8', FIBRE = '#ffffff', NIGHT = '#0b0b0c'

/* ── deterministic randomness, so every visit plays the same "hand-placed" frames ── */
function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const jit = (f: number, k: number, amp: number) => (rng(f * 131 + k * 977)() - 0.5) * 2 * amp

/** A rectangle with torn, deckled edges (all four sides): a soft random walk with the odd small bite, like hand-torn card. */
function torn(x0: number, y0: number, x1: number, y1: number, amp: number, seed: number) {
  const r = rng(seed), p: string[] = []
  let d = 0
  const edge = (ax: number, ay: number, bx: number, by: number) => {
    const len = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(len / 7)), nx = -(by - ay) / len, ny = (bx - ax) / len
    for (let i = 0; i < n; i++) {
      const t = i / n
      d = d * 0.72 + (r() - 0.5) * amp * 0.75                 // correlated: long soft wobbles, not a saw-tooth
      const bite = r() < 0.025 ? -amp * (0.8 + r()) : 0       // an occasional small chunk torn out
      p.push(`${(ax + (bx - ax) * t + nx * (d + bite)).toFixed(1)} ${(ay + (by - ay) * t + ny * (d + bite)).toFixed(1)}`)
    }
  }
  edge(x0, y0, x1, y0); edge(x1, y0, x1, y1); edge(x1, y1, x0, y1); edge(x0, y1, x0, y0)
  return `M${p.join('L')}Z`
}

/** Watercolour paper: soft washes, a few darker pools, fine grain. Painted once into a tile. */
function watercolour(w: number, h: number, base: [number, number, number], seed: number) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d')!, r = rng(seed)
  g.fillStyle = `rgb(${base.join(',')})`; g.fillRect(0, 0, w, h)
  for (let i = 0; i < 260; i++) {                          // washes: tall soft blooms, like pigment settling as it dries
    const x = r() * w, y = r() * h, rad = (40 + r() * 190) * (w / 1000), dark = r() < 0.55
    const sx = 0.35 + r() * 0.5, col = dark ? `rgba(120,100,70,${0.015 + r() * 0.025})` : `rgba(255,255,255,${0.05 + r() * 0.07})`
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {            // wrapped, so the tile repeats without seams
      if (x + ox + rad < 0 || x + ox - rad > w || y + oy + rad < 0 || y + oy - rad > h) continue
      g.save(); g.translate(x + ox, y + oy); g.scale(sx, 1)
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad)
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.fill(); g.restore()
    }
  }
  const img = g.getImageData(0, 0, w, h), d = img.data           // paper tooth
  const mean = [0, 0, 0]
  for (let i = 0; i < d.length; i += 4) { mean[0] += d[i]; mean[1] += d[i + 1]; mean[2] += d[i + 2] }
  const off = mean.map((m, k) => base[k] - m / (d.length / 4))             // keep the paper's average exactly on the site colour
  for (let i = 0; i < d.length; i += 4) { const n = (r() - 0.5) * 10; d[i] += off[0] + n; d[i + 1] += off[1] + n; d[i + 2] += off[2] + n }
  g.putImageData(img, 0, 0)
  return c.toDataURL('image/jpeg', 0.86)
}
function grainTile() {
  const c = document.createElement('canvas'); c.width = c.height = 192
  const g = c.getContext('2d')!, img = g.createImageData(192, 192), r = rng(7)
  for (let i = 0; i < img.data.length; i += 4) { const v = r() < 0.5 ? 0 : 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = r() * 38 }
  g.putImageData(img, 0, 0)
  return c.toDataURL()
}

const STAR = 'M0 -28C4 -7 7 -4 28 0C7 4 4 7 0 28C-4 7 -7 4 -28 0C-7 -4 -4 -7 0 -28Z'
/** Pose sequence for a pop: hidden, overshoot, settle. */
const pop = (f: number, at: number) => { const k = f - at; return k < 0 ? 0 : [0.4, 1.35, 0.88, 1.06][k] ?? 1 }
const pick = (f: number, at: number, poses: number[]) => poses[Math.max(0, Math.min(poses.length - 1, f - at))]

/**
 * Launch logo reveal, cut like stop-motion paper animation: a strip of red watercolour paper slaps onto black, a
 * hand-inked KLAY carton drops in and lands, ink sparkles pop, an ink bar slides out of the carton and snaps in two,
 * the shot cuts to a layered torn-paper card while the camera pushes in and a studio stamp thumps down, then the
 * whole frame tears across and pulls apart to reveal the site. Intro-only colours; plays once per session.
 */
// dev only: ?introFrame=N freezes the reveal on frame N (?introFrame=out shows the tear) to check poses
const FREEZE = import.meta.env.DEV ? new URLSearchParams(location.search).get('introFrame') : null

export default function Intro() {
  const [phase, setPhase] = useState<'in' | 'out' | 'done'>(FREEZE === 'out' ? 'out' : FREEZE ? 'in' : shouldPlayIntro() ? 'in' : 'done')
  const [f, setF] = useState(FREEZE && FREEZE !== 'out' ? Number(FREEZE) : FREEZE === 'out' ? 56 : 0)

  useEffect(() => {
    if (FREEZE) return
    if (phase === 'done') { document.documentElement.classList.remove('intro-on'); return }
    document.documentElement.classList.add('intro-on')
    document.fonts?.load('40px "Press Start 2P"').catch(() => {})
    const t0 = performance.now(); let raf = 0, last = -1
    const tick = (t: number) => { const k = Math.floor(((t - t0) / 1000) * FPS); if (k !== last) { last = k; setF(k) } if (t - t0 < END) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    const out = () => { setPhase('out'); document.documentElement.classList.remove('intro-on') }
    const t1 = setTimeout(out, END)
    const t2 = setTimeout(() => { setPhase('done'); try { sessionStorage.setItem(KEY, '1') } catch { /* private mode */ } }, END + TEAR)
    const skip = () => { clearTimeout(t1); clearTimeout(t2); out(); setTimeout(() => { setPhase('done'); try { sessionStorage.setItem(KEY, '1') } catch { /* */ } }, TEAR) }
    window.addEventListener('keydown', skip, { once: true }); window.addEventListener('pointerdown', skip, { once: true })
    return () => { cancelAnimationFrame(raf); clearTimeout(t1); clearTimeout(t2); window.removeEventListener('keydown', skip); window.removeEventListener('pointerdown', skip); document.documentElement.classList.remove('intro-on') }
  }, [phase === 'done']) // eslint-disable-line react-hooks/exhaustive-deps

  const art = useMemo(() => phase === 'done' ? null : ({
    band: watercolour(500, 350, [247, 243, 234], 11),   // painted at half size: soft washes don't need more, and it's 4x quicker
    card: watercolour(500, 350, [241, 236, 225], 23),
    grain: grainTile(),
  }), [phase === 'done']) // eslint-disable-line react-hooks/exhaustive-deps

  const portrait = typeof window !== 'undefined' && innerHeight > innerWidth
  if (phase === 'done' || !art) return null

  const fr = Math.min(f, 56)
  const scene = <Scene f={fr} art={art} portrait={portrait} />

  if (phase === 'out') {
    // the frame tears across: two halves, each with a strip of white paper fibre along the rip
    const r = rng(5), pts: [number, number][] = []
    let d = 0
    for (let i = 0; i <= 64; i++) { d = d * 0.8 + (r() - 0.5) * 1.6; pts.push([i * (100 / 64), 52 + d * 1.6 + (r() < 0.05 ? -1.2 : 0)]) }
    const half = (top: boolean, off: number) => {
      const line = pts.map(([x, y]) => `${x}% ${(y + (top ? off : -off)).toFixed(2)}%`)
      return `polygon(${top ? `0 0, 100% 0, ${[...line].reverse().join(', ')}` : `${line.join(', ')}, 100% 100%, 0 100%`})`
    }
    const halfStyle = (top: boolean): React.CSSProperties => ({ clipPath: half(top, 0.9), background: FIBRE, animation: `${top ? 'tear-up' : 'tear-down'} ${TEAR}ms cubic-bezier(0.7, 0, 0.2, 1) forwards` })
    return (
      <div aria-hidden className="intro theme-dark-scope fixed inset-0 z-[100] overflow-hidden" style={{ background: 'transparent' }}>
        {[true, false].map((top) => (
          <div key={String(top)} className="absolute inset-0" style={halfStyle(top)}>
            <div className="absolute inset-0" style={{ clipPath: half(top, 0) }}>{scene}</div>
          </div>
        ))}
      </div>
    )
  }
  return <div aria-hidden className="intro theme-dark-scope fixed inset-0 z-[100] overflow-hidden">{scene}</div>
}

function Scene({ f, art, portrait }: { f: number; art: { band: string; card: string; grain: string }; portrait: boolean }) {
  const card = f >= 26                                       // the cut from the strip to the torn-paper card
  const boil = Math.floor(f / 3)                             // paper and lines are "re-placed" every 3 frames

  // strip slaps in (f0-5), stays until the cut
  const bandH = pick(f, 0, [0, 70, 230, 380, 352, 362])
  // carton drops in and lands with a squash (f4-9)
  const dropY = pick(f, 4, [-560, -560, -230, -50, 16, -8, 0])
  const squash = f === 8 ? 0.93 : 1
  // ink bar slides out of the carton (f15-21) and snaps (f23)
  const slide = Math.max(0, Math.min(1, (f - 15) / 6))
  const snap = f >= 23 ? Math.min(1, (f - 22) / 3) : 0
  // camera: small knocks on impacts, a stepped push-in on the label at the end
  const knock = f === 8 ? [0, 6] : f === 23 ? [-4, 3] : f === 26 ? [5, -4] : f === 27 ? [-2, 2] : [0, 0]
  const push = 1 + 0.17 * Math.max(0, Math.min(1, (f - 38) / 16)) ** 1.6
  const cx = 440, cy = 330

  const vb = portrait ? '70 0 860 700' : '0 0 1000 700'
  return (
    <div className="absolute inset-0" style={{ background: NIGHT }}>
      <svg viewBox={vb} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" style={{ overflow: 'visible' }}>
        <defs>
          <pattern id="wc-band" patternUnits="userSpaceOnUse" width="1000" height="700"><image href={art.band} width="1000" height="700" /></pattern>
          <pattern id="wc-card" patternUnits="userSpaceOnUse" width="1000" height="700"><image href={art.card} width="1000" height="700" /></pattern>
          <filter id="ink-boil" x="-10%" y="-20%" width="120%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed={1 + (boil % 4) * 3} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="paper-shadow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="8" stdDeviation="9" floodColor="#000" floodOpacity="0.55" /></filter>
        </defs>

        <g transform={`translate(${knock[0]} ${knock[1]}) translate(${cx} ${cy}) scale(${push}) translate(${-cx} ${-cy})`}>
          {!card && bandH > 0 && (
            <rect x={-3000} y={350 - bandH / 2 + jit(boil, 1, 1.5)} width={7000} height={bandH} fill="url(#wc-band)" />
          )}
          {card && <TornCard boil={boil} />}

          {/* ink sparkles */}
          <Sparkle x={168} y={468} s={pop(f, 11)} rot={jit(boil, 3, 9)} />
          <Sparkle x={838} y={222} s={pop(f, 13) * 0.8} rot={jit(boil, 4, 9)} lime />
          {card && <Sparkle x={812} y={548} s={pop(f, 31) * 0.55} rot={jit(boil, 5, 9)} />}

          {dropY > -500 && (
            <g transform={`translate(${450 + jit(boil, 6, 1.2)} ${330 + dropY + jit(boil, 7, 1.2)}) rotate(${-12 + jit(boil, 8, 0.6)}) scale(1 ${squash})`} filter="url(#ink-boil)">
              <InkBar slide={slide} snap={snap} f={f} />
              <Carton />
            </g>
          )}

          {card && <Stamp s={pick(f, 40, [0, 1.7, 0.9, 1.04, 1])} />}
        </g>
      </svg>
      {/* film grain (jumps every frame) and a soft vignette */}
      <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: `url(${art.grain})`, backgroundPosition: `${jit(f, 9, 90).toFixed(0)}px ${jit(f, 10, 90).toFixed(0)}px`, opacity: 0.26 }} />
      <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,0.38) 100%)' }} />
    </div>
  )
}

/** Three sheets of torn paper, re-placed slightly every few frames like hand-moved stop-motion. */
function TornCard({ boil }: { boil: number }) {
  const v = boil % 3, layer = (k: number, x0: number, y0: number, x1: number, y1: number, fill: string, rot: number, dx: number, dy: number) => (
    <g transform={`translate(${500 + dx + jit(boil, k, 2.5)} ${350 + dy + jit(boil, k + 50, 2.5)}) rotate(${rot + jit(boil, k + 90, 0.35)})`}>
      <path d={torn(x0 - 6, y0 - 6, x1 + 6, y1 + 6, 7, 300 + k * 17 + v)} fill={FIBRE} />
      <path d={torn(x0, y0, x1, y1, 6, 400 + k * 17 + v)} fill={fill} />
    </g>
  )
  return (
    <g filter="url(#paper-shadow)">
      {layer(1, -478, -268, 470, 262, 'url(#wc-card)', -1.3, -10, 8)}
      {layer(2, -486, -292, 452, -196, LIME, 0.9, 6, 0)}
      {layer(3, -456, -258, 458, 248, 'url(#wc-card)', 0.2, 0, 0)}
      {layer(4, -470, 196, 430, 262, 'url(#wc-card)', -0.6, -4, 4)}
    </g>
  )
}

function Sparkle({ x, y, s, rot, lime }: { x: number; y: number; s: number; rot: number; lime?: boolean }) {
  if (s <= 0) return null
  return <path d={STAR} fill={lime ? LIME : INK} stroke={lime ? INK : 'none'} strokeWidth={lime ? 3 : 0} strokeLinejoin="round" transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`} />
}

const line = { stroke: INK, strokeWidth: 4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

/** The hand-inked KLAY carton (3/4 view), drawn around its own centre. */
function Carton() {
  return (
    <g>
      {/* top and end faces */}
      <path d="M-262 -72 L-218 -114 L304 -114 L262 -72Z" fill={TOP} {...line} />
      <path d="M262 -72 L304 -114 L304 28 L262 72Z" fill={CREAM_D} {...line} />
      <path d="M272 -40 L294 -62 L294 -6 L272 16Z" fill={INK} />
      {/* front face */}
      <path d="M-262 -72 L262 -72 L262 72 L-262 72Z" fill={CREAM} {...line} />
      {/* red panel with the cart mark */}
      <path d="M-262 -72 L-140 -72 C-120 -20 -128 30 -150 72 L-262 72Z" fill={PANEL} {...line} strokeWidth={3} />
      <circle cx={-204} cy={0} r={44} fill={PAPER} {...line} strokeWidth={3} />
      <image href="/brand/klay-mark.svg" x={-236} y={-33} width={64} height={66} />
      {/* name, in the brand's pixel type */}
      <text x={-108} y={16} fontFamily="'Press Start 2P', monospace" fontSize={58} fill={INK}>{site.brandName}</text>
      <text x={-106} y={50} fontFamily="'Inter Full', system-ui, sans-serif" fontWeight={800} fontSize={15} letterSpacing={3.2} fill={INK}>SOFTWARE &amp; AI STUDIO</text>
      <text x={-104} y={-44} fontFamily="'Inter Full', system-ui, sans-serif" fontWeight={800} fontSize={11.5} letterSpacing={2} fill={INK}>✦ BUILT TO MOVE YOU FORWARD ✦</text>
      {/* sparkle dots around the name */}
      <path d="M150 -40 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3Z M-122 -22 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2Z M128 34 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2Z" fill={INK} />
      {/* seal */}
      <ellipse cx={208} cy={14} rx={44} ry={30} fill={LIME} {...line} strokeWidth={3} transform="rotate(-14 208 14)" />
      <text x={208} y={10} textAnchor="middle" transform="rotate(-14 208 14)" fontFamily="'Inter Full', system-ui, sans-serif" fontWeight={900} fontSize={11} fill={INK} letterSpacing={1}>AI · WEB</text>
      <text x={208} y={25} textAnchor="middle" transform="rotate(-14 208 14)" fontFamily="'Inter Full', system-ui, sans-serif" fontWeight={900} fontSize={11} fill={INK} letterSpacing={1}>· APPS ·</text>
    </g>
  )
}

/** A thick ink bar that slides out of the carton's end, then snaps in two. */
function InkBar({ slide, snap, f }: { slide: number; snap: number; f: number }) {
  if (slide <= 0) return null
  const e = 1 - (1 - slide) ** 2
  const x = 300 + (40 - 300) * e, y = 0 + (132 - 0) * e, a = -8 * (1 - e)
  const halfBar = (left: boolean): ReactNode => {
    const sgn = left ? -1 : 1
    const d = left
      ? 'M-112 -17 L4 -17 L-3 -8 L5 -1 L-4 7 L3 17 L-112 17 Q-118 0 -112 -17Z'
      : 'M4 -17 L112 -17 Q118 0 112 17 L3 17 L-4 7 L5 -1 L-3 -8Z'
    const t = snap
    return (
      <g transform={`translate(${sgn * 20 * t} ${(left ? 8 : -6) * t}) rotate(${(left ? -15 : 21) * t} ${sgn * 6} 0)`}>
        <path d={d} fill={INK} stroke={INK} strokeWidth={3} strokeLinejoin="round" />
        <path d={left ? 'M-100 -6 L-20 -8 M-92 6 L-30 4' : 'M24 -7 L100 -5 M30 6 L96 7'} stroke="#3d3d3d" strokeWidth={2.4} strokeLinecap="round" fill="none" />
      </g>
    )
  }
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      {halfBar(true)}{halfBar(false)}
      {f >= 23 && f <= 26 && (
        <g>
          <path d="M0 -26 L0 -44 M16 -22 L30 -36 M-16 -22 L-30 -36 M18 24 L32 36 M-18 24 L-30 38" stroke={INK} strokeWidth={4} strokeLinecap="round" />
          <text x={-38} y={64} transform="rotate(-8 0 64)" fontFamily="'Inter Full', system-ui, sans-serif" fontWeight={900} fontStyle="italic" fontSize={26} fill={LIME} stroke={INK} strokeWidth={5} paintOrder="stroke">SNAP!</text>
        </g>
      )}
    </g>
  )
}

/** Rubber-stamped studio line, thumped onto the card. */
function Stamp({ s }: { s: number }) {
  if (s <= 0) return null
  return (
    <g transform={`translate(336 584) rotate(-4) scale(${s})`} opacity={s > 1.5 ? 0.5 : 0.92}>
      <rect x={-170} y={-27} width={340} height={54} rx={8} fill={LIME} stroke={INK} strokeWidth={3} />
      
      <text x={0} y={6} textAnchor="middle" fontFamily="'Inter Full', system-ui, sans-serif" fontWeight={900} fontSize={15} letterSpacing={2.6} fill={INK}>SOFTWARE &amp; AI DEVELOPMENT</text>
    </g>
  )
}
