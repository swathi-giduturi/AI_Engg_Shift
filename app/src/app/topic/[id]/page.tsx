import { TopicPage } from '@/components/TopicPage'
import { allItems, defaultFile, getItem } from '@/lib/content'

export const dynamicParams = false
export function generateStaticParams() { return allItems().map(i => ({ id: i.id })) }

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return { title: getItem(id)?.title ?? 'Not found' }
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const item = getItem(id)!
  return <TopicPage id={id} file={defaultFile(item)} />
}
