'use client'
import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { useProgress, useTopicProgress } from './ProgressProvider'
import { isComplete, isPassed, markReviewed, status, REVISION_INTERVAL_DAYS } from '@/lib/progress'
import { FILE_LABELS, STUDY_STEPS, type FileKey, type TocEntry } from '@/lib/types'

export interface FrameItem {
  id: string
  kind: 'topic' | 'milestone' | 'lab' | 'project'
  title: string
  description: string
  outcome: string
  prereqs: { id: string; title: string }[]
  hours: number | null
  files: FileKey[]
  moduleNum: number
  moduleTitle: string
  review: { status: string; tone: 'good' | 'ok' | 'bad' | 'none'; openItems: number | null }
  siblings: { id: string; title: string }[]
  prev: { id: string; title: string } | null
  next: { id: string; title: string } | null
  hasCodeCheck: boolean
}

const CODE_FILES: FileKey[] = ['lab', 'exercise', 'debug', 'solution', 'starter', 'lesson']

function SidePanel({ item }: { item: FrameItem }) {
  const [t, patch, ready] = useTopicProgress(item.id)
  const { state } = useProgress()
  const topicLike = item.kind === 'topic'
  const st = status(t)
  const due = t.revision ? REVISION_INTERVAL_DAYS[t.revision.done] : null
  return (
    <>
      <div className="card" style={{ marginBottom: 12 }}>
        <b>Status</b> <span className={`pill ${st === 'complete' ? 'done' : st === 'in progress' ? 'prog' : ''}`}>{ready ? st : '…'}</span>
        {topicLike ? (
          <>
            <p className="small muted" style={{ margin: '6px 0' }}>Complete only when you explained it back and passed the exercise. Reading is not enough.</p>
            <label className="check"><input type="checkbox" checked={!!t.explained} onChange={e => patch(x => ({ ...x, explained: e.target.checked, skipped: false }))} /> I explained it back in my own words</label>
            <label className="check"><input type="checkbox" checked={!!t.exercisePassed} onChange={e => patch(x => ({ ...x, exercisePassed: e.target.checked, skipped: false }))} /> My exercise passed its checks and the rubric must-haves</label>
          </>
        ) : (
          <label className="check" style={{ marginTop: 8 }}><input type="checkbox" checked={isPassed(t)} onChange={e => patch(x => ({ ...x, exercisePassed: e.target.checked, skipped: false }))} /> I passed the rubric for this {item.kind === 'lab' ? 'lab' : item.kind === 'project' ? 'project' : 'milestone'}</label>
        )}
        <label className="check"><input type="checkbox" checked={!!t.skipped} onChange={e => patch(x => ({ ...x, skipped: e.target.checked }))} /> Skip it for now (recorded as a gap)</label>
        <button type="button" className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => patch(x => ({ ...x, bookmarked: !x.bookmarked }))}>{t.bookmarked ? '★ Bookmarked' : '☆ Bookmark'}</button>
      </div>
      {t.revision && (
        <div className="notice bad">
          <b>Revision</b> — {t.revision.reason}. Review {t.revision.done + 1} of {REVISION_INTERVAL_DAYS.length}, due {due} day{due === 1 ? '' : 's'} after it started.
          <div><button type="button" className="btn sm" style={{ marginTop: 6 }} onClick={() => patch(markReviewed)}>I reviewed it</button></div>
        </div>
      )}
      <div className="card">
        <b>Notes</b>
        <textarea className="notes" aria-label={`Notes for ${item.title}`} placeholder="Your notes" value={t.notes ?? ''}
          onChange={e => patch(x => ({ ...x, notes: e.target.value, notesUpdated: new Date().toISOString() }))} />
      </div>
    </>
  )
}

