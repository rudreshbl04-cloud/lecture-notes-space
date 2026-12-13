import { neon } from '@neondatabase/serverless'
import { INITIAL_SAMPLE_LECTURES } from '@/lib/sample-lectures'
import type { Lecture, LectureSummary, Question, Segment, SourceMode, Stage, Status } from '@/lib/types'

let memoryLectures: Lecture[] = INITIAL_SAMPLE_LECTURES.map((item) => ({ ...item, user_id: null }))
let schemaPromise: Promise<void> | null = null

function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) return null
  return neon(url)
}

export function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL)
}

type LectureRow = {
  id: string
  title: string
  subject: string
  created_at: string | Date
  duration: number
  language: string
  status: string
  stage: string
  progress: number
  error: string | null
  vocab: string | null
  audio_key: string | null
  source_mode: string | null
  user_id: string | null
  notes: string
  questions: Question[] | string
  transcript: Segment[] | string
  transcript_raw: Segment[] | string
}

function parseJsonField<T>(value: T | string | null | undefined, fallback: T): T {
  if (value === null || value === undefined) return fallback
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T
    } catch {
      return fallback
    }
  }
  return value
}

function rowToLecture(row: LectureRow): Lecture {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    duration: Number(row.duration) || 0,
    language: row.language || 'Auto-detected',
    status: (row.status as Lecture['status']) || 'done',
    stage: (row.stage as Stage) || 'done',
    progress: Number(row.progress) || 0,
    error: row.error ?? null,
    vocab: row.vocab ?? undefined,
    audio_key: row.audio_key ?? null,
    source_mode: (row.source_mode as SourceMode) || 'sample',
    user_id: row.user_id ?? null,
    notes: row.notes || '',
    questions: parseJsonField<Question[]>(row.questions, []),
    transcript: parseJsonField<Segment[]>(row.transcript, []),
    transcript_raw: parseJsonField<Segment[]>(row.transcript_raw, []),
  }
}

function toSummary(lecture: Lecture): LectureSummary {
  return {
    id: lecture.id,
    title: lecture.title,
    subject: lecture.subject,
    created_at: lecture.created_at,
    duration: lecture.duration,
    language: lecture.language,
    status: lecture.status,
    source_mode: lecture.source_mode,
    user_id: lecture.user_id ?? null,
  }
}

