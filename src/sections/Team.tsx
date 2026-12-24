import { useState } from 'react'
import { Globe, User } from 'lucide-react'
import { Github, Linkedin } from '../components/SocialIcons'
import SectionHeading from '../components/SectionHeading'
import { team, teamIntro } from '../config/team'
import ParticleBust from '../crew/ParticleBust'

const MAX = 6   // avatars shown before collapsing the rest into "+N"

/** How far each avatar lifts, by distance from the hovered one: the hovered one rises most, its neighbours a little. */
const LIFT = [-16, -7, -2]
const SCALE = [1.1, 1.03, 1]

/**
 * Crew as an avatar group: overlapping portraits; hovering (or focusing / tapping) one lifts it with a springy overshoot and
 * gently lifts its neighbours too. The chosen member's details slide in below. Photos come from `image` in config/team.ts;
 * without one, a neutral silhouette is shown.
 */
export default function Team() {
  const shown = team.slice(0, MAX)
  const extra = team.length - shown.length
  const [hover, setHover] = useState<number | null>(null)
  const [active, setActive] = useState(0)
  const [dir, setDir] = useState(1)
  const lifted = hover ?? null
  const pick = (i: number) => { if (i === active) return; setDir(i > active ? 1 : -1); setActive(i) }
  const m = team[active]

  return (
    <section id="crew" aria-labelledby="crew-title" className="border-t border-line bg-midnight px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto grid max-w-[1600px] items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
        <div className="min-w-0">
        <SectionHeading id="crew-title" index="06" label="Our crew" title={teamIntro.heading} text={teamIntro.text} />

        <div className="crew-members mt-16 md:mt-24">
          <ul className="avatar-group flex items-center pt-5" aria-label="Team members" onPointerLeave={() => setHover(null)}>
            {shown.map((p, i) => {
              const d = lifted === null ? 99 : Math.abs(i - lifted)
              const lift = d < LIFT.length ? LIFT[d] : 0, sc = d < SCALE.length ? SCALE[d] : 1
              return (
                <li key={i} className="avatar-item" style={{ zIndex: lifted === i ? 30 : active === i ? 20 : 10 - i, transform: `translateY(${lift}px) scale(${sc})` }}>
                  <button type="button" aria-label={`${p.name}, ${p.role}`} aria-pressed={active === i}
                    onPointerEnter={(e) => { if (e.pointerType === 'mouse') { setHover(i); pick(i) } }}
                    onFocus={() => { setHover(i); pick(i) }} onBlur={() => setHover(null)}
                    onClick={() => pick(i)}
                    className={`avatar ${active === i ? 'is-active' : ''}`}>
                    {p.image
                      ? <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                      : <span aria-hidden className="grid h-full w-full place-items-center text-muted"><User className="h-[46%] w-[46%]" strokeWidth={1.25} /></span>}
                  </button>
                </li>
              )
            })}
            {extra > 0 && (
              <li className="avatar-item" style={{ zIndex: 0 }}>
                <span className="avatar grid place-items-center text-[0.95em] font-semibold text-ink" aria-label={`and ${extra} more`}>+{extra}</span>
              </li>
            )}
          </ul>

          {/* the selected member slides in from the side they were picked on */}
          <div aria-live="polite" className="relative mt-10 max-w-xl overflow-hidden md:mt-12">
            <div key={active} className={dir > 0 ? 'crew-in-r' : 'crew-in-l'}>
              <p className="text-xs uppercase tracking-[0.22em] text-muted">{String(active + 1).padStart(2, '0')} / {String(team.length).padStart(2, '0')}</p>
              <h3 className="mt-3 text-[clamp(1.6rem,3vw,2.4rem)] font-bold leading-tight tracking-tight">{m.name}</h3>
              <p className="mt-1 text-sm uppercase tracking-[0.16em] text-muted">{m.role}</p>
              <p className="mt-4 leading-relaxed text-muted">{m.bio}</p>
              <div className="mt-5 flex gap-4 text-muted">
                {m.linkedin && <a href={m.linkedin} aria-label={`${m.name} on LinkedIn`} className="transition-colors hover:text-ink" target="_blank" rel="noreferrer"><Linkedin size={18} /></a>}
                {m.github && <a href={m.github} aria-label={`${m.name} on GitHub`} className="transition-colors hover:text-ink" target="_blank" rel="noreferrer"><Github size={18} /></a>}
                {m.portfolio && <a href={m.portfolio} aria-label={`${m.name}'s portfolio`} className="transition-colors hover:text-ink" target="_blank" rel="noreferrer"><Globe size={18} /></a>}
              </div>
            </div>
          </div>
        </div>
        </div>
        {/* particle bust: move the pointer through it to scatter it */}
        <ParticleBust className="h-[min(62vh,440px)] w-full cursor-crosshair lg:h-[min(82vh,720px)]" />
      </div>
    </section>
  )
}
