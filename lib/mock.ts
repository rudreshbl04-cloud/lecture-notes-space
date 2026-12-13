import { INITIAL_SAMPLE_LECTURES, createTopicFallbackContent } from './sample-lectures'
import type { Health, Lecture, Stage, UpdateLectureInput } from './types'

let lectures: Lecture[] = INITIAL_SAMPLE_LECTURES.map((item) => ({ ...item }))

const stageOrder: Stage[] = ['checking', 'transcribing', 'cleaning', 'writing_notes', 'making_questions', 'done']
const processingTimers = new Map<string, ReturnType<typeof setInterval>>()

export function mockHealth(): Health {
  return {
    ok: true,
    ollama_running: true,
    model_available: true,
    whisper_model: 'local',
    ollama_model: 'demo',
    message: 'Client-only demo mode is active.',
    mode: 'demo',
    database_connected: false,
    ai_configured: false,
    storage_configured: false,
  }
}

export function listMockLectures(query = '') {
  const normalized = query.trim().toLocaleLowerCase()
  return lectures
    .filter((lecture) => !normalized || `${lecture.title} ${lecture.subject}`.toLocaleLowerCase().includes(normalized))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map(({ id, title, subject, created_at, duration, language, status, source_mode }) => ({
      id,
      title,
      subject,
      created_at,
      duration,
      language,
      status,
      source_mode,
    }))
}

export function getMockLecture(id: string) {
  return lectures.find((lecture) => lecture.id === id) ?? null
}

export function getMockStatus(id: string) {
  const lecture = getMockLecture(id)
  if (!lecture) return null
  return { status: lecture.status, stage: lecture.stage, progress: lecture.progress, error: lecture.error }
}

export function createMockLecture(input: {
  title: string
  subject: string
  language: string
  duration: number
  vocab?: string
  transcriptHint?: string
}) {
  const id = `mock-${crypto.randomUUID()}`
  const languageLabel = input.language === 'kn' ? 'Kannada' : input.language === 'en' ? 'English' : 'Auto-detected'
  const lecture: Lecture = {
    id,
    title: input.title || 'Untitled lecture',
    subject: input.subject || 'General Studies',
    created_at: new Date().toISOString(),
    duration: input.duration,
    language: languageLabel,
    status: 'running',
    stage: 'checking',
    progress: 0.08,
    error: null,
    vocab: input.vocab,
    source_mode: input.transcriptHint ? 'transcript_ai' : 'demo',
    notes: '',
    questions: [],
    transcript: [],
    transcript_raw: [],
  }
  lectures = [lecture, ...lectures]
  let step = 0
  const timer = setInterval(() => {
    step += 1
    const current = lectures.find((item) => item.id === id)
    if (!current || step >= stageOrder.length) {
      clearInterval(timer)
      processingTimers.delete(id)
      if (current) {
        Object.assign(current, {
          status: 'done',
          stage: 'done',
          progress: 1,
          ...createTopicFallbackContent({
            title: current.title,
            subject: current.subject,
            language: current.language,
            vocab: current.vocab,
            transcriptHint: input.transcriptHint,
            duration: current.duration,
          }),
        })
      }
      return
    }
    current.stage = stageOrder[step]
    current.progress = Math.min(0.96, (step + 1) / stageOrder.length)
  }, 1200)
  processingTimers.set(id, timer)
  return lecture
}

export function updateMockLecture(id: string, patch: UpdateLectureInput) {
  const lecture = getMockLecture(id)
  if (!lecture) throw new Error('Lecture not found.')
  Object.assign(lecture, patch)
  return { ...lecture }
}

export function deleteMockLecture(id: string) {
  const lecture = getMockLecture(id)
  if (lecture?.status === 'running' || lecture?.status === 'queued') {
    throw new Error('A lecture that is currently processing cannot be deleted.')
  }
  lectures = lectures.filter((item) => item.id !== id)
}

export function retryMockLecture(id: string) {
  const lecture = getMockLecture(id)
  if (!lecture) throw new Error('Lecture not found.')
  if (lecture.status !== 'failed') throw new Error('Only a failed lecture can be retried.')
  lecture.status = 'running'
  lecture.stage = 'checking'
  lecture.progress = 0.08
  lecture.error = null
  let step = 0
  const timer = setInterval(() => {
    step += 1
    const current = getMockLecture(id)
    if (!current || step >= stageOrder.length) {
      clearInterval(timer)
      processingTimers.delete(id)
      if (current) {
        Object.assign(current, {
          status: 'done',
          stage: 'done',
          progress: 1,
          ...createTopicFallbackContent({
            title: current.title,
            subject: current.subject,
            language: current.language,
            vocab: current.vocab,
            duration: current.duration,
          }),
        })
      }
      return
    }
    current.stage = stageOrder[step]
    current.progress = Math.min(0.96, (step + 1) / stageOrder.length)
  }, 1200)
  processingTimers.set(id, timer)
  return lecture
}
