'use client'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useProgress, useTopicProgress } from './ProgressProvider'
import { QUIZ_PASS_RATIO, quizPercent, recordCard, recordQuiz, type Rating } from '@/lib/progress'

/* ---------- Solution gate ---------- */
export function SolutionGate({ id, children }: { id: string; children: ReactNode }) {
  const [t, patch, ready] = useTopicProgress(id)
  const [ticked, setTicked] = useState(false)
  if (ready && t.attempted) {
    return (
      <>
        <p className="notice">Your answer can differ from this one and still be right. What matters is that it passes the checks and you can give a reason for each decision.</p>
        {children}
        <button type="button" className="btn ghost sm noprint" onClick={() => patch(x => ({ ...x, attempted: false }))}>Hide the solution again</button>
      </>
    )
  }
  return (
    <div className="gate">
      <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>The solution is locked</h2>
      <p className="muted">Try the exercise and the debug task first. Open this after your exercise passes, or after 30 minutes stuck on one point.</p>
      <label className="check" style={{ justifyContent: 'center' }}><input type="checkbox" checked={ticked} onChange={e => setTicked(e.target.checked)} /> I attempted the exercise and the debug task</label>
      <p><button type="button" className="btn" disabled={!ticked} onClick={() => patch(x => ({ ...x, attempted: true }))}>Show the solution</button></p>
    </div>
  )
}

/* ---------- Quiz ---------- */
export interface QuizCardData { n: number; level: string; qHtml: string; aHtml: string }

export function QuizRunner({ id, questions }: { id: string; questions: QuizCardData[] }) {
  const [t, patch] = useTopicProgress(id)
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(false)
  const [marks, setMarks] = useState<Record<number, boolean>>({})
  const [finished, setFinished] = useState(false)
  const q = questions[i]
  const score = Object.values(marks).filter(Boolean).length

  const mark = (right: boolean) => {
    const next = { ...marks, [q.n]: right }
    setMarks(next)
    setShown(false)
    if (i + 1 >= questions.length) {
      const s = Object.values(next).filter(Boolean).length
      patch(x => recordQuiz(x, s, questions.length, new Date()))
      setFinished(true)
    } else setI(i + 1)
  }
  const restart = () => { setI(0); setShown(false); setMarks({}); setFinished(false) }

  if (finished) {
    const pct = score / questions.length
    const missed = questions.filter(x => !marks[x.n])
    return (
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Score: {score} / {questions.length} ({Math.round(pct * 100)}%)</h2>
        <p className={pct >= QUIZ_PASS_RATIO ? '' : 'notice bad'}>
          {pct >= QUIZ_PASS_RATIO ? 'Good. Re-read the parts of any question you marked wrong.' : 'Below 70%. This topic is now in your revision queue: it comes back after 1, 3, 7 and 21 days.'}
        </p>
        {missed.length > 0 && <p className="small">Missed: {missed.map(x => `Q${x.n}`).join(', ')}</p>}
        <button type="button" className="btn" onClick={restart}>Take it again</button>
      </div>
    )
  }
  return (
    <div>
      <div className="row-between small muted"><span>Question {i + 1} of {questions.length}{q.level ? ` · ${q.level}` : ''}</span><span>Score so far: {score}</span></div>
      <div className="bar" style={{ margin: '6px 0 16px' }}><i style={{ width: `${(i / questions.length) * 100}%` }} /></div>
      <div className="card">
        <div className="prose" dangerouslySetInnerHTML={{ __html: q.qHtml }} />
        {!shown ? (
          <p><button type="button" className="btn" onClick={() => setShown(true)}>Show the answer</button> <span className="small muted">Write your own answer first.</span></p>
        ) : (
          <>
            <div className="flash ans" style={{ maxWidth: 'none', padding: '14px 0 0' }}><b>Answer</b><div className="prose" dangerouslySetInnerHTML={{ __html: q.aHtml }} /></div>
            <div className="rate">
              <button type="button" className="btn ghost" onClick={() => mark(false)}>I got it wrong</button>
              <button type="button" className="btn" onClick={() => mark(true)}>I got it right</button>
            </div>
          </>
        )}
      </div>
      {(t.quiz?.length ?? 0) > 0 && (
        <p className="small muted">Past attempts: {t.quiz!.map(a => `${Math.round(quizPercent(a) * 100)}% (${a.date.slice(0, 10)})`).join(', ')}</p>
      )}
    </div>
  )
}

/* ---------- Interview cards ---------- */
export interface CardData { topicId: string; topicTitle: string; key: string; n: number; title: string; bodyHtml: string; moduleNum: number }

