import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ProcessingView } from '@/components/processing-view'
import { getSessionUser } from '@/lib/server/auth'
import { canAccessLecture, getStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type PageProps = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const [user, lecture] = await Promise.all([getSessionUser(), getStoredLecture(id)])
  if (!user || !lecture || !canAccessLecture(lecture, user.id)) {
    return { title: 'Processing lecture' }
  }
  return {
    title: `Processing: ${lecture.title}`,
  }
}

export default async function ProcessingPage({ params }: PageProps) {
  const { id } = await params
  const user = await getSessionUser()
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/lectures/${id}/processing`)}`)
  }
  return <ProcessingView id={id} />
}
