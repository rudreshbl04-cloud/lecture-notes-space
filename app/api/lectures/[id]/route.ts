import { NextResponse } from 'next/server'
import { deleteStoredLecture, getStoredLecture, updateStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params
  const lecture = await getStoredLecture(id)
  if (!lecture) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  return NextResponse.json(lecture)
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params
  try {
    const body = (await request.json()) as { title?: string; subject?: string; notes?: string }
    const patch: Record<string, string> = {}
    if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim()
    if (typeof body.subject === 'string' && body.subject.trim()) patch.subject = body.subject.trim()
    if (typeof body.notes === 'string') patch.notes = body.notes

    const updated = await updateStoredLecture(id, patch)
    if (!updated) {
      return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
    }
    return NextResponse.json(updated)
  } catch {
    return NextResponse.json({ detail: 'Could not update lecture.' }, { status: 400 })
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params
  const result = await deleteStoredLecture(id)
  if (result.conflict) {
    return NextResponse.json({ detail: result.conflict }, { status: 409 })
  }
  if (!result.deleted) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
