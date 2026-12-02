export const meta = {
  name: 'build-learning-topics',
  description: 'Build learning topics: research, lesson, practice, review with fix loop, one pipeline per topic',
  whenToUse: 'Build one or many topics from curriculum/TOPICS.md. args: {ids: ["2.2"]} for specific topics, or {ids: [], skip: ["2.2"]} for every topic row except the skipped ones.',
  phases: [
    { title: 'Plan', detail: 'read curriculum/TOPICS.md and pick the topic rows' },
    { title: 'Research', detail: 'resource-researcher writes resources.md', model: 'sonnet' },
    { title: 'Lesson', detail: 'lesson-builder writes lesson.md' },
    { title: 'Practice', detail: 'practice-builder writes the practice set' },
    { title: 'Review', detail: 'content-reviewer verdict, up to 2 fix rounds' },
    { title: 'Record', detail: 'write review.md per topic' },
  ],
}

const ROOT = (args && args.root) || '.'   // optional: args.root = absolute path of this project folder
const ids = (args && Array.isArray(args.ids)) ? args.ids : []
const skip = (args && Array.isArray(args.skip)) ? args.skip : []

const ROWS_SCHEMA = {
  type: 'object',
  properties: {
    topics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          moduleFolder: { type: 'string' },
          topicFolder: { type: 'string' },
          title: { type: 'string' },
          outcome: { type: 'string' },
          prerequisites: { type: 'string' },
          jdIds: { type: 'string' },
        },
        required: ['id', 'moduleFolder', 'topicFolder', 'title', 'outcome', 'prerequisites', 'jdIds'],
      },
    },
  },
  required: ['topics'],
}

const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['PASS', 'FIX'] },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          file: { type: 'string' },
          location: { type: 'string' },
          problem: { type: 'string' },
          fix: { type: 'string' },
          severity: { type: 'string', enum: ['Blocker', 'Should fix', 'Minor'] },
        },
        required: ['file', 'problem', 'fix', 'severity'],
      },
    },
    linksChecked: { type: 'string' },
  },
  required: ['verdict', 'items', 'linksChecked'],
}

phase('Plan')
const want = ids.length
  ? `Return only the rows whose ID is one of: ${ids.join(', ')}.`
  : 'Return every row whose Type is "type: topic" (there should be 79). Leave out rows of "type: project".'
const plan = await agent(
  `Read ${ROOT}/curriculum/TOPICS.md. From the table "Topics and project milestones", ${want} ` +
  `Copy each field exactly as written (strip the backticks from folder names). Keep the table order. Do not drop or merge any row.`,
  { phase: 'Plan', schema: ROWS_SCHEMA, model: 'sonnet', label: 'read topic list' }
)
const all = (plan && plan.topics) ? plan.topics : []
const topics = all.filter(t => !skip.includes(t.id))
log(`${all.length} topic row(s) read, ${topics.length} to build, skipping: ${skip.join(', ') || 'none'}`)

const rowText = t =>
  `Topic row from curriculum/TOPICS.md:\n` +
  `- ID: ${t.id}\n- Title: ${t.title}\n- Outcome: ${t.outcome}\n` +
  `- Prerequisites (IDs): ${t.prerequisites}\n- JD IDs: ${t.jdIds}\n` +
  `- Topic folder: ${ROOT}/lessons/${t.moduleFolder}/${t.topicFolder}/\n` +
  `Workspace root: ${ROOT}. Also read the "Notes for the content team" section at the end of ` +
  `${ROOT}/curriculum/TOPICS.md and apply any note that names this topic ID.\n` +
  `Other topics are being built at the same time by other agents. Work only inside this topic's folder. ` +
  `If a prerequisite topic's folder already has a lesson.md, you may read it to keep names and examples consistent; ` +
  `if it does not exist yet, rely on that topic's row in TOPICS.md and do not wait for it.\n` +
  `Reference example of a finished topic (format and depth to match): ${ROOT}/lessons/02-claude-api/2.2-tool-use-agent-loop/.`

const fmtItems = items => items.map((it, i) =>
  `${i + 1}. [${it.severity}] ${it.file}${it.location ? ' — ' + it.location : ''}: ${it.problem} FIX: ${it.fix}`).join('\n')

