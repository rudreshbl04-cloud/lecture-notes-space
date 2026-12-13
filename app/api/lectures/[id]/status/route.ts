import { NextResponse } from 'next/server'
import { getStoredStatus } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params
  const status = await getStoredStatus(id)
  if (!status) {
    return NextResponse.json({ detail: 'Lecture not found.' }, { status: 404 })
  }
  return NextResponse.json(status)
}
