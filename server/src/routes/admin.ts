import { Router, type RequestHandler } from 'express'
import { createHash, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { pool } from '../db.js'
import { config } from '../config.js'
import { storage } from '../storage.js'

const sha = (s: string) => createHash('sha256').update(s).digest()
const want = sha(config.ADMIN_TOKEN)

const auth: RequestHandler = (req, res, next) => {
  const got = sha((req.headers.authorization ?? '').replace(/^Bearer\s+/i, ''))
  if (!timingSafeEqual(got, want)) return void res.status(401).json({ error: 'unauthorized' })
  res.setHeader('Cache-Control', 'no-store')
  next()
}

export const adminRouter = Router()
adminRouter.use(auth)

const STATUSES = ['new', 'replied', 'closed', 'spam'] as const
const listQuery = z.object({
  status: z.enum(STATUSES).optional().catch(undefined),
  q: z.string().trim().max(100).optional().default(''),
  before: z.coerce.number().int().positive().optional().catch(undefined),
  limit: z.coerce.number().int().min(1).max(200).catch(50),
})

adminRouter.get('/inquiries', async (req, res) => {
  const { status, q, before, limit } = listQuery.parse(req.query)
  const like = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : null
  const { rows } = await pool.query(
    `SELECT i.*, COALESCE((SELECT json_agg(json_build_object('id', f.id, 'orig_name', f.orig_name, 'size', f.size) ORDER BY f.id)
                           FROM inquiry_files f WHERE f.inquiry_id = i.id), '[]'::json) AS files
       FROM inquiries i
      WHERE ($1::text IS NULL OR i.status = $1)
        AND ($2::bigint IS NULL OR i.id < $2)
        AND ($3::text IS NULL OR i.name ILIKE $3 OR i.email ILIKE $3 OR i.company ILIKE $3 OR i.message ILIKE $3)
      ORDER BY i.id DESC LIMIT $4`,
    [status ?? null, before ?? null, like, limit + 1])
  const more = rows.length > limit
  const items = rows.slice(0, limit)
  res.json({ items, nextCursor: more ? items[items.length - 1].id : null })
})

const patch = z.object({ status: z.enum(STATUSES).optional(), notes: z.string().max(5000).optional() })
adminRouter.patch('/inquiries/:id', async (req, res) => {
  const p = patch.safeParse(req.body ?? {})
  const id = z.coerce.number().int().positive().safeParse(req.params.id)
  if (!p.success || !id.success) return void res.status(400).json({ error: 'bad_request' })
  const { rows } = await pool.query(
    `UPDATE inquiries SET status = COALESCE($2, status), notes = COALESCE($3, notes), updated_at = now() WHERE id = $1 RETURNING *`,
    [id.data, p.data.status ?? null, p.data.notes ?? null])
  if (!rows[0]) return void res.status(404).json({ error: 'not_found' })
  res.json(rows[0])
})

adminRouter.get('/files/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().safeParse(req.params.id)
  if (!id.success) return void res.status(400).json({ error: 'bad_request' })
  const { rows } = await pool.query('SELECT orig_name, storage_key FROM inquiry_files WHERE id = $1', [id.data])
  if (!rows[0]) return void res.status(404).json({ error: 'not_found' })
  await storage.deliver(res, rows[0].storage_key, rows[0].orig_name)
})
