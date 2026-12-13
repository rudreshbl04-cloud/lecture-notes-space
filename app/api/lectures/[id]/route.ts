import { NextResponse } from 'next/server'
import { deleteStoredLecture, getStoredLecture, updateStoredLecture } from '@/lib/server/store'
import type { Lecture, Question, Segment } from '@/lib/types'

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
