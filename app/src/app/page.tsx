import { DashboardView } from '@/components/Dashboard'
import { liteCatalogue } from '@/lib/lite'

export default function Page() {
  const { items, modules } = liteCatalogue()
  return <DashboardView items={items} modules={modules} />
}
