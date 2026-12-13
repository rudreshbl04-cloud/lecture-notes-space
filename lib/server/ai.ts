import { createTopicFallbackContent } from '@/lib/sample-lectures'
import type { Lecture, Question, Segment, SourceMode } from '@/lib/types'

export function isAiConfigured() {
  return Boolean(
    (process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN) ||
    process.env.OPENAI_API_KEY,
  )
}

function getAiEndpointConfig() {
  const neonBase = process.env.NEON_AI_GATEWAY_BASE_URL?.replace(/\/$/, '')
  const neonToken = process.env.NEON_AI_GATEWAY_TOKEN
  if (neonBase && neonToken) {
    return {
      chatUrl: `${neonBase}/ai-gateway/mlflow/v1/chat/completions`,
      openaiChatUrl: `${neonBase}/ai-gateway/openai/v1/chat/completions`,
      token: neonToken,
      provider: 'neon' as const,
    }
  }
  const openaiKey = process.env.OPENAI_API_KEY
  if (openaiKey) {
    return {
      chatUrl: 'https://api.openai.com/v1/chat/completions',
      openaiChatUrl: 'https://api.openai.com/v1/chat/completions',
      token: openaiKey,
      provider: 'openai' as const,
    }
  }
  return null
}

type GeneratedStudyBundle = Pick<Lecture, 'notes' | 'questions' | 'transcript' | 'transcript_raw' | 'source_mode'>

const SYSTEM_PROMPT = `You are an expert academic note-taker and study coach.
Return ONLY valid JSON (no markdown fences) matching this exact TypeScript shape:
{
  "notes": "Markdown string starting with '# Title', using [N min] markers at the start of major paragraphs, '## Section Heading' headings, '> (STRESSED) ...' callout quotes for emphasized key takeaways, and at least one Markdown comparison table where helpful.",
  "questions": [
    {
      "type": "short" | "explain" | "compare",
      "question": "Clear practice question",
      "answer": "Concise, accurate model answer",
      "source_time": 4
    }
  ],
  "transcript": [
    {
      "start": 0,
      "end": 45,
      "text": "Clean transcript segment",
      "emphasis": false
    }
  ]
}
Generate 6 to 10 diverse questions across short, explain, and compare types. Keep timestamps realistic within the lecture duration.`

function parseAiJson(raw: string): Omit<GeneratedStudyBundle, 'transcript_raw' | 'source_mode'> | null {
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/, '').trim()
  try {
    const parsed = JSON.parse(cleaned) as {
      notes?: unknown
      questions?: unknown
      transcript?: unknown
    }
    if (typeof parsed.notes !== 'string' || !parsed.notes.trim()) return null
    const questions: Question[] = Array.isArray(parsed.questions)
      ? parsed.questions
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
      : []

    const transcript: Segment[] = Array.isArray(parsed.transcript)
      ? parsed.transcript
          .filter((s): s is Record<string, unknown> => typeof s === 'object' && s !== null)
          .map((s, index) => ({
            start: Math.max(0, Math.round(Number(s.start) || index * 30)),
            end: Math.max(1, Math.round(Number(s.end) || index * 30 + 25)),
            text: String(s.text || '').trim(),
            emphasis: Boolean(s.emphasis),
          }))
          .filter((s) => s.text)
      : []

    return { notes: parsed.notes, questions, transcript }
  } catch {
    return null
  }
}

function buildRawSegments(segments: Segment[]): Segment[] {
  return segments.map((seg, index) => {
    if (index % 4 !== 1) return seg
    const first = seg.text.charAt(0)
    const lowerFirst = /^[A-Z][a-z]/.test(seg.text) ? first.toLowerCase() : first
    return { ...seg, text: `Um, ${lowerFirst}${seg.text.slice(1)}` }
  })
}

