import express from 'express'
import helmet from 'helmet'
import { pinoHttp } from 'pino-http'
import { randomUUID } from 'node:crypto'
import { config } from './config.js'
import { logger } from './logger.js'
import { pool } from './db.js'
import { inquiriesRouter } from './routes/inquiries.js'
import { adminRouter } from './routes/admin.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', config.TRUST_PROXY)
  app.use(pinoHttp({
    logger,
    genReqId: (req, res) => { const id = (req.headers['x-request-id'] as string) || randomUUID(); res.setHeader('x-request-id', id); return id },
    autoLogging: { ignore: (req) => req.url === '/healthz' || req.url === '/readyz' },
  }))
  app.use(helmet())

  const origins = config.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  if (origins.length) app.use((req, res, next) => {
    const o = req.headers.origin
    if (o && origins.includes(o)) {
      res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS')
    }
    if (req.method === 'OPTIONS') return void res.sendStatus(204)
    next()
  })

  app.use(express.json({ limit: '100kb' }))

  app.get('/healthz', (_req, res) => void res.json({ ok: true }))
  app.get('/readyz', async (_req, res) => {
    try { await pool.query('SELECT 1'); res.json({ ok: true }) } catch { res.status(503).json({ ok: false }) }
  })

  app.use('/api/inquiries', inquiriesRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api', (_req, res) => void res.status(404).json({ error: 'not_found' }))

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return void res.status(413).json({ error: 'file_too_large' })
    if (typeof err?.code === 'string' && err.code.startsWith('LIMIT_')) return void res.status(400).json({ error: 'upload_limit' })
    if (err?.type === 'entity.too.large') return void res.status(413).json({ error: 'too_large' })
    if (err?.type === 'entity.parse.failed') return void res.status(400).json({ error: 'bad_json' })
    req.log.error({ err }, 'unhandled error')
    res.status(500).json({ error: 'server_error' })
  })
  return app
}