const results = await pipeline(
  topics,
  async (t) => {
    const r = await agent(`${rowText(t)}\n\nBuild the resource brief for this one topic. First read ${ROOT}/.claude/agents/resource-researcher.md ` +
      `and use the section list in its Output part (eight sections, including Setup facts and Team advice), even if your starting instructions list fewer.`,
      { agentType: 'resource-researcher', phase: 'Research', label: `research ${t.id}` })
    return { research: r }
  },
  async (prev, t) => {
    const r = await agent(`${rowText(t)}\n\nWrite lesson.md for this one topic from its resources.md.`,
      { agentType: 'lesson-builder', phase: 'Lesson', label: `lesson ${t.id}` })
    return { ...prev, lesson: r }
  },
  async (prev, t) => {
    const r = await agent(`${rowText(t)}\n\nWrite the full practice set for this one topic.`,
      { agentType: 'practice-builder', phase: 'Practice', label: `practice ${t.id}` })
    return { ...prev, practice: r }
  },
  async (prev, t) => {
    let rounds = 0
    let v = null
    while (true) {
      rounds++
      v = await agent(`${rowText(t)}\n\nReview this topic folder. This is review round ${rounds}. ` +
        `Check resources.md too: a statement attributed to a page that the page does not make is a fix item in resources.md.`,
        { agentType: 'content-reviewer', phase: 'Review', schema: VERDICT_SCHEMA, label: `review ${t.id} r${rounds}` })
      if (!v || v.verdict === 'PASS' || rounds >= 3) break
      const list = fmtItems(v.items)
      // resources.md first, because the builders write from it
      if (v.items.some(i => (i.file || '').includes('resources.md'))) {
        await agent(`${rowText(t)}\n\nFix task. The Content Reviewer returned this fix list. Fix only the items that are in resources.md. ` +
          `Re-open the source page before changing a fact. Use the Edit tool if you have it. If you do not have Edit, you are allowed to ` +
          `rewrite your own resources.md with Write: keep every other part of the file exactly as it is and change only the listed items.\n\n${list}`,
          { agentType: 'resource-researcher', phase: 'Review', label: `fix research ${t.id} r${rounds}` })
      }
      await parallel([
        () => agent(`${rowText(t)}\n\nThe Content Reviewer returned this fix list. Fix only the items that are in lesson.md. ` +
          `resources.md may just have been corrected for the same list: re-read it first. If no item is in lesson.md, change nothing.\n\n${list}`,
          { agentType: 'lesson-builder', phase: 'Review', label: `fix lesson ${t.id} r${rounds}` }),
        () => agent(`${rowText(t)}\n\nThe Content Reviewer returned this fix list. Fix only the items that are in your practice files ` +
          `(lab, exercise, debug, solution, rubric, quiz, interview). Items in resources.md or lesson.md are not yours: leave them.\n\n${list}`,
          { agentType: 'practice-builder', phase: 'Review', label: `fix practice ${t.id} r${rounds}` }),
      ])
    }
    return { ...prev, verdict: v, rounds }
  },
  async (prev, t) => {
    const v = prev.verdict
    const open = v ? v.items : []
    const blockers = open.filter(i => i.severity === 'Blocker').length
    const status = !v ? 'NOT REVIEWED'
      : (v.verdict === 'PASS' ? (open.length ? 'PASS with minor items' : 'PASS')
        : (blockers ? 'NEEDS FIX (blockers open)' : 'USABLE (items open, no blockers)'))
    const body =
      `# Review record — ${t.id} ${t.title}\n\n` +
      `- Status: ${status}\n- Review rounds: ${prev.rounds}\n- Open items: ${open.length} (Blockers: ${blockers})\n` +
      `- Links checked by reviewer: ${v ? v.linksChecked : 'none'}\n\n` +
      `## Open items\n\n${open.length ? fmtItems(open) : 'None.'}\n\n` +
      `## Notes from the team\n\n- Researcher: ${prev.research || 'no reply'}\n- Lesson Builder: ${prev.lesson || 'no reply'}\n- Practice Builder: ${prev.practice || 'no reply'}\n`
    await agent(`Write the following text, exactly as given, to the file ${ROOT}/lessons/${t.moduleFolder}/${t.topicFolder}/review.md ` +
      `(create or overwrite). Do nothing else. Reply "done".\n\n-----\n${body}`,
      { phase: 'Record', model: 'haiku', label: `record ${t.id}` })
    log(`${t.id} finished: ${status}`)
    return { id: t.id, title: t.title, folder: `lessons/${t.moduleFolder}/${t.topicFolder}`, status, rounds: prev.rounds, openItems: open.length, blockers }
  }
)

const done = results.filter(Boolean)
const failed = topics.filter((t, i) => !results[i]).map(t => t.id)
if (failed.length) log(`Topics that did not finish: ${failed.join(', ')}`)
return { rowsRead: all.length, built: done, failed }
