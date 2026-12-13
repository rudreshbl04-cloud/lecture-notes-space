import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDuration(seconds: number, compact = false) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const remainder = safeSeconds % 60
  if (compact && hours === 0 && safeSeconds >= 60) return `${minutes} min`
  if (compact && hours === 0 && safeSeconds > 0) return `${safeSeconds}s`
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

export function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatTimestamp(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0))
  const minutes = Math.floor(safeSeconds / 60)
  const remainder = safeSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`
}

export function sectionsFromNotes(notes: string) {
  return Array.from(new Set(Array.from(notes.matchAll(/\[(\d+)\s*min\]/gi), (match) => Number(match[1])))).sort(
    (a, b) => a - b,
  )
}

export type NoteSectionItem = {
  minute: number
  title: string
}

export function sectionsWithTitlesFromNotes(notes: string): NoteSectionItem[] {
  const lines = notes.split('\n')
  const seen = new Set<number>()
  const result: NoteSectionItem[] = []
  let lastHeading = 'Overview'

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (trimmed.startsWith('## ')) {
      lastHeading = trimmed.replace(/^##\s+/, '').trim()
    } else if (trimmed.startsWith('### ')) {
      lastHeading = trimmed.replace(/^###\s+/, '').trim()
    } else if (trimmed.startsWith('# ') && result.length === 0) {
      lastHeading = 'Overview'
    }

    const match = trimmed.match(/\[(\d+)\s*min\]/i)
    if (match) {
      const minute = Number(match[1])
      if (!seen.has(minute)) {
        seen.add(minute)
        result.push({ minute, title: lastHeading })
      }
    }
  }

  return result.sort((a, b) => a.minute - b.minute)
}

export function isLocalApiUrl(value: string) {
  if (!value) return false
  try {
    const hostname = new URL(value).hostname
    return hostname === 'localhost' || hostname === '127.0.0.1'
  } catch {
    return false
  }
}

export function coverStyle(subject: string) {
  let hash = 0
  for (let index = 0; index < subject.length; index += 1) hash = (hash * 31 + subject.charCodeAt(index)) >>> 0
  const variants = ['cover-indigo', 'cover-amber', 'cover-sage', 'cover-rose', 'cover-slate']
  return variants[hash % variants.length]
}
