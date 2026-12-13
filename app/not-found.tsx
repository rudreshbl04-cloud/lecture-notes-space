import Link from 'next/link'
import { ArrowLeft, BookOpen } from 'lucide-react'

export default function NotFound() {
  return (
    <main className="shell detail-page">
      <section className="surface missing-lecture" style={{ marginInline: 'auto', marginTop: 40 }}>
        <span className="eyebrow">404 · Page not found</span>
        <h1 className="serif-heading" style={{ marginTop: 10 }}>
          This page isn&apos;t in the archive.
        </h1>
        <p style={{ marginTop: 10, marginBottom: 22 }}>
          The lecture or route you requested may have been deleted or moved.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/" className="soft-button primary-button">
            <ArrowLeft size={15} aria-hidden="true" />
            New lecture
          </Link>
          <Link href="/library" className="soft-button">
            <BookOpen size={15} aria-hidden="true" />
            Open library
          </Link>
        </div>
      </section>
    </main>
  )
}
