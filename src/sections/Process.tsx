import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import { steps, processIntro } from '../config/process'

/** Horizontal rail on desktop, vertical rail on mobile. Same markup, the rail flips with breakpoints. */
export default function Process() {
  return (
    <section id="process" aria-labelledby="process-title" className="border-t border-line bg-midnight px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto max-w-[1600px]">
        <SectionHeading id="process-title" index="05" label="Process" title={processIntro.heading} />
        <ol className="relative mt-16 grid gap-0 md:mt-24 md:grid-cols-4">
          <span aria-hidden className="absolute bottom-3 left-[7px] top-3 w-px bg-line md:bottom-auto md:left-0 md:right-0 md:top-[7px] md:h-px md:w-auto" />
          {steps.map((s, i) => (
            <Reveal as="li" key={s.id} delay={i * 90} className="relative pb-12 pl-10 last:pb-0 md:pb-0 md:pl-0 md:pr-8 md:pt-12">
              <span aria-hidden className="absolute left-0 top-1 h-[15px] w-[15px] rounded-full border border-ink bg-midnight md:top-0" />
              <p className="text-sm tabular-nums text-muted">{s.id}</p>
              <h3 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">{s.title}</h3>
              <p className="mt-3 max-w-xs leading-relaxed text-muted">{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
