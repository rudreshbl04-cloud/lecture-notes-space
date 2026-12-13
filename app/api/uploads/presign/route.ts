import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server/auth'
import { checkOriginCsrf } from '@/lib/server/security'
import { createAudioUploadPresign } from '@/lib/server/storage'

export async function POST(request: Request) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }
  const user = await getSessionUser(request)
  if (!user) {
    return NextResponse.json({ detail: 'Sign in required to upload audio.' }, { status: 401 })
  }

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
