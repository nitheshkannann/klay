import { lazy, Suspense } from 'react'
import Reveal from '../components/Reveal'
import { whyUs } from '../config/whyus'
import { useReducedMotion } from '../hooks/useReducedMotion'

const WhyUsFilm = lazy(() => import('../hero/WhyUsFilm'))
const ReducedMotionContact = lazy(() => import('../hero/ReducedMotionContact'))

/** Short intro, then the pinned cinematic. The pin ends inside this section, so later sections scroll normally. */
export default function WhyUs() {
  const reduced = useReducedMotion()
  return (
    <section id="why-us" aria-labelledby="why-title" className="border-t border-line bg-midnight">
      <div className="mx-auto flex min-h-[70svh] max-w-[1600px] flex-col justify-center px-5 py-28 md:px-10">
        <Reveal>
          <p className="mb-6 flex items-center gap-4 text-xs font-medium uppercase tracking-[0.28em] text-muted">
            <span className="text-ink">03</span><span className="h-px w-10 bg-line" /><span>{whyUs.eyebrow}</span>
          </p>
          <h2 id="why-title" className="max-w-5xl text-[clamp(2.6rem,7.2vw,7rem)] font-extrabold leading-[0.96] tracking-[-0.03em]">{whyUs.heading}</h2>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted md:text-xl">{whyUs.text}</p>
        </Reveal>
      </div>
      <Suspense fallback={<div className="h-[100svh] bg-midnight" />}>
        {reduced ? <ReducedMotionContact /> : <WhyUsFilm />}
      </Suspense>
    </section>
  )
}
