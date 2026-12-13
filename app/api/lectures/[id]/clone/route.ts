import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server/auth'
import { checkOriginCsrf } from '@/lib/server/security'
import { canAccessLecture, createStoredLecture, getStoredLecture } from '@/lib/server/store'
import type { Lecture } from '@/lib/types'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Context) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }
  const user = await getSessionUser(request)
  if (!user) {
    return NextResponse.json({ detail: 'Sign in to copy this lecture into your personal library.' }, { status: 401 })
  }
  const { id } = await params
  const source = await getStoredLecture(id)
  if (!source || !canAccessLecture(source, user.id)) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }

  const copy: Lecture = {
    ...source,
    id: `lec-${crypto.randomUUID()}`,
    title: `${source.title} (My Copy)`,
    created_at: new Date().toISOString(),
    user_id: user.id,
    source_mode: source.source_mode === 'sample' ? 'transcript_ai' : source.source_mode,
  }
  await createStoredLecture(copy)
  return NextResponse.json(copy, { status: 201 })
}
