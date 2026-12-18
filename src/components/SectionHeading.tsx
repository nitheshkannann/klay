import type { ReactNode } from 'react'
import Reveal from './Reveal'

export default function SectionHeading({ index, label, title, text, id, compact, className = '' }:
  { compact?: boolean; index?: string; label: string; title: ReactNode; text?: string; id: string; className?: string }) {
  return (
    <Reveal className={className}>
      <p className="mb-6 flex items-center gap-4 text-xs font-medium uppercase tracking-[0.28em] text-muted">
        {index && <span className="text-ink">{index}</span>}<span className="h-px w-10 bg-line" /><span>{label}</span>
      </p>
      <h2 id={id} className={`${compact ? 'text-[clamp(2.2rem,4.6vw,4.8rem)]' : 'text-[clamp(2.4rem,6vw,5.6rem)]'} font-extrabold leading-[0.98] tracking-tight`}>{title}</h2>
      {text && <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{text}</p>}
    </Reveal>
  )
}
