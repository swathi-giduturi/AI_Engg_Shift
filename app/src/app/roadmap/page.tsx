import type { Metadata } from 'next'
import { RoadmapView } from '@/components/Dashboard'
import { liteCatalogue } from '@/lib/lite'

export const metadata: Metadata = { title: 'Roadmap' }

export default function Page() {
  const { items, modules } = liteCatalogue()
  return <RoadmapView items={items} modules={modules} />
}
