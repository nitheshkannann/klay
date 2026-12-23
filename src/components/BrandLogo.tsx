import { site } from '../config/site'

/**
 * Logo lockup: the yawning-cat badge + the company name in pixel (8-bit) type (the ONLY place pixel type is used, plus
 * the laptop screen brand). The badge keeps its own colours in both themes (built by tools/build-logo.mjs) and is sized
 * in em, so it scales with the wordmark wherever the logo is used.
 */
export default function BrandLogo({ className = '', markOnly = false }: { className?: string; markOnly?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-[0.55em] font-pixel text-[12px] leading-none tracking-normal text-ink select-none ${className}`}>
      <img src="/brand/klay-logo.svg" alt="" width={36} height={36} draggable={false} className="h-[3em] w-[3em] max-w-none shrink-0" />
      {!markOnly && <span className="translate-y-[0.08em]">{site.brandName}</span>}
    </span>
  )
}
