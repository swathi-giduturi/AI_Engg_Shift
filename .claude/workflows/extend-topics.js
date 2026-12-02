export const meta = {
  name: 'extend-topics',
  description: 'Extend existing learning topics with gap-analysis additions: research, lesson, practice, review with fix loop',
  whenToUse: 'Add new material to topics that already exist. args: {items: [{id: "5.6", add: "what to add", rebuildResources: true}]}',
  phases: [
    { title: 'Plan', detail: 'read topic rows from curriculum/TOPICS.md' },
    { title: 'Research', detail: 'resource-researcher adds verified facts for the extension' },
    { title: 'Lesson', detail: 'lesson-builder adds the extension to lesson.md' },
    { title: 'Practice', detail: 'practice-builder extends the practice set' },
    { title: 'Review', detail: 'content-reviewer verdict, up to 2 fix rounds' },
    { title: 'Record', detail: 'append to review.md' },
  ],
}

const ROOT = (args && args.root) || '.'   // optional: args.root = absolute path of this project folder
const items = (args && Array.isArray(args.items)) ? args.items : []

const ROW_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' }, moduleFolder: { type: 'string' }, topicFolder: { type: 'string' },
    title: { type: 'string' }, outcome: { type: 'string' }, prerequisites: { type: 'string' }, jdIds: { type: 'string' },
  },
  required: ['id', 'moduleFolder', 'topicFolder', 'title', 'outcome', 'prerequisites', 'jdIds'],
}
const ROWS_SCHEMA = { type: 'object', properties: { topics: { type: 'array', items: ROW_SCHEMA } }, required: ['topics'] }

const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['PASS', 'FIX'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          file: { type: 'string' }, location: { type: 'string' }, problem: { type: 'string' },
          fix: { type: 'string' }, severity: { type: 'string', enum: ['Blocker', 'Should fix', 'Minor'] },
        },
        required: ['file', 'problem', 'fix', 'severity'],
      },
    },
    linksChecked: { type: 'string' },
  },
  required: ['verdict', 'items', 'linksChecked'],
}

phase('Plan')
const plan = await agent(
  `Read ${ROOT}/curriculum/TOPICS.md. From the table "Topics and project milestones", return the rows whose ID is one of: ` +
  `${items.map(i => i.id).join(', ')}. Copy each field exactly (strip backticks from folder names).`,
  { phase: 'Plan', schema: ROWS_SCHEMA, model: 'sonnet', label: 'read topic rows' })
const rows = (plan && plan.topics) ? plan.topics : []
const work = items.map(it => ({ ...it, row: rows.find(r => r.id === it.id) })).filter(w => w.row)
if (work.length !== items.length) log(`WARNING: ${items.length - work.length} id(s) not found in TOPICS.md`)

const ctx = w =>
  `Topic row from curriculum/TOPICS.md:\n- ID: ${w.row.id}\n- Title: ${w.row.title}\n- Outcome: ${w.row.outcome}\n` +
  `- Prerequisites: ${w.row.prerequisites}\n- JD IDs: ${w.row.jdIds}\n` +
  `- Topic folder: ${ROOT}/lessons/${w.row.moduleFolder}/${w.row.topicFolder}/\n` +
  `This topic ALREADY EXISTS and is complete. This is an EXTENSION task. Add exactly this material:\n` +
  `>>> ${w.add}\n` +
  `Source of the request: ${ROOT}/curriculum/GAP_ANALYSIS.md (find this topic ID there for evidence and course references). ` +
  `Keep all existing content. Add new sections or steps; change existing text only where it would now be wrong or contradict the addition. ` +
  `Use the Edit tool for changes. Mark each added section heading with "(added 2026-11)".`

const fmt = xs => xs.map((it, i) =>
  `${i + 1}. [${it.severity}] ${it.file}${it.location ? ' — ' + it.location : ''}: ${it.problem} FIX: ${it.fix}`).join('\n')

