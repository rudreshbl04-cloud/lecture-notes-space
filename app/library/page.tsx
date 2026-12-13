import type { Metadata } from 'next'
import { LibraryView } from '@/components/library-view'

export const metadata: Metadata = { title: 'Library', description: 'Search and revisit your lecture notes.' }

export default function LibraryPage() {
  return <LibraryView />
}
