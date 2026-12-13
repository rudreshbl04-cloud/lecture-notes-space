export type Health = {
  ok: boolean
  ollama_running: boolean
  model_available: boolean
  whisper_model: string
  ollama_model: string
  message: string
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
  notes: string
  questions: Question[]
  transcript: Segment[]
  transcript_raw: Segment[]
}

export type CreateLectureInput = {
  file: File
  title: string
  subject: string
  language: 'auto' | 'en' | 'kn'
  vocab: string
}

export type UploadProgress = (percentage: number) => void
