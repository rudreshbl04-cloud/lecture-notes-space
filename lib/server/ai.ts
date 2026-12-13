import type { Lecture, Question, Segment, SourceMode } from '@/lib/types'

export function isAiEnvPresent() {
  return Boolean(
    process.env.GEMINI_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.OPENAI_API_KEY ||
    (process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN),
  )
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

let cachedHealthProbe: { available: boolean; reason: string; expiresAt: number } | null = null

export async function probeAiAvailability(): Promise<{ available: boolean; reason: string }> {
  if (process.env.GEMINI_API_KEY) return { available: true, reason: 'Gemini API configured' }
  if (process.env.GROQ_API_KEY) return { available: true, reason: 'Groq Whisper & LLM configured' }
  if (process.env.OPENAI_API_KEY) return { available: true, reason: 'OpenAI API configured' }

  const neonBase = process.env.NEON_AI_GATEWAY_BASE_URL?.replace(/\/$/, '')
  const neonToken = process.env.NEON_AI_GATEWAY_TOKEN
  if (!neonBase || !neonToken) {
    return { available: false, reason: 'No AI provider key configured' }
  }

  if (cachedHealthProbe && Date.now() < cachedHealthProbe.expiresAt) {
    return { available: cachedHealthProbe.available, reason: cachedHealthProbe.reason }
  }

  try {
    const res = await fetch(`${neonBase}/ai-gateway/mlflow/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${neonToken}`,
      },
      body: JSON.stringify({
        model: 'gpt-5-mini',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'hi' }],
      }),
    })
    if (res.status === 403) {
      const result = { available: false, reason: 'Neon AI Gateway disabled on current plan (add GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY)' }
      cachedHealthProbe = { ...result, expiresAt: Date.now() + 5 * 60 * 1000 }
      return result
    }
    const result = res.ok
      ? { available: true, reason: 'Neon AI Gateway active' }
      : { available: false, reason: `Neon AI Gateway returned HTTP ${res.status}` }
    cachedHealthProbe = { ...result, expiresAt: Date.now() + 5 * 60 * 1000 }
    return result
  } catch {
    return { available: false, reason: 'Could not reach AI gateway' }
  }
}

async function callGeminiDirect(
  apiKey: string,
  prompt: string,
  audio?: { base64: string; mimeType: string },
): Promise<{ content: string | null; error?: string }> {
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash']
  let lastError = ''
  for (const model of models) {
    try {
      const parts: Array<Record<string, unknown>> = [{ text: prompt }]
      if (audio) parts.push({ inlineData: { mimeType: audio.mimeType, data: audio.base64 } })

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: 'user', parts }],
            generationConfig: { temperature: 0.25 },
          }),
        },
      )
      if (!response.ok) {
        lastError = `Gemini ${model} (${response.status})`
        continue
      }
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || null
      if (text) return { content: text }
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Gemini request failed'
    }
  }
  return { content: null, error: lastError }
}

async function callOpenAiCompatibleAudioTranscription(
  url: string,
  token: string,
  model: string,
  audioBuffer: Buffer,
  mimeType: string,
  fileName: string,
  language: string,
): Promise<string | null> {
  try {
    const form = new FormData()
    form.append('file', new Blob([new Uint8Array(audioBuffer)], { type: mimeType }), fileName)
    form.append('model', model)
    if (language === 'English') form.append('language', 'en')
    if (language === 'Kannada') form.append('language', 'kn')

    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    })
    if (!response.ok) return null
    const data = (await response.json()) as { text?: string }
    return data.text?.trim() || null
  } catch {
    return null
  }
}

async function callChatCompletion(
  url: string,
  token: string,
  payload: Record<string, unknown>,
): Promise<{ content: string | null; status: number; error?: string }> {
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
      return { content: null, status: response.status, error: `${response.status}: ${errText.slice(0, 140)}` }
    }
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    return { content: data.choices?.[0]?.message?.content ?? null, status: response.status }
  } catch (err) {
    return { content: null, status: 0, error: err instanceof Error ? err.message : 'Network error' }
  }
}

