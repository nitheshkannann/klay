import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/**
 * Inertial smooth scrolling (Lenis). A mouse wheel moves the page in ~100 px notches; Lenis eases toward the target
 * instead, so the page glides. It runs on GSAP's ticker, so every ScrollTrigger scene (pins, the film, the carousels)
 * updates in the same frame as the scroll — no lag or double movement.
 *  - touch screens keep native scrolling (already smooth there, and it keeps momentum + rubber-banding),
 *  - prefers-reduced-motion: not started at all,
 *  - paused while the launch intro is on screen (html.intro-on), and for elements with data-lenis-prevent.
 */
let lenis: Lenis | null = null

export function initSmoothScroll() {
  if (lenis || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: false, anchors: false })
  lenis.on('scroll', ScrollTrigger.update)
  if (import.meta.env.DEV) (window as unknown as { __lenis: Lenis }).__lenis = lenis
  gsap.ticker.add((time) => lenis?.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)

  const html = document.documentElement
  const sync = () => { if (html.classList.contains('intro-on')) lenis?.stop(); else lenis?.start() }
  new MutationObserver(sync).observe(html, { attributes: true, attributeFilter: ['class'] })
  sync()
}

/** Scroll to a y position (px): eased through Lenis when it runs, native otherwise. */
export function smoothScrollTo(top: number, opts: { immediate?: boolean } = {}) {
  if (lenis) lenis.scrollTo(top, { duration: opts.immediate ? 0 : 1.25, immediate: opts.immediate, force: true })
  else window.scrollTo({ top, behavior: opts.immediate ? 'auto' : 'smooth' })
}
