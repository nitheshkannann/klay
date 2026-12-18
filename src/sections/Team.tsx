import { useEffect, useRef, useState } from 'react'
import { Globe, User } from 'lucide-react'
import { Github, Linkedin } from '../components/SocialIcons'
import SectionHeading from '../components/SectionHeading'
import { team, teamIntro } from '../config/team'

type Member = (typeof team)[number]

/** Skeleton while the card "loads" (starts when scrolled into view), then the content reveals. Real images also wait for onLoad. */
function TeamCard({ m, i }: { m: Member; i: number }) {
  const ref = useRef<HTMLLIElement>(null)
  const [timerDone, setTimerDone] = useState(false)
  const [imgDone, setImgDone] = useState(!m.image)
  useEffect(() => {
    const el = ref.current; if (!el) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setTimerDone(true); return }
    let t: number
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { t = window.setTimeout(() => setTimerDone(true), 650 + (i % 4) * 140); io.disconnect() } }, { threshold: 0.15 })
    io.observe(el)
    return () => { io.disconnect(); clearTimeout(t) }
  }, [i])
  const ready = timerDone && imgDone
  return (
    <li ref={ref} className="group" aria-busy={!ready}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl border border-line bg-surface">
        {m.image && <img src={m.image} alt={`Portrait of ${m.name}`} loading="lazy" onLoad={() => setImgDone(true)} onError={() => setImgDone(true)} className={`h-full w-full object-cover grayscale transition duration-500 group-hover:scale-[1.03] group-hover:grayscale-0 ${ready ? 'opacity-100' : 'opacity-0'}`} />}
        {!m.image && <div aria-hidden className={`grid h-full w-full place-items-center text-line transition-all duration-500 group-hover:text-muted ${ready ? 'opacity-100' : 'opacity-0'}`}><User size={72} strokeWidth={1} /></div>}
        <div aria-hidden className={`skeleton absolute inset-0 transition-opacity duration-500 ${ready ? 'opacity-0' : 'opacity-100'}`} />
      </div>
      {!ready ? (
        <div aria-hidden className="mt-5 space-y-3">
          <div className="skeleton h-6 w-3/4 rounded" /><div className="skeleton h-3.5 w-2/5 rounded" />
          <div className="skeleton mt-4 h-4 w-full rounded" /><div className="skeleton h-4 w-5/6 rounded" />
        </div>
      ) : (
        <div className="card-in">
          <h3 className="mt-5 text-xl font-bold tracking-tight">{m.name}</h3>
          <p className="mt-1 text-sm uppercase tracking-[0.16em] text-muted">{m.role}</p>
          <p className="mt-3 leading-relaxed text-muted">{m.bio}</p>
          <div className="mt-4 flex gap-4 text-muted">
            {m.linkedin && <a href={m.linkedin} aria-label={`${m.name} on LinkedIn`} className="transition-colors hover:text-ink" target="_blank" rel="noreferrer"><Linkedin size={18} /></a>}
            {m.github && <a href={m.github} aria-label={`${m.name} on GitHub`} className="transition-colors hover:text-ink" target="_blank" rel="noreferrer"><Github size={18} /></a>}
            {m.portfolio && <a href={m.portfolio} aria-label={`${m.name}'s portfolio`} className="transition-colors hover:text-ink" target="_blank" rel="noreferrer"><Globe size={18} /></a>}
          </div>
        </div>
      )}
    </li>
  )
}

export default function Team() {
  return (
    <section id="crew" aria-labelledby="crew-title" className="border-t border-line bg-midnight px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto max-w-[1600px]">
        <SectionHeading id="crew-title" index="06" label="Our crew" title={teamIntro.heading} text={teamIntro.text} />
        <ul className="mt-16 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-4 md:mt-24">
          {team.map((m, i) => <TeamCard key={i} m={m} i={i} />)}
        </ul>
      </div>
    </section>
  )
}
