import { useEffect, useState, type RefObject } from 'react'

/**
 * Decides when to start a heavy, lazy scene (3D film, particle bust). True as soon as EITHER
 *  - the element comes within `rootMargin` of the viewport (the visitor is about to see it), or
 *  - the page has loaded and the visitor has paused (no scrolling / pointer movement) for a moment.
 * The second case moves the one-time setup cost (parsing models, compiling shaders) into idle time, so it never lands
 * in the middle of a scroll. `delay` staggers several warm-ups so they don't all start in the same idle window.
 */
export function useWarmup(ref: RefObject<Element | null>, rootMargin = '100% 0px', delay = 0): boolean {
  const [go, setGo] = useState(false)
  useEffect(() => {
    if (go) return
    const el = ref.current
    if (!el) return
    let done = false
    const fire = () => { if (!done) { done = true; setGo(true) } }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) fire() }, { rootMargin })
    io.observe(el)

    let quietTimer = 0, idleHandle = 0
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    const arm = () => {
      clearTimeout(quietTimer)
      quietTimer = window.setTimeout(() => {
        if (document.documentElement.classList.contains('intro-on') || document.querySelector('.intro')) { arm(); return }   // never during the launch reveal
        idleHandle = ric ? ric(fire, { timeout: 1500 }) : window.setTimeout(fire, 0)
      }, 900 + delay)
    }
    const onActivity = () => { if (!done) arm() }
    const start = () => { arm(); window.addEventListener('scroll', onActivity, { passive: true }); window.addEventListener('pointermove', onActivity, { passive: true }) }
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start, { once: true })

    return () => {
      done = true; io.disconnect(); clearTimeout(quietTimer)
      const cic = (window as Window & { cancelIdleCallback?: (h: number) => void }).cancelIdleCallback
      if (idleHandle) { if (cic) cic(idleHandle); else clearTimeout(idleHandle) }
      window.removeEventListener('scroll', onActivity); window.removeEventListener('pointermove', onActivity); window.removeEventListener('load', start)
    }
  }, [ref, rootMargin, delay, go])
  return go
}
