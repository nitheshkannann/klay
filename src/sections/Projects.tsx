import { ArrowUpRight } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import PrimaryButton from '../components/PrimaryButton'
import { projects, projectsIntro, type Project } from '../config/projects'

/** Neutral wireframe preview used until a real screenshot (`image`) is provided. No invented UI content. */
function PlaceholderPreview({ i }: { i: number }) {
  return (
    <div aria-hidden className="relative h-full w-full bg-surface">
      <div className="absolute inset-x-[6%] top-[8%] flex items-center gap-1.5">
        <span className="h-2 w-2 rounded-full bg-line" /><span className="h-2 w-2 rounded-full bg-line" /><span className="h-2 w-2 rounded-full bg-line" />
        <span className="ml-3 h-2 w-1/3 rounded bg-line/70" />
      </div>
      <div className="absolute inset-x-[6%] top-[22%] space-y-3">
        <div className="h-5 w-3/5 rounded bg-ink/15" /><div className="h-5 w-2/5 rounded bg-ink/15" />
        <div className="mt-5 h-2.5 w-4/5 rounded bg-ink/[0.07]" /><div className="h-2.5 w-3/5 rounded bg-ink/[0.07]" />
      </div>
      <div className="absolute inset-x-[6%] bottom-[8%] grid grid-cols-3 gap-3">
        {[0, 1, 2].map((n) => <div key={n} className="h-[clamp(36px,7vw,90px)] rounded-md border border-line bg-ink/[0.03]" style={{ opacity: 1 - ((n + i) % 3) * 0.2 }} />)}
      </div>
    </div>
  )
}

function Card({ p, i, className = '', ratio }: { p: Project; i: number; className?: string; ratio: string }) {
  return (
    <Reveal as="article" className={`group ${className}`}>
      <div className={`relative overflow-hidden rounded-xl border border-line ${ratio}`}>
        <div className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-[1.03]">
          {p.image ? <img src={p.image} alt={`${p.name} preview`} loading="lazy" className="h-full w-full object-cover" /> : <PlaceholderPreview i={i} />}
        </div>
        {p.placeholder && <span className="absolute left-4 top-4 rounded border border-line bg-midnight/80 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-muted">Placeholder</span>}
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-muted">{String(i + 1).padStart(2, '0')} — {p.category}</p>
          <h3 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">{p.name}</h3>
          <p className="mt-3 max-w-xl leading-relaxed text-muted">{p.description}</p>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Technology stack">
            {p.stack.map((t) => <li key={t} className="rounded-full border border-line px-3 py-1 text-xs text-muted">{t}</li>)}
          </ul>
        </div>
        <div className="flex gap-4 text-sm">
          {p.url && <a href={p.url} className="inline-flex items-center gap-1 text-ink underline-offset-4 hover:underline" target="_blank" rel="noreferrer">Visit <ArrowUpRight size={14} /></a>}
          {p.caseStudyUrl && <a href={p.caseStudyUrl} className="inline-flex items-center gap-1 text-ink underline-offset-4 hover:underline">Case study <ArrowUpRight size={14} /></a>}
        </div>
      </div>
    </Reveal>
  )
}

/** Rhythm: one hero-sized project, then asymmetric 7/5 and 5/7 pairs. Data lives in config/projects.ts. */
export default function Projects() {
  const [first, ...rest] = projects
  const pairs: Project[][] = []
  for (let i = 0; i < rest.length; i += 2) pairs.push(rest.slice(i, i + 2))
  return (
    <section id="work" aria-labelledby="work-title" className="border-t border-line bg-midnight px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto max-w-[1600px]">
        <SectionHeading id="work-title" index="02" label="Work" title={projectsIntro.heading} text={projectsIntro.text} />
        <div className="mt-16 space-y-20 md:mt-24 md:space-y-28">
          {first && <Card p={first} i={0} ratio="aspect-[16/9] md:aspect-[21/9]" />}
          {pairs.map((pair, r) => (
            <div key={r} className="grid gap-14 md:grid-cols-12 md:gap-10">
              {pair.map((p, c) => {
                const wide = (r + c) % 2 === 0
                return <Card key={c} p={p} i={1 + r * 2 + c} ratio="aspect-[4/3]"
                  className={`${wide ? 'md:col-span-7' : 'md:col-span-5'} ${c === 1 ? 'md:mt-24' : ''}`} />
              })}
            </div>
          ))}
        </div>
        <Reveal className="mt-20 flex justify-center"><PrimaryButton to={projectsIntro.allUrl.replace('#', '')} size="lg">{projectsIntro.allLabel}</PrimaryButton></Reveal>
      </div>
    </section>
  )
}
