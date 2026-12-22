import { Github, Linkedin } from './SocialIcons'
import BrandLogo from './BrandLogo'
import { contact } from '../config/contact'
import { site } from '../config/site'
import { services } from '../config/services'
import { useTheme } from '../hooks/useTheme'
import { scrollToId } from '../animation/scrollControl'

const col = 'text-xs font-medium uppercase tracking-[0.22em] text-muted'

export default function Footer() {
  const { theme, toggle } = useTheme()
  const go = (id: string) => (e: React.MouseEvent) => { e.preventDefault(); scrollToId(id) }
  return (
    <footer className="border-t border-line bg-midnight px-5 pb-10 pt-20 md:px-10">
      <div className="mx-auto grid max-w-[1600px] gap-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <BrandLogo className="!text-sm" />
          <p className="mt-6 max-w-sm leading-relaxed text-muted">{site.description}</p>
          <div className="mt-6 flex gap-4 text-muted">
            {contact.linkedin && <a href={contact.linkedin} aria-label="LinkedIn" target="_blank" rel="noreferrer" className="hover:text-ink"><Linkedin size={18} /></a>}
            {contact.github && <a href={contact.github} aria-label="GitHub" target="_blank" rel="noreferrer" className="hover:text-ink"><Github size={18} /></a>}
          </div>
        </div>
        <nav aria-label="Footer"><h2 className={col}>Navigate</h2>
          <ul className="mt-5 space-y-3">{site.nav.map((n) => <li key={n.id}><a href={`#${n.id}`} onClick={go(n.id)} className="text-muted transition-colors hover:text-ink">{n.label}</a></li>)}</ul></nav>
        <div><h2 className={col}>Services</h2>
          <ul className="mt-5 space-y-3">{services.map((s) => <li key={s.id}><a href="#services" onClick={go('services')} className="text-muted transition-colors hover:text-ink">{s.title}</a></li>)}</ul></div>
        <div><h2 className={col}>Contact</h2>
          <ul className="mt-5 space-y-3 text-muted">
            <li><a href={contact.mailHref} className="transition-colors hover:text-ink">{contact.email}</a></li>
            <li><a href={contact.phoneHref} className="transition-colors hover:text-ink">{contact.phone}</a></li>
            <li>{contact.location}</li>
          </ul>
          {contact.support.length > 0 && <>
            <h2 className={`${col} mt-8`}>Customer support</h2>
            <ul className="mt-5 space-y-3 text-muted">
              {contact.support.map((n) => <li key={n}><a href={contact.telHref(n)} aria-label={`Call customer support at ${n}`} className="tabular-nums transition-colors hover:text-ink">{n}</a></li>)}
            </ul>
          </>}
        </div>
      </div>
      <div className="mx-auto mt-16 flex max-w-[1600px] flex-col gap-2 border-t border-line pt-6 text-sm text-muted md:flex-row md:justify-between">
        <span>© {new Date().getFullYear()} {site.brandName}. All rights reserved.</span>
        <span className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <button type="button" onClick={() => toggle()} className="underline-offset-4 transition-colors hover:text-ink hover:underline" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>{theme === 'dark' ? 'Light' : 'Dark'} mode</button>
          <span>{contact.website}</span>
        </span>
      </div>
    </footer>
  )
}
