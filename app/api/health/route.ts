import { NextResponse } from 'next/server'
import { isAiConfigured } from '@/lib/server/ai'
import { isStorageConfigured } from '@/lib/server/storage'
import { checkDatabaseHealth, isDatabaseConfigured } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

export async function GET() {
  const dbConfigured = isDatabaseConfigured()
  const dbConnected = dbConfigured ? await checkDatabaseHealth() : false
  const aiConfigured = isAiConfigured()
  const storageConfigured = isStorageConfigured()

  const mode = dbConnected ? 'fullstack' : 'demo'
  const parts: string[] = []
  parts.push(dbConnected ? 'Neon Postgres connected' : 'In-memory session store active')
  parts.push(aiConfigured ? 'AI note synthesis enabled' : 'Structured template synthesis')
  parts.push(storageConfigured ? 'S3 audio storage ready' : 'Direct browser upload')

  return NextResponse.json({
    ok: true,
    ollama_running: true,
    model_available: aiConfigured,
    whisper_model: aiConfigured ? 'multimodal-audio' : 'browser-speech',
    ollama_model: aiConfigured ? 'neon-ai-gateway' : 'local-structured',
    message: parts.join(' · '),
    mode,
    database_connected: dbConnected,
    ai_configured: aiConfigured,
    storage_configured: storageConfigured,
  })
}
