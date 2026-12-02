import MiniSearch from 'minisearch'
import GithubSlugger from 'github-slugger'
import { allItems, readItemFile } from '@/lib/content'
import { SEARCH_OPTIONS } from '@/lib/search-config'
import type { FileKey } from '@/lib/types'

export const dynamic = 'force-static'

const INDEXED: { file: FileKey; chars: number }[] = [
  { file: 'lesson', chars: 600 }, { file: 'cheatsheet', chars: 1200 }, { file: 'interview', chars: 500 },
  { file: 'lab', chars: 250 }, { file: 'exercise', chars: 250 },
]
const plain = (s: string) => s.replace(/```[\s\S]*?```/g, ' ').replace(/[`*_>#|]/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim()

export function GET() {
  const docs: Record<string, string>[] = []
  for (const item of allItems()) {
    for (const { file, chars } of INDEXED) {
      if (!item.files.includes(file)) continue
      const md = readItemFile(item, file)
      const slugger = new GithubSlugger()
      const parts = md.split(/^## /m)
      parts.forEach((part, i) => {
        const nl = part.indexOf('\n')
        const heading = i === 0 ? (/^# (.+)$/m.exec(part)?.[1] ?? item.title) : part.slice(0, nl < 0 ? undefined : nl).trim()
        const body = plain(i === 0 ? part : part.slice(nl + 1))
        if (!body) return
        const anchor = i === 0 ? '' : slugger.slug(heading)
        docs.push({
          id: `${item.id}/${file}/${i}`, topicId: item.id, topic: item.title, file, heading: plain(heading),
          anchor, text: body.slice(0, chars), excerpt: body.slice(0, 180),
        })
      })
    }
  }
  const ms = new MiniSearch(SEARCH_OPTIONS)
  ms.addAll(docs)
  return new Response(JSON.stringify(ms), { headers: { 'content-type': 'application/json' } })
}
