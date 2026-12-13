import type { Lecture, Question, Segment, SourceMode } from '@/lib/types'

export function isAiConfigured() {
  return Boolean(
    (process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN) ||
    process.env.OPENAI_API_KEY,
  )
}

type AiProviderConfig = {
  baseUrl: string
  token: string
  provider: 'neon' | 'openai'
}

function getAiProvider(): AiProviderConfig | null {
  const neonBase = process.env.NEON_AI_GATEWAY_BASE_URL?.replace(/\/$/, '')
  const neonToken = process.env.NEON_AI_GATEWAY_TOKEN
  if (neonBase && neonToken) {
    return { baseUrl: neonBase, token: neonToken, provider: 'neon' }
  }
  const openaiKey = process.env.OPENAI_API_KEY
  if (openaiKey) {
    return { baseUrl: 'https://api.openai.com', token: openaiKey, provider: 'openai' }
  }
  return null
}

type GeneratedStudyBundle = Pick<Lecture, 'notes' | 'questions' | 'transcript' | 'transcript_raw' | 'source_mode'>

const SYSTEM_PROMPT = `You are an expert academic note-taker and study coach.
Return ONLY valid JSON (no markdown code fences) matching this exact TypeScript shape:
{
  "notes": "Markdown string starting with '# Title', using [N min] markers at the start of major paragraphs, '## Section Heading' headings, '> (STRESSED) ...' callout quotes for emphasized key takeaways, and at least one Markdown comparison table where helpful.",
  "questions": [
    {
      "type": "short" | "explain" | "compare",
      "question": "Clear practice question grounded in the lecture content",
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
Generate 6 to 10 diverse questions across short, explain, and compare types. Ground every note, question, and transcript segment faithfully in the supplied audio or transcript.`

function parseAiJson(raw: string): Omit<GeneratedStudyBundle, 'transcript_raw' | 'source_mode'> | null {
  const cleaned = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/, '').trim()
  const jsonStart = cleaned.indexOf('{')
  const jsonEnd = cleaned.lastIndexOf('}')
  const slice = jsonStart >= 0 && jsonEnd > jsonStart ? cleaned.slice(jsonStart, jsonEnd + 1) : cleaned
  try {
    const parsed = JSON.parse(slice) as {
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

function normalizeMimeType(mimeType: string, fileName?: string): string {
  const lower = `${mimeType} ${fileName || ''}`.toLowerCase()
  if (lower.includes('wav')) return 'audio/wav'
  if (lower.includes('mp3') || lower.includes('mpeg')) return 'audio/mp3'
  if (lower.includes('m4a') || lower.includes('mp4')) return 'audio/mp4'
  if (lower.includes('ogg')) return 'audio/ogg'
  return 'audio/webm'
}

function audioFormatFromMime(mimeType: string, fileName?: string): string {
  const norm = normalizeMimeType(mimeType, fileName)
  if (norm === 'audio/wav') return 'wav'
  if (norm === 'audio/mp3') return 'mp3'
  if (norm === 'audio/mp4') return 'mp4'
  if (norm === 'audio/ogg') return 'ogg'
  return 'webm'
}

let cachedModels: { models: string[]; baseUrl: string; expiresAt: number } | null = null

export async function discoverGatewayModels(): Promise<string[]> {
  const ai = getAiProvider()
  if (!ai) return []
  if (cachedModels && cachedModels.baseUrl === ai.baseUrl && Date.now() < cachedModels.expiresAt) {
    return cachedModels.models
  }

  const candidateUrls =
    ai.provider === 'neon'
      ? [`${ai.baseUrl}/ai-gateway/mlflow/v1/models`, `${ai.baseUrl}/ai-gateway/openai/v1/models`, `${ai.baseUrl}/v1/models`]
      : [`${ai.baseUrl}/v1/models`]

  for (const url of candidateUrls) {
    try {
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${ai.token}` },
      })
      if (!response.ok) continue
      const data = (await response.json()) as { data?: Array<{ id?: string }> }
      const ids = (data.data || []).map((item) => item.id).filter((id): id is string => Boolean(id))
      if (ids.length > 0) {
        cachedModels = { models: ids, baseUrl: ai.baseUrl, expiresAt: Date.now() + 5 * 60 * 1000 }
        return ids
      }
    } catch {
      // try next discovery URL
    }
  }
  return []
}

async function callChatCompletion(
  url: string,
  token: string,
  payload: Record<string, unknown>,
): Promise<{ content: string | null; error?: string }> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      const errText = await response.text().catch(() => '')
      return { content: null, error: `${url} (${response.status}): ${errText.slice(0, 180)}` }
    }
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const content = data.choices?.[0]?.message?.content ?? null
    return { content }
  } catch (err) {
    return { content: null, error: err instanceof Error ? err.message : 'Network error calling AI gateway' }
  }
}

async function callGeminiNativeAudio(
  ai: AiProviderConfig,
  model: string,
  prompt: string,
  base64Audio: string,
  mimeType: string,
): Promise<{ content: string | null; error?: string }> {
  const cleanModel = model.replace(/^models\//, '')
  const endpoints = [
    `${ai.baseUrl}/ai-gateway/gemini/v1beta/models/${cleanModel}:generateContent`,
    `${ai.baseUrl}/gemini/v1beta/models/${cleanModel}:generateContent`,
  ]
  for (const url of endpoints) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ai.token}`,
          'x-goog-api-key': ai.token,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [
            {
              role: 'user',
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: base64Audio } },
              ],
            },
          ],
          generationConfig: { temperature: 0.25 },
        }),
      })
      if (!response.ok) {
        const errText = await response.text().catch(() => '')
        console.warn(`Gemini native endpoint failed ${url} (${response.status}): ${errText.slice(0, 160)}`)
        continue
      }
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || null
      if (text) return { content: text }
    } catch (err) {
      console.warn('Gemini native call error:', err)
    }
  }
  return { content: null }
}

