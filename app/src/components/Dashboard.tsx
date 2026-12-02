'use client'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useProgress } from './ProgressProvider'
import { dueRevisions, isComplete, isPassed, status, type ProgressState } from '@/lib/progress'
import type { LiteItem, LiteModule } from '@/lib/lite'

export function itemDone(item: LiteItem, state: ProgressState): boolean {
  const t = state.topics[item.id]
  return item.kind === 'topic' ? isComplete(t) : item.kind === 'project' ? false : isPassed(t)
}
/** Items that count toward progress: topics, milestones and labs (project overviews are not steps). */
export const counted = (i: LiteItem) => i.kind !== 'project'
export const href = (i: LiteItem) => `/topic/${i.id}/`

function Pill({ item, state }: { item: LiteItem; state: ProgressState }) {
  const t = state.topics[item.id]
  const s = status(t)
  const done = itemDone(item, state)
  if (done) return <span className="pill done">done</span>
  if (t?.revision) return <span className="pill due">revise</span>
  if (s === 'skipped') return <span className="pill">skipped</span>
  if (s === 'in progress') return <span className="pill prog">in progress</span>
  return <span className="pill lock">not started</span>
}

export function DashboardView({ items, modules }: { items: LiteItem[]; modules: LiteModule[] }) {
  const { state, ready } = useProgress()
  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items])
  const topics = items.filter(i => i.kind === 'topic')
  const steps = items.filter(counted)
  const doneTopics = topics.filter(i => itemDone(i, state)).length
  const doneSteps = steps.filter(i => itemDone(i, state))
  const hoursDone = doneSteps.reduce((s, i) => s + (i.hours ?? 0), 0)
  const hoursAll = steps.reduce((s, i) => s + (i.hours ?? 0), 0)
  const due = ready ? dueRevisions(state, new Date()) : []
  const last = state.last && byId.get(state.last.id) ? state.last : null
  const next = topics.find(i => !itemDone(i, state) && state.topics[i.id]?.skipped !== true)
  const notes = Object.entries(state.topics).filter(([, t]) => t.notes).sort((a, b) => (b[1].notesUpdated ?? '').localeCompare(a[1].notesUpdated ?? '')).slice(0, 3)

  return (
    <>
      <h1>{ready && Object.keys(state.topics).length > 0 ? 'Welcome back' : 'Start here'}</h1>
      <p className="sub">{doneTopics} of {topics.length} topics complete. A topic is complete when you explained it back and passed its exercise.</p>
      <div className="card row-between">
        <div>
          <div className="muted small">{last ? 'Continue where you left off' : 'Your first step'}</div>
          <h2 style={{ fontSize: 20, margin: '2px 0' }}>{last ? `${byId.get(last.id)!.id.includes('-') ? '' : last.id + ' '}${byId.get(last.id)!.title}` : next ? `${next.id} ${next.title}` : 'Everything is done'}</h2>
          {last && <div className="muted small">You were on: {last.file}</div>}
        </div>
        {(last || next) && <Link className="btn" href={last ? `/topic/${last.id}/${last.file}/` : href(next!)}>{last ? 'Continue' : 'Start'}</Link>}
      </div>
      <div className="grid g3" style={{ marginTop: 14 }}>
        <div className="card"><div className="muted small">Topics complete</div><div className="stat">{doneTopics} <span className="muted small">/ {topics.length}</span></div><div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${(doneTopics / topics.length) * 100}%` }} /></div></div>
        <div className="card"><div className="muted small">Hours done (estimate)</div><div className="stat">{Math.round(hoursDone)} <span className="muted small">/ ~{Math.round(hoursAll)}</span></div><div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${hoursAll ? (hoursDone / hoursAll) * 100 : 0}%` }} /></div></div>
        <div className="card"><div className="muted small">Revision due today</div><div className="stat" style={{ color: due.length ? 'var(--due)' : undefined }}>{due.length}</div>
          <div className="small muted" style={{ marginTop: 6 }}>{due.length ? due.slice(0, 3).map(d => <div key={d.id}><Link href={`/topic/${d.id}/`}>{d.id} {byId.get(d.id)?.title}</Link> · {d.reason}</div>) : 'Topics you rate Weak or fail a quiz on come back after 1, 3, 7 and 21 days.'}</div></div>
      </div>
      <h2 className="sec">Modules</h2>
      <div className="grid g3">
        {modules.map(m => {
          const mi = m.itemIds.map(id => byId.get(id)!).filter(Boolean).filter(counted)
          const d = mi.filter(i => itemDone(i, state)).length
          return (
            <Link key={m.num} href={`/roadmap/#m${m.num}`} className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <h3 style={{ fontSize: 15, margin: 0 }}>{String(m.num).padStart(2, '0')} {m.title}</h3>
              <div className="bar" style={{ margin: '8px 0' }}><i style={{ width: `${mi.length ? (d / mi.length) * 100 : 0}%` }} /></div>
              <span className={`pill ${d === mi.length && mi.length ? 'done' : d ? 'prog' : 'lock'}`}>{d} / {mi.length}</span>
            </Link>
          )
        })}
      </div>
      {notes.length > 0 && (<><h2 className="sec">Recent notes</h2>{notes.map(([id, t]) => <div key={id} className="card small" style={{ marginBottom: 8 }}><b><Link href={`/topic/${id}/`}>{id}</Link></b> · {(t.notes ?? '').slice(0, 160)}</div>)}</>)}
    </>
  )
}

