import fs from 'node:fs'
import path from 'node:path'
import { notFound } from 'next/navigation'
import { COURSE_ROOT } from '@/lib/content'
import { renderMarkdown } from '@/lib/markdown'
import { tocFromHtml } from '@/lib/parse'
import { Prose } from '@/components/Prose'

const PAGES: Record<string, { file: string; title: string }> = {
  who: { file: 'WHO_IS_THIS_FOR.md', title: 'Who is this for?' },
  how: { file: 'HOW_THIS_WAS_BUILT.md', title: 'How this course was built' },
}

export const dynamicParams = false
export function generateStaticParams() { return Object.keys(PAGES).map(page => ({ page })) }

export async function generateMetadata({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params
  return { title: PAGES[page]?.title ?? 'About' }
}

export default async function Page({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params
  const def = PAGES[page]
  if (!def) notFound()
  let md = ''
  try { md = fs.readFileSync(path.join(COURSE_ROOT, def.file), 'utf8') } catch { notFound() }
  const html = await renderMarkdown(md, '')
  const toc = tocFromHtml(html)
  return (
    <div className="topic" style={{ gridTemplateColumns: 'minmax(0,1fr) 230px' }}>
      <article><Prose html={html} /></article>
      {toc.length > 0 && (
        <aside aria-label="On this page" className="noprint">
          <nav className="toc card" aria-label="On this page">
            <b className="small">On this page</b>
            {toc.map(t => <a key={t.id} href={`#${t.id}`} className={`d${t.depth}`}>{t.text}</a>)}
          </nav>
        </aside>
      )}
    </div>
  )
}
