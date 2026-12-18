import { ArrowUpRight } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import PrimaryButton from '../components/PrimaryButton'
import { services, servicesIntro } from '../config/services'

/** Asymmetric: sticky heading on the left, numbered rows on the right. Row hover lifts the title and nudges the arrow. */
export default function Services() {
  return (
    <section id="services" aria-labelledby="services-title" className="bg-midnight px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto grid max-w-[1600px] gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <SectionHeading id="services-title" index="01" label="Services" title={servicesIntro.heading} text={servicesIntro.text} />
          <Reveal delay={150} className="mt-10"><PrimaryButton to="contact" size="lg">START A PROJECT</PrimaryButton></Reveal>
        </div>
        <ol className="border-t border-line">
          {services.map((s, i) => (
            <Reveal as="li" key={s.id} delay={Math.min(i, 3) * 60} className="group border-b border-line">
              <div className="grid grid-cols-[3rem_1fr_auto] items-start gap-x-4 py-8 transition-[padding] duration-300 md:grid-cols-[4.5rem_1fr_auto] md:py-10 md:group-hover:pl-4">
                <span className="pt-2 text-sm tabular-nums text-muted transition-colors group-hover:text-ink">{s.id}</span>
                <div>
                  <h3 className="text-[clamp(1.6rem,3.2vw,2.8rem)] font-bold leading-tight tracking-tight text-ink/90 transition-colors group-hover:text-ink">{s.title}</h3>
                  <p className="mt-3 max-w-xl leading-relaxed text-muted">{s.description}</p>
                </div>
                <ArrowUpRight aria-hidden className="mt-2 text-muted transition duration-300 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-ink" />
              </div>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}
