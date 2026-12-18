import PrimaryButton from '../components/PrimaryButton'
import GooButton from '../components/GooButton'
import { hero } from '../config/hero'
import { services } from '../config/services'

/** Clean, typographic hero. Pure CSS entrance (staggered), no 3D here. */
export default function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="relative flex min-h-[100svh] flex-col justify-end bg-midnight px-5 pb-10 pt-32 md:px-10 md:pb-14">
      <div className="mx-auto w-full max-w-[1600px]">
        <p className="enter mb-8 text-xs font-medium uppercase tracking-[0.3em] text-muted" style={{ ['--d' as string]: '0ms' }}>{hero.eyebrow}</p>
        <h1 id="hero-title" className="text-[clamp(2.3rem,6.3vw,7.6rem)] font-extrabold leading-[0.95] tracking-[-0.03em]">
          {hero.headline.map((l, i) => (
            <span key={l} className="block overflow-hidden pb-[0.06em]">
              <span className="enter block" style={{ ['--d' as string]: `${120 + i * 120}ms` }}>{l}</span>
            </span>
          ))}
        </h1>
        <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,34rem)_1fr] lg:items-end">
          <p className="enter text-lg leading-relaxed text-muted md:text-xl" style={{ ['--d' as string]: '560ms' }}>{hero.text}</p>
          <div className="enter flex flex-wrap gap-3 lg:justify-end" style={{ ['--d' as string]: '700ms' }}>
            <GooButton><PrimaryButton to={hero.primary.id} size="lg">{hero.primary.label}</PrimaryButton></GooButton>
            <PrimaryButton to={hero.secondary.id} size="lg" variant="secondary">{hero.secondary.label}</PrimaryButton>
          </div>
        </div>
        <ul className="enter mt-14 hidden grid-cols-6 border-t border-line pt-5 text-xs uppercase tracking-[0.18em] text-muted lg:grid" style={{ ['--d' as string]: '900ms' }} aria-label="Capabilities">
          {services.map((s) => <li key={s.id}>{s.title}</li>)}
        </ul>
      </div>
    </section>
  )
}
