import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { LibraryView } from '@/components/library-view'
import { getSessionUser } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Library', description: 'Search and revisit your private lecture notes.' }

export default async function LibraryPage() {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login?next=/library')
  }
  return <LibraryView />
}
