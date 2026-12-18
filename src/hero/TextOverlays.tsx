import { BEATS } from '../config/timeline'

function parse(text: string) {
  let em = false
  return text.split('|').map((line) =>
    line.split(' ').filter(Boolean).map((raw) => {
      if (raw.startsWith('[')) em = true
      const word = raw.replace(/[[\]]/g, '')
      const out = { word, em }
      if (raw.endsWith(']')) em = false
      return out
    }),
  )
}

/** Large word-by-word statements. Animated by the master timeline (never independently). */
export default function TextOverlays({ mobile }: { mobile: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      {BEATS.map((b) => (
        <h2 key={b.id} data-beat={b.id} aria-label={b.text.replace(/[[\]]/g, '').replace('|', ' ')}
          className={`absolute font-extrabold leading-[1.02] tracking-tight ${mobile
            ? 'inset-x-5 top-[11%] text-[clamp(1.7rem,8.5vw,2.6rem)]'
            : 'left-[clamp(24px,6vw,110px)] top-1/2 max-w-[34vw] -translate-y-1/2 text-[clamp(2.4rem,4.6vw,5.2rem)]'}`}>
          {parse(b.text).map((line, i) => (
            <span key={i} className="block">
              {line.map((w, j) => (
                <span key={j} data-word style={{ opacity: 0, visibility: 'hidden' }}
                  className={`mr-[0.25em] inline-block ${w.em ? 'text-ink' : 'text-muted'}`}>{w.word}</span>
              ))}
            </span>
          ))}
        </h2>
      ))}
      <div data-scroll-hint className="absolute inset-x-0 bottom-8 text-center text-[11px] font-medium uppercase tracking-[0.3em] text-muted">Scroll</div>
    </div>
  )
}
