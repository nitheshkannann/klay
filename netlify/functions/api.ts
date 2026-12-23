import '../env.js'
import serverless from 'serverless-http'
import { createApp } from '../../server/src/app.js'
import { migrate } from '../../server/src/migrate.js'

/** The whole API (server/src) as one Netlify Function. netlify.toml sends /api/* here. */
const app = serverless(createApp())
let ready: Promise<void> | undefined

export const handler = async (event: any, context: any) => {
  context.callbackWaitsForEmptyEventLoop = false
  ready ??= migrate().catch((e) => { ready = undefined; throw e })     // creates / updates the tables on the first call after a deploy
  try { await ready } catch (e) { console.error('database not reachable', e); return { statusCode: 503, headers: { 'content-type': 'application/json' }, body: '{"error":"database"}' } }
  const path = String(event.path).replace(/^\/\.netlify\/functions\/api/, '/api')
  return app({ ...event, path }, context)
}
