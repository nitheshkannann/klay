import { useCallback, useState, type FormEvent } from 'react'
import { Mail, MapPin, Phone } from 'lucide-react'
import { Github, Linkedin } from '../components/SocialIcons'
import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import Toast, { type ToastData } from '../components/Toast'
import GooButton from '../components/GooButton'
import AttachMenu, { noAttachments, type Attachments } from '../components/AttachMenu'
import { buttonClass } from '../components/PrimaryButton'
import { contact, messageExamples } from '../config/contact'
import { useTypewriter } from '../hooks/useTypewriter'
import { services } from '../config/services'
import { submitInquiry, type Inquiry, type InquiryResult } from '../services/inquiry'

const empty: Inquiry = { name: '', email: '', company: '', service: '', message: '' }
type Errors = Partial<Record<keyof Inquiry, string>>

function validate(v: Inquiry): Errors {
  const e: Errors = {}
  if (v.name.trim().length < 2) e.name = 'Please enter your full name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = 'Please enter a valid email address.'
  if (!v.service) e.service = 'Please choose a service.'
  if (v.message.trim().length < 10) e.message = 'Please describe your project (at least 10 characters).'
  return e
}

const field = 'w-full rounded-lg border border-line bg-transparent px-4 py-3.5 text-base text-ink placeholder:text-muted/60 transition-colors focus:border-ink focus:outline-none aria-[invalid=true]:border-ink/70'

/** Restartable shake (no remount, so focus and caret stay put). */
function shakeEmail() {
  const el = document.getElementById('f-email')
  if (!el) return
  el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake')
}

