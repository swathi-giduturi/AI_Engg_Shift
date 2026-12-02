export const meta = {
  name: 'review-fix-remaining',
  description: 'Review and fix the 4 remaining topics (1 unreviewed, 3 with blockers)',
  phases: [{ title: 'Review' }, { title: 'Record' }],
}
const R = '/Users/coschool/Documents/Agentic_AI_engg/lessons'
const T = ['10.6|10-guardrails-and-security/10.6-human-approval', '1.1|01-foundations/1.1-python-environment', '5.6|05-mcp/5.6-remote-mcp-and-auth', '13.7|13-cicd-and-deployment/13.7-deploy-agent-service'].map(s => { const [id, p] = s.split('|'); return { id, dir: `${R}/${p}` } })
const V = { type: 'object', properties: { verdict: { type: 'string', enum: ['PASS', 'FIX'] }, items: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, problem: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['Blocker', 'Should fix', 'Minor'] } }, required: ['file', 'problem', 'fix', 'severity'] } } }, required: ['verdict', 'items'] }
const fmt = xs => xs.map((i, n) => `${n + 1}. [${i.severity}] ${i.file}: ${i.problem} FIX: ${i.fix}`).join('\n')
const ctx = t => `Topic ${t.id}, folder ${t.dir}/ (row in /Users/coschool/Documents/Agentic_AI_engg/curriculum/TOPICS.md). Earlier reviews, if any, are in review.md.`
const out = await pipeline(T, async t => {
  let v = null, r = 0
  while (true) {
    r++
    v = await agent(`${ctx(t)} Review the whole topic folder (round ${r}) against its sources, the TOPICS.md outcome and CLAUDE.md. Blocker = a claim not supported by resources.md or its source page, broken code/steps, or a missing required file.`, { agentType: 'content-reviewer', phase: 'Review', schema: V, label: `review ${t.id} r${r}` })
    if (!v || v.verdict === 'PASS' || r >= 3) break
    const list = fmt(v.items)
    if (v.items.some(i => (i.file || '').includes('resources.md')))
      await agent(`${ctx(t)} Fix only the resources.md items. Re-open each source first. You may rewrite resources.md with Write if Edit fails.\n${list}`, { agentType: 'resource-researcher', phase: 'Review', label: `fix research ${t.id} r${r}` })
    await parallel([
      () => agent(`${ctx(t)} Fix only lesson.md items (re-read resources.md first). If none, change nothing.\n${list}`, { agentType: 'lesson-builder', phase: 'Review', label: `fix lesson ${t.id} r${r}` }),
      () => agent(`${ctx(t)} Fix only items in your practice files. Others are not yours.\n${list}`, { agentType: 'practice-builder', phase: 'Review', label: `fix practice ${t.id} r${r}` }),
    ])
  }
  const open = v ? v.items : [], b = open.filter(i => i.severity === 'Blocker').length
  const status = !v ? 'NOT REVIEWED' : v.verdict === 'PASS' ? (open.length ? 'PASS with minor items' : 'PASS') : (b ? 'NEEDS FIX (blockers open)' : 'USABLE (items open, no blockers)')
  await agent(`Append this text exactly to the end of ${t.dir}/review.md, keep existing content. Reply "done".\n-----\n\n---\n\n# Final review — ${t.id} (2026-11)\n\n- Status: ${status}\n- Rounds: ${r}\n- Open items: ${open.length} (Blockers: ${b})\n\n## Open items\n\n${open.length ? fmt(open) : 'None.'}\n`, { phase: 'Record', model: 'haiku', label: `record ${t.id}` })
  return { id: t.id, status, rounds: r, open: open.length, blockers: b }
})
return out