import { allItems, readItemFile } from '@/lib/content'
import { renderMarkdown } from '@/lib/markdown'
import { parseInterview } from '@/lib/parse'
import type { CardData } from '@/components/Interactive'

export const dynamic = 'force-static'

export async function GET() {
  const cards: CardData[] = []
  for (const item of allItems()) {
    if (!item.files.includes('interview')) continue
    const qs = parseInterview(readItemFile(item, 'interview'))
    if (!qs) continue
    for (const q of qs) {
      cards.push({ topicId: item.id, topicTitle: item.title, key: `q${q.n}`, n: q.n, title: q.title, moduleNum: item.moduleNum, bodyHtml: await renderMarkdown(q.body, item.id) })
    }
  }
  return Response.json(cards)
}