export function RoadmapView({ items, modules }: { items: LiteItem[]; modules: LiteModule[] }) {
  const { state } = useProgress()
  const [q, setQ] = useState('')
  const byId = useMemo(() => new Map(items.map(i => [i.id, i])), [items])
  const needle = q.trim().toLowerCase()
  return (
    <>
      <h1>Roadmap</h1>
      <p className="sub">All {modules.length} modules in build order. A topic marked “needs …” still opens; the tag shows what it builds on. JD tags are the job-description lines it supports.</p>
      <p><input type="search" aria-label="Filter topics" placeholder="Filter by title, id or JD tag (for example R3)" value={q} onChange={e => setQ(e.target.value)} style={{ width: 'min(420px, 100%)' }} /></p>
      {modules.map(m => {
        const mi = m.itemIds.map(id => byId.get(id)!).filter(Boolean)
        const shown = mi.filter(i => !needle || `${i.id} ${i.title} ${i.jd.join(' ')}`.toLowerCase().includes(needle))
        if (needle && shown.length === 0) return null
        const stepItems = mi.filter(counted)
        const d = stepItems.filter(i => itemDone(i, state)).length
        return (
          <details key={m.num} id={`m${m.num}`} className="mod" open={!!needle || undefined}>
            <summary>
              <span className="title">{String(m.num).padStart(2, '0')} {m.title}</span>
              <span className="muted small">{stepItems.length} steps</span>
              <span className="bar"><i style={{ width: `${stepItems.length ? (d / stepItems.length) * 100 : 0}%` }} /></span>
              <span className={`pill ${d === stepItems.length && d ? 'done' : d ? 'prog' : 'lock'}`}>{d} / {stepItems.length}</span>
            </summary>
            {shown.map(i => {
              const open = i.prereqs.filter(p => byId.get(p) && !itemDone(byId.get(p)!, state))
              return (
                <div key={i.id} className="trow">
                  <span className="id">{i.kind === 'lab' ? 'Lab' : i.kind === 'project' ? '' : i.id}</span>
                  <span>
                    <Link className="t" href={href(i)}>{i.title}</Link>
                    {i.jd.map(j => <span key={j} className="pill" style={{ marginLeft: 6 }}>{j}</span>)}
                    {open.length > 0 && itemDone(i, state) === false && <span className="small muted"> · needs {open.join(', ')}</span>}
                  </span>
                  <Pill item={i} state={state} />
                  <span className="muted small hrs">{i.hours ? `~${i.hours} h` : ''}</span>
                </div>
              )
            })}
          </details>
        )
      })}
    </>
  )
}

export function LabsView({ items, modules }: { items: LiteItem[]; modules: LiteModule[] }) {
  const { state } = useProgress()
  const labs = items.filter(i => i.kind === 'lab')
  const projects = items.filter(i => i.kind === 'project')
  const title = (n: number) => modules.find(m => m.num === n)?.title ?? ''
  return (
    <>
      <h1>Labs and projects</h1>
      <p className="sub">Each module lab combines a module’s topics. Do it after the last topic of that module. Projects have no full solution: do the milestones in order and do not start the build until the design rubric is clean.</p>
      <h2 className="sec">Module labs</h2>
      <div className="grid g2">
        {labs.map(l => (
          <Link key={l.id} href={href(l)} className="card" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="row-between"><b>{l.title}</b><Pill item={l} state={state} /></div>
            <div className="muted small">Module {l.moduleNum}: {title(l.moduleNum)}{l.hours ? ` · ~${l.hours} h` : ''}</div>
          </Link>
        ))}
      </div>
      <h2 className="sec">Projects</h2>
      <div className="grid g2">
        {projects.map(p => {
          const ms = (modules.find(m => m.num === p.moduleNum)?.itemIds ?? []).map(id => items.find(i => i.id === id)!).filter(i => i && i.kind === 'milestone')
          const d = ms.filter(m => itemDone(m, state)).length
          return (
            <div key={p.id} className="card">
              <div className="row-between"><b><Link href={href(p)}>{p.title}</Link></b><span className={`pill ${d === ms.length && d ? 'done' : d ? 'prog' : 'lock'}`}>{d} / {ms.length} milestones</span></div>
              <ul className="small" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                {ms.map(m => <li key={m.id}><Link href={href(m)}>{m.title.replace(/^Project \d \([^)]*\)\s*—\s*|^Project \d\s*—\s*/, '')}</Link> {itemDone(m, state) && <span className="pill done">done</span>}</li>)}
              </ul>
            </div>
          )
        })}
      </div>
    </>
  )
}
