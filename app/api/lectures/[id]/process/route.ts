import { NextResponse } from 'next/server'
import { generateLectureStudyMaterial } from '@/lib/server/ai'
import { getSessionUser } from '@/lib/server/auth'
import { checkOriginCsrf } from '@/lib/server/security'
import { downloadAudioBuffer } from '@/lib/server/storage'
import { canModifyLecture, getStoredLecture, updateStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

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
  if (lecture.status === 'done') {
    return NextResponse.json(lecture)
  }

  try {
    await updateStoredLecture(id, { status: 'running', stage: 'transcribing', progress: 0.35, error: null })

    let audioBuffer: Buffer | null = null
    let audioMimeType = 'audio/webm'
    if (lecture.audio_key) {
      const downloaded = await downloadAudioBuffer(lecture.audio_key)
      if (downloaded) {
        audioBuffer = downloaded.buffer
        audioMimeType = downloaded.contentType
      }
    }

    await updateStoredLecture(id, { stage: 'writing_notes', progress: 0.7 })

    const transcriptHint = lecture.status === 'running' && lecture.transcript.length === 0 ? lecture.notes : ''
    const generated = await generateLectureStudyMaterial({
      title: lecture.title,
      subject: lecture.subject,
      language: lecture.language,
      vocab: lecture.vocab,
      duration: lecture.duration,
      transcriptHint,
      audioBuffer,
      audioMimeType,
      audioFileName: lecture.audio_key || undefined,
    })

    const completed = await updateStoredLecture(id, {
      status: 'done',
      stage: 'done',
      progress: 1,
      error: null,
      ...generated,
    })

    return NextResponse.json(completed)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Processing failed.'
    await updateStoredLecture(id, { status: 'failed', stage: 'failed', error: message })
    return NextResponse.json({ detail: message }, { status: 500 })
  }
}
