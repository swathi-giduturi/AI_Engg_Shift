'use client'
import Link from 'next/link'
import MiniSearch from 'minisearch'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useProgress } from './ProgressProvider'
import { CardRunner, type CardData } from './Interactive'
import { SEARCH_OPTIONS, SEARCH_QUERY } from '@/lib/search-config'
import { dueRevisions, quizPercent, validateImport, type ProgressState } from '@/lib/progress'
import type { LiteItem, LiteModule } from '@/lib/lite'
import { itemDone, counted } from './Dashboard'

/* ---------- Search ---------- */
interface Hit { id: string; topicId: string; topic: string; file: string; heading: string; anchor: string; excerpt: string }

export function SearchView() {
  const [q, setQ] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const ms = useRef<MiniSearch | null>(null)
  useEffect(() => {
    fetch('/search-index.json').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.text() })
      .then(t => { ms.current = MiniSearch.loadJSON(t, SEARCH_OPTIONS); setReady(true) })
      .catch(() => setErr('The search index could not be loaded. Rebuild the app and reload.'))
    const initial = new URLSearchParams(window.location.search).get('q')
    if (initial) setQ(initial)
  }, [])
  const hits = useMemo(() => (ready && q.trim().length > 1 ? (ms.current!.search(q.trim(), SEARCH_QUERY) as unknown as Hit[]).slice(0, 40) : []), [q, ready])
  return (
    <>
      <h1>Search</h1>
      <p className="sub">Searches lessons, cheat sheets, interview questions, labs and exercises (section titles and the start of each section).</p>
      <input type="search" autoFocus aria-label="Search the course" placeholder="For example: stop_reason, prompt caching, MCP auth" value={q} onChange={e => setQ(e.target.value)} style={{ width: 'min(520px,100%)' }} />
      {err && <p className="notice bad">{err}</p>}
      {!ready && !err && <p className="muted">Loading the search index…</p>}
      {ready && q.trim().length > 1 && <p className="small muted">{hits.length} result{hits.length === 1 ? '' : 's'}{hits.length === 40 ? ' (first 40)' : ''}</p>}
      <div className="grid" style={{ gap: 8, marginTop: 8 }}>
        {hits.map(h => (
          <Link key={h.id} href={`/topic/${h.topicId}/${h.file}/${h.anchor ? `#${h.anchor}` : ''}`} className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="small muted">{h.topicId.startsWith('lab-') ? h.topic : `${h.topicId} ${h.topic}`} · {h.file}</div>
            <b>{h.heading}</b>
            <div className="small muted">{h.excerpt}…</div>
          </Link>
        ))}
      </div>
    </>
  )
}

