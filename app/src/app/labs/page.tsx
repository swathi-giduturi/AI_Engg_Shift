import type { Metadata } from 'next'
import { LabsView } from '@/components/Dashboard'
import { liteCatalogue } from '@/lib/lite'

export const metadata: Metadata = { title: 'Labs and projects' }

export default function Page() {
  const { items, modules } = liteCatalogue()
  return <LabsView items={items} modules={modules} />
}