export function CardRunner({ cards, showTopic = false }: { cards: CardData[]; showTopic?: boolean }) {
  const { state, patch } = useProgress()
  const [i, setI] = useState(0)
  const [shown, setShown] = useState(false)
  const card = cards[Math.min(i, cards.length - 1)]

  const rate = useCallback((r: Rating) => {
    if (!card) return
    patch(card.topicId, t => recordCard(t, card.key, r, new Date()))
    setShown(false)
    setI(x => Math.min(x + 1, cards.length - 1))
  }, [card, cards.length, patch])

  const first = cards[0]
  // Start again from card 1 only when the set of cards changes (a new filter), not when a rating changes progress.
  useEffect(() => { setI(0); setShown(false) }, [cards.length, first?.topicId, first?.key])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return
      if (e.code === 'Space') { e.preventDefault(); setShown(true) }
      else if (shown && e.key === '1') rate('weak')
      else if (shown && e.key === '2') rate('ok')
      else if (shown && e.key === '3') rate('strong')
      else if (e.key === 'ArrowRight') { setShown(false); setI(x => Math.min(x + 1, cards.length - 1)) }
      else if (e.key === 'ArrowLeft') { setShown(false); setI(x => Math.max(x - 1, 0)) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shown, rate, cards.length])

  if (!card) return <p className="muted">No cards match this filter.</p>
  const prev = state.topics[card.topicId]?.cards?.[card.key]
  return (
    <div>
      <p className="small muted">Card {Math.min(i + 1, cards.length)} of {cards.length}{showTopic ? ` · ${card.topicId} ${card.topicTitle}` : ''}{prev ? ` · last rated ${prev.rating}` : ''}</p>
      <div className="card flash">
        <div className="q">{card.title}</div>
        {!shown ? (
          <button type="button" className="btn" onClick={() => setShown(true)}>Show the strong-answer notes</button>
        ) : (
          <>
            <div className="ans prose" dangerouslySetInnerHTML={{ __html: card.bodyHtml }} />
            <div className="rate">
              <button type="button" className="btn ghost" onClick={() => rate('weak')}>Weak (1)</button>
              <button type="button" className="btn ghost" onClick={() => rate('ok')}>OK (2)</button>
              <button type="button" className="btn" onClick={() => rate('strong')}>Strong (3)</button>
            </div>
          </>
        )}
        <p className="small muted" style={{ marginTop: 18 }}>Answer out loud or in writing first. Keys: Space reveals, 1 / 2 / 3 rates, arrows move. A Weak rating adds the topic to your revision queue.</p>
      </div>
      <div className="row-between" style={{ marginTop: 10 }}>
        <button type="button" className="btn ghost sm" disabled={i === 0} onClick={() => { setShown(false); setI(i - 1) }}>Previous</button>
        <button type="button" className="btn ghost sm" disabled={i >= cards.length - 1} onClick={() => { setShown(false); setI(i + 1) }}>Skip</button>
      </div>
    </div>
  )
}

/* ---------- Rubric checklist ---------- */
export interface RubricGroupData { title: string; items: { key: string; textHtml: string; proofHtml: string }[] }

export function RubricChecklist({ id, groups }: { id: string; groups: RubricGroupData[] }) {
  const [t, patch] = useTopicProgress(id)
  const checked = t.rubric ?? {}
  return (
    <div className="grid" style={{ gap: 18 }}>
      <p className="notice">Grade your own work before you open the solution. Be strict: for each item, point at the line of code or output that proves it. Tick an item only when you can.</p>
      {groups.map((g, gi) => {
        const done = g.items.filter(it => checked[`${gi}:${it.key}`]).length
        return (
          <section key={gi} className="card">
            <div className="row-between"><h2 style={{ fontSize: 17, margin: 0 }}>{g.title}</h2><span className="pill">{done} / {g.items.length}</span></div>
            {g.items.map(it => (
              <label key={it.key} className="check" style={{ borderTop: '1px solid var(--line)', padding: '8px 0' }}>
                <input type="checkbox" checked={!!checked[`${gi}:${it.key}`]} onChange={e => patch(x => ({ ...x, rubric: { ...(x.rubric ?? {}), [`${gi}:${it.key}`]: e.target.checked } }))} />
                <span><b>{it.key}</b> <span dangerouslySetInnerHTML={{ __html: it.textHtml }} />{it.proofHtml && <span className="small muted"> — how to prove it: <span dangerouslySetInnerHTML={{ __html: it.proofHtml }} /></span>}</span>
              </label>
            ))}
          </section>
        )
      })}
    </div>
  )
}
