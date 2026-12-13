import { NextResponse } from 'next/server'
import { probeAiAvailability } from '@/lib/server/ai'
import { isAuthConfigured } from '@/lib/server/auth'
import { isStorageConfigured } from '@/lib/server/storage'
import { checkDatabaseHealth, isDatabaseConfigured } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

export async function GET() {
  const dbConfigured = isDatabaseConfigured()
  const [dbConnected, aiProbe] = await Promise.all([
    dbConfigured ? checkDatabaseHealth() : Promise.resolve(false),
    probeAiAvailability(),
  ])
  const storageConfigured = isStorageConfigured()
  const authConfigured = isAuthConfigured()

  const parts: string[] = []
  parts.push(dbConnected ? 'Neon Postgres connected' : 'In-memory store active')
  parts.push(authConfigured ? 'Session auth & CSRF protection active' : 'Auth disabled')
  parts.push(aiProbe.reason)
  parts.push(storageConfigured ? 'S3 audio storage ready' : 'Direct upload')

  return NextResponse.json({
    ok: true,
    ollama_running: true,
    model_available: aiProbe.available,
    whisper_model: aiProbe.available ? 'cloud-audio' : 'browser-speech',
    ollama_model: aiProbe.available ? 'ai-provider' : 'transcript-structuring',
    message: parts.join(' · '),
    mode: dbConnected ? 'fullstack' : 'demo',
    database_connected: dbConnected,
    ai_configured: aiProbe.available,
    storage_configured: storageConfigured,
    auth_configured: authConfigured,
  })
}
