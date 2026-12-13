import { redirect } from 'next/navigation'
import { NewLecture } from '@/components/new-lecture'
import { getSessionUser } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const user = await getSessionUser()
  if (!user) {
    redirect('/login')
  }
  return <NewLecture />
}
