import type { Metadata } from 'next'
import { TopicPage, topicStaticParams } from '@/components/TopicPage'
import { getItem } from '@/lib/content'
import { FILE_LABELS, type FileKey } from '@/lib/types'

export const dynamicParams = false
export function generateStaticParams() { return topicStaticParams() }

export async function generateMetadata({ params }: { params: Promise<{ id: string; file: string }> }): Promise<Metadata> {
  const { id, file } = await params
  const item = getItem(id)
  return { title: item ? `${item.id.startsWith('lab-') || item.id.startsWith('project-') ? item.title : `${item.id} ${item.title}`} · ${FILE_LABELS[file as FileKey] ?? file}` : 'Not found' }
}

export default async function Page({ params }: { params: Promise<{ id: string; file: string }> }) {
  const { id, file } = await params
  return <TopicPage id={id} file={file as FileKey} />
}
