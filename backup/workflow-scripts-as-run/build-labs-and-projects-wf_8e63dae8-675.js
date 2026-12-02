export const meta = {
  name: 'build-labs-and-projects',
  description: 'Build 13 module labs and 3 project briefs, then review with fix loop',
  phases: [{ title: 'Build' }, { title: 'Review' }, { title: 'Record' }],
}
const R = '/Users/coschool/Documents/Agentic_AI_engg'
const LABS = ['01-foundations','02-claude-api','03-claude-code','04-extending-claude-code','05-mcp','06-agent-sdk','08-context-memory-rag','09-evaluation-and-observability','10-guardrails-and-security','11-cost-and-performance','13-cicd-and-deployment','15-cloud-compliance-leadership','16-interviews-and-public-proof']
const PROJ = [['07-project-1-agentic-qa-platform','Project 1','7.1-7.3'],['12-project-3-enterprise-knowledge-agent','Project 3','12.1-12.3'],['14-project-2-developer-assistant','Project 2','14.1-14.3']]
const work = [
  ...LABS.map(m => ({ key: 'Lab ' + m.split('-')[0].replace(/^0/, ''), dir: `${R}/lessons/${m}/module-lab`, kind: 'lab', m })),
  ...PROJ.map(([m, n, ids]) => ({ key: n, dir: `${R}/lessons/${m}`, kind: 'project', m, ids })),
]
const RULES = `Rules: plain English, short sentences. Use only facts from the resources.md and lesson.md files of the topics it builds on (cite their paths); no web, no facts from memory. Put "Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md." at the top of any file with code or steps. Secrets only through environment variables. Synthetic data and mocks. Warn about paid calls/cloud accounts and give a spending limit or local route. Give a fallback starter for every earlier lab/project it reuses. Mark new headings nothing special. Use Write/Edit only inside ${'${dir}'}.`
const brief = w => w.kind === 'lab'
  ? `Build the module lab "${w.key}" in ${w.dir}/ (create the folder). Its row is in ${R}/curriculum/TOPICS.md, section on module labs (Build, Needs, Estimated hours). Also read ${R}/curriculum/GAP_ANALYSIS.md Step 6 ("Extend module labs") and include any extension listed for this lab. Read every topic folder it needs under ${R}/lessons/${w.m}/. Write: README.md (goal, what it combines with topic IDs, prerequisites, setup, time, cost), lab.md (milestones the learner builds on their own; for each: requirements, hints not answers, how to check it works), starter.md (fallback starters and synthetic data), solution.md (first line "Try the lab before reading this."; reference design and key code with reasoning), rubric.md (must-have, quality, and gaps under architecture, code, security, performance). ` + RULES.replace('${dir}', w.dir)
  : `Build the project brief for ${w.key} in ${w.dir}/ (create the folder). Its milestone rows (${w.ids}) are in ${R}/curriculum/TOPICS.md; the project itself is described in ${R}/MASTER.md; JD IDs are in ${R}/curriculum/JD.md. Read the topics listed as prerequisites. Write: README.md (business problem, scope, what it proves for the JD with IDs, prerequisites, time), and one folder per milestone (${w.ids.replace('-', ' to ')}, folder names from TOPICS.md) each with brief.md (deliverables, requirements, hints not answers, how to check done, cost warnings) and rubric.md (must-have, quality, and gaps under architecture, code, security, performance). Add design-review.md at the top level: questions a senior engineer would ask about this project. The learner builds the project; give no full solution. ` + RULES.replace('${dir}', w.dir)
const V = { type: 'object', properties: { verdict: { type: 'string', enum: ['PASS', 'FIX'] }, items: { type: 'array', items: { type: 'object', properties: { file: { type: 'string' }, problem: { type: 'string' }, fix: { type: 'string' }, severity: { type: 'string', enum: ['Blocker', 'Should fix', 'Minor'] } }, required: ['file', 'problem', 'fix', 'severity'] } }, linksChecked: { type: 'string' } }, required: ['verdict', 'items'] }
const fmt = xs => xs.map((i, n) => `${n + 1}. [${i.severity}] ${i.file}: ${i.problem} FIX: ${i.fix}`).join('\n')
const res = await pipeline(work,
  async w => ({ b: await agent(brief(w), { agentType: 'practice-builder', phase: 'Build', label: `build ${w.key}` }) }),
  async (p, w) => {
    let v = null, r = 0
    while (true) {
      r++
      v = await agent(`Review the ${w.kind === 'lab' ? 'module lab' : 'project brief'} "${w.key}" in ${w.dir}/ (round ${r}). Check against its row in ${R}/curriculum/TOPICS.md, the topics it builds on (facts must match their resources.md), CLAUDE.md, and for labs the extensions in ${R}/curriculum/GAP_ANALYSIS.md Step 6. Check it is doable alone, matches the hour estimate, has fallbacks, cost warnings, no secrets in files, and gives no full solution for projects.`,
        { agentType: 'content-reviewer', phase: 'Review', schema: V, label: `review ${w.key} r${r}` })
      if (!v || v.verdict === 'PASS' || r >= 3) break
      await agent(`${brief(w)}\n\nThe files already exist. Fix only these review items, change nothing else, list what you changed:\n${fmt(v.items)}`,
        { agentType: 'practice-builder', phase: 'Review', label: `fix ${w.key} r${r}` })
    }
    return { ...p, v, r }
  },
  async (p, w) => {
    const v = p.v, open = v ? v.items : [], b = open.filter(i => i.severity === 'Blocker').length
    const status = !v ? 'NOT REVIEWED' : v.verdict === 'PASS' ? (open.length ? 'PASS with minor items' : 'PASS') : (b ? 'NEEDS FIX (blockers open)' : 'USABLE (items open, no blockers)')
    await agent(`Write this text exactly to ${w.dir}/review.md (create it). Reply "done".\n-----\n# Review — ${w.key} (2026-11)\n\n- Status: ${status}\n- Rounds: ${p.r}\n- Open items: ${open.length} (Blockers: ${b})\n\n## Open items\n\n${open.length ? fmt(open) : 'None.'}\n\n## Builder notes\n\n${p.b || 'none'}\n`,
      { phase: 'Record', model: 'haiku', label: `record ${w.key}` })
    log(`${w.key}: ${status}`)
    return { key: w.key, status, rounds: p.r, open: open.length, blockers: b }
  })
return res.filter(Boolean)