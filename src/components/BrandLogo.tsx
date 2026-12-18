import { site } from '../config/site'

/** Company name in pixel (8-bit) type. The ONLY place pixel type is used (plus the laptop screen brand). */
export default function BrandLogo({ className = '' }: { className?: string }) {
  return <span className={`font-pixel text-[12px] leading-none tracking-normal text-ink select-none ${className}`}>{site.brandName}</span>
}
