/** Smooth-scroll to a section by id ('top' = page top). Sections below the pinned film are measured after the pin spacer exists. */
export function scrollToId(id: string, smooth = true) {
  const behavior: ScrollBehavior = smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'
  if (id === 'top') return window.scrollTo({ top: 0, behavior })
  const el = document.getElementById(id)
  if (!el) return
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior })
  history.replaceState(null, '', `#${id}`)
}
