import { useCallback, useEffect, useRef } from 'react'
import { useTheme } from '../hooks/useTheme'

// Drawing space (svg units). The lamp hangs from the top edge of the page; the pull cord hangs from the shade.
const DROP = 70   // cable length above the shade, so the lamp hangs clear of the nav bar
const CX = 60, CORD_X = 74, ATT_Y = 104 + DROP, REST = 52, MAX = 84, THRESH = 40, VB_H = 262 + DROP

/**
 * Pendant lamp with a ball-chain pull cord. Drag the knob down past the threshold and let go: the whole site switches theme.
 * Plain pointer events + a small spring integrator (rAF only while something is moving). The knob alone captures touch,
 * so scrolling everywhere else is untouched.
 */
export default function PullLamp() {
  const { theme, toggle } = useTheme()
  const svg = useRef<SVGSVGElement>(null)
  const lamp = useRef<SVGGElement>(null)
  const cord = useRef<SVGPathElement>(null)
  const beads = useRef<SVGPathElement>(null)
  const knob = useRef<SVGGElement>(null)
  const bulb = useRef<SVGGElement>(null)
  const s = useRef({ y: 0, vy: 0, x: 0, vx: 0, a: 0, av: 0, drag: false, ty: 0, tx: 0, armed: false, raf: 0, last: 0, id: -1, sy: 0, sx: 0, reduce: false })
  const themeFn = useRef(toggle); themeFn.current = toggle

  const draw = useCallback(() => {
    const st = s.current
    const rad = (st.a * Math.PI) / 180
    // attach point on the (swinging) shade
    const ox = CORD_X - CX, oy = ATT_Y
    const ax = CX + ox * Math.cos(rad) - oy * Math.sin(rad), ay = ox * Math.sin(rad) + oy * Math.cos(rad)
    const hx = CORD_X + st.x, hy = ATT_Y + REST + st.y
    const bow = (hx - ax) * 0.55 + st.vx * 0.015
    const d = `M${ax.toFixed(2)} ${ay.toFixed(2)} Q${((ax + hx) / 2 + bow).toFixed(2)} ${((ay + hy) / 2).toFixed(2)} ${hx.toFixed(2)} ${hy.toFixed(2)}`
    cord.current?.setAttribute('d', d); beads.current?.setAttribute('d', d)
    knob.current?.setAttribute('transform', `translate(${hx.toFixed(2)} ${hy.toFixed(2)}) rotate(${(-(hx - ax) * 0.5).toFixed(2)})`)
    lamp.current?.setAttribute('transform', `rotate(${st.a.toFixed(3)} ${CX} 0)`)
  }, [])

  const loop = useCallback((now: number) => {
    const st = s.current
    const dt = Math.min(0.032, (now - st.last) / 1000 || 0.016); st.last = now
    if (st.drag) {
      const ny = st.ty, prev = st.y
      st.y = ny; st.vy = (ny - prev) / dt
      st.x += (st.tx - st.x) * Math.min(1, 22 * dt)
      st.av += (-st.x * 0.9 - st.a * 3) * dt * 6          // the lamp leans toward whichever side you pull
    } else {
      // springs: cord returns with a little overshoot, lamp swings and settles
      const n = 2, h = dt / n
      for (let i = 0; i < n; i++) {
        st.vy += (-300 * st.y - 11 * st.vy) * h; st.y += st.vy * h
        st.vx += (-260 * st.x - 9 * st.vx) * h; st.x += st.vx * h
      }
    }
    st.av += (-90 * st.a - 3.2 * st.av) * dt; st.a += st.av * dt
    if (st.a > 9) st.a = 9; if (st.a < -9) st.a = -9
    draw()
    const still = !st.drag && Math.abs(st.y) < 0.04 && Math.abs(st.vy) < 0.1 && Math.abs(st.x) < 0.04 && Math.abs(st.vx) < 0.1 && Math.abs(st.a) < 0.02 && Math.abs(st.av) < 0.1
    if (still) { st.y = st.x = st.a = st.vy = st.vx = st.av = 0; draw(); st.raf = 0; return }
    st.raf = requestAnimationFrame(loop)
  }, [draw])

  const wake = useCallback(() => { const st = s.current; if (!st.raf) { st.last = performance.now(); st.raf = requestAnimationFrame(loop) } }, [loop])

  const flick = useCallback(() => {
    const el = bulb.current; if (!el) return
    el.classList.remove('lamp-flick'); void el.getBoundingClientRect(); el.classList.add('lamp-flick')
  }, [])

  const fire = useCallback(() => {
    const r = bulb.current?.getBoundingClientRect()
    flick(); themeFn.current(r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined)
  }, [flick])

  useEffect(() => {
    s.current.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    draw()
    return () => cancelAnimationFrame(s.current.raf)
  }, [draw])

  const scale = () => (svg.current ? svg.current.getBoundingClientRect().width / 120 : 1)
  const rubber = (d: number) => MAX * (1 - Math.exp(-Math.max(0, d) / MAX * 1.15))   // gets stiffer the harder you pull

  const down = (e: React.PointerEvent) => {
    const st = s.current
    if (e.pointerType === 'mouse' && e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId); e.preventDefault()
    st.drag = true; st.id = e.pointerId; st.sy = e.clientY; st.sx = e.clientX; st.ty = st.y; st.tx = st.x; st.armed = false
    wake()
  }
  const move = (e: React.PointerEvent) => {
    const st = s.current
    if (!st.drag || e.pointerId !== st.id) return
    const k = scale()
    st.ty = rubber((e.clientY - st.sy) / k)
    st.tx = Math.max(-9, Math.min(9, (e.clientX - st.sx) / k * 0.3))     // a little lateral give only; no drifting
    const armed = st.ty >= THRESH
    if (armed !== st.armed) { st.armed = armed; if (armed) { st.av += 18; flick() } }   // mechanical "click" as it passes the threshold
  }
  const up = (e: React.PointerEvent) => {
    const st = s.current
    if (!st.drag || e.pointerId !== st.id) return
    st.drag = false; st.id = -1
    try { e.currentTarget.releasePointerCapture(e.pointerId) } catch { /* already released */ }
    if (st.armed) { st.av -= 22; fire() }
    st.armed = false; wake()
  }
  const key = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'ArrowDown') return
    e.preventDefault()
    const st = s.current
    if (!st.reduce) { st.y = THRESH + 14; st.vy = 0; st.av -= 16; wake() }
    fire()
  }

  const dark = theme === 'dark'
  return (
    <div className="pull-lamp" data-theme-lamp>
      <svg ref={svg} viewBox={`0 0 120 ${VB_H}`} width="100%" overflow="visible" role="presentation" className="block">
        <defs>
          <radialGradient id="lamp-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffd9a3" stopOpacity={dark ? 0.5 : 0.62} /><stop offset="100%" stopColor="#ffd9a3" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="lamp-sheen" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.28" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.22" /></linearGradient>
        </defs>
        <g ref={lamp}>
          <rect x={CX - 8} y="0" width="16" height="5" rx="1.5" style={{ fill: 'var(--c-muted)' }} />
          <line x1={CX} y1="4" x2={CX} y2={56 + DROP} style={{ stroke: 'var(--c-muted)' }} strokeWidth="1.6" />
          <g transform={`translate(0 ${DROP})`}>
          <g ref={bulb}>
            <circle cx={CX} cy="112" r="40" fill="url(#lamp-glow)" className="lamp-glow" />
            <ellipse cx={CX} cy="106" rx="8" ry="6.5" fill="#ffe7bd" />
          </g>
          <rect x={CX - 5} y="52" width="10" height="9" rx="2" style={{ fill: 'var(--c-muted)' }} />
          <path d={`M${CX - 34} 104 C${CX - 34} 78 ${CX - 17} 60 ${CX} 60 C${CX + 17} 60 ${CX + 34} 78 ${CX + 34} 104 Z`} style={{ fill: 'var(--c-fg)' }} />
          <path d={`M${CX - 34} 104 C${CX - 34} 78 ${CX - 17} 60 ${CX} 60 C${CX + 17} 60 ${CX + 34} 78 ${CX + 34} 104 Z`} fill="url(#lamp-sheen)" />
          <ellipse cx={CX} cy="104" rx="34" ry="4.2" style={{ fill: 'var(--c-fg)' }} />
          <ellipse cx={CX} cy="104.6" rx="30" ry="2.6" fill="#ffe7bd" opacity="0.9" />
          <circle cx={CORD_X} cy={104 + 1.5} r="2.2" style={{ fill: 'var(--c-muted)' }} />
          </g>
        </g>
        <path ref={cord} fill="none" style={{ stroke: 'var(--c-muted)' }} strokeWidth="0.8" strokeLinecap="round" />
        <path ref={beads} fill="none" style={{ stroke: 'var(--c-muted)' }} strokeWidth="2.6" strokeLinecap="round" strokeDasharray="0.01 4.2" />
        <g ref={knob} className="lamp-knob" role="switch" aria-checked={dark} tabIndex={0} aria-label="Dark mode. Pull the cord down, or press Enter."
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
          <rect x="-24" y="-14" width="48" height="58" fill="transparent" />   {/* generous touch target */}
          <rect x="-2.6" y="-3" width="5.2" height="18" rx="2.6" style={{ fill: 'var(--c-fg)' }} />
          <circle cx="0" cy="17" r="3.4" style={{ fill: 'var(--c-fg)' }} />
        </g>
      </svg>
    </div>
  )
}
