import PrimaryButton from '../components/PrimaryButton'
import GooButton from '../components/GooButton'
import { hero } from '../config/hero'
import Crowd from '../components/Crowd'
import { services } from '../config/services'

/** Clean, typographic hero. Pure CSS entrance (staggered), no 3D here. */
export default function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="relative flex min-h-[100svh] flex-col bg-midnight px-5 pt-24 md:px-10" style={{ ['--crowd' as string]: 'clamp(180px, 32vh, 300px)' }}>
      <div className="mx-auto flex w-full max-w-[1600px] relative z-10 flex flex-1 flex-col justify-end pb-[calc(var(--crowd)*0.86)]">
        <p className="enter mb-8 text-xs font-medium uppercase tracking-[0.3em] text-muted" style={{ ['--d' as string]: '0ms' }}>{hero.eyebrow}</p>
        <h1 id="hero-title" className="text-[clamp(2.3rem,5.6vw,6.9rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">
          {hero.headline.map((l, i) => (
            <span key={l} className="block overflow-hidden pb-[0.06em]">
              <span className="enter block" style={{ ['--d' as string]: `${120 + i * 120}ms` }}>{l}</span>
            </span>
          ))}
        </h1>
        <div className="mt-9 grid gap-10 lg:grid-cols-[minmax(0,34rem)_1fr] lg:items-end">
          <p className="enter text-lg leading-relaxed text-muted md:text-xl" style={{ ['--d' as string]: '560ms' }}>{hero.text}</p>
          <div className="enter flex flex-wrap gap-3 lg:justify-end" style={{ ['--d' as string]: '700ms' }}>
            <GooButton><PrimaryButton to={hero.primary.id} size="lg">{hero.primary.label}</PrimaryButton></GooButton>
            <PrimaryButton to={hero.secondary.id} size="lg" variant="secondary">{hero.secondary.label}</PrimaryButton>
          </div>
        </div>
        <ul className="enter mt-8 hidden grid-cols-6 border-t border-line pt-5 text-xs uppercase tracking-[0.18em] text-muted lg:grid" style={{ ['--d' as string]: '900ms' }} aria-label="Capabilities">
          {services.map((s) => <li key={s.id}>{s.title}</li>)}
        </ul>
      </div>
      <Crowd className="enter absolute inset-x-0 bottom-0 z-0 h-[var(--crowd)]" />
    </section>
  )
}
