import { useEffect, useState } from 'react'
import { Menu, Phone, X } from 'lucide-react'
import BrandLogo from './BrandLogo'
import PrimaryButton from './PrimaryButton'
import { site } from '../config/site'
import { contact } from '../config/contact'
import { scrollToId } from '../animation/scrollControl'
import { useActiveSection } from '../hooks/useActiveSection'

const ids = site.nav.map((n) => n.id)
const callLabel = `${site.ctaLabel}: call ${contact.phone}`

export default function Navbar() {
  const [solid, setSolid] = useState(false)
  const [open, setOpen] = useState(false)
  const active = useActiveSection(ids)

  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest('[data-menu]')) setOpen(false) }
    const scroll = () => setOpen(false)
    window.addEventListener('keydown', esc); document.addEventListener('pointerdown', away); window.addEventListener('scroll', scroll, { passive: true })
    return () => { window.removeEventListener('keydown', esc); document.removeEventListener('pointerdown', away); window.removeEventListener('scroll', scroll) }
  }, [open])

  const go = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); setOpen(false); setTimeout(() => scrollToId(id), open ? 60 : 0) }

  return (
    <header data-menu className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${solid ? 'bg-midnight/95' : 'bg-transparent'}`}>
      <nav className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-5 md:px-10" aria-label="Primary">
        <a href="#top" onClick={go('top')} aria-label={`${site.brandName} home`}><BrandLogo /></a>
        <div className="flex items-center gap-6">
          <ul className="hidden items-center gap-6 xl:flex">
            {site.nav.map((n) => (
              <li key={n.id}>
                <a href={`#${n.id}`} onClick={go(n.id)} aria-current={active === n.id ? 'true' : undefined}
                  className={`relative py-1 text-sm transition-colors duration-200 hover:text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:bg-ink after:transition-transform after:duration-300 ${active === n.id ? 'text-ink after:scale-x-100' : 'text-muted after:scale-x-0'}`}>
                  {n.label}
                </a>
              </li>
            ))}
          </ul>
          {/* LET'S TALK calls us; hovering (or focusing) it shows the number for anyone who'd rather dial it */}
          <span className="group relative inline-flex">
            <PrimaryButton href={contact.phoneHref} size="sm" aria-label={callLabel}>
              <Phone size={13} strokeWidth={2.5} aria-hidden="true" className="max-[359px]:hidden" />{site.ctaLabel}
            </PrimaryButton>
            <span aria-hidden="true" className="pointer-events-none absolute right-0 top-full mt-2 translate-y-1 whitespace-nowrap rounded-md bg-ink px-2.5 py-1 text-xs font-semibold tabular-nums text-midnight opacity-0 shadow-lg transition duration-200 group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100">
              {contact.phone}
            </span>
          </span>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-lg border border-line xl:hidden" aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>
      <div id="mobile-menu" hidden={!open} className="menu-pop absolute right-5 top-[3.6rem] max-h-[calc(100svh-5rem)] w-[min(20rem,calc(100vw-2.5rem))] origin-top-right overflow-y-auto rounded-2xl border border-ink/15 bg-surface px-5 pb-5 shadow-2xl shadow-black/70 md:right-10 xl:hidden">
        <ul className="py-2">
          {site.nav.map((n, i) => (
            <li key={n.id} className="menu-item border-b border-line" style={{ animationDelay: `${120 + i * 55}ms` }}>
              <a href={`#${n.id}`} onClick={go(n.id)} aria-current={active === n.id ? 'true' : undefined}
                className={`flex items-center justify-between py-3.5 text-xl font-bold ${active === n.id ? 'text-ink' : 'text-muted'}`}>{n.label}</a>
            </li>
          ))}
        </ul>
        <div className="menu-item mt-4" style={{ animationDelay: `${120 + site.nav.length * 55}ms` }}>
          <PrimaryButton href={contact.phoneHref} size="lg" className="w-full" aria-label={callLabel} onClick={() => setOpen(false)}>
            <Phone size={16} strokeWidth={2.5} aria-hidden="true" />{site.ctaLabel}
          </PrimaryButton>
          <p aria-hidden="true" className="mt-2 text-center text-xs tabular-nums text-muted">{contact.phone}</p>
        </div>
      </div>
    </header>
  )
}
