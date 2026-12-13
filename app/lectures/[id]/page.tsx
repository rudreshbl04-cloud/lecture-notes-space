import type { Metadata } from 'next'
import { LectureDetail } from '@/components/lecture-detail'
import { getStoredLecture } from '@/lib/server/store'

type PageProps = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const lecture = await getStoredLecture(id)
  if (!lecture) {
    return { title: 'Lecture unavailable' }
  }
  return {
    title: lecture.title,
    description: `${lecture.subject} (${lecture.language}) — Structured study notes, practice questions, and transcript.`,
  }
}

export default async function LecturePage({ params }: PageProps) {
  const { id } = await params
  return <LectureDetail id={id} />
}