async function ensureSchema() {
  const sql = getSql()
  if (!sql) return
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS lectures (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          subject TEXT NOT NULL DEFAULT 'General',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          duration INTEGER NOT NULL DEFAULT 0,
          language TEXT NOT NULL DEFAULT 'English',
          status TEXT NOT NULL DEFAULT 'done',
          stage TEXT NOT NULL DEFAULT 'done',
          progress DOUBLE PRECISION NOT NULL DEFAULT 1,
          error TEXT,
          vocab TEXT,
          audio_key TEXT,
          source_mode TEXT NOT NULL DEFAULT 'sample',
          user_id TEXT,
          notes TEXT NOT NULL DEFAULT '',
          questions JSONB NOT NULL DEFAULT '[]'::jsonb,
          transcript JSONB NOT NULL DEFAULT '[]'::jsonb,
          transcript_raw JSONB NOT NULL DEFAULT '[]'::jsonb
        )
      `
      await sql`ALTER TABLE lectures ADD COLUMN IF NOT EXISTS user_id TEXT`

      const countRows = await sql`SELECT COUNT(*)::int AS count FROM lectures`
      const count = Number(countRows[0]?.count ?? 0)
      if (count === 0) {
        for (const item of INITIAL_SAMPLE_LECTURES) {
          await sql`
            INSERT INTO lectures (
              id, title, subject, created_at, duration, language, status, stage, progress,
              error, vocab, audio_key, source_mode, user_id, notes, questions, transcript, transcript_raw
            ) VALUES (
              ${item.id}, ${item.title}, ${item.subject}, ${item.created_at}, ${item.duration},
              ${item.language}, ${item.status}, ${item.stage}, ${item.progress},
              ${item.error}, ${item.vocab ?? null}, ${item.audio_key ?? null}, ${item.source_mode ?? 'sample'},
              ${null}, ${item.notes}, ${JSON.stringify(item.questions)}::jsonb,
              ${JSON.stringify(item.transcript)}::jsonb, ${JSON.stringify(item.transcript_raw)}::jsonb
            ) ON CONFLICT (id) DO NOTHING
          `
        }
      }
    })().catch((err) => {
      schemaPromise = null
      throw err
    })
  }
  await schemaPromise
}

export async function checkDatabaseHealth(): Promise<boolean> {
  const sql = getSql()
  if (!sql) return false
  try {
    await ensureSchema()
    await sql`SELECT 1`
    return true
  } catch (err) {
    console.error('Database health check failed:', err)
    return false
  }
}

export async function listStoredLectures(query = '', userId: string | null = null): Promise<LectureSummary[]> {
  const normalized = query.trim().toLowerCase()
  const sql = getSql()
  if (sql) {
    try {
      await ensureSchema()
      const rows = userId
        ? normalized
          ? await sql`
              SELECT id, title, subject, created_at, duration, language, status, source_mode, user_id
              FROM lectures
              WHERE (user_id IS NULL OR user_id = ${userId})
                AND (LOWER(title) LIKE ${`%${normalized}%`} OR LOWER(subject) LIKE ${`%${normalized}%`})
              ORDER BY created_at DESC
            `
          : await sql`
              SELECT id, title, subject, created_at, duration, language, status, source_mode, user_id
              FROM lectures
              WHERE user_id IS NULL OR user_id = ${userId}
              ORDER BY created_at DESC
            `
        : normalized
          ? await sql`
              SELECT id, title, subject, created_at, duration, language, status, source_mode, user_id
              FROM lectures
              WHERE user_id IS NULL
                AND (LOWER(title) LIKE ${`%${normalized}%`} OR LOWER(subject) LIKE ${`%${normalized}%`})
              ORDER BY created_at DESC
            `
          : await sql`
              SELECT id, title, subject, created_at, duration, language, status, source_mode, user_id
              FROM lectures
              WHERE user_id IS NULL
              ORDER BY created_at DESC
            `
      return (rows as LectureRow[]).map((row) => ({
        id: row.id,
        title: row.title,
        subject: row.subject,
        created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
        duration: Number(row.duration) || 0,
        language: row.language,
        status: row.status as Lecture['status'],
        source_mode: (row.source_mode as SourceMode) || 'sample',
        user_id: row.user_id ?? null,
      }))
    } catch (err) {
      console.error('Postgres listStoredLectures failed, falling back to memory:', err)
    }
  }
  return memoryLectures
    .filter((lecture) => (lecture.user_id == null || (userId && lecture.user_id === userId)))
    .filter((lecture) => !normalized || `${lecture.title} ${lecture.subject}`.toLowerCase().includes(normalized))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map(toSummary)
}

export async function getStoredLecture(id: string): Promise<Lecture | null> {
  const sql = getSql()
  if (sql) {
    try {
      await ensureSchema()
      const rows = await sql`SELECT * FROM lectures WHERE id = ${id} LIMIT 1`
      if (rows[0]) return rowToLecture(rows[0] as LectureRow)
      return null
    } catch (err) {
      console.error('Postgres getStoredLecture failed, falling back to memory:', err)
    }
  }
  return memoryLectures.find((item) => item.id === id) ?? null
}

export function canAccessLecture(lecture: Lecture, userId: string | null): boolean {
  if (lecture.user_id == null) return true
  return Boolean(userId && lecture.user_id === userId)
}

export function canModifyLecture(lecture: Lecture, userId: string | null): boolean {
  return Boolean(userId && lecture.user_id && lecture.user_id === userId)
}

export async function getStoredStatus(id: string): Promise<Status | null> {
  const lecture = await getStoredLecture(id)
  if (!lecture) return null
  return {
    status: lecture.status,
    stage: lecture.stage,
    progress: lecture.progress,
    error: lecture.error,
  }
}

export async function createStoredLecture(lecture: Lecture): Promise<Lecture> {
  const sql = getSql()
  if (sql) {
    try {
      await ensureSchema()
      await sql`
        INSERT INTO lectures (
          id, title, subject, created_at, duration, language, status, stage, progress,
          error, vocab, audio_key, source_mode, user_id, notes, questions, transcript, transcript_raw
        ) VALUES (
          ${lecture.id}, ${lecture.title}, ${lecture.subject}, ${lecture.created_at}, ${lecture.duration},
          ${lecture.language}, ${lecture.status}, ${lecture.stage}, ${lecture.progress},
          ${lecture.error}, ${lecture.vocab ?? null}, ${lecture.audio_key ?? null}, ${lecture.source_mode ?? 'topic_ai'},
          ${lecture.user_id ?? null}, ${lecture.notes}, ${JSON.stringify(lecture.questions)}::jsonb,
          ${JSON.stringify(lecture.transcript)}::jsonb, ${JSON.stringify(lecture.transcript_raw)}::jsonb
        )
      `
      return lecture
    } catch (err) {
      console.error('Postgres createStoredLecture failed, falling back to memory:', err)
    }
  }
  memoryLectures = [lecture, ...memoryLectures]
  return lecture
}

export async function updateStoredLecture(id: string, patch: Partial<Lecture>): Promise<Lecture | null> {
  const existing = await getStoredLecture(id)
  if (!existing) return null
  const updated: Lecture = { ...existing, ...patch }

  const sql = getSql()
  if (sql) {
    try {
      await ensureSchema()
      await sql`
        UPDATE lectures
        SET
          title = ${updated.title},
          subject = ${updated.subject},
          duration = ${updated.duration},
          language = ${updated.language},
          status = ${updated.status},
          stage = ${updated.stage},
          progress = ${updated.progress},
          error = ${updated.error},
          vocab = ${updated.vocab ?? null},
          audio_key = ${updated.audio_key ?? null},
          source_mode = ${updated.source_mode ?? 'topic_ai'},
          notes = ${updated.notes},
          questions = ${JSON.stringify(updated.questions)}::jsonb,
          transcript = ${JSON.stringify(updated.transcript)}::jsonb,
          transcript_raw = ${JSON.stringify(updated.transcript_raw)}::jsonb
        WHERE id = ${id}
      `
      return updated
    } catch (err) {
      console.error('Postgres updateStoredLecture failed, falling back to memory:', err)
    }
  }

  memoryLectures = memoryLectures.map((item) => (item.id === id ? updated : item))
  return updated
}

export async function deleteStoredLecture(id: string): Promise<{ deleted: boolean; conflict?: string }> {
  const existing = await getStoredLecture(id)
  if (!existing) return { deleted: false }
  if (existing.status === 'running' || existing.status === 'queued') {
    return { deleted: false, conflict: 'A lecture that is currently processing cannot be deleted.' }
  }

  const sql = getSql()
  if (sql) {
    try {
      await ensureSchema()
      await sql`DELETE FROM lectures WHERE id = ${id}`
      return { deleted: true }
    } catch (err) {
      console.error('Postgres deleteStoredLecture failed, falling back to memory:', err)
    }
  }
  memoryLectures = memoryLectures.filter((item) => item.id !== id)
  return { deleted: true }
}
