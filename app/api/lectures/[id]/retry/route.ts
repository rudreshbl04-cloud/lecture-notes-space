import { NextResponse } from 'next/server'
import { getStoredLecture, updateStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function POST(_request: Request, { params }: Context) {
  const { id } = await params
  const lecture = await getStoredLecture(id)
  if (!lecture) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  const updated = await updateStoredLecture(id, {
    status: 'running',
    stage: 'checking',
    progress: 0.1,
    error: null,
  })
  return NextResponse.json(updated)
}
