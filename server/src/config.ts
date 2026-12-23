import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(8787),
  LOG_LEVEL: z.string().default('info'),
  DATABASE_URL: z.string().url(),
  DB_POOL_MAX: z.coerce.number().int().min(1).default(10),
  DB_SSL: z.enum(['true', 'false']).default('false'),
  ADMIN_TOKEN: z.string().min(24, 'ADMIN_TOKEN must be at least 24 characters'),
  /** true when run as short-lived functions (Netlify): connections aren't kept, and emails go out before the answer. */
  SERVERLESS: z.enum(['true', 'false']).default('false'),
  /** Comma-separated allowed browser origins. Empty = same-origin only (site and API behind one domain). */
  CORS_ORIGIN: z.string().default(''),
  /** Number of reverse proxies in front (so req.ip is the real client). */
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  /** Header the hosting edge sets to the visitor's address, e.g. cf-connecting-ip on Render. Empty = use TRUST_PROXY. */
  CLIENT_IP_HEADER: z.string().default(''),
  SUBMIT_LIMIT: z.coerce.number().int().default(5),
  SUBMIT_WINDOW_MIN: z.coerce.number().int().default(10),
  /** Email alerts. Leave SMTP_URL empty to disable. e.g. smtps://user:pass@smtp.example.com:465 */
  SMTP_URL: z.string().default(''),
  MAIL_FROM: z.string().default(''),
  /** Comma-separated recipients for "new inquiry" alerts. */
  NOTIFY_TO: z.string().default(''),
  NOTIFY_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(8),
  /** local = a folder on this server, db = inside PostgreSQL, s3 = any S3-compatible bucket */
  STORAGE_DRIVER: z.enum(['local', 'db', 's3']).default('local'),
  UPLOAD_DIR: z.string().default('server/data/uploads'),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('auto'),
  S3_ENDPOINT: z.string().optional(), // Cloudflare R2 / MinIO / Supabase Storage
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).default('false'),
}).superRefine((v, ctx) => {
  if (v.SMTP_URL && (!v.MAIL_FROM || !v.NOTIFY_TO)) ctx.addIssue({ code: 'custom', path: ['SMTP_URL'], message: 'MAIL_FROM and NOTIFY_TO are required when SMTP_URL is set' })
  if (v.STORAGE_DRIVER === 's3' && !v.S3_BUCKET) ctx.addIssue({ code: 'custom', path: ['S3_BUCKET'], message: 'required when STORAGE_DRIVER=s3' })
})

const parsed = schema.safeParse(process.env)
if (!parsed.success) {
  console.error('Invalid environment:\n' + parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n'))
  process.exit(1)
}
export const config = parsed.data
