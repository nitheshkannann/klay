import '../env.js'
import { migrate } from '../../server/src/migrate.js'
import { drain, prune } from '../../server/src/notify.js'

/** Twice a day: send any alert whose email failed the first time, and tidy up old attachments. */
export const config = { schedule: '30 3,13 * * *' }
export default async () => { await migrate(); await drain(20); await prune(); return new Response('ok') }
