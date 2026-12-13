import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server/auth'
import { generateLecturePdf } from '@/lib/server/pdf'
import { canAccessLecture, getStoredLecture } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Context) {
  const { id } = await params
  const [lecture, user] = await Promise.all([getStoredLecture(id), getSessionUser(request)])
  if (!lecture) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  if (!canAccessLecture(lecture, user?.id ?? null)) {
    return NextResponse.json({ detail: 'Sign in to export this private lecture.' }, { status: user ? 403 : 401 })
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
