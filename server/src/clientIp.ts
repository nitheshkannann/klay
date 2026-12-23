import { isIP } from 'node:net'
import type { Request } from 'express'
import { config } from './config.js'

/**
 * The visitor's real address, for the rate limit. Hosts that sit behind Cloudflare (Render does) add a varying number of
 * proxies to X-Forwarded-For, so counting hops can end up returning the proxy's address, and then every visitor would share one
 * limit. There, set CLIENT_IP_HEADER to the header the edge always overwrites itself. Otherwise Express's own answer is used.
 */
export function clientIp(req: Request): string {
  const h = config.CLIENT_IP_HEADER ? req.headers[config.CLIENT_IP_HEADER.toLowerCase()] : undefined
  const v = (Array.isArray(h) ? h[0] : h)?.trim() ?? ''
  return isIP(v) ? v : (req.ip ?? '')
}
