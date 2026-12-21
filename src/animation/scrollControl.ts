import { smoothScrollTo } from './smoothScroll'

/** Smooth-scroll to a section by id ('top' = page top). Sections below the pinned film are measured after the pin spacer exists. */
export function scrollToId(id: string, smooth = true) {
  const immediate = !smooth || matchMedia('(prefers-reduced-motion: reduce)').matches
  if (id === 'top') return smoothScrollTo(0, { immediate })
  const el = document.getElementById(id)
  if (!el) return
  smoothScrollTo(el.getBoundingClientRect().top + window.scrollY, { immediate })
  history.replaceState(null, '', `#${id}`)
}