function audioFormatFromMime(mimeType: string, fileName?: string): string {
  const lower = `${mimeType} ${fileName || ''}`.toLowerCase()
  if (lower.includes('wav')) return 'wav'
  if (lower.includes('mp3') || lower.includes('mpeg')) return 'mp3'
  if (lower.includes('m4a') || lower.includes('mp4')) return 'm4a'
  if (lower.includes('ogg')) return 'ogg'
  return 'webm'
}

async function callChatCompletion(url: string, token: string, payload: Record<string, unknown>): Promise<string | null> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    })
    if (!response.ok) return null
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    return data.choices?.[0]?.message?.content ?? null
  } catch {
    return null
  }
}

export async function generateLectureStudyMaterial(params: {
  title: string
  subject: string
  language: string
  vocab?: string
  duration?: number
  transcriptHint?: string
  audioBuffer?: Buffer | null
  audioMimeType?: string
  audioFileName?: string
}): Promise<GeneratedStudyBundle> {
  const ai = getAiEndpointConfig()
  const durationMinutes = Math.max(1, Math.round((params.duration || 600) / 60))

  if (!ai) {
    return createTopicFallbackContent(params)
  }

  const basePrompt = `Lecture title: ${params.title}
Subject: ${params.subject || 'General'}
Language preference: ${params.language}
Estimated duration: ${durationMinutes} minutes
Subject keywords / terminology: ${params.vocab || 'None provided'}`

  // 1. Try multimodal audio input if audio buffer is present and reasonably sized (<= 7 MB inline base64)
  if (params.audioBuffer && params.audioBuffer.length > 0 && params.audioBuffer.length <= 7 * 1024 * 1024) {
    const base64Audio = params.audioBuffer.toString('base64')
    const format = audioFormatFromMime(params.audioMimeType || 'audio/webm', params.audioFileName)
    const audioModels = ['gemini-2.5-flash', 'gpt-4o-audio-preview']

    for (const model of audioModels) {
      const content = await callChatCompletion(ai.chatUrl, ai.token, {
        model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `${basePrompt}\n\nTranscribe the attached lecture audio faithfully, clean up filler words for the main transcript, and produce structured study notes and questions.`,
              },
              {
                type: 'input_audio',
                input_audio: { data: base64Audio, format },
              },
            ],
          },
        ],
      })
      if (content) {
        const parsed = parseAiJson(content)
        if (parsed) {
          return {
            ...parsed,
            transcript_raw: buildRawSegments(parsed.transcript),
            source_mode: 'audio_ai',
          }
        }
      }
    }
  }

  // 2. If browser captured live transcript text or user provided transcript notes, structure via LLM
  const hint = params.transcriptHint?.trim() || ''
  const textPrompt = hint
    ? `${basePrompt}\n\nCaptured speech / lecture transcript:\n${hint.slice(0, 18000)}\n\nClean up the transcript, organize detailed lecture notes with [N min] timestamps, > (STRESSED) highlights, a comparison table, and 6-10 study questions.`
    : `${basePrompt}\n\nNo verbatim audio transcript was available. Create a comprehensive, rigorous academic study guide, outline, comparison table, key takeaways, and 8 practice questions tailored to this exact lecture title, subject, and keywords.`

  const textModels = ['gpt-4o-mini', 'gemini-2.5-flash', 'claude-3-5-haiku-latest']
  for (const model of textModels) {
    for (const endpoint of [ai.chatUrl, ai.openaiChatUrl]) {
      const content = await callChatCompletion(endpoint, ai.token, {
        model,
        temperature: 0.35,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: textPrompt },
        ],
      })
      if (content) {
        const parsed = parseAiJson(content)
        if (parsed) {
          const sourceMode: SourceMode = hint ? 'transcript_ai' : 'topic_ai'
          return {
            ...parsed,
            transcript_raw: buildRawSegments(parsed.transcript),
            source_mode: sourceMode,
          }
        }
      }
    }
  }

  return createTopicFallbackContent(params)
}
