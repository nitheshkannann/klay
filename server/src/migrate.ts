import { pool } from './db.js'
import { logger } from './logger.js'
import { migrations } from './migrations.js'

/** Brings the database up to date. An advisory lock makes it safe when several instances start at once. */
export async function migrate() {
  const c = await pool.connect()
  try {
    await c.query('SELECT pg_advisory_lock(727274)')
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())')
    const done = new Set((await c.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name))
    for (const m of migrations) {
      if (done.has(m.name)) continue
      logger.info({ migration: m.name }, 'applying migration')
      try {
        await c.query('BEGIN')
        await c.query(m.sql)
        await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [m.name])
        await c.query('COMMIT')
      } catch (e) { await c.query('ROLLBACK'); throw e }
    }
  } finally {
    await c.query('SELECT pg_advisory_unlock(727274)').catch(() => {})
    c.release()
  }
}
