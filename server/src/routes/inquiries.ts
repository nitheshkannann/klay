import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { pool, tx } from '../db.js'
import { config } from '../config.js'
import { storage } from '../storage.js'
import { drain } from '../notify.js'
import { clientIp } from '../clientIp.js'

const MAX_FILES = 5
const upload = multer({ storage: multer.memoryStorage(), limits: { files: MAX_FILES, fileSize: 10 * 1024 * 1024, fields: 20 } })

const t = (min: number, max: number) => z.string().trim().min(min).max(max)
const body = z.object({
  name: t(2, 120),
  email: z.string().trim().max(200).regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/),
  company: z.string().trim().max(160).optional().default(''),
  service: t(1, 120),
  message: t(10, 5000),
  links: z.preprocess((v) => {
    try { return typeof v === 'string' ? JSON.parse(v) : v } catch { return [] }
  }, z.array(z.unknown()).catch([])).transform((a) =>
    a.filter((l): l is string => typeof l === 'string' && /^https?:\/\//i.test(l)).slice(0, 10).map((l) => l.slice(0, 500))),
})

export const inquiriesRouter = Router()

inquiriesRouter.post('/', (req, res, next) => (req.is('multipart/form-data') ? upload.array('files', MAX_FILES)(req, res, next) : next()), async (req, res) => {
  const parsed = body.safeParse(req.body ?? {})
  if (!parsed.success) {
    const fields = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), 'invalid']))
    return void res.status(400).json({ error: 'validation', fields })
  }
  const d = parsed.data
  const ip = clientIp(req)

  // Stateless rate limit: counted in Postgres, so it holds across any number of API instances.
  const { rows } = await pool.query(
    `SELECT count(*)::int AS n FROM inquiries WHERE ip = $1 AND created_at > now() - make_interval(mins => $2)`,
    [ip, config.SUBMIT_WINDOW_MIN])
  if (rows[0].n >= config.SUBMIT_LIMIT) return void res.status(429).json({ error: 'rate_limited' })

  const files = (req.files as Express.Multer.File[] | undefined) ?? []
  const stored: { key: string; f: Express.Multer.File }[] = []
  try {
    for (const f of files) stored.push({ key: await storage.put(f.buffer, f.mimetype), f })
    const id = await tx(async (c) => {
      const r = await c.query(
        'INSERT INTO inquiries (name,email,company,service,message,links,ip) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7) RETURNING id',
        [d.name, d.email, d.company, d.service, d.message, JSON.stringify(d.links), ip])
      for (const s of stored)
        await c.query('INSERT INTO inquiry_files (inquiry_id,orig_name,storage_key,size,mime) VALUES ($1,$2,$3,$4,$5)',
          [r.rows[0].id, s.f.originalname.slice(0, 200), s.key, s.f.size, s.f.mimetype || ''])
      return r.rows[0].id as string
    })
    // Saved. The visitor never sees an email failure: it is logged and retried. A function stops as soon as it answers, so
    // there the email goes out first (it has its own short time limits); a normal server does it in the background.
    if (config.SERVERLESS === 'true') await drain(2)
    res.status(201).json({ ok: true, id })
    if (config.SERVERLESS !== 'true') void drain()
  } catch (e) {
    await Promise.all(stored.map((s) => storage.remove(s.key))) // don't leave orphans
    throw e
  }
})
