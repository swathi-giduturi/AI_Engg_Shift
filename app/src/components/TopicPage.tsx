import { notFound } from 'next/navigation'
import { allItems, getItem, getModule, neighbours, readItemFile, reviewOf, allModules } from '@/lib/content'
import { renderInline, renderMarkdown } from '@/lib/markdown'
import { parseInterview, parseQuiz, parseRubric, reviewTone, tocFromHtml } from '@/lib/parse'
import type { FileKey } from '@/lib/types'
import { Prose } from './Prose'
import { TopicFrame, type FrameItem } from './TopicFrame'
import { CardRunner, QuizRunner, RubricChecklist, SolutionGate } from './Interactive'

export function topicStaticParams() {
  return allItems().flatMap(i => i.files.map(file => ({ id: i.id, file })))
}

function frameItem(id: string): FrameItem {
  const item = getItem(id)
  if (!item) notFound()
  const mod = allModules().find(m => m.num === item.moduleNum)
  const rev = reviewOf(item)
  const { prev, next } = neighbours(item)
  const siblingIds = (getModule(item.moduleNum)?.itemIds ?? []).map(x => getItem(x)).filter(Boolean)
  const short = (t: string) => (t.length > 46 ? `${t.slice(0, 44).trim()}…` : t)
  return {
    id: item.id, kind: item.kind, title: item.title, description: item.description ?? '', outcome: item.outcome,
    prereqs: item.prereqs.map(p => ({ id: p, title: getItem(p)?.title ?? p })),
    hours: item.hours?.total ?? null, files: item.files, moduleNum: item.moduleNum,
    moduleTitle: mod?.title ?? '', review: { status: rev.status, tone: reviewTone(rev.status), openItems: rev.openItems },
    siblings: siblingIds.map(s => ({ id: s!.id, title: short(s!.kind === 'lab' ? `Lab: ${mod?.title ?? ''}` : s!.title) })),
    prev: prev ? { id: prev.id, title: short(prev.title) } : null,
    next: next ? { id: next.id, title: short(next.title) } : null,
    hasCodeCheck: item.files.includes('code-check'),
  }
}

export async function TopicPage({ id, file }: { id: string; file: FileKey }) {
  const item = getItem(id)
  if (!item || !item.files.includes(file)) notFound()
  const md = readItemFile(item, file)
  const html = await renderMarkdown(md, id)
  const toc = tocFromHtml(html)
  let body: React.ReactNode = <Prose html={html} />

  if (file === 'quiz') {
    const qs = parseQuiz(md)
    if (qs) {
      const cards = await Promise.all(qs.map(async q => ({ n: q.n, level: q.level, qHtml: await renderMarkdown(q.q, id), aHtml: await renderMarkdown(q.a, id) })))
      body = (
        <>
          <QuizRunner id={id} questions={cards} />
          <details style={{ marginTop: 24 }}><summary className="small muted" style={{ cursor: 'pointer' }}>Show the whole quiz file (questions and answers together)</summary><Prose html={html} /></details>
        </>
      )
    }
  } else if (file === 'interview') {
    const qs = parseInterview(md)
    if (qs) {
      const cards = await Promise.all(qs.map(async q => ({
        topicId: id, topicTitle: item.title, key: `q${q.n}`, n: q.n, title: q.title, moduleNum: item.moduleNum, bodyHtml: await renderMarkdown(q.body, id),
      })))
      body = (
        <>
          <p className="muted">{cards.length} questions. Answer each one aloud first, then compare with the notes.</p>
          <CardRunner cards={cards} />
          <details style={{ marginTop: 24 }}><summary className="small muted" style={{ cursor: 'pointer' }}>Show the whole interview file</summary><Prose html={html} /></details>
        </>
      )
    }
  } else if (file === 'rubric') {
    const groups = parseRubric(md)
    if (groups.length) {
      const data = await Promise.all(groups.map(async g => ({
        title: g.title,
        items: await Promise.all(g.items.map(async it => ({ key: it.key, textHtml: await renderInline(it.text, id), proofHtml: it.proof ? await renderInline(it.proof, id) : '' }))),
      })))
      body = (
        <>
          <RubricChecklist id={id} groups={data} />
          <details style={{ marginTop: 24 }}><summary className="small muted" style={{ cursor: 'pointer' }}>Show the full rubric text (including the gaps to look for)</summary><Prose html={html} /></details>
        </>
      )
    }
  } else if (file === 'solution') {
    body = <SolutionGate id={id}><Prose html={html} /></SolutionGate>
  }

  return <TopicFrame item={frameItem(id)} file={file} toc={toc}>{body}</TopicFrame>
}