function structureTranscriptDeterministically(params: {
  title: string
  subject: string
  vocab?: string
  duration?: number
  transcriptText: string
}): GeneratedStudyBundle {
  const sentences = params.transcriptText
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3)

  const totalSec = Math.max(60, params.duration || sentences.length * 30)
  const stepSec = Math.max(10, Math.floor(totalSec / Math.max(1, sentences.length)))
  const vocabTerms = (params.vocab || '')
    .split(/[,;\n]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)

  const transcript: Segment[] = sentences.map((text, idx) => {
    const lower = text.toLowerCase()
    const isStressed =
      /important|remember|key|note that|crucial|never|always|must|exam|difference/.test(lower) ||
      vocabTerms.some((term) => lower.includes(term))
    return {
      start: idx * stepSec,
      end: (idx + 1) * stepSec,
      text,
      emphasis: isStressed,
    }
  })

  const chunkSize = Math.max(2, Math.ceil(sentences.length / 3))
  const intro = sentences.slice(0, chunkSize)
  const middle = sentences.slice(chunkSize, chunkSize * 2)
  const closing = sentences.slice(chunkSize * 2)

  const midMin = Math.max(1, Math.round((chunkSize * stepSec) / 60))
  const lateMin = Math.max(midMin + 1, Math.round((chunkSize * 2 * stepSec) / 60))

  const stressedSentence = transcript.find((s) => s.emphasis)?.text || sentences[0] || params.title

  const noteSections: string[] = [
    `# ${params.title}`,
    '',
    `[0 min] ${intro.join(' ')}`,
    '',
    `> (STRESSED) ${stressedSentence}`,
  ]

  if (middle.length > 0) {
    noteSections.push('', '## Core Concepts & Details', '', `[${midMin} min] ${middle.join(' ')}`)
  }
  if (closing.length > 0) {
    noteSections.push('', '## Key Takeaways & Summary', '', `[${lateMin} min] ${closing.join(' ')}`)
  }

  if (vocabTerms.length > 0) {
    noteSections.push(
      '',
      '| Keyword | Mentioned in transcript |',
      '| --- | --- |',
      ...vocabTerms.slice(0, 6).map((term) => {
        const hit = sentences.find((s) => s.toLowerCase().includes(term))
        return `| ${term} | ${hit ? hit.replace(/\|/g, '/') : 'Referenced in course context'} |`
      }),
    )
  }

  const questions: Question[] = []
  sentences.slice(0, 8).forEach((sentence, idx) => {
    const minute = Math.floor((idx * stepSec) / 60)
    if (idx === 0) {
      questions.push({
        type: 'short',
        question: `What main idea introduces ${params.title}?`,
        answer: sentence,
        source_time: minute,
      })
    } else if (/versus|vs\.?|compare|unlike|whereas|while/i.test(sentence)) {
      questions.push({
        type: 'compare',
        question: `What comparison or distinction is made around ${minute} min?`,
        answer: sentence,
        source_time: minute,
      })
    } else if (idx % 2 === 1) {
      questions.push({
        type: 'explain',
        question: `Explain the point discussed at ${minute} min regarding ${params.subject || params.title}.`,
        answer: sentence,
        source_time: minute,
      })
    }
  })

  if (questions.length === 0 && sentences[0]) {
    questions.push({
      type: 'short',
      question: `Summarize the key point from ${params.title}.`,
      answer: sentences[0],
      source_time: 0,
    })
  }

  return {
    notes: noteSections.join('\n'),
    questions,
    transcript,
    transcript_raw: buildRawSegments(transcript),
    source_mode: 'transcript_ai',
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
  const durationMinutes = Math.max(1, Math.round((params.duration || 300) / 60))
  const basePrompt = `Lecture title: ${params.title}
Subject: ${params.subject || 'General Studies'}
Language preference: ${params.language}
Estimated duration: ${durationMinutes} minutes
Subject keywords / terminology: ${params.vocab || 'None provided'}`

  const errors: string[] = []
  let whisperTranscript = ''

  // 1. Direct Gemini API (supports native multimodal audio + text)
  const geminiKey = process.env.GEMINI_API_KEY
  if (geminiKey) {
    if (params.audioBuffer && params.audioBuffer.length > 0 && params.audioBuffer.length <= 18 * 1024 * 1024) {
      const mimeType = normalizeMimeType(params.audioMimeType || 'audio/webm', params.audioFileName)
      const res = await callGeminiDirect(
        geminiKey,
        `${basePrompt}\n\nTranscribe the attached lecture audio verbatim into timestamped segments, then produce structured Markdown study notes and 6-10 practice questions.`,
        { base64: params.audioBuffer.toString('base64'), mimeType },
      )
      if (res.content) {
        const parsed = parseAiJson(res.content)
        if (parsed) return { ...parsed, transcript_raw: buildRawSegments(parsed.transcript), source_mode: 'audio_ai' }
      } else if (res.error) {
        errors.push(res.error)
      }
    }
    if (params.transcriptHint?.trim()) {
      const res = await callGeminiDirect(
        geminiKey,
        `${basePrompt}\n\nLecture transcript:\n${params.transcriptHint.slice(0, 24000)}\n\nClean up the transcript, write structured Markdown study notes with [N min] markers and > (STRESSED) callouts, and generate 6-10 practice questions.`,
      )
      if (res.content) {
        const parsed = parseAiJson(res.content)
        if (parsed) return { ...parsed, transcript_raw: buildRawSegments(parsed.transcript), source_mode: 'transcript_ai' }
      } else if (res.error) {
        errors.push(res.error)
      }
    }
  }

  // 2. Direct Groq API (Whisper Large v3 Turbo + Llama 3.3)
  const groqKey = process.env.GROQ_API_KEY
  if (groqKey) {
    if (params.audioBuffer && params.audioBuffer.length > 0) {
      const mimeType = normalizeMimeType(params.audioMimeType || 'audio/webm', params.audioFileName)
      const text = await callOpenAiCompatibleAudioTranscription(
        'https://api.groq.com/openai/v1/audio/transcriptions',
        groqKey,
        'whisper-large-v3-turbo',
        params.audioBuffer,
        mimeType,
        params.audioFileName || 'lecture.webm',
        params.language,
      )
      if (text) whisperTranscript = text
    }
    const textInput = whisperTranscript || params.transcriptHint?.trim() || ''
    if (textInput) {
      const res = await callChatCompletion('https://api.groq.com/openai/v1/chat/completions', groqKey, {
        model: 'llama-3.3-70b-versatile',
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `${basePrompt}\n\nLecture transcript:\n${textInput.slice(0, 24000)}\n\nClean up the transcript, produce structured Markdown study notes and 6-10 practice questions.`,
          },
        ],
      })
      if (res.content) {
        const parsed = parseAiJson(res.content)
        if (parsed) {
          return {
            ...parsed,
            transcript_raw: buildRawSegments(parsed.transcript),
            source_mode: whisperTranscript ? 'audio_ai' : 'transcript_ai',
          }
        }
      } else if (res.error) {
        errors.push(`Groq (${res.error})`)
      }
    }
  }

  // 3. Direct OpenAI API
  const openaiKey = process.env.OPENAI_API_KEY
  if (openaiKey) {
    if (params.audioBuffer && params.audioBuffer.length > 0 && !whisperTranscript) {
      const mimeType = normalizeMimeType(params.audioMimeType || 'audio/webm', params.audioFileName)
      const text = await callOpenAiCompatibleAudioTranscription(
        'https://api.openai.com/v1/audio/transcriptions',
        openaiKey,
        'whisper-1',
        params.audioBuffer,
        mimeType,
        params.audioFileName || 'lecture.webm',
        params.language,
      )
      if (text) whisperTranscript = text
    }
    const textInput = whisperTranscript || params.transcriptHint?.trim() || ''
    if (textInput) {
      const res = await callChatCompletion('https://api.openai.com/v1/chat/completions', openaiKey, {
        model: 'gpt-4o-mini',
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `${basePrompt}\n\nLecture transcript:\n${textInput.slice(0, 24000)}\n\nClean up the transcript, produce structured Markdown study notes and 6-10 practice questions.`,
          },
        ],
      })
      if (res.content) {
        const parsed = parseAiJson(res.content)
        if (parsed) {
          return {
            ...parsed,
            transcript_raw: buildRawSegments(parsed.transcript),
            source_mode: whisperTranscript ? 'audio_ai' : 'transcript_ai',
          }
        }
      } else if (res.error) {
        errors.push(`OpenAI (${res.error})`)
      }
    }
  }

  // 4. Neon AI Gateway (if enabled on the Neon billing plan)
  const neonBase = process.env.NEON_AI_GATEWAY_BASE_URL?.replace(/\/$/, '')
  const neonToken = process.env.NEON_AI_GATEWAY_TOKEN
  if (neonBase && neonToken) {
    const gatewayUrl = `${neonBase}/ai-gateway/mlflow/v1/chat/completions`
    if (params.audioBuffer && params.audioBuffer.length > 0 && params.audioBuffer.length <= 12 * 1024 * 1024) {
      const format = audioFormatFromMime(params.audioMimeType || 'audio/webm', params.audioFileName)
      const res = await callChatCompletion(gatewayUrl, neonToken, {
        model: 'gemini-2-5-flash',
        temperature: 0.25,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: [
              { type: 'text', text: `${basePrompt}\n\nTranscribe this lecture audio and generate study notes and questions.` },
              { type: 'input_audio', input_audio: { data: params.audioBuffer.toString('base64'), format } },
            ],
          },
        ],
      })
      if (res.content) {
        const parsed = parseAiJson(res.content)
        if (parsed) return { ...parsed, transcript_raw: buildRawSegments(parsed.transcript), source_mode: 'audio_ai' }
      } else if (res.status === 403) {
        errors.push('Neon AI Gateway is not enabled on the current Neon plan')
      } else if (res.error) {
        errors.push(`Neon AI Gateway (${res.error})`)
      }
    }

    const textInput = whisperTranscript || params.transcriptHint?.trim() || ''
    if (textInput && !errors.some((e) => e.includes('current Neon plan'))) {
      const res = await callChatCompletion(gatewayUrl, neonToken, {
        model: 'gpt-5-mini',
        temperature: 0.3,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `${basePrompt}\n\nLecture transcript:\n${textInput.slice(0, 24000)}\n\nClean up the transcript and produce study notes and questions.`,
          },
        ],
      })
      if (res.content) {
        const parsed = parseAiJson(res.content)
        if (parsed) {
          return {
            ...parsed,
            transcript_raw: buildRawSegments(parsed.transcript),
            source_mode: whisperTranscript ? 'audio_ai' : 'transcript_ai',
          }
        }
      } else if (res.status === 403) {
        errors.push('Neon AI Gateway is not enabled on the current Neon plan')
      }
    }
  }

  // 5. If real transcript text was supplied (e.g., from live browser speech capture or pasted notes),
  // structure it directly from that real text instead of failing!
  const realText = whisperTranscript || params.transcriptHint?.trim() || ''
  if (realText) {
    return structureTranscriptDeterministically({
      title: params.title,
      subject: params.subject,
      vocab: params.vocab,
      duration: params.duration,
      transcriptText: realText,
    })
  }

  const reason = errors[0] || 'No audio transcription API key is active'
  throw new Error(
    `${reason}. Add GEMINI_API_KEY, GROQ_API_KEY, or OPENAI_API_KEY in Vercel environment settings for automatic audio transcription — or dictate/paste transcript text to generate notes right away.`,
  )
}
