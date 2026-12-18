import { useEffect, useState } from 'react'
import { Check, Info, X } from 'lucide-react'

export type ToastData = { id: number; title: string; text?: string; tone?: 'success' | 'info' }

/** Neutral toast: slides up, auto-closes after `duration`, can be dismissed. Pauses on hover/focus. */
export default function Toast({ toast, onClose, duration = 4500 }: { toast: ToastData | null; onClose: () => void; duration?: number }) {
  const [shown, setShown] = useState<ToastData | null>(null)
  const [open, setOpen] = useState(false)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (toast) { setShown(toast); const r = requestAnimationFrame(() => setOpen(true)); return () => cancelAnimationFrame(r) }
    setOpen(false)
    const t = setTimeout(() => setShown(null), 350)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!toast || paused) return
    const t = setTimeout(onClose, duration)
    return () => clearTimeout(t)
  }, [toast, paused, duration, onClose])

  if (!shown) return null
  const Icon = shown.tone === 'info' ? Info : Check
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4">
      <div role="status" aria-live="polite"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
        className={`pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-xl border border-ink/20 bg-surface py-4 pl-4 pr-3 shadow-2xl shadow-black/60 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${open ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-midnight"><Icon size={14} strokeWidth={3} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{shown.title}</p>
          {shown.text && <p className="mt-0.5 text-sm leading-snug text-muted">{shown.text}</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Dismiss notification" className="rounded-md p-1 text-muted transition-colors hover:text-ink"><X size={16} /></button>
        {open && !paused && <span aria-hidden className="toast-bar absolute inset-x-0 bottom-0 h-0.5 bg-ink/40" style={{ animationDuration: `${duration}ms` }} />}
      </div>
    </div>
  )
}
