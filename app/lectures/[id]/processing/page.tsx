import { ProcessingView } from '@/components/processing-view'

type PageProps = { params: Promise<{ id: string }> }

export default async function ProcessingPage({ params }: PageProps) {
  const { id } = await params
  return <ProcessingView id={id} />
}
