import { NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const user = await getSessionUser(request)
  return NextResponse.json({ user })
}
