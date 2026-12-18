import { useEffect, useState } from 'react'

/** Types each phrase out, pauses, deletes it, then moves to the next. Returns the text so far. Static first phrase for reduced motion. */
export function useTypewriter(phrases: string[], active: boolean, { type = 55, erase = 28, hold = 1600, gap = 350 } = {}) {
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const [text, setText] = useState('')
  useEffect(() => {
    if (!active || reduced || !phrases.length) return
    let i = 0, n = 0, dir: 1 | -1 = 1, t: number
    const tick = () => {
      const p = phrases[i]
      n += dir; setText(p.slice(0, n))
      if (dir === 1 && n === p.length) { dir = -1; t = window.setTimeout(tick, hold) }
      else if (dir === -1 && n === 0) { dir = 1; i = (i + 1) % phrases.length; t = window.setTimeout(tick, gap) }
      else t = window.setTimeout(tick, dir === 1 ? type + Math.random() * 40 : erase)
    }
    t = window.setTimeout(tick, 600)
    return () => clearTimeout(t)
  }, [active, reduced, phrases, type, erase, hold, gap])
  return reduced ? phrases[0] ?? '' : text
}
