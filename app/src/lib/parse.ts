// Pure parsers for the course Markdown files. No file or browser access, so they are easy to test.
import type { InterviewQuestion, QuizQuestion, RubricGroup, RubricItem, ReviewInfo } from './types'

const FALLBACK_STATUS = 'Not reviewed'

/** Reads the current status from the block at the top of review.md (above "## History"). */
export function parseReview(md: string): ReviewInfo {
  const top = md.split(/^## History\s*$/m)[0]
  const status = /^- Status:\s*(.+)$/m.exec(top)?.[1]?.trim()
  const open = /^- Open items:\s*(\d+)/m.exec(top)?.[1]
  const known = ['PASS with minor items', 'NEEDS FIX', 'USABLE', 'PASS']
  let label = status ?? FALLBACK_STATUS
  for (const k of known) if (label.startsWith(k)) { label = k === 'NEEDS FIX' ? 'NEEDS FIX (blockers open)' : k === 'USABLE' ? 'USABLE (items open, no blockers)' : k; break }
  return { status: label, openItems: open ? Number(open) : null }
}

export function reviewTone(status: string): 'good' | 'ok' | 'bad' | 'none' {
  if (status.startsWith('PASS')) return 'good'
  if (status.startsWith('USABLE')) return 'ok'
  if (status.startsWith('NEEDS')) return 'bad'
  return 'none'
}

function splitByMarker(text: string, marker: RegExp): { n: number; head: string; body: string }[] {
  const lines = text.split('\n')
  const out: { n: number; head: string; body: string[] }[] = []
  for (const line of lines) {
    const m = marker.exec(line)
    if (m) out.push({ n: Number(m[1]), head: line, body: [line.slice(m[0].length)] })
    else if (out.length) out[out.length - 1].body.push(line)
  }
  return out.map(o => ({ n: o.n, head: o.head, body: o.body.join('\n').trim() }))
}

/** Matches "**1.** ", "**1. (easy)** ", "**Q1 (easy).** ", "**Q4.** " and "**A1.** ". */
const QUIZ_MARK = /^\*\*(?:[QA])?(\d+)\.?(?:\s*\(([^)]*)\))?\.?\*\*\s*/

/** Quiz: questions as "**N. (level)** text" under "## Questions", answers as "**N.** text" under "## Answers". */
export function parseQuiz(md: string): QuizQuestion[] | null {
  const ai = md.search(/^## Answers/m)
  if (ai < 0) return null
  const qi = md.search(/^## Questions/m)
  const qText = md.slice(qi >= 0 ? qi : 0, ai)
  const aText = md.slice(ai)
  const qs = splitByMarker(qText, QUIZ_MARK)
  const as = splitByMarker(aText, QUIZ_MARK)
  if (qs.length < 2 || as.length < 2) return null
  const answers = new Map(as.map(a => [a.n, a.body.replace(/\n---\s*$/, '').trim()]))
  const out: QuizQuestion[] = []
  for (const q of qs) {
    const a = answers.get(q.n)
    if (a === undefined) continue
    const level = /\(([^,)]*)/.exec(q.head)?.[1]?.trim() ?? ''
    out.push({ n: q.n, level, q: q.body.replace(/\n---\s*$/, '').trim(), a })
  }
  return out.length >= 2 ? out : null
}

/** Interview: "## Question N — title" followed by the strong-answer notes. */
export function parseInterview(md: string): InterviewQuestion[] | null {
  const lines = md.split('\n')
  const out: { n: number; title: string; body: string[] }[] = []
  let inFence = false
  for (const line of lines) {
    if (/^```/.test(line)) inFence = !inFence
    const m = !inFence ? /^#{2,3} (?:Question )?(\d+)\s*[.:—–-]?\s*(.+)$/.exec(line) : null
    if (m) {
      const title = m[2].replace(/^\((?:added[^)]*)\)\s*/i, '').replace(/^[—–:-]\s*/, '').replace(/^["“](.*)["”]$/, '$1').trim()
      out.push({ n: Number(m[1]), title, body: [] }); continue
    }
    if (!inFence && /^## /.test(line)) { out.push({ n: -1, title: '', body: [] }); continue }
    if (out.length) out[out.length - 1].body.push(line)
  }
  const qs = out.filter(o => o.n >= 0).map(o => ({
    n: o.n, title: o.title, body: o.body.join('\n').replace(/\n+---\s*$/, '').trim(),
  }))
  return qs.length >= 2 ? qs : null
}

/** Rubric: table rows whose first cell is an id like M3 or Q12, grouped by the "##" heading above them. */
export function parseRubric(md: string): RubricGroup[] {
  const groups: RubricGroup[] = []
  let current: RubricGroup | null = null
  for (const line of md.split('\n')) {
    const h = /^## (.+)$/.exec(line)
    if (h) { current = { title: h[1].trim(), items: [] }; groups.push(current); continue }
    const box = /^- \[ \]\s+(.+)$/.exec(line)
    if (box && current) { current.items.push({ key: `${current.items.length + 1}`, text: box[1].trim(), proof: '' }); continue }
    const row = /^\|\s*([A-Z]{1,3}\d+[a-z]?)\s*\|(.+)\|\s*$/.exec(line)
    if (row && current) {
      const cells = row[2].split('|').map(c => c.trim())
      const item: RubricItem = { key: row[1], text: cells[0] ?? '', proof: cells.slice(1).join(' | ') }
      current.items.push(item)
    }
  }
  return groups.filter(g => g.items.length > 0)
}

/** Table-of-contents entries from rendered HTML (h2 and h3 with ids). */
export function tocFromHtml(html: string) {
  const out: { depth: number; id: string; text: string }[] = []
  const re = /<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) out.push({ depth: Number(m[1]), id: m[2], text: m[3].replace(/<[^>]+>/g, '').trim() })
  return out
}
