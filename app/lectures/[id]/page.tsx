import { LectureDetail } from '@/components/lecture-detail'

type PageProps = { params: Promise<{ id: string }> }

export default async function LecturePage({ params }: PageProps) {
  const { id } = await params
  return <LectureDetail id={id} />
}
