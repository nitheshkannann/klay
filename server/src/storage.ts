import { randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Response } from 'express'
import type { PoolClient } from 'pg'
import { config } from './config.js'
import { pool } from './db.js'

type Db = Pick<PoolClient, 'query'>
export interface Storage {
  put(buf: Buffer, mime: string): Promise<string>
  remove(key: string): Promise<void>
  /** The file itself, to attach to the alert email. `db` = the connection to use, if the caller already holds one. */
  read(key: string, db?: Db): Promise<Buffer | null>
  /** Send the file to an admin: stream from disk, or return a short-lived signed URL as JSON. */
  deliver(res: Response, key: string, filename: string): Promise<void>
}

const newKey = () => randomBytes(16).toString('hex')

class LocalStorage implements Storage {
  private dir = resolve(config.UPLOAD_DIR)
  private ready = mkdir(this.dir, { recursive: true })
  async put(buf: Buffer) { await this.ready; const k = newKey(); await writeFile(join(this.dir, k), buf); return k }
  async remove(key: string) { await unlink(join(this.dir, key)).catch(() => {}) }
  async read(key: string) { return readFile(join(this.dir, key)).catch(() => null) }
  async deliver(res: Response, key: string, filename: string) {
    res.attachment(filename); createReadStream(join(this.dir, key)).pipe(res)
  }
}

class DbStorage implements Storage {
  async put(buf: Buffer, mime: string) { const k = newKey(); await pool.query('INSERT INTO file_blobs (key, data, mime) VALUES ($1, $2, $3)', [k, buf, mime]); return k }
  async remove(key: string) { await pool.query('DELETE FROM file_blobs WHERE key = $1', [key]).catch(() => {}) }
  async read(key: string, db: Db = pool) { return ((await db.query('SELECT data FROM file_blobs WHERE key = $1', [key])).rows[0]?.data as Buffer | undefined) ?? null }
  async deliver(res: Response, key: string, filename: string) {
    const data = await this.read(key)
    if (!data) return void res.status(410).json({ error: 'file_removed' })      // older than the retention period: it is in the email
    res.attachment(filename).type('application/octet-stream').send(data)
  }
}

/** The AWS library is large and only loaded when a bucket is really used. */
class S3Storage implements Storage {
  private s3 = (async () => {
    const sdk = await import('@aws-sdk/client-s3')
    const client = new sdk.S3Client({
      region: config.S3_REGION,
      endpoint: config.S3_ENDPOINT,
      forcePathStyle: config.S3_FORCE_PATH_STYLE === 'true',
      credentials: config.S3_ACCESS_KEY_ID && config.S3_SECRET_ACCESS_KEY
        ? { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY } : undefined,
    })
    return { sdk, client }
  })()
  async put(buf: Buffer, mime: string) {
    const k = newKey(), { sdk, client } = await this.s3
    await client.send(new sdk.PutObjectCommand({ Bucket: config.S3_BUCKET, Key: k, Body: buf, ContentType: mime || 'application/octet-stream' }))
    return k
  }
  async remove(key: string) {
    const { sdk, client } = await this.s3
    await client.send(new sdk.DeleteObjectCommand({ Bucket: config.S3_BUCKET, Key: key })).catch(() => {})
  }
  async read(key: string) {
    const { sdk, client } = await this.s3
    const r = await client.send(new sdk.GetObjectCommand({ Bucket: config.S3_BUCKET, Key: key })).catch(() => null)
    return r?.Body ? Buffer.from(await r.Body.transformToByteArray()) : null
  }
  async deliver(res: Response, key: string, filename: string) {
    const { sdk, client } = await this.s3, { getSignedUrl } = await import('@aws-sdk/s3-request-presigner')
    const url = await getSignedUrl(client, new sdk.GetObjectCommand({
      Bucket: config.S3_BUCKET, Key: key, ResponseContentDisposition: `attachment; filename="${encodeURIComponent(filename)}"`,
    }), { expiresIn: 60 })
    res.json({ url }) // the admin page opens this short-lived link
  }
}

export const storage: Storage = config.STORAGE_DRIVER === 's3' ? new S3Storage() : config.STORAGE_DRIVER === 'db' ? new DbStorage() : new LocalStorage()
