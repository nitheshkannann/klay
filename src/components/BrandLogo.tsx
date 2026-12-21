import { site } from '../config/site'

/**
 * Logo lockup: the cart mark + the company name in pixel (8-bit) type (the ONLY place pixel type is used, plus the laptop
 * screen brand). The mark is a CSS mask filled with the current text colour, so it follows the theme like the type does,
 * and it is sized in em so it scales with the wordmark wherever the logo is used.
 */
export default function BrandLogo({ className = '', markOnly = false }: { className?: string; markOnly?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-[0.55em] font-pixel text-[12px] leading-none tracking-normal text-ink select-none ${className}`}>
      <span aria-hidden className="brand-mark inline-block h-[2.5em] w-[2.36em] shrink-0 bg-current" />
      {!markOnly && <span className="translate-y-[0.08em]">{site.brandName}</span>}
    </span>
  )
}
