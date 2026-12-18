import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

export type Theme = 'light' | 'dark'
export type Origin = { x: number; y: number }
type Ctx = { theme: Theme; toggle: (origin?: Origin) => void }

const KEY = 'theme'
const META = { light: '#F5F1E8', dark: '#0B0B0C' }
export const ThemeContext = createContext<Ctx>({ theme: 'light', toggle: () => {} })

const read = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

/** The one global theme state. The <html data-theme> attribute (also set by an inline script in index.html before first paint,
 *  so a saved theme never flashes) drives every colour through CSS variables; this provider just owns changes + persistence. */
export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(read)
  const busy = useRef(false)

  const apply = useCallback((t: Theme) => {
    document.documentElement.dataset.theme = t
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t])
    try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
    setTheme(t)
  }, [])

  const toggle = useCallback((origin?: Origin) => {
    if (busy.current) return
    const next: Theme = read() === 'dark' ? 'light' : 'dark'
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const root = document.documentElement
    if (reduce) { apply(next); return }
    busy.current = true
    const done = () => { busy.current = false; root.classList.remove('theme-fade') }
    const x = origin?.x ?? innerWidth - 60, y = origin?.y ?? 80
    const vt = (document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> } }).startViewTransition
    if (!vt) {
      // fallback: cross-fade the colours on every element
      root.classList.add('theme-fade'); apply(next); setTimeout(done, 900); return
    }
    const t = vt.call(document, () => { flushSync(() => apply(next)) })
    t.ready.then(() => {
      // the new theme floods outward from the lamp
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 950, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' })
    }).catch(() => {})
    t.finished.finally(done)
  }, [apply])

  // keep several tabs in step
  useEffect(() => {
    const on = (e: StorageEvent) => { if (e.key === KEY && (e.newValue === 'light' || e.newValue === 'dark') && e.newValue !== read()) apply(e.newValue) }
    addEventListener('storage', on); return () => removeEventListener('storage', on)
  }, [apply])

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
