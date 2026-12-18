import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { pool } from './db.js'
import { logger } from './logger.js'

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

/** Forward-only SQL migrations. An advisory lock makes it safe when several instances boot at once. */
export async function migrate() {
  const c = await pool.connect()
  try {
    await c.query('SELECT pg_advisory_lock(727274)')
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())')
    const done = new Set((await c.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name))
    for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
      if (done.has(f)) continue
      logger.info({ migration: f }, 'applying migration')
      try {
        await c.query('BEGIN')
        await c.query(readFileSync(join(dir, f), 'utf8'))
        await c.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f])
        await c.query('COMMIT')
      } catch (e) { await c.query('ROLLBACK'); throw e }
    }
  } finally {
    await c.query('SELECT pg_advisory_unlock(727274)').catch(() => {})
    c.release()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  migrate().then(() => pool.end()).catch((e) => { logger.error(e); process.exit(1) })
}
