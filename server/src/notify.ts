import nodemailer from 'nodemailer'
import { pool } from './db.js'
import { config } from './config.js'
import { logger } from './logger.js'
import { storage } from './storage.js'

export const notifyEnabled = Boolean(config.SMTP_URL)
const transport = notifyEnabled ? nodemailer.createTransport({ url: config.SMTP_URL, connectionTimeout: 5_000, greetingTimeout: 5_000, socketTimeout: 8_000 } as object) : null
const to = config.NOTIFY_TO.split(',').map((s) => s.trim()).filter(Boolean)

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').slice(0, 120) // no header injection via the subject

interface Row { id: string; name: string; email: string; company: string; service: string; message: string; links: string[]; files: { name: string; key: string; size: number }[] }

const MAX_ATTACH = 15 * 1024 * 1024 // most inboxes refuse messages over ~25 MB, and email makes files a third bigger

function render(r: Row, attached: boolean) {
  const note = r.files.length ? (attached ? `${r.files.length} file(s) attached to this email.` : `${r.files.length} file(s) came with it but are too large to email. Download them through the admin API.`) : ''
  const lines = [
    `Name: ${r.name}`, `Email: ${r.email}`, `Company: ${r.company || '-'}`, `Service: ${r.service}`, '',
    r.message, '',
    ...(r.links.length ? ['Links:', ...r.links, ''] : []),
    ...(note ? [note, ''] : []),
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
${note ? `<p style="color:#666">${note}</p>` : ''}
<p style="color:#999;font-size:12px">Inquiry #${esc(r.id)} · reply to this email to answer ${esc(r.name)}</p></div>`
  return { text: lines.join('\n'), html }
}

/**
 * Sends pending alerts. Safe to run from many instances at once: rows are claimed with
 * FOR UPDATE SKIP LOCKED, and a row is only marked notified after the mail server accepted it.
 * Failures are retried with the next drain until NOTIFY_MAX_ATTEMPTS.
 */
let draining = false
export async function drain(max = Infinity): Promise<void> {
  if (!transport || draining) return
  draining = true
  try {
    for (let sent = 0; sent < max; sent++) {
      const c = await pool.connect()
      let more = false
      try {
        await c.query('BEGIN')
        const { rows } = await c.query(
          `SELECT i.id, i.name, i.email, i.company, i.service, i.message, i.links,
                  COALESCE((SELECT json_agg(json_build_object('name', f.orig_name, 'key', f.storage_key, 'size', f.size) ORDER BY f.id)
                              FROM inquiry_files f WHERE f.inquiry_id = i.id), '[]'::json) AS files
             FROM inquiries i
            WHERE i.notified_at IS NULL AND i.notify_attempts < $1
            ORDER BY i.id LIMIT 1 FOR UPDATE SKIP LOCKED`, [config.NOTIFY_MAX_ATTEMPTS])
        if (rows[0]) {
          more = true
          const r = rows[0] as Row
          try {
            const fits = r.files.reduce((n, f) => n + Number(f.size), 0) <= MAX_ATTACH
            const data = fits ? await Promise.all(r.files.map((f) => storage.read(f.key, c))) : []
            const attached = fits && data.every(Boolean)
            const body = render(r, attached)
            await transport.sendMail({
              from: config.MAIL_FROM, to, replyTo: `"${oneLine(r.name).replace(/"/g, '')}" <${r.email}>`,
              subject: `New inquiry: ${oneLine(r.name)} — ${oneLine(r.service)}`, ...body,
              attachments: attached ? r.files.map((f, i) => ({ filename: f.name, content: data[i]! })) : [],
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

/** Attachments kept in PostgreSQL are dropped 90 days after they were emailed, so a small free database never fills up. */
export async function prune() {
  if (config.STORAGE_DRIVER !== 'db') return
  const r = await pool.query(`DELETE FROM file_blobs b USING inquiry_files f JOIN inquiries i ON i.id = f.inquiry_id
    WHERE f.storage_key = b.key AND i.notify_error = '' AND i.notified_at < now() - interval '90 days'`)
  if (r.rowCount) logger.info({ files: r.rowCount }, 'old attachments removed')
}

let timer: NodeJS.Timeout | undefined
export function startNotifier() {
  if (!notifyEnabled) return logger.info('email alerts disabled (set SMTP_URL, MAIL_FROM, NOTIFY_TO to enable)')
  transport!.verify().then(() => logger.info({ to: to.length }, 'email alerts enabled'), (err) => logger.warn({ err }, 'SMTP not reachable yet; will keep retrying'))
  timer = setInterval(() => void drain(), 30_000); timer.unref()
  void drain() // pick up anything left over from before a restart
}
export function stopNotifier() { if (timer) clearInterval(timer); transport?.close() }
