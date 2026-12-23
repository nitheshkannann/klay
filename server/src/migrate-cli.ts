// npm run migrate: update the database without starting the API
import { pool } from './db.js'
import { logger } from './logger.js'
import { migrate } from './migrate.js'

migrate().then(() => pool.end()).catch((e) => { logger.error(e); process.exit(1) })
