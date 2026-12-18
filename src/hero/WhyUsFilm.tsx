import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { buildTimeline } from '../animation/timeline'
import { hooks } from '../animation/sceneState'
import { scrollToId } from '../animation/scrollControl'
import { useBreakpoint } from '../hooks/useBreakpoint'
import { contact } from '../config/contact'
import BrandLogo from '../components/BrandLogo'
import TextOverlays from './TextOverlays'

const SceneCanvas = lazy(() => import('./SceneCanvas'))

/**
 * The pinned, scroll-scrubbed cinematic. Lives inside the Why Us section:
 *  - the ScrollTrigger is scoped to this wrapper (start/end relative to it), pinned stage only,
 *  - the 3D chunk is requested only when the wrapper is within one viewport of the screen,
 *  - gsap.context() reverts the timeline + ScrollTrigger on unmount (no duplicates in StrictMode / breakpoint changes).
 */
export default function WhyUsFilm() {
  const wrap = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const bp = useBreakpoint()
  const mobile = bp === 'mobile'
  const [near, setNear] = useState(false)
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  useLayoutEffect(() => {
    const ctx = gsap.context(() => { buildTimeline(wrap.current!, stage.current!, mobile) }, wrap)
    return () => { ctx.revert(); hooks.scrollTrigger = null }
  }, [mobile])

  // lazy-load the 3D scene shortly before the film reaches the viewport
  useEffect(() => {
    const el = wrap.current!
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '100% 0px 100% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // fonts / images above can change layout: keep the trigger positions correct
  useEffect(() => {
    const refresh = () => ScrollTrigger.refresh()
    document.fonts?.ready.then(refresh)
    window.addEventListener('load', refresh)
    return () => window.removeEventListener('load', refresh)
  }, [])

  return (
    <div ref={wrap} className="theme-dark-scope relative bg-midnight" data-film>
      <div ref={stage} className="relative h-[100svh] w-full overflow-hidden bg-midnight">
        {near && (
          <Suspense fallback={null}>
            <SceneCanvas mobile={mobile} lookYOffset={mobile ? 0.55 : bp === 'tablet' ? 0.05 : 0} onReady={onReady} />
          </Suspense>
        )}
        {!ready && (
          <div role="status" aria-label="Loading animation" className="absolute inset-0 z-[5] flex flex-col items-center justify-center gap-6 bg-midnight">
            <BrandLogo className="!text-sm" />
            <div className="h-px w-40 overflow-hidden bg-line"><div className="h-full w-1/3 animate-[load_1.2s_ease-in-out_infinite] bg-ink" /></div>
          </div>
        )}
        <TextOverlays mobile={mobile} />
        {/* Real, keyboard-reachable link positioned over the on-screen button in the final frame */}
        <a ref={(el) => { hooks.contactLink = el }} href="#contact" onClick={(e) => { e.preventDefault(); scrollToId('contact') }}
          aria-label={`${contact.ctaLabel.replace(' →', '')} — go to the contact form`}
          className="absolute left-0 top-0 z-20 rounded-2xl" style={{ visibility: 'hidden' }} />
      </div>
    </div>
  )
}
