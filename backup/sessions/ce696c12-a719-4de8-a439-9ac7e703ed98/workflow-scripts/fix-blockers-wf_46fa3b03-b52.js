export const meta = {
  name: 'fix-blockers',
  description: 'Fix open extension-review blockers in topics 5.7 and 8.2, then re-review',
  phases: [{ title: 'Fix' }, { title: 'Review' }, { title: 'Record' }],
}
const ROOT = '/Users/coschool/Documents/Agentic_AI_engg/lessons'
const T = [
  { id: '5.7', dir: `${ROOT}/05-mcp/5.7-mcp-testing-and-security` },
  { id: '8.2', dir: `${ROOT}/08-context-memory-rag/8.2-agent-memory` },
]
const V = { type: 'object', properties: { verdict: { type: 'string', enum: ['PASS', 'FIX'] },
  items: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, problem: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['Blocker', 'Should fix', 'Minor'] } }, required: ['file', 'problem', 'fix', 'severity'] } } },
  required: ['verdict', 'items'] }
const base = t => `Topic ${t.id}, folder ${t.dir}/. Read the LAST "# Extension review" section of review.md: its "Open items" list is your work list.`
const out = await pipeline(T,
  async t => ({ r: await agent(`${base(t)} For every item that involves resources.md or a claim attributed to a source: re-open the cited page. If the page supports the claim, add it as a key fact with URL to resources.md (Edit). If it does not, record in resources.md that the claim is NOT supported. Reply with a list: claim -> supported/unsupported.`,
      { agentType: 'resource-researcher', phase: 'Fix', label: `research ${t.id}` }) }),
  async (p, t) => { await parallel([
      () => agent(`${base(t)} Re-read resources.md (just updated). Fix the open items in lesson.md: keep each claim only if resources.md now supports it (cite the URL); otherwise remove or reword it. Researcher notes:\n${p.r}`, { agentType: 'lesson-builder', phase: 'Fix', label: `lesson ${t.id}` }),
      () => agent(`${base(t)} Re-read resources.md (just updated). Fix the open items in your practice files (lab.md etc.): keep claims only if resources.md supports them. Researcher notes:\n${p.r}`, { agentType: 'practice-builder', phase: 'Fix', label: `practice ${t.id}` }),
    ]); return p },
  async (p, t) => ({ v: await agent(`${base(t)} Re-review: check whether each open item is now resolved, and check the whole topic for new contradictions. Blocker = claim not supported by resources.md or its source.`, { agentType: 'content-reviewer', phase: 'Review', schema: V, label: `review ${t.id}` }) }),
  async (p, t) => {
    const v = p.v, b = v ? v.items.filter(i => i.severity === 'Blocker').length : -1
    const status = !v ? 'NOT REVIEWED' : v.verdict === 'PASS' ? (v.items.length ? 'PASS with minor items' : 'PASS') : (b ? 'NEEDS FIX (blockers open)' : 'USABLE (items open, no blockers)')
    const body = `\n\n---\n\n# Blocker fix review — ${t.id} (2026-11)\n\n- Status: ${status}\n- Open items: ${v ? v.items.length : '?'} (Blockers: ${b})\n\n## Open items\n\n${v && v.items.length ? v.items.map((i, n) => `${n + 1}. [${i.severity}] ${i.file}: ${i.problem} FIX: ${i.fix}`).join('\n') : 'None.'}\n`
    await agent(`Append this text exactly to the end of ${t.dir}/review.md, keep existing content. Reply "done".\n-----${body}`, { phase: 'Record', model: 'haiku', label: `record ${t.id}` })
    return { id: t.id, status, blockers: b, open: v ? v.items.length : null }
  })
return out