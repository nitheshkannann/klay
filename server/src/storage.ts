import { randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { Response } from 'express'
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { config } from './config.js'

export interface Storage {
  put(buf: Buffer, mime: string): Promise<string>
  remove(key: string): Promise<void>
  /** Send the file to an admin: stream from disk, or return a short-lived signed URL as JSON. */
  deliver(res: Response, key: string, filename: string): Promise<void>
}

const newKey = () => randomBytes(16).toString('hex')

class LocalStorage implements Storage {
  private dir = resolve(config.UPLOAD_DIR)
  private ready = mkdir(this.dir, { recursive: true })
  async put(buf: Buffer) { await this.ready; const k = newKey(); await writeFile(join(this.dir, k), buf); return k }
  async remove(key: string) { await unlink(join(this.dir, key)).catch(() => {}) }
  async deliver(res: Response, key: string, filename: string) {
    res.attachment(filename); createReadStream(join(this.dir, key)).pipe(res)
  }
}

class S3Storage implements Storage {
  private s3 = new S3Client({
    region: config.S3_REGION,
    endpoint: config.S3_ENDPOINT,
    forcePathStyle: config.S3_FORCE_PATH_STYLE === 'true',
    credentials: config.S3_ACCESS_KEY_ID && config.S3_SECRET_ACCESS_KEY
      ? { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY } : undefined,
  })
  async put(buf: Buffer, mime: string) {
    const k = newKey()
    await this.s3.send(new PutObjectCommand({ Bucket: config.S3_BUCKET, Key: k, Body: buf, ContentType: mime || 'application/octet-stream' }))
    return k
  }
  async remove(key: string) { await this.s3.send(new DeleteObjectCommand({ Bucket: config.S3_BUCKET, Key: key })).catch(() => {}) }
  async deliver(res: Response, key: string, filename: string) {
    const url = await getSignedUrl(this.s3, new GetObjectCommand({
      Bucket: config.S3_BUCKET, Key: key, ResponseContentDisposition: `attachment; filename="${encodeURIComponent(filename)}"`,
    }), { expiresIn: 60 })
    res.json({ url }) // the admin page opens this short-lived link
  }
}

export const storage: Storage = config.STORAGE_DRIVER === 's3' ? new S3Storage() : new LocalStorage()
