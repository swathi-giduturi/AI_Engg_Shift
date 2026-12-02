import Link from 'next/link'
import type { Metadata } from 'next'
import { liteCatalogue } from '@/lib/lite'

export const metadata: Metadata = { title: 'Cheat sheets' }

export default function Page() {
  const { items, modules } = liteCatalogue()
  return (
    <>
      <h1>Cheat sheets</h1>
      <p className="sub">One page per topic for revision and quick reference. Each module also has a print page with all its sheets.</p>
      {modules.map(m => {
        const sheets = m.itemIds.map(id => items.find(i => i.id === id)!).filter(i => i?.hasCheatsheet)
        if (!sheets.length) return null
        return (
          <section key={m.num}>
            <div className="row-between" style={{ marginTop: 24 }}><h2 className="sec" style={{ margin: 0 }}>{m.num} {m.title}</h2><Link className="small" href={`/cheatsheets/${m.num}/`}>Print all {sheets.length} sheets →</Link></div>
            <div className="cs-grid" style={{ marginTop: 10 }}>
              {sheets.map(s => <Link key={s.id} className="card" href={`/topic/${s.id}/cheatsheet/`}><b>{s.id}</b> {s.title}</Link>)}
            </div>
          </section>
        )
      })}
    </>
  )
}
