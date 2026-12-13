import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Privacy & Data',
  description: 'How Lecture to Notes handles audio uploads, transcripts, database storage, and AI processing.',
}

export default function PrivacyPage() {
  return (
    <main className="shell privacy-page">
      <Link href="/" className="back-link">
        <ArrowLeft size={15} aria-hidden="true" />
        Back to workspace
      </Link>
      <span className="eyebrow">Transparency</span>
      <h1 className="serif-heading">Privacy &amp; Data Handling</h1>
      <section className="surface privacy-card">
        <h2>Audio &amp; Recording Processing</h2>
        <p>
          Audio files (MP3, WAV, M4A, WEBM, OGG) and browser microphone recordings are uploaded over HTTPS only when you submit a lecture. When configured with object storage and an AI gateway, audio is processed server-side to produce notes, questions, and transcripts.
        </p>
        <h2>Storage &amp; Deletion</h2>
        <p>
          Generated notes, transcripts, and review questions are stored in your connected Postgres database so you can revisit and edit them across sessions. Deleting a lecture from its detail page removes the record immediately.
        </p>
        <h2>Verification &amp; Academic Use</h2>
        <p>
          AI-generated study material and sample guides can omit nuance or mishear domain terminology. Always verify equations, dates, and definitions against your primary course slides or original recording.
        </p>
      </section>
    </main>
  )
}
