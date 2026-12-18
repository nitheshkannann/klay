import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { scrollToId } from '../animation/scrollControl'

const base = 'inline-flex whitespace-nowrap items-center justify-center gap-2 rounded-lg font-semibold transition duration-200 ease-out cursor-pointer select-none'
const primary = 'bg-lime text-btn hover:scale-[1.03] hover:brightness-95 focus-visible:brightness-95 active:scale-[0.99]'
const secondary = 'bg-transparent text-ink border border-line hover:border-ink/60 hover:scale-[1.02]'
const sizes = { lg: 'px-7 py-4 text-sm tracking-wide', md: 'px-6 py-3 text-sm', sm: 'px-4 py-2 text-xs tracking-wide' }

export const buttonClass = (variant: 'primary' | 'secondary' = 'primary', size: keyof typeof sizes = 'md', extra = '') =>
  `${base} ${variant === 'primary' ? primary : secondary} ${sizes[size]} ${extra}`

type P = AnchorHTMLAttributes<HTMLAnchorElement> & { children: ReactNode; size?: keyof typeof sizes; variant?: 'primary' | 'secondary'; to?: string }

/**
 * The ONLY components allowed to use lime green (together with buttonClass).
 * `to="section-id"` renders an in-page smooth-scroll link.
 */
export default function PrimaryButton({ children, size = 'md', variant = 'primary', className = '', to, onClick, ...rest }: P) {
  const nav = to ? { href: `#${to}`, onClick: (e: React.MouseEvent<HTMLAnchorElement>) => { e.preventDefault(); scrollToId(to); onClick?.(e) } } : { onClick }
  return <a className={buttonClass(variant, size, className)} {...rest} {...nav}>{children}</a>
}