const results = await pipeline(
  work,
  async (w) => ({ research: await agent(
    `${ctx(w)}\n\nResearch the addition and update resources.md. ` +
    (w.rebuildResources
      ? `REBUILD: the existing resources.md may describe an outdated specification. Re-verify every key fact against the current official pages and correct or remove outdated ones, then add the new material. You may rewrite the whole file. `
      : `Add a new key-facts subsection and any new reference code, setup facts and resources for the addition; leave verified existing facts unchanged. `) +
    `Follow the Output sections in ${ROOT}/.claude/agents/resource-researcher.md.`,
    { agentType: 'resource-researcher', phase: 'Research', label: `research+ ${w.id}` }) }),
  async (p, w) => ({ ...p, lesson: await agent(
    `${ctx(w)}\n\nExtend lesson.md with the addition, from the updated resources.md. Keep the ten-section structure: place new material inside the right sections ` +
    `(concept, architecture, example, real-world, limits, mistakes, explain-it-back, sources).` +
    (w.rebuildResources ? ` resources.md was re-verified: correct any lesson statement that no longer matches it.` : ''),
    { agentType: 'lesson-builder', phase: 'Lesson', label: `lesson+ ${w.id}` }) }),
  async (p, w) => ({ ...p, practice: await agent(
    `${ctx(w)}\n\nExtend the practice set for the addition: new lab steps, an extra part in exercise.md, a matching solution and rubric items, ` +
    `2-3 quiz questions and 1-2 interview questions. Add a planted fault to debug.md only if the addition has a natural common mistake.`,
    { agentType: 'practice-builder', phase: 'Practice', label: `practice+ ${w.id}` }) }),
  async (p, w) => {
    let rounds = 0, v = null
    while (true) {
      rounds++
      v = await agent(`${ctx(w)}\n\nReview this topic folder after the extension (round ${rounds}). Check the whole topic, with extra attention to the added material ` +
        `and to contradictions between old and new parts. A statement attributed to a page that the page does not make is a fix item in resources.md.`,
        { agentType: 'content-reviewer', phase: 'Review', schema: VERDICT_SCHEMA, label: `review+ ${w.id} r${rounds}` })
      if (!v || v.verdict === 'PASS' || rounds >= 3) break
      const list = fmt(v.items)
      if (v.items.some(i => (i.file || '').includes('resources.md'))) {
        await agent(`${ctx(w)}\n\nFix only the items in resources.md. Re-open the source first. If Edit is unavailable you may rewrite your own resources.md with Write, keeping everything else.\n\n${list}`,
          { agentType: 'resource-researcher', phase: 'Review', label: `fix research+ ${w.id} r${rounds}` })
      }
      await parallel([
        () => agent(`${ctx(w)}\n\nFix only the items in lesson.md (re-read resources.md first). If none, change nothing.\n\n${list}`,
          { agentType: 'lesson-builder', phase: 'Review', label: `fix lesson+ ${w.id} r${rounds}` }),
        () => agent(`${ctx(w)}\n\nFix only the items in your practice files. Others are not yours.\n\n${list}`,
          { agentType: 'practice-builder', phase: 'Review', label: `fix practice+ ${w.id} r${rounds}` }),
      ])
    }
    return { ...p, verdict: v, rounds }
  },
  async (p, w) => {
    const v = p.verdict, open = v ? v.items : []
    const blockers = open.filter(i => i.severity === 'Blocker').length
    const status = !v ? 'NOT REVIEWED' : v.verdict === 'PASS' ? (open.length ? 'PASS with minor items' : 'PASS')
      : (blockers ? 'NEEDS FIX (blockers open)' : 'USABLE (items open, no blockers)')
    const body = `\n\n---\n\n# Extension review — ${w.id} (2026-11)\n\nAdded: ${w.add}\n\n- Status: ${status}\n- Review rounds: ${p.rounds}\n` +
      `- Open items: ${open.length} (Blockers: ${blockers})\n- Links checked: ${v ? v.linksChecked : 'none'}\n\n## Open items\n\n${open.length ? fmt(open) : 'None.'}\n\n` +
      `## Notes\n\n- Researcher: ${p.research || 'no reply'}\n- Lesson Builder: ${p.lesson || 'no reply'}\n- Practice Builder: ${p.practice || 'no reply'}\n`
    await agent(`Append the following text, exactly as given, to the end of ${ROOT}/lessons/${w.row.moduleFolder}/${w.row.topicFolder}/review.md ` +
      `(create it if missing; do not remove existing content). Reply "done".\n\n-----${body}`,
      { phase: 'Record', model: 'haiku', label: `record+ ${w.id}` })
    log(`${w.id} extended: ${status}`)
    return { id: w.id, status, rounds: p.rounds, openItems: open.length, blockers }
  })

const done = results.filter(Boolean)
return { extended: done, failed: work.filter((w, i) => !results[i]).map(w => w.id) }
