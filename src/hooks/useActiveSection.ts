import { useEffect, useState } from 'react'

/** Highlights the nav item whose section crosses the middle of the viewport. */
export function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    const on = () => {
      const mid = window.innerHeight * 0.4
      let cur = ids[0]
      for (const id of ids) {
        const el = id === 'top' ? document.body : document.getElementById(id)
        if (el && (id === 'top' ? true : el.getBoundingClientRect().top <= mid)) cur = id
      }
      setActive(cur)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [ids])
  return active
}