async function callWhisperTranscription(
  ai: AiProviderConfig,
  audioBuffer: Buffer,
  mimeType: string,
  fileName: string,
  language: string,
): Promise<string | null> {
  const endpoints =
    ai.provider === 'neon'
      ? [
          `${ai.baseUrl}/ai-gateway/openai/v1/audio/transcriptions`,
          `${ai.baseUrl}/ai-gateway/mlflow/v1/audio/transcriptions`,
          `${ai.baseUrl}/v1/audio/transcriptions`,
        ]
      : [`${ai.baseUrl}/v1/audio/transcriptions`]

  const whisperModels = ['whisper-1', 'gpt-4o-transcribe', 'gpt-4o-mini-transcribe']

  for (const url of endpoints) {
    for (const model of whisperModels) {
      try {
        const form = new FormData()
        form.append('file', new Blob([new Uint8Array(audioBuffer)], { type: mimeType }), fileName || 'lecture.webm')
        form.append('model', model)
        if (language === 'English') form.append('language', 'en')
        if (language === 'Kannada') form.append('language', 'kn')
        const response = await fetch(url, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ai.token}` },
          body: form,
        })
        if (!response.ok) continue
        const data = (await response.json()) as { text?: string }
        if (data.text && data.text.trim()) return data.text.trim()
      } catch {
        // try next endpoint/model
      }
    }
  }
  return null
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
  const ai = getAiProvider()
  if (!ai) {
    throw new Error(
      'AI transcription and synthesis are not configured. Set NEON_AI_GATEWAY_BASE_URL + NEON_AI_GATEWAY_TOKEN or OPENAI_API_KEY in your environment.',
    )
  }

  const durationMinutes = Math.max(1, Math.round((params.duration || 300) / 60))
  const discovered = await discoverGatewayModels()
  const basePrompt = `Lecture title: ${params.title}
Subject: ${params.subject || 'General Studies'}
Language preference: ${params.language}
Estimated duration: ${durationMinutes} minutes
Subject keywords / terminology: ${params.vocab || 'None provided'}`

  const chatEndpoints =
    ai.provider === 'neon'
      ? [
          `${ai.baseUrl}/ai-gateway/mlflow/v1/chat/completions`,
          `${ai.baseUrl}/ai-gateway/openai/v1/chat/completions`,
          `${ai.baseUrl}/v1/chat/completions`,
        ]
      : [`${ai.baseUrl}/v1/chat/completions`]

  const errors: string[] = []
  let transcribedFromWhisper = ''

  // 1. If audio buffer is provided, try multimodal audio models + Whisper transcription
  if (params.audioBuffer && params.audioBuffer.length > 0) {
    const mimeType = normalizeMimeType(params.audioMimeType || 'audio/webm', params.audioFileName)
    const format = audioFormatFromMime(mimeType, params.audioFileName)

    // 1a. Try Whisper / audio transcription endpoint first (handles up to 25 MB audio reliably)
    const whisperText = await callWhisperTranscription(
      ai,
      params.audioBuffer,
      mimeType,
      params.audioFileName || `lecture.${format}`,
      params.language,
    )
    if (whisperText) {
      transcribedFromWhisper = whisperText
    } else if (params.audioBuffer.length <= 12 * 1024 * 1024) {
      // 1b. Try multimodal audio chat completions & Gemini native audio
      const base64Audio = params.audioBuffer.toString('base64')
      const candidateAudioModels = Array.from(
        new Set([
          ...discovered.filter((m) => /gemini|audio/i.test(m)),
          'gemini-2-5-flash',
          'gemini-2.5-flash',
          'gemini-2-5-pro',
          'gpt-4o-audio-preview',
        ]),
      )

      const audioPrompt = `${basePrompt}\n\nListen to and transcribe the attached lecture audio verbatim into timestamped segments, then produce comprehensive Markdown study notes and 6-10 practice questions from the spoken content.`

      // Try OpenAI-compatible input_audio first
      for (const model of candidateAudioModels) {
        for (const endpoint of chatEndpoints) {
          const res = await callChatCompletion(endpoint, ai.token, {
            model,
            temperature: 0.25,
            messages: [
              { role: 'system', content: SYSTEM_PROMPT },
              {
                role: 'user',
                content: [
                  { type: 'text', text: audioPrompt },
                  { type: 'input_audio', input_audio: { data: base64Audio, format } },
                ],
              },
            ],
          })
          if (res.content) {
            const parsed = parseAiJson(res.content)
            if (parsed) {
              return {
                ...parsed,
                transcript_raw: buildRawSegments(parsed.transcript),
                source_mode: 'audio_ai',
              }
            }
          } else if (res.error) {
            errors.push(res.error)
          }
        }
      }

      // Try Gemini native generateContent endpoint if available on the gateway
      if (ai.provider === 'neon') {
        for (const model of ['gemini-2-5-flash', 'gemini-2.5-flash']) {
          const nativeRes = await callGeminiNativeAudio(ai, model, audioPrompt, base64Audio, mimeType)
          if (nativeRes.content) {
            const parsed = parseAiJson(nativeRes.content)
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
    }
  }

  // 2. Synthesize from Whisper transcription or user-supplied transcript / speech text
  const transcriptSource = transcribedFromWhisper || params.transcriptHint?.trim() || ''
  if (!transcriptSource) {
    const detail = errors.length > 0 ? ` (${errors[0]})` : ''
    throw new Error(
      `Audio transcription could not be completed by the configured AI gateway${detail}. You can also paste or dictate transcript text under "Course context & transcript notes" to generate notes from text.`,
    )
  }

  const textModels = Array.from(
    new Set([
      ...discovered.filter((m) => /gpt|claude|gemini/i.test(m)),
      'gpt-5-mini',
      'gpt-4o-mini',
      'gemini-2-5-flash',
      'claude-sonnet-4-6',
    ]),
  )

  const textPrompt = `${basePrompt}\n\nLecture transcript:\n${transcriptSource.slice(0, 24000)}\n\nClean up the transcript into timestamped segments, write comprehensive Markdown study notes with [N min] markers, > (STRESSED) callouts, and a comparison table, and generate 6-10 practice questions grounded in this transcript.`

  for (const model of textModels) {
    for (const endpoint of chatEndpoints) {
      const res = await callChatCompletion(endpoint, ai.token, {
        model,
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: textPrompt },
        ],
      })
      if (res.content) {
        const parsed = parseAiJson(res.content)
        if (parsed) {
          const sourceMode: SourceMode = transcribedFromWhisper ? 'audio_ai' : 'transcript_ai'
          return {
            ...parsed,
            transcript_raw: buildRawSegments(parsed.transcript),
            source_mode: sourceMode,
          }
        }
      } else if (res.error) {
        errors.push(res.error)
      }
    }
  }

  throw new Error(`AI synthesis failed across available models (${errors[0] || 'unknown error'}).`)
}
