import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import { about } from '../config/about'

export default function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="border-t border-line bg-midnight px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto max-w-[1600px]">
        <SectionHeading id="about-title" index="04" label="About" title={about.heading} />
        <div className="mt-16 grid gap-16 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-24">
          <Reveal>
            {about.intro.map((p, i) => (
              <p key={i} className={i === 0 ? 'text-[clamp(1.5rem,2.8vw,2.6rem)] font-semibold leading-snug tracking-tight' : 'mt-8 max-w-2xl text-lg leading-relaxed text-muted'}>{p}</p>
            ))}
          </Reveal>
          <dl className="border-t border-line">
            {about.pillars.map((p, i) => (
              <Reveal key={p.title} delay={i * 80} className="grid gap-2 border-b border-line py-7 sm:grid-cols-[9rem_1fr] sm:gap-6">
                <dt className="text-sm font-semibold uppercase tracking-[0.18em]">{p.title}</dt>
                <dd className="leading-relaxed text-muted">{p.text}</dd>
              </Reveal>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
