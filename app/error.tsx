'use client'

import Link from 'next/link'
import { RotateCcw } from 'lucide-react'

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="shell detail-page">
      <section className="surface missing-lecture" style={{ marginInline: 'auto', marginTop: 40 }}>
        <span className="eyebrow">Unexpected error</span>
        <h1 className="serif-heading" style={{ marginTop: 10 }}>
          Something went wrong.
        </h1>
        <p style={{ marginTop: 10, marginBottom: 22 }}>
          Try reloading this view or returning to your lecture library.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="soft-button primary-button" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" />
            Try again
          </button>
          <Link href="/library" className="soft-button">
            Go to library
          </Link>
        </div>
      </section>
    </main>
  )
}
