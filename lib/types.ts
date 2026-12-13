export type AuthUser = {
  id: string
  email: string
  name: string
}

export type Health = {
  ok: boolean
  ollama_running: boolean
  model_available: boolean
  whisper_model: string
  ollama_model: string
  message: string
  mode?: 'fullstack' | 'external' | 'demo'
  database_connected?: boolean
  ai_configured?: boolean
  storage_configured?: boolean
  auth_configured?: boolean
}

export type Stage =
  | 'queued'
  | 'checking'
  | 'transcribing'
  | 'cleaning'
  | 'writing_notes'
  | 'making_questions'
  | 'done'
  | 'failed'

export type LectureStatus = 'queued' | 'running' | 'done' | 'failed'

export type SourceMode = 'audio_ai' | 'transcript_ai' | 'topic_ai' | 'sample' | 'demo'

export type Status = {
  status: LectureStatus
  stage: Stage
  progress: number
  error: string | null
}

export type LectureSummary = {
  id: string
  title: string
  subject: string
  created_at: string
  duration: number
  language: string
  status: LectureStatus
  source_mode?: SourceMode
  user_id?: string | null
}

export type Question = {
  type: 'short' | 'explain' | 'compare'
  question: string
  answer: string
  source_time: number
}

export type Segment = {
  start: number
  end: number
  text: string
  emphasis?: boolean
}

export type Lecture = LectureSummary & {
  stage: Stage
  progress: number
  error: string | null
  vocab?: string
  audio_key?: string | null
  notes: string
  questions: Question[]
  transcript: Segment[]
  transcript_raw: Segment[]
}

export type CreateLectureInput = {
  file?: File
  title: string
  subject: string
  language: 'auto' | 'en' | 'kn'
  vocab: string
  duration?: number
  transcriptHint?: string
}

export type UpdateLectureInput = {
  title?: string
  subject?: string
  language?: string
  vocab?: string
  notes?: string
  questions?: Question[]
  transcript?: Segment[]
}

export type UploadProgress = (percentage: number) => void
