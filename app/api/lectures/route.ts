import { NextResponse } from 'next/server'
import { generateLectureStudyMaterial } from '@/lib/server/ai'
import { getSessionUser } from '@/lib/server/auth'
import { checkOriginCsrf } from '@/lib/server/security'
import { uploadAudioBuffer } from '@/lib/server/storage'
import { createStoredLecture, listStoredLectures } from '@/lib/server/store'
import type { Lecture } from '@/lib/types'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

function formatLanguageLabel(code: string) {
  if (code === 'kn') return 'Kannada'
  if (code === 'en') return 'English'
  return 'Auto-detected'
}

export async function GET(request: Request) {
  const user = await getSessionUser(request)
  if (!user) {
    return NextResponse.json({ detail: 'Sign in required to view your lectures.' }, { status: 401 })
  }
  const { searchParams } = new URL(request.url)
  const query = searchParams.get('q') ?? ''
  const lectures = await listStoredLectures(query, user.id)
  return NextResponse.json(lectures)
}

export async function POST(request: Request) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }
  const user = await getSessionUser(request)
  if (!user) {
    return NextResponse.json({ detail: 'Please sign in to create and save lectures.' }, { status: 401 })
  }

  try {
    const contentType = request.headers.get('content-type') || ''
    let title = ''
    let subject = ''
    let language = 'auto'
    let vocab = ''
    let duration = 0
    let transcriptHint = ''
    let audioKey: string | null = null
    let audioBuffer: Buffer | null = null
    let audioMimeType = 'audio/webm'
    let audioFileName = 'recording.webm'

    if (contentType.includes('application/json')) {
      const body = (await request.json()) as Record<string, unknown>
      title = String(body.title || '').trim()
      subject = String(body.subject || '').trim()
      language = String(body.language || 'auto').trim()
      vocab = String(body.vocab || '').trim()
      duration = Math.max(0, Math.round(Number(body.duration) || 0))
      transcriptHint = String(body.transcriptHint || '').trim()
      audioKey = typeof body.audioKey === 'string' && body.audioKey ? body.audioKey : null
      audioMimeType = String(body.mimeType || 'audio/webm')
      audioFileName = String(body.fileName || 'recording.webm')
    } else {
      const formData = await request.formData()
      const fileEntry = formData.get('file')
      title = String(formData.get('title') || '').trim()
      subject = String(formData.get('subject') || '').trim()
      language = String(formData.get('language') || '').trim()
      vocab = String(formData.get('vocab') || '').trim()
      duration = Math.max(0, Math.round(Number(formData.get('duration')) || 0))
      transcriptHint = String(formData.get('transcriptHint') || '').trim()

      if (fileEntry instanceof File && fileEntry.size > 0) {
        audioFileName = fileEntry.name || 'recording.webm'
        audioMimeType = fileEntry.type || 'audio/webm'
        audioBuffer = Buffer.from(await fileEntry.arrayBuffer())
        audioKey = await uploadAudioBuffer(audioBuffer, audioFileName, audioMimeType)
      }
    }

    if (!title) {
      title = audioFileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Lecture'
    }

    const id = `lec-${crypto.randomUUID()}`
    const languageLabel = formatLanguageLabel(language)

    if (audioKey || !audioBuffer) {
      const initial: Lecture = {
        id,
        title,
        subject: subject || 'General Studies',
        created_at: new Date().toISOString(),
        duration: duration || 300,
        language: languageLabel,
        status: 'running',
        stage: 'transcribing',
        progress: 0.25,
        error: null,
        vocab: vocab || undefined,
        audio_key: audioKey,
        source_mode: transcriptHint ? 'transcript_ai' : 'topic_ai',
        user_id: user.id,
        notes: transcriptHint || '',
        questions: [],
        transcript: [],
        transcript_raw: [],
      }
      await createStoredLecture(initial)
      return NextResponse.json(initial, { status: 201 })
    }

    const generated = await generateLectureStudyMaterial({
      title,
      subject: subject || 'General Studies',
      language: languageLabel,
      vocab,
      duration: duration || 300,
      transcriptHint,
      audioBuffer,
      audioMimeType,
      audioFileName,
    })

    const completed: Lecture = {
      id,
      title,
      subject: subject || 'General Studies',
      created_at: new Date().toISOString(),
      duration: duration || 300,
      language: languageLabel,
      status: 'done',
      stage: 'done',
      progress: 1,
      error: null,
      vocab: vocab || undefined,
      audio_key: null,
      user_id: user.id,
      ...generated,
    }
    await createStoredLecture(completed)
    return NextResponse.json(completed, { status: 201 })
  } catch (error) {
    console.error('POST /api/lectures failed:', error)
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : 'Could not create lecture.' },
      { status: 500 },
    )
  }
}
