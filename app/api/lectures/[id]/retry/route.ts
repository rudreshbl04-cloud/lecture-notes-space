import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server/auth'
import { checkOriginCsrf } from '@/lib/server/security'
import { canModifyLecture, getStoredLecture, updateStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Context) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }
  const user = await getSessionUser(request)
  if (!user) {
    return NextResponse.json({ detail: 'Sign in required.' }, { status: 401 })
  }

  const { id } = await params
  const lecture = await getStoredLecture(id)
  if (!lecture) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  if (!canModifyLecture(lecture, user.id)) {
    return NextResponse.json({ detail: 'Forbidden' }, { status: 403 })
  }

  const updated = await updateStoredLecture(id, {
    status: 'running',
    stage: 'checking',
    progress: 0.1,
    error: null,
  })
  return NextResponse.json(updated)
}
