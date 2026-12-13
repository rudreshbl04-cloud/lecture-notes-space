import type { Metadata } from 'next'
import { ProcessingView } from '@/components/processing-view'
import { getStoredLecture } from '@/lib/server/store'

type PageProps = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const lecture = await getStoredLecture(id)
  return {
    title: lecture ? `Processing: ${lecture.title}` : 'Processing lecture',
  }
}

export default async function ProcessingPage({ params }: PageProps) {
  const { id } = await params
  return <ProcessingView id={id} />
}
