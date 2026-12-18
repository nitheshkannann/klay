import PrimaryButton from '../components/PrimaryButton'
import { contact } from '../config/contact'

/** Non-animated alternative to the Why Us film for prefers-reduced-motion. */
export default function ReducedMotionContact() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-24 md:px-10">
      <h3 className="text-5xl font-extrabold leading-none tracking-tight md:text-7xl">{contact.heading.join(' ')}</h3>
      <p className="mt-6 text-xl text-muted">{contact.subheading}</p>
      <dl className="mt-10 space-y-6">
        <div><dt className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">Phone</dt>
          <dd className="mt-1 text-4xl font-extrabold md:text-6xl"><a href={contact.phoneHref}>{contact.phone}</a></dd></div>
        <div><dt className="text-xs font-semibold uppercase tracking-[0.25em] text-muted">Email</dt>
          <dd className="mt-1 text-2xl font-bold md:text-4xl"><a href={contact.mailHref}>{contact.email}</a></dd></div>
      </dl>
      <PrimaryButton to="contact" size="lg" className="mt-10">{contact.ctaLabel}</PrimaryButton>
    </div>
  )
}