export default function Contact() {
  const [v, setV] = useState<Inquiry>(empty)
  const [errors, setErrors] = useState<Errors>({})
  const [att, setAtt] = useState<Attachments>(noAttachments)
  const [toast, setToast] = useState<ToastData | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  const [msgFocus, setMsgFocus] = useState(false)
  const typed = useTypewriter(messageExamples, !msgFocus && !v.message)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<InquiryResult | null>(null)

  const set = (k: keyof Inquiry) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setV((s) => ({ ...s, [k]: e.target.value })); if (errors[k]) setErrors((s) => ({ ...s, [k]: undefined }))
  }
  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const er = validate(v); setErrors(er); setResult(null)
    if (er.email) shakeEmail()
    if (Object.keys(er).length) { (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus(); return }
    setBusy(true); const r = await submitInquiry(v, att); setBusy(false); setResult(r)
    if (r.status === 'sent') { setV(empty); setAtt(noAttachments); setToast({ id: Date.now(), title: 'Inquiry sent', text: "Thanks — we'll be in touch soon." }) }
    else if (r.status === 'not-configured') setToast({ id: Date.now(), tone: 'info', title: 'Not sent yet', text: 'The form has no backend connected. Use the email link below the form.' })
    else setToast({ id: Date.now(), tone: 'info', title: 'Could not send', text: 'Please try again or email us directly.' })
  }

  const details = [
    { icon: Phone, label: 'Phone', value: contact.phone, href: contact.phoneHref },
    { icon: Mail, label: 'Email', value: contact.email, href: contact.mailHref },
    { icon: MapPin, label: 'Location', value: contact.location },
    contact.linkedin && { icon: Linkedin as unknown as typeof Phone, label: 'LinkedIn', value: 'LinkedIn', href: contact.linkedin },
    contact.github && { icon: Github as unknown as typeof Phone, label: 'GitHub', value: 'GitHub', href: contact.github },
  ].filter(Boolean) as { icon: typeof Phone; label: string; value: string; href?: string }[]

  return (
    <section id="contact" aria-labelledby="contact-title" className="overflow-x-clip border-t border-line bg-midnight px-5 py-28 md:px-10 md:py-40">
      <div className="mx-auto grid max-w-[1600px] gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-24">
        <div className="min-w-0">
          <SectionHeading id="contact-title" compact index="07" label="Contact" title={<>HAVE AN IDEA?<br />LET'S BUILD IT.</>}
            text="Tell us what you're thinking. Let's turn your idea into something real." />
          <Reveal as="ul" delay={100} className="mt-12 border-t border-line">
            {details.map((d) => (
              <li key={d.label} className="flex min-w-0 items-center gap-3 border-b border-line py-5 sm:gap-4">
                <d.icon size={18} className="text-muted" aria-hidden />
                <span className="w-[4.5rem] shrink-0 text-xs uppercase tracking-[0.2em] text-muted sm:w-24">{d.label}</span>
                {d.href
                  ? <a href={d.href} className="min-w-0 break-words text-base underline-offset-4 hover:underline sm:text-lg" {...(d.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{d.value}</a>
                  : <span className="min-w-0 break-words text-base sm:text-lg">{d.value}</span>}
              </li>
            ))}
          </Reveal>
        </div>

        <Reveal delay={120} className="min-w-0">
          <form onSubmit={onSubmit} noValidate className="space-y-6" aria-describedby="form-status">
            {([
              ['name', 'Full name', 'text', 'name', true],
              ['email', 'Email address', 'email', 'email', true],
              ['company', 'Company name (optional)', 'text', 'organization', false],
            ] as const).map(([k, label, type, ac, req]) => (
              <div key={k}>
                <label htmlFor={`f-${k}`} className="mb-2 block text-sm font-medium">{label}</label>
                <input id={`f-${k}`} type={type} autoComplete={ac} value={v[k]} onChange={set(k)} required={req}
                  aria-invalid={!!errors[k]} aria-describedby={errors[k] ? `e-${k}` : undefined}
                  onBlur={k === 'email' && v.email ? () => { const m = validate(v).email; if (m) { setErrors((s) => ({ ...s, email: m })); shakeEmail() } } : undefined}
                  className={field} />
                {errors[k] && <p id={`e-${k}`} className="mt-2 text-sm text-ink/80">{errors[k]}</p>}
              </div>
            ))}
            <div>
              <label htmlFor="f-service" className="mb-2 block text-sm font-medium">Service required</label>
              <select id="f-service" value={v.service} onChange={set('service')} aria-invalid={!!errors.service} aria-describedby={errors.service ? 'e-service' : undefined} className={`${field} appearance-none`}>
                <option value="" className="bg-midnight">Select a service</option>
                {services.map((s) => <option key={s.id} value={s.title} className="bg-midnight">{s.title}</option>)}
                <option value="Something else" className="bg-midnight">Something else</option>
              </select>
              {errors.service && <p id="e-service" className="mt-2 text-sm text-ink/80">{errors.service}</p>}
            </div>
            <div>
              <label htmlFor="f-message" className="mb-2 block text-sm font-medium">Project description</label>
              <textarea data-lenis-prevent id="f-message" rows={5} value={v.message} onChange={set('message')} onFocus={() => setMsgFocus(true)} onBlur={() => setMsgFocus(false)} placeholder={msgFocus ? 'Tell us about your project…' : typed} aria-label="Project description" aria-invalid={!!errors.message} aria-describedby={errors.message ? 'e-message' : undefined} className={`${field} resize-y`} />
              {errors.message && <p id="e-message" className="mt-2 text-sm text-ink/80">{errors.message}</p>}
              <div className="mt-3"><AttachMenu value={att} onChange={setAtt} /></div>
            </div>
            <GooButton className="w-full sm:w-auto"><button type="submit" disabled={busy} className={buttonClass('primary', 'lg', 'w-full sm:w-auto disabled:opacity-60')}>{busy ? 'SENDING…' : 'SEND INQUIRY'}</button></GooButton>

            <div id="form-status" role="status" aria-live="polite" className="min-h-6 text-sm leading-relaxed">
              {result?.status === 'sent' && <p>Thank you — your inquiry has been sent. We'll be in touch.</p>}
              {result?.status === 'error' && <p>Your inquiry could not be sent. {result.message} Please email us at <a className="underline" href={contact.mailHref}>{contact.email}</a>.</p>}
              {result?.status === 'not-configured' && (
                <p className="text-muted">
                  This form is not connected to a backend yet, so <span className="text-ink">nothing has been sent</span>.{' '}
                  <a className="text-ink underline underline-offset-4" href={result.mailto}>Send this inquiry from your email app instead</a>.
                </p>
              )}
            </div>
          </form>
        </Reveal>
      </div>
      <Toast toast={toast} onClose={closeToast} />
    </section>
  )
}
