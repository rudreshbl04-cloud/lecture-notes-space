import { NextResponse } from 'next/server'
import { createAudioUploadPresign } from '@/lib/server/storage'

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { fileName?: string; contentType?: string }
    const fileName = String(body.fileName || 'recording.webm')
    const contentType = String(body.contentType || 'audio/webm')
    const presign = await createAudioUploadPresign(fileName, contentType)
    if (!presign) {
      return NextResponse.json({ available: false })
    }
    return NextResponse.json({ available: true, ...presign })
  } catch {
    return NextResponse.json({ available: false })
  }
}
