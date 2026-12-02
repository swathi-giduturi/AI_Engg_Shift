import Link from 'next/link'
import { allModules, getItem, readItemFile } from '@/lib/content'
import { renderMarkdown } from '@/lib/markdown'
import { Prose } from '@/components/Prose'

export const dynamicParams = false
export function generateStaticParams() {
  return allModules().filter(m => m.itemIds.some(id => getItem(id)?.files.includes('cheatsheet'))).map(m => ({ module: String(m.num) }))
}
export async function generateMetadata({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params
  return { title: `Cheat sheets, module ${module}` }
}

export default async function Page({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params
  const mod = allModules().find(m => String(m.num) === module)!
  const sheets = mod.itemIds.map(id => getItem(id)!).filter(i => i.files.includes('cheatsheet'))
  const html = await Promise.all(sheets.map(s => renderMarkdown(readItemFile(s, 'cheatsheet'), s.id)))
  return (
    <>
      <div className="noprint row-between"><div><h1>Cheat sheets: module {mod.num} {mod.title}</h1><p className="sub">Use your browser’s print command. Each sheet starts on a new page.</p></div><Link href="/cheatsheets/">← All cheat sheets</Link></div>
      {sheets.map((s, i) => (
        <section key={s.id} className="cs-sheet" style={{ marginBottom: 32 }}>
          <Prose html={html[i]} />
        </section>
      ))}
    </>
  )
}
