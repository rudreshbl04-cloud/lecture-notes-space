import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server/auth'
import { checkOriginCsrf } from '@/lib/server/security'
import {
  canAccessLecture,
  canModifyLecture,
  deleteStoredLecture,
  getStoredLecture,
  updateStoredLecture,
} from '@/lib/server/store'
import type { Lecture, Question, Segment } from '@/lib/types'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const { id } = await params
  const [lecture, user] = await Promise.all([getStoredLecture(id), getSessionUser(request)])
  if (!lecture) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  if (!canAccessLecture(lecture, user?.id ?? null)) {
    return NextResponse.json(
      { detail: user ? 'You do not have access to this lecture.' : 'Sign in to view this private lecture.' },
      { status: user ? 403 : 401 },
    )
  }
  return NextResponse.json(lecture)
}

export async function PATCH(request: Request, { params }: Context) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }
  const user = await getSessionUser(request)
  if (!user) {
    return NextResponse.json({ detail: 'Sign in required to edit lectures.' }, { status: 401 })
  }

  const { id } = await params
  const existing = await getStoredLecture(id)
  if (!existing) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  if (!canModifyLecture(existing, user.id)) {
    const detail = existing.user_id == null
      ? 'Sample lectures are read-only templates. Copy this lecture to your library to edit it.'
      : 'You do not have permission to edit this lecture.'
    return NextResponse.json({ detail }, { status: 403 })
  }

  try {
    const body = (await request.json()) as {
      title?: unknown
      subject?: unknown
      language?: unknown
      vocab?: unknown
      notes?: unknown
      questions?: unknown
      transcript?: unknown
    }
    const patch: Partial<Lecture> = {}
    if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim().slice(0, 160)
    if (typeof body.subject === 'string' && body.subject.trim()) patch.subject = body.subject.trim().slice(0, 80)
    if (typeof body.language === 'string' && body.language.trim()) patch.language = body.language.trim().slice(0, 40)
    if (typeof body.vocab === 'string') patch.vocab = body.vocab.trim().slice(0, 1000)
    if (typeof body.notes === 'string') {
      patch.notes = body.notes
      if (body.notes.trim()) {
        patch.status = 'done'
        patch.stage = 'done'
        patch.progress = 1
        patch.error = null
      }
    }

    if (Array.isArray(body.questions)) {
      patch.questions = body.questions
        .filter((q): q is Record<string, unknown> => typeof q === 'object' && q !== null)
        .map((q) => {
          const type: Question['type'] = q.type === 'explain' || q.type === 'compare' ? q.type : 'short'
          return {
            type,
            question: String(q.question || '').trim(),
            answer: String(q.answer || '').trim(),
            source_time: Math.max(0, Math.round(Number(q.source_time) || 0)),
          }
        })
        .filter((q) => q.question && q.answer)
    }

    if (Array.isArray(body.transcript)) {
      patch.transcript = body.transcript
        .filter((s): s is Record<string, unknown> => typeof s === 'object' && s !== null)
        .map((s) => ({
          start: Math.max(0, Math.round(Number(s.start) || 0)),
          end: Math.max(1, Math.round(Number(s.end) || 1)),
          text: String(s.text || '').trim(),
          emphasis: Boolean(s.emphasis),
        }))
        .filter((s) => s.text)
    }

    const updated = await updateStoredLecture(id, patch)
    if (!updated) {
      return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
    }
    return NextResponse.json(updated)
  } catch {
    return NextResponse.json({ detail: 'Could not update lecture.' }, { status: 400 })
  }
}

export async function DELETE(request: Request, { params }: Context) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }
  const user = await getSessionUser(request)
  if (!user) {
    return NextResponse.json({ detail: 'Sign in required to delete lectures.' }, { status: 401 })
  }

  const { id } = await params
  const existing = await getStoredLecture(id)
  if (!existing) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  if (!canModifyLecture(existing, user.id)) {
    const detail = existing.user_id == null
      ? 'Curated sample lectures cannot be deleted.'
      : 'You do not have permission to delete this lecture.'
    return NextResponse.json({ detail }, { status: 403 })
  }

  const result = await deleteStoredLecture(id)
  if (result.conflict) {
    return NextResponse.json({ detail: result.conflict }, { status: 409 })
  }
  if (!result.deleted) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  return NextResponse.json({ ok: true })
}
