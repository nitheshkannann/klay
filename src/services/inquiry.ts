import { contact } from '../config/contact'
import type { Attachments } from '../components/AttachMenu'

export type Inquiry = { name: string; email: string; company: string; service: string; message: string }
export type InquiryResult = { status: 'sent' } | { status: 'not-configured'; mailto: string } | { status: 'error'; message: string }

/** Pre-filled email so a visitor can still reach you while no backend exists. */
export const inquiryMailto = (i: Inquiry, a: Attachments = { files: [], links: [] }) =>
  `${contact.mailHref}?subject=${encodeURIComponent(`Project inquiry — ${i.service}`)}&body=${encodeURIComponent(
    `Name: ${i.name}\nEmail: ${i.email}\nCompany: ${i.company || '-'}\nService: ${i.service}\n\n${i.message}${a.links.length ? `\n\nLinks:\n${a.links.join('\n')}` : ''}${a.files.length ? `\n\nFiles (please attach manually): ${a.files.map((f) => f.name).join(', ')}` : ''}`)}`

/**
 * THE integration point. With `contact.formEndpoint` empty nothing is sent (and the UI says so).
 * Set it to an endpoint that accepts `POST` (JSON of the `Inquiry` shape + `links`, or multipart when files are attached) and returns 2xx on success.
 */
export async function submitInquiry(i: Inquiry, a: Attachments = { files: [], links: [] }): Promise<InquiryResult> {
  if (!contact.formEndpoint) return { status: 'not-configured', mailto: inquiryMailto(i, a) }
  try {
    // Files present → multipart (fields + `links` JSON + `files`); otherwise plain JSON with `links`.
    let init: RequestInit
    if (a.files.length) {
      const fd = new FormData()
      Object.entries(i).forEach(([k, val]) => fd.append(k, val)); fd.append('links', JSON.stringify(a.links))
      a.files.forEach((f) => fd.append('files', f, f.name)); init = { method: 'POST', body: fd }
    } else init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...i, links: a.links }) }
    const r = await fetch(contact.formEndpoint, init)
    return r.ok ? { status: 'sent' } : { status: 'error', message: `The server answered ${r.status}.` }
  } catch {
    return { status: 'error', message: 'Could not reach the server.' }
  }
}
