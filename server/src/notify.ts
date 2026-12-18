import nodemailer from 'nodemailer'
import { pool } from './db.js'
import { config } from './config.js'
import { logger } from './logger.js'

export const notifyEnabled = Boolean(config.SMTP_URL)
const transport = notifyEnabled ? nodemailer.createTransport(config.SMTP_URL) : null
const to = config.NOTIFY_TO.split(',').map((s) => s.trim()).filter(Boolean)

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').slice(0, 120) // no header injection via the subject

interface Row { id: string; name: string; email: string; company: string; service: string; message: string; links: string[]; files: number }

function render(r: Row) {
  const lines = [
    `Name: ${r.name}`, `Email: ${r.email}`, `Company: ${r.company || '-'}`, `Service: ${r.service}`, '',
    r.message, '',
    ...(r.links.length ? ['Links:', ...r.links, ''] : []),
    ...(r.files ? [`${r.files} attached file(s): download them through the admin API.`, ''] : []),
    `Inquiry #${r.id}. Reply to this email to answer ${r.name}.`,
  ]
  const html = `<div style="font:15px/1.5 system-ui,sans-serif;max-width:560px">
<h2 style="margin:0 0 12px">New inquiry from ${esc(r.name)}</h2>
<table style="border-collapse:collapse">
<tr><td style="padding:2px 12px 2px 0;color:#666">Email</td><td>${esc(r.email)}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#666">Company</td><td>${esc(r.company || '-')}</td></tr>
<tr><td style="padding:2px 12px 2px 0;color:#666">Service</td><td>${esc(r.service)}</td></tr></table>
<p style="white-space:pre-wrap;border-left:3px solid #ddd;padding-left:12px;margin:16px 0">${esc(r.message)}</p>
${r.links.length ? `<p>Links:<br>${r.links.map((l) => `<a href="${esc(l)}">${esc(l)}</a>`).join('<br>')}</p>` : ''}
${r.files ? `<p style="color:#666">${r.files} attached file(s) — download through the admin API.</p>` : ''}
<p style="color:#999;font-size:12px">Inquiry #${esc(r.id)} · reply to this email to answer ${esc(r.name)}</p></div>`
  return { text: lines.join('\n'), html }
}

/**
 * Sends pending alerts. Safe to run from many instances at once: rows are claimed with
 * FOR UPDATE SKIP LOCKED, and a row is only marked notified after the mail server accepted it.
 * Failures are retried with the next drain until NOTIFY_MAX_ATTEMPTS.
 */
let draining = false
export async function drain(): Promise<void> {
  if (!transport || draining) return
  draining = true
  try {
    for (;;) {
      const c = await pool.connect()
      let more = false
      try {
        await c.query('BEGIN')
        const { rows } = await c.query(
          `SELECT i.id, i.name, i.email, i.company, i.service, i.message, i.links,
                  (SELECT count(*)::int FROM inquiry_files f WHERE f.inquiry_id = i.id) AS files
             FROM inquiries i
            WHERE i.notified_at IS NULL AND i.notify_attempts < $1
            ORDER BY i.id LIMIT 1 FOR UPDATE SKIP LOCKED`, [config.NOTIFY_MAX_ATTEMPTS])
        if (rows[0]) {
          more = true
          const r = rows[0] as Row
          try {
            const body = render(r)
            await transport.sendMail({
              from: config.MAIL_FROM, to, replyTo: `"${oneLine(r.name).replace(/"/g, '')}" <${r.email}>`,
              subject: `New inquiry: ${oneLine(r.name)} — ${oneLine(r.service)}`, ...body,
            })
            await c.query('UPDATE inquiries SET notified_at = now(), notify_error = $2 WHERE id = $1', [r.id, ''])
            logger.info({ inquiry: r.id }, 'alert sent')
          } catch (e) {
            await c.query('UPDATE inquiries SET notify_attempts = notify_attempts + 1, notify_error = $2 WHERE id = $1', [r.id, String((e as Error).message).slice(0, 500)])
            logger.warn({ err: e, inquiry: r.id }, 'alert failed, will retry')
            more = false // stop this pass; the next tick retries
          }
        }
        await c.query('COMMIT')
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {})
        logger.error({ err: e }, 'notify drain error'); more = false
      } finally { c.release() }
      if (!more) break
    }
  } finally { draining = false }
}

let timer: NodeJS.Timeout | undefined
export function startNotifier() {
  if (!notifyEnabled) return logger.info('email alerts disabled (set SMTP_URL, MAIL_FROM, NOTIFY_TO to enable)')
  transport!.verify().then(() => logger.info({ to: to.length }, 'email alerts enabled'), (err) => logger.warn({ err }, 'SMTP not reachable yet; will keep retrying'))
  timer = setInterval(() => void drain(), 30_000); timer.unref()
  void drain() // pick up anything left over from before a restart
}
export function stopNotifier() { if (timer) clearInterval(timer); transport?.close() }