/* ---------- Interview cards, all topics ---------- */
export function CardsView({ modules }: { modules: LiteModule[] }) {
  const { state } = useProgress()
  const [all, setAll] = useState<CardData[] | null>(null)
  const [err, setErr] = useState(false)
  const [mod, setMod] = useState('all')
  const [weak, setWeak] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [seed, setSeed] = useState(0)
  useEffect(() => {
    fetch('/cards.json').then(r => { if (!r.ok) throw new Error(); return r.json() }).then(setAll).catch(() => setErr(true))
    const m = new URLSearchParams(window.location.search).get('module'); if (m) setMod(m)
  }, [])
  const cards = useMemo(() => {
    if (!all) return []
    let list = all.filter(c => (mod === 'all' || String(c.moduleNum) === mod) && (!weak || state.topics[c.topicId]?.cards?.[c.key]?.rating === 'weak'))
    if (shuffle) {
      list = [...list]
      let s = seed + 7
      for (let i = list.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
    }
    return list
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, mod, weak, shuffle, seed, weak ? state.topics : null])
  const withCards = useMemo(() => new Set((all ?? []).map(c => c.moduleNum)), [all])
  return (
    <>
      <h1>Interview cards</h1>
      <p className="sub">Questions from every topic. Answer aloud first, reveal the strong-answer notes, then rate yourself.</p>
      <div className="row-between" style={{ justifyContent: 'flex-start', marginBottom: 16 }}>
        <label className="small">Module <select value={mod} onChange={e => setMod(e.target.value)}><option value="all">All modules</option>{modules.filter(m => withCards.has(m.num)).map(m => <option key={m.num} value={m.num}>{m.num} {m.title}</option>)}</select></label>
        <label className="check"><input type="checkbox" checked={weak} onChange={e => setWeak(e.target.checked)} /> Only cards I rated Weak</label>
        <label className="check"><input type="checkbox" checked={shuffle} onChange={e => { setShuffle(e.target.checked); setSeed(s => s + 1) }} /> Shuffle</label>
      </div>
      {err && <p className="notice bad">The cards could not be loaded. Rebuild the app and reload.</p>}
      {!all && !err && <p className="muted">Loading cards…</p>}
      {all && <CardRunner cards={cards} showTopic />}
    </>
  )
}

/* ---------- Progress ---------- */
export function ProgressView({ items, modules }: { items: LiteItem[]; modules: LiteModule[] }) {
  const { state, ready } = useProgress()
  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items])
  const name = (id: string) => { const i = byId.get(id); return i ? (i.kind === 'topic' || i.kind === 'milestone' ? `${i.id} ${i.title}` : i.title) : id }
  const quizzes = Object.entries(state.topics).flatMap(([id, t]) => (t.quiz ?? []).map(a => ({ id, ...a }))).sort((a, b) => a.date.localeCompare(b.date))
  const weakCards = Object.entries(state.topics).flatMap(([id, t]) => Object.entries(t.cards ?? {}).filter(([, c]) => c.rating === 'weak').map(([k]) => ({ id, k })))
  const skipped = Object.entries(state.topics).filter(([, t]) => t.skipped).map(([id]) => id)
  const marked = Object.entries(state.topics).filter(([, t]) => t.bookmarked).map(([id]) => id)
  const due = ready ? dueRevisions(state, new Date()) : []
  const rev = Object.entries(state.topics).filter(([, t]) => t.revision).map(([id, t]) => ({ id, ...t.revision! }))
  return (
    <>
      <h1>Progress</h1>
      <p className="sub">Everything here comes from what you ticked, rated and scored in this browser.</p>
      <h2 className="sec">By module</h2>
      <div className="card"><table className="plain"><thead><tr><th>Module</th><th>Done</th><th>Steps</th></tr></thead><tbody>
        {modules.map(m => { const mi = m.itemIds.map(id => byId.get(id)!).filter(Boolean).filter(counted); const d = mi.filter(i => itemDone(i, state)).length
          return <tr key={m.num}><td>{m.num} {m.title}</td><td><div className="bar" style={{ width: 120 }}><i style={{ width: `${mi.length ? (d / mi.length) * 100 : 0}%` }} /></div></td><td>{d} / {mi.length}</td></tr> })}
      </tbody></table></div>
      <h2 className="sec">Revision queue</h2>
      {rev.length === 0 ? <p className="muted">Nothing queued. A Weak interview rating or a quiz below 70% adds a topic.</p> :
        <div className="card"><table className="plain"><thead><tr><th>Topic</th><th>Why</th><th>Review</th><th>State</th></tr></thead><tbody>
          {rev.map(r => <tr key={r.id}><td><Link href={`/topic/${r.id}/`}>{name(r.id)}</Link></td><td>{r.reason}</td><td>{r.done + 1} of 4</td><td>{due.some(d => d.id === r.id) ? <span className="pill due">due</span> : <span className="pill">waiting</span>}</td></tr>)}
        </tbody></table></div>}
      <h2 className="sec">Quiz scores over time</h2>
      {quizzes.length === 0 ? <p className="muted">No quiz taken yet.</p> :
        <div className="card"><table className="plain"><tbody>{quizzes.slice(-15).reverse().map((a, i) => <tr key={i}><td>{a.date.slice(0, 10)}</td><td><Link href={`/topic/${a.id}/quiz/`}>{name(a.id)}</Link></td><td>{a.score}/{a.total} ({Math.round(quizPercent(a) * 100)}%)</td></tr>)}</tbody></table></div>}
      <h2 className="sec">Weak areas</h2>
      {weakCards.length === 0 ? <p className="muted">No interview card rated Weak.</p> : <p>{weakCards.map((w, i) => <span key={i}><Link href={`/topic/${w.id}/interview/`}>{w.id}</Link>{i < weakCards.length - 1 ? ', ' : ''}</span>)}</p>}
      <h2 className="sec">Skipped (gaps) and bookmarks</h2>
      <p>{skipped.length ? <>Skipped: {skipped.map(id => <Link key={id} href={`/topic/${id}/`} style={{ marginRight: 8 }}>{name(id)}</Link>)}</> : <span className="muted">No skipped topics.</span>}</p>
      <p>{marked.length ? <>Bookmarked: {marked.map(id => <Link key={id} href={`/topic/${id}/`} style={{ marginRight: 8 }}>{name(id)}</Link>)}</> : <span className="muted">No bookmarks.</span>}</p>
    </>
  )
}

/* ---------- Settings ---------- */
export function SettingsView() {
  const { state, replace, reset } = useProgress()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const exportIt = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob); a.download = `course-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click(); URL.revokeObjectURL(a.href)
    setMsg({ ok: true, text: 'Progress exported. Keep the file safe: it is your only backup.' })
  }
  const importIt = async (file: File | undefined) => {
    if (!file) return
    const raw = await file.text()
    const problem = validateImport(raw)
    if (problem) { setMsg({ ok: false, text: problem }); return }
    if (!window.confirm('Importing replaces the progress saved in this browser. Continue?')) return
    replace(JSON.parse(raw) as ProgressState)
    setMsg({ ok: true, text: 'Progress imported.' })
  }
  return (
    <>
      <h1>Settings</h1>
      <p className="sub">Your progress lives in this browser on this device. There is no account and nothing is sent anywhere.</p>
      <div className="grid g2">
        <section className="card"><h2 style={{ fontSize: 17, marginTop: 0 }}>Export progress</h2><p className="small muted">Download a file with your ticks, scores, notes and revision queue. Use it as a backup or to move to another device.</p><button className="btn" type="button" onClick={exportIt}>Download progress file</button></section>
        <section className="card"><h2 style={{ fontSize: 17, marginTop: 0 }}>Import progress</h2><p className="small muted">Load a file you exported earlier. It replaces what is saved here.</p><input type="file" accept="application/json,.json" aria-label="Progress file" onChange={e => { void importIt(e.target.files?.[0]); e.target.value = '' }} /></section>
        <section className="card"><h2 style={{ fontSize: 17, marginTop: 0 }}>Reset</h2><p className="small muted">Delete all progress in this browser. Export first if you might want it back.</p><button className="btn ghost" type="button" onClick={() => { if (window.confirm('Delete all progress, notes and scores in this browser? This cannot be undone.')) { reset(); setMsg({ ok: true, text: 'Progress deleted.' }) } }}>Delete all progress</button></section>
        <section className="card"><h2 style={{ fontSize: 17, marginTop: 0 }}>Theme</h2><p className="small muted">Use the Theme button in the menu to switch between system, dark and light.</p></section>
      </div>
      {msg && <p className={`notice ${msg.ok ? 'good' : 'bad'}`} role="status" style={{ marginTop: 16 }}>{msg.text}</p>}
    </>
  )
}
