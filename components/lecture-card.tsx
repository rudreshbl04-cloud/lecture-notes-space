import Link from 'next/link'
import { AlertCircle, Check, Clock3, LoaderCircle } from 'lucide-react'
import type { LectureSummary } from '@/lib/types'
import { coverStyle, formatDate, formatDuration } from '@/lib/utils'

const statusDetails = {
  done: { label: 'Ready', icon: Check },
  running: { label: 'Processing', icon: LoaderCircle },
  queued: { label: 'Queued', icon: Clock3 },
  failed: { label: 'Failed', icon: AlertCircle },
} as const

export function LectureCard({ lecture }: { lecture: LectureSummary }) {
  const status = statusDetails[lecture.status]
  const StatusIcon = status.icon
  const destination =
    lecture.status === 'done'
      ? `/lectures/${encodeURIComponent(lecture.id)}`
      : `/lectures/${encodeURIComponent(lecture.id)}/processing`
  const monogram = (lecture.subject || lecture.title || 'LN')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase()

  return (
    <Link href={destination} className="lecture-card surface">
      <div className={`lecture-cover ${coverStyle(lecture.subject)}`} aria-hidden="true">
        <svg viewBox="0 0 320 120" className="cover-art" fill="none">
          <path d="M20 104C74 42 115 115 170 50s89-31 130-46" stroke="currentColor" strokeWidth="1.2" opacity=".55" />
          <path d="M24 120C90 67 124 137 195 73s75-41 117-53" stroke="currentColor" strokeWidth=".8" opacity=".36" />
          <circle cx="252" cy="37" r="20" fill="currentColor" opacity=".13" />
          <circle cx="252" cy="37" r="12" stroke="currentColor" opacity=".48" />
          <path d="M0 95h320M34 0v120" stroke="currentColor" strokeWidth=".6" opacity=".14" />
        </svg>
        <span className="cover-monogram">{monogram}</span>
      </div>
      <div className="lecture-card-content">
        <span className="lecture-card-subject">{lecture.subject || 'General Studies'}</span>
        <h2>{lecture.title}</h2>
        <div className="lecture-card-meta">
          <span>{formatDate(lecture.created_at)}</span>
          <span>{formatDuration(lecture.duration, true)}</span>
          <span>{lecture.language}</span>
        </div>
        <span className={`card-status status-${lecture.status}`}>
          <StatusIcon size={13} aria-hidden="true" className={lecture.status === 'running' ? 'spin' : ''} />
          {status.label}
        </span>
      </div>
    </Link>
  )
}
