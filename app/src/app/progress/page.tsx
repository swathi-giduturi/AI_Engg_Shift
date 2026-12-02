import type { Metadata } from 'next'
import { ProgressView } from '@/components/Tools'
import { liteCatalogue } from '@/lib/lite'

export const metadata: Metadata = { title: 'Progress' }

export default function Page() {
  const { items, modules } = liteCatalogue()
  return <ProgressView items={items} modules={modules} />
}
