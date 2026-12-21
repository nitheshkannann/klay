import { useEffect, useRef, useState } from 'react'
import { useBreakpoint } from '../hooks/useBreakpoint'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { useWarmup } from '../hooks/useWarmup'

/**
 * Wrapper for the particle bust. The Three.js code is a separate chunk, requested only when the box comes near the
 * viewport, so it costs nothing for visitors who never scroll this far.
 */
export default function ParticleBust({ className = '' }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null)
  const bp = useBreakpoint()
  const reduced = useReducedMotion()
  // starts after the film (delay) in an idle moment, or 1.5 screens before the box is reached; setup is time-sliced too
  const near = useWarmup(host, '150% 0px', 2500)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!near) return
    let dead = false, handle: { dispose(): void } | null = null
    import('./bustScene').then(({ createParticleBust }) =>
      createParticleBust(host.current!, { mobile: bp === 'mobile', reduced })
        .then((h) => { if (dead) h.dispose(); else { handle = h; setReady(true) } }))
      .catch((e) => console.warn('particle bust failed', e))
    return () => { dead = true; handle?.dispose(); setReady(false) }
  }, [near, bp, reduced])

  return (
    <div ref={host} aria-hidden
      className={`relative touch-pan-y select-none transition-opacity duration-1000 ${ready ? 'opacity-100' : 'opacity-0'} ${className}`} />
  )
}
