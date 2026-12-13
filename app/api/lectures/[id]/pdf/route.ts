import { NextResponse } from 'next/server'
import { generateLecturePdf } from '@/lib/server/pdf'
import { getStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params
  const lecture = await getStoredLecture(id)
  if (!lecture) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }

  try {
    const pdfBytes = await generateLecturePdf(lecture)
    const slug = lecture.title
      .trim()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase() || 'lecture-notes'

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${slug}.pdf"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    console.error('PDF generation failed:', error)
    return NextResponse.json({ detail: 'Failed to generate PDF document.' }, { status: 500 })
  }
}
