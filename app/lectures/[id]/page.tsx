import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LectureDetail } from '@/components/lecture-detail'
import { getSessionUser } from '@/lib/server/auth'
import { canAccessLecture, getStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type PageProps = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const [user, lecture] = await Promise.all([getSessionUser(), getStoredLecture(id)])
  if (!user || !lecture || !canAccessLecture(lecture, user.id)) {
    return { title: 'Lecture' }
  }
  return {
    title: lecture.title,
    description: `${lecture.subject} (${lecture.language}) — Structured study notes, practice questions, and transcript.`,
  }
}

export default async function LecturePage({ params }: PageProps) {
  const { id } = await params
  const user = await getSessionUser()
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/lectures/${id}`)}`)
  }
  return <LectureDetail id={id} />
}
