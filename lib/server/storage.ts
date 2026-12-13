import { S3Client, PutObjectCommand, GetObjectCommand, ListBucketsCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

let discoveredBucket: string | null = null

export function isStorageConfigured() {
  return Boolean(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    (process.env.AWS_ENDPOINT_URL_S3 || process.env.AWS_REGION),
  )
}

function getS3Client(): S3Client | null {
  if (!isStorageConfigured()) return null
  return new S3Client({
    region: process.env.AWS_REGION || 'auto',
    endpoint: process.env.AWS_ENDPOINT_URL_S3 || undefined,
    forcePathStyle: Boolean(process.env.AWS_ENDPOINT_URL_S3),
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
  })
}

async function resolveBucket(client: S3Client): Promise<string | null> {
  const configured = process.env.AWS_S3_BUCKET || process.env.S3_BUCKET || process.env.BUCKET_NAME
  if (configured) return configured
  if (discoveredBucket) return discoveredBucket
  try {
    const response = await client.send(new ListBucketsCommand({}))
    const name = response.Buckets?.[0]?.Name ?? null
    if (name) discoveredBucket = name
    return name
  } catch (err) {
    console.error('Could not discover S3 bucket:', err)
    return null
  }
}

export async function createAudioUploadPresign(fileName: string, contentType: string): Promise<{ url: string; key: string } | null> {
  const client = getS3Client()
  if (!client) return null
  const bucket = await resolveBucket(client)
  if (!bucket) return null
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 80) || 'lecture-audio.webm'
  const key = `lectures/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType || 'application/octet-stream',
  })
  const url = await getSignedUrl(client, command, { expiresIn: 600 })
  return { url, key }
}

export async function uploadAudioBuffer(buffer: Buffer, fileName: string, contentType: string): Promise<string | null> {
  const client = getS3Client()
  if (!client) return null
  const bucket = await resolveBucket(client)
  if (!bucket) return null
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 80) || 'lecture-audio.webm'
  const key = `lectures/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`
  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
    }))
    return key
  } catch (err) {
    console.error('S3 audio upload failed:', err)
    return null
  }
}

export async function downloadAudioBuffer(key: string): Promise<{ buffer: Buffer; contentType: string } | null> {
  const client = getS3Client()
  if (!client) return null
  const bucket = await resolveBucket(client)
  if (!bucket) return null
  try {
    const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    if (!response.Body) return null
    const bytes = await response.Body.transformToByteArray()
    return {
      buffer: Buffer.from(bytes),
      contentType: response.ContentType || 'audio/webm',
    }
  } catch (err) {
    console.error('S3 audio download failed:', err)
    return null
  }
}
