import { config } from './config.js'
import { logger } from './logger.js'
import { pool } from './db.js'
import { migrate } from './migrate.js'
import { createApp } from './app.js'
import { startNotifier, stopNotifier } from './notify.js'

async function main() {
  await migrate()
  const server = createApp().listen(config.PORT, () => logger.info({ port: config.PORT, env: config.NODE_ENV, storage: config.STORAGE_DRIVER }, 'API listening'))
  startNotifier()
  server.keepAliveTimeout = 65_000 // above typical load-balancer idle timeouts

  let closing = false
  const shutdown = (sig: string) => {
    if (closing) return
    closing = true
    logger.info({ sig }, 'shutting down')
    const force = setTimeout(() => process.exit(1), 10_000); force.unref()
    stopNotifier()
    server.close(async () => { await pool.end().catch(() => {}); process.exit(0) })
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}
process.on('unhandledRejection', (err) => { logger.fatal({ err }, 'unhandledRejection'); process.exit(1) })
main().catch((err) => { logger.fatal({ err }, 'startup failed'); process.exit(1) })
