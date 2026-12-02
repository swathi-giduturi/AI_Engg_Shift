export const meta = {
  name: 'build-learning-topics',
  description: 'Build learning topics: research, lesson, practice, review with fix loop, one pipeline per topic',
  whenToUse: 'Build one or many topics from curriculum/TOPICS.md. args: {ids: ["2.2"]} for specific topics, or {ids: []} for every topic row.',
  phases: [
    { title: 'Plan', detail: 'read curriculum/TOPICS.md and pick the topic rows' },
    { title: 'Research', detail: 'resource-researcher writes resources.md', model: 'sonnet' },
    { title: 'Lesson', detail: 'lesson-builder writes lesson.md' },
    { title: 'Practice', detail: 'practice-builder writes the practice set' },
    { title: 'Review', detail: 'content-reviewer verdict, up to 2 fix rounds' },
    { title: 'Record', detail: 'write review.md per topic' },
  ],
}

const ROOT = '/Users/coschool/Documents/Agentic_AI_engg'
const ids = (args && Array.isArray(args.ids)) ? args.ids : []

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
  : 'Return every row whose Type is "type: topic". Leave out rows of "type: project".'
const plan = await agent(
  `Read ${ROOT}/curriculum/TOPICS.md. From the table "Topics and project milestones", ${want} ` +
  `Copy each field exactly as written (strip the backticks from folder names). Keep the table order.`,
  { phase: 'Plan', schema: ROWS_SCHEMA, model: 'haiku', label: 'read topic list' }
)
const topics = (plan && plan.topics) ? plan.topics : []
log(`${topics.length} topic(s) to build`)
if (ids.length && topics.length !== ids.length) log(`WARNING: asked for ${ids.length} IDs, found ${topics.length}`)

const rowText = t =>
  `Topic row from curriculum/TOPICS.md:\n` +
  `- ID: ${t.id}\n- Title: ${t.title}\n- Outcome: ${t.outcome}\n` +
  `- Prerequisites (IDs): ${t.prerequisites}\n- JD IDs: ${t.jdIds}\n` +
  `- Topic folder: ${ROOT}/lessons/${t.moduleFolder}/${t.topicFolder}/\n` +
  `Workspace root: ${ROOT}. Also read the "Notes for the content team" section at the end of ` +
  `${ROOT}/curriculum/TOPICS.md and apply any note that names this topic ID.`

const fmtItems = items => items.map((it, i) =>
  `${i + 1}. [${it.severity}] ${it.file}${it.location ? ' — ' + it.location : ''}: ${it.problem} FIX: ${it.fix}`).join('\n')

const results = await pipeline(
  topics,
  // 1. research
  async (t) => {
    const r = await agent(`${rowText(t)}\n\nBuild the resource brief for this one topic.`,
      { agentType: 'resource-researcher', phase: 'Research', label: `research ${t.id}` })
    return { research: r }
  },
  // 2. lesson
  async (prev, t) => {
    const r = await agent(`${rowText(t)}\n\nWrite lesson.md for this one topic from its resources.md.`,
      { agentType: 'lesson-builder', phase: 'Lesson', label: `lesson ${t.id}` })
    return { ...prev, lesson: r }
  },
  // 3. practice
  async (prev, t) => {
    const r = await agent(`${rowText(t)}\n\nWrite the full practice set for this one topic.`,
      { agentType: 'practice-builder', phase: 'Practice', label: `practice ${t.id}` })
    return { ...prev, practice: r }
  },
  // 4. review with up to 2 fix rounds
  async (prev, t) => {
    let rounds = 0
    let v = null
    while (true) {
      rounds++
      v = await agent(`${rowText(t)}\n\nReview this topic folder. This is review round ${rounds}.`,
        { agentType: 'content-reviewer', phase: 'Review', schema: VERDICT_SCHEMA, label: `review ${t.id} r${rounds}` })
      if (!v || v.verdict === 'PASS' || rounds >= 3) break
      const list = fmtItems(v.items)
      await parallel([
        () => agent(`${rowText(t)}\n\nThe Content Reviewer returned this fix list. Fix only the items that are in lesson.md. ` +
          `If none are in lesson.md, change nothing.\n\n${list}`,
          { agentType: 'lesson-builder', phase: 'Review', label: `fix lesson ${t.id} r${rounds}` }),
        () => agent(`${rowText(t)}\n\nThe Content Reviewer returned this fix list. Fix only the items that are in your practice files ` +
          `(lab, exercise, debug, solution, rubric, quiz, interview). If an item is in resources.md, you cannot fix it: leave it.\n\n${list}`,
          { agentType: 'practice-builder', phase: 'Review', label: `fix practice ${t.id} r${rounds}` }),
      ])
    }
    return { ...prev, verdict: v, rounds }
  },
  // 5. record
  async (prev, t) => {
    const v = prev.verdict
    const open = v ? v.items : []
    const blockers = open.filter(i => i.severity === 'Blocker').length
    const status = !v ? 'NOT REVIEWED' : (v.verdict === 'PASS' ? (open.length ? 'PASS with minor items' : 'PASS') : 'NEEDS FIX')
    const body =
      `# Review record — ${t.id} ${t.title}\n\n` +
      `- Status: ${status}\n- Review rounds: ${prev.rounds}\n- Open items: ${open.length} (Blockers: ${blockers})\n` +
      `- Links checked by reviewer: ${v ? v.linksChecked : 'none'}\n\n` +
      `## Open items\n\n${open.length ? fmtItems(open) : 'None.'}\n\n` +
      `## Notes from the team\n\n- Researcher: ${prev.research || 'no reply'}\n- Lesson Builder: ${prev.lesson || 'no reply'}\n- Practice Builder: ${prev.practice || 'no reply'}\n`
    await agent(`Write the following text, exactly as given, to the file ${ROOT}/lessons/${t.moduleFolder}/${t.topicFolder}/review.md ` +
      `(create or overwrite). Do nothing else. Reply "done".\n\n-----\n${body}`,
      { phase: 'Record', model: 'haiku', label: `record ${t.id}` })
    return { id: t.id, title: t.title, folder: `lessons/${t.moduleFolder}/${t.topicFolder}`, status, rounds: prev.rounds, openItems: open.length, blockers }
  }
)

const done = results.filter(Boolean)
const failed = topics.filter((t, i) => !results[i]).map(t => t.id)
if (failed.length) log(`Topics that did not finish: ${failed.join(', ')}`)
return { built: done, failed }
