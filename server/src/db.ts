import pg from 'pg'
import { config } from './config.js'
import { logger } from './logger.js'

const serverless = config.SERVERLESS === 'true'
export const pool = new pg.Pool({
  // Neon offers a "-pooler" address by default; the direct one is needed for session settings. Either can be pasted in.
  connectionString: config.DATABASE_URL.replace(/-pooler(?=\.[^/]*neon\.tech)/, ''),
  max: serverless ? 2 : config.DB_POOL_MAX,
  ...(serverless ? { maxUses: 1 } : {}),            // functions are frozen between calls, and a connection kept across that is dead
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 8_000,                    // a sleeping free database needs a moment to wake
  statement_timeout: 10_000,
  ssl: config.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
})
pool.on('error', (err) => logger.error({ err }, 'idle pg client error'))

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    const r = await fn(c)
    await c.query('COMMIT')
    return r
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {})
    throw e
  } finally { c.release() }
}