export function TopicFrame({ item, file, toc, children }: { item: FrameItem; file: FileKey; toc: TocEntry[]; children: ReactNode }) {
  const { setLast, patch, ready, state } = useProgress()
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])
  const visited = state.topics[item.id]?.visited ?? {}

  useEffect(() => {
    if (!ready) return
    setLast(item.id, file)
    if (!visited[file]) patch(item.id, t => ({ ...t, visited: { ...(t.visited ?? {}), [file]: true } }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, item.id, file])

  const steps = STUDY_STEPS.filter(s => item.files.includes(s))
  const base = `/topic/${item.id}`
  const showCodeNote = CODE_FILES.includes(file) && item.kind !== 'project'
  return (
    <>
      <div className="crumb"><Link href="/roadmap/">Roadmap</Link> › Module {item.moduleNum} · {item.moduleTitle}</div>
      <h1>{item.id.startsWith('lab-') ? `${item.title}: ${item.moduleTitle}` : item.kind === 'project' ? item.title : `${item.id} ${item.title}`}</h1>
      {item.description && <p className="muted" style={{ margin: '0 0 10px' }}>{item.description}</p>}
      <div className="row-between" style={{ justifyContent: 'flex-start', gap: 8 }}>
        <span className={`pill ${item.review.tone === 'good' ? 'done' : item.review.tone === 'ok' ? 'prog' : item.review.tone === 'bad' ? 'due' : ''}`}>
          Content review: {item.review.status}{item.review.openItems ? ` · ${item.review.openItems} open` : ''}
        </span>
        {item.hours ? <span className="pill">~{item.hours} h estimate</span> : null}
        {item.prereqs.length > 0 && <span className="small muted">Needs: {item.prereqs.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link href={`/topic/${p.id}/`}>{p.id}</Link></span>)}</span>}
      </div>
      {item.kind === 'topic' && steps.length > 0 && (
        <div className="stepper noprint" aria-label="Study path">
          {steps.map(s => <span key={s} className={s === file ? 'on' : mounted && visited[s] ? 'ok' : ''}>{FILE_LABELS[s]}{mounted && visited[s] && s !== file ? ' ✓' : ''}</span>)}
        </div>
      )}
      <nav className="tabs noprint" aria-label="Files in this topic">
        {item.files.map(f => (
          <Link key={f} href={`${base}/${f}/`} aria-current={f === file ? 'page' : undefined} className={mounted && visited[f] && f !== file ? 'seen' : ''}>{FILE_LABELS[f]}</Link>
        ))}
      </nav>
      {showCodeNote && (
        <p className="notice noprint">
          The content team did not run this code. A small model ran the offline samples once{item.hasCodeCheck ? <> (<Link href={`${base}/code-check/`}>see the result</Link>)</> : ''}. Code that needs a live API, Docker or a cloud account was only syntax-checked. If a step fails, check the sources.
        </p>
      )}
      <div className="topic">
        <aside className="left" aria-label="Topics in this module">
          {item.siblings.map(s => (
            <Link key={s.id} href={s.id === item.id ? `/topic/${s.id}/${file}/` : `/topic/${s.id}/`} className={`item ${s.id === item.id ? 'cur' : ''}`}>
              <SiblingDot id={s.id} />{s.id.startsWith('lab-') || s.id.startsWith('project-') ? s.title : `${s.id} ${s.title}`}
            </Link>
          ))}
        </aside>
        <article>
          {children}
          <div className="row-between noprint" style={{ marginTop: 32, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
            {item.prev ? <Link href={`/topic/${item.prev.id}/`}>← {item.prev.id} {item.prev.title}</Link> : <span />}
            {item.next ? <Link href={`/topic/${item.next.id}/`}>{item.next.id} {item.next.title} →</Link> : <span />}
          </div>
        </article>
        <aside aria-label="Page tools" className="noprint">
          <SidePanel item={item} />
          {toc.length > 0 && (
            <nav className="toc card" style={{ marginTop: 12 }} aria-label="On this page">
              <b className="small">On this page</b>
              {toc.map(t => <a key={t.id} href={`#${t.id}`} className={`d${t.depth}`}>{t.text}</a>)}
            </nav>
          )}
        </aside>
      </div>
    </>
  )
}

function SiblingDot({ id }: { id: string }) {
  const { state } = useProgress()
  const t = state.topics[id]
  const stepOnly = id.startsWith('lab-') || id.startsWith('project-') || /^(7|12|14)\./.test(id)
  const done = stepOnly ? isPassed(t) : isComplete(t)
  const s = status(t)
  return <span className={`dot ${done ? 'done' : s === 'in progress' ? 'prog' : ''}`} aria-hidden />
}
