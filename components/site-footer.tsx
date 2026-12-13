import Link from 'next/link'
import { BookOpen } from 'lucide-react'
import { InstallAppButton } from '@/components/install-app-button'

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell site-footer-inner">
        <div className="footer-brand">
          <Link href="/" className="wordmark">
            <span className="wordmark-mark">
              <BookOpen size={15} aria-hidden="true" />
            </span>
            <span>
              lecture<span className="wordmark-light">to</span>notes
            </span>
          </Link>
          <p>Turn class recordings into private study notes, active-recall questions, searchable transcripts, and PDF handouts.</p>
          <div style={{ marginTop: 14 }}>
            <InstallAppButton variant="banner" />
          </div>
        </div>
        <div className="footer-columns">
          <div>
            <span className="eyebrow">Workspace</span>
            <ul>
              <li><Link href="/">New lecture</Link></li>
              <li><Link href="/library">Lecture library</Link></li>
              <li><Link href="/login">Account &amp; sign in</Link></li>
            </ul>
          </div>
          <div>
            <span className="eyebrow">Details</span>
            <ul>
              <li><Link href="/privacy">Privacy &amp; data</Link></li>
              <li><a href="https://github.com/rudreshbl04-cloud/lecture-notes-space" target="_blank" rel="noreferrer">GitHub repository</a></li>
            </ul>
          </div>
        </div>
      </div>
      <div className="shell site-footer-bottom">
        <span>Supports MP3, WAV, M4A, WEBM, and OGG · Private per-account study archive · Installable on mobile</span>
        <span>Lecture to Notes</span>
      </div>
    </footer>
  )
}
