import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AppWindow, Bot, Check, ChevronDown, Globe, MessageCircle, Smartphone, Sparkles, Workflow, type LucideIcon } from 'lucide-react'
import { services } from '../config/services'

/** One icon per service, in the order of config/services.ts (anything beyond gets the last one). */
const ICONS: LucideIcon[] = [Globe, AppWindow, Smartphone, Sparkles, Bot, Workflow]
const OPTIONS = [
  ...services.map((s, i) => ({ value: s.title, hint: s.description, Icon: ICONS[i] ?? Sparkles })),
  { value: 'Something else', hint: "Not sure yet? Tell us about it and we'll work it out together.", Icon: MessageCircle },
]
const EDGE = 12      // px kept free between the panel and the edge of the window
const TOP_BAR = 72   // the fixed navbar

type Props = { id: string; value: string; onChange: (v: string) => void; invalid?: boolean; describedBy?: string; className: string }

/**
 * The form's service dropdown: a select-only combobox (WAI-ARIA pattern) in the site's own style instead of the browser's
 * list. The panel unfolds from the field, up or down depending on the room, and an ink highlight glides to the option
 * under the pointer or the arrow keys. Keyboard: arrows, Home/End, type to find, Enter/Space, Esc, Tab.
 */
export default function ServiceSelect({ id, value, onChange, invalid, describedBy, className }: Props) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [place, setPlace] = useState({ up: false, max: 480 })
  const [bar, setBar] = useState({ y: 0, h: 0 })
  const root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null), list = useRef<HTMLUListElement>(null)
  const typed = useRef({ text: '', at: 0 })
  const chosen = OPTIONS.find((o) => o.value === value)

  const show = (at = Math.max(0, OPTIONS.findIndex((o) => o.value === value))) => {
    const r = trigger.current!.getBoundingClientRect(), need = list.current!.scrollHeight + 2
    const below = innerHeight - r.bottom - 8 - EDGE, above = r.top - TOP_BAR - 8
    const up = below < need && above > below
    setPlace({ up, max: Math.max(180, Math.min(need, up ? above : below)) })
    setActive(at); setOpen(true)
  }
  const choose = (i: number) => { onChange(OPTIONS[i].value); setOpen(false); trigger.current?.focus({ preventScroll: true }) }

  // the highlight sits on the active row; keep that row visible when the list itself scrolls
  useLayoutEffect(() => {
    const ul = list.current, li = ul?.querySelector<HTMLElement>(`[data-i="${active}"]`)
    if (!ul || !li || !open) return
    setBar({ y: li.offsetTop, h: li.offsetHeight })
    if (li.offsetTop < ul.scrollTop + 6) ul.scrollTop = li.offsetTop - 6
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight - 6) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight + 6
  }, [active, open])

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const resize = () => setOpen(false)
    document.addEventListener('pointerdown', away); window.addEventListener('resize', resize)
    return () => { document.removeEventListener('pointerdown', away); window.removeEventListener('resize', resize) }
  }, [open])

  const onKey = (e: KeyboardEvent) => {
    const last = OPTIONS.length - 1, k = e.key
    if (k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {                 // type to find
      const now = Date.now(); typed.current = { text: (now - typed.current.at < 700 ? typed.current.text : '') + k.toLowerCase(), at: now }
      const i = OPTIONS.findIndex((o) => o.value.toLowerCase().startsWith(typed.current.text))
      if (i >= 0) { if (open) setActive(i); else show(i) }
      return
    }
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(k)) { e.preventDefault(); show() } return }
    if (k === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(last, a + 1)) }
    else if (k === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (k === 'Home') { e.preventDefault(); setActive(0) }
    else if (k === 'End') { e.preventDefault(); setActive(last) }
    else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active) }
    else if (k === 'Escape') { e.preventDefault(); setOpen(false) }
    else if (k === 'Tab') onChange(OPTIONS[active].value), setOpen(false)
  }

  return (
    <div ref={root} className={`relative ${open ? 'z-30' : ''}`} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
      <button ref={trigger} id={id} type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined} aria-invalid={invalid} aria-describedby={describedBy}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}
        className={`${className} flex cursor-pointer items-center gap-3 text-left hover:border-ink/50 focus-visible:outline-none ${open ? '!border-ink' : ''}`}>
        {chosen && <chosen.Icon key={chosen.value} size={18} aria-hidden className="svc-chosen shrink-0" />}
        <span className={`min-w-0 flex-1 truncate ${chosen ? '' : 'text-muted'}`}>{chosen?.value ?? 'Select a service'}</span>
        <ChevronDown size={18} aria-hidden className={`shrink-0 text-muted transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${open ? 'rotate-180 !text-ink' : ''}`} />
      </button>

      <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Service required" data-lenis-prevent data-open={open} data-up={place.up}
        style={{ maxHeight: place.max }} onPointerDown={(e) => e.preventDefault()}
        className={`svc-panel absolute inset-x-0 overflow-y-auto overscroll-contain rounded-xl border border-ink bg-surface p-1.5 ${place.up ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
        <li aria-hidden role="presentation" className="svc-bar absolute inset-x-1.5 top-0 rounded-lg bg-ink" style={{ height: bar.h, transform: `translateY(${bar.y}px)` }} />
        {OPTIONS.map((o, i) => (
          <li key={o.value} id={`${id}-${i}`} data-i={i} role="option" aria-selected={o.value === value} aria-label={o.value}
            onPointerMove={() => { if (active !== i) setActive(i) }} onClick={() => choose(i)}
            className={`svc-row relative flex cursor-pointer select-none items-center gap-3.5 rounded-lg px-3 py-2.5 ${active === i ? 'text-midnight' : 'text-ink'}`} style={{ '--i': place.up ? OPTIONS.length - 1 - i : i } as React.CSSProperties}>
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md border transition-colors duration-200 ${active === i ? 'border-midnight/30' : 'border-line'}`}><o.Icon size={17} aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.95rem] font-semibold leading-tight">{o.value}</span>
              <span className={`mt-1 hidden truncate text-xs leading-tight transition-colors duration-200 sm:block ${active === i ? 'text-midnight/70' : 'text-muted'}`}>{o.hint}</span>
            </span>
            {o.value === value && <Check size={17} aria-hidden className="shrink-0" />}
          </li>
        ))}
      </ul>
    </div>
  )
}
