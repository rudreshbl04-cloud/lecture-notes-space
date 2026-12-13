import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server/auth'
import { canAccessLecture, getStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const { id } = await params
  const [lecture, user] = await Promise.all([getStoredLecture(id), getSessionUser(request)])
  if (!lecture) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  if (!canAccessLecture(lecture, user?.id ?? null)) {
    return NextResponse.json({ detail: 'Unauthorized' }, { status: user ? 403 : 401 })
  }
  return NextResponse.json({
    status: lecture.status,
    stage: lecture.stage,
    progress: lecture.progress,
    error: lecture.error,
  })
}
