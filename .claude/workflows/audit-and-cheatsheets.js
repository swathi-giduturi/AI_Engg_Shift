export const meta = {
  name: 'audit-and-cheatsheets',
  description: 'Audit every module for depth and breadth, and write a cheat sheet for every topic',
  phases: [
    { title: 'Plan', detail: 'read the topic list' },
    { title: 'Audit', detail: 'one auditor per module, read-only' },
    { title: 'Synthesis', detail: 'write curriculum/DEPTH_AUDIT.md' },
    { title: 'Cheat sheets', detail: 'one cheat sheet per topic', model: 'sonnet' },
    { title: 'Check', detail: 'check each cheat sheet against its lesson', model: 'haiku' },
  ],
}

const ROOT = (args && args.root) || '.'   // optional: args.root = absolute path of this project folder

const ROWS = {
  type: 'object',
  properties: { topics: { type: 'array', items: { type: 'object', properties: {
    id: { type: 'string' }, moduleFolder: { type: 'string' }, topicFolder: { type: 'string' }, title: { type: 'string' },
  }, required: ['id', 'moduleFolder', 'topicFolder', 'title'] } } },
  required: ['topics'],
}

const AUDIT = {
  type: 'object',
  properties: {
    module: { type: 'string' },
    summary: { type: 'string' },
    topics: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string' },
      depth: { type: 'string', enum: ['Deep', 'Adequate', 'Thin'] },
      breadth: { type: 'string', enum: ['Complete', 'Minor gaps', 'Major gaps'] },
      strengths: { type: 'string' },
      missingSubtopics: { type: 'array', items: { type: 'string' } },
      shallowSections: { type: 'array', items: { type: 'string' } },
      practiceGaps: { type: 'array', items: { type: 'string' } },
      priority: { type: 'string', enum: ['High', 'Medium', 'Low', 'None'] },
    }, required: ['id', 'depth', 'breadth', 'strengths', 'missingSubtopics', 'shallowSections', 'practiceGaps', 'priority'] } },
    moduleGaps: { type: 'array', items: { type: 'string' } },
  },
  required: ['module', 'summary', 'topics', 'moduleGaps'],
}

const CHECK = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, problems: { type: 'array', items: { type: 'string' } } },
  required: ['ok', 'problems'],
}

phase('Plan')
const plan = await agent(
  `Read ${ROOT}/curriculum/TOPICS.md. From the table "Topics and project milestones", return every row whose Type is "type: topic" ` +
  `(about 87; leave out "type: project"). Copy ID, module folder, topic folder and title exactly (strip backticks). Keep table order.`,
  { phase: 'Plan', schema: ROWS, model: 'sonnet', label: 'read topic list' })
const topics = plan ? plan.topics : []
log(`${topics.length} topics`)
const modules = [...new Set(topics.map(t => t.moduleFolder))]

const auditJob = async () => {
  const audits = await parallel(modules.map(m => () => {
    const ts = topics.filter(t => t.moduleFolder === m)
    return agent(
      `You are auditing learning content for depth and breadth. Workspace: ${ROOT}. Read-only: do not edit any file.\n` +
      `Module folder: ${ROOT}/lessons/${m}/. Topics: ${ts.map(t => `${t.id} ${t.title} (${t.topicFolder})`).join('; ')}.\n` +
      `For context read each topic's row (outcome, prerequisites, JD IDs) in ${ROOT}/curriculum/TOPICS.md, ${ROOT}/curriculum/JD.md, and the ` +
      `module's section of ${ROOT}/ROADMAP.md. The learner studies alone, from scratch, and wants to reach senior AI Agent Engineer level.\n` +
      `For each topic read lesson.md fully, and skim resources.md, lab.md, exercise.md, debug.md, quiz.md and interview.md. Judge:\n` +
      `- Depth: are mechanisms explained with internals, exact parameters, edge cases, failure modes and production concerns, or only at overview level?\n` +
      `- Breadth: compared with what a practitioner must know for this topic (the official docs' coverage and what interviews ask), which ` +
      `subtopics are missing or only named? Be specific, e.g. "no coverage of tool_choice 'none'", not "could be deeper".\n` +
      `- Practice: does the practice ladder actually exercise every important subtopic?\n` +
      `Also note gaps that span the module. Rate honestly; "Deep/Complete" only when you would hand it to a senior interviewer as-is. ` +
      `You may open official documentation pages to confirm what the topic's full scope is. Mark anything you did not confirm as your judgment.`,
      { phase: 'Audit', schema: AUDIT, label: `audit ${m}` })
  }))
  const ok = audits.filter(Boolean)
  phase('Synthesis')
  await agent(
    `Write ${ROOT}/curriculum/DEPTH_AUDIT.md from these module audits (JSON below). Sections: 1) Verdict in plain English: is the course covered ` +
    `with finer details or not, overall and per module (a table: module, topics Deep/Adequate/Thin, Complete/Minor/Major gaps). ` +
    `2) Priority fix list: every High-priority topic with its missing subtopics and shallow sections, then Medium. 3) Per-topic table for all ` +
    `topics: ID, depth, breadth, priority, one-line note. 4) Cross-module gaps. 5) What the audit could not judge. ` +
    `Copy findings faithfully; do not add new ones. Write only this file. Reply with a 5-line summary: counts of Deep/Adequate/Thin and High/Medium priority.\n\n` +
    JSON.stringify(ok), { phase: 'Synthesis', label: 'write DEPTH_AUDIT.md' })
  return ok
}

const sheetJob = () => pipeline(
  topics,
  async (t) => {
    const dir = `${ROOT}/lessons/${t.moduleFolder}/${t.topicFolder}/`
    await agent(
      `Write a cheat sheet for topic ${t.id} "${t.title}" to ${dir}cheatsheet.md. Sources: ${dir}lesson.md (main), resources.md, solution.md, ` +
      `quiz.md and interview.md in the same folder. Purpose: revision and quick reference for a learner who has studied the lesson.\n` +
      `Format, in this order, aiming for about 1 to 2 printed pages:\n` +
      `1. Title line and a one-sentence "what it is".\n2. Key terms: a table, term and one-line meaning.\n` +
      `3. How it works: 4 to 8 numbered steps, or a small Mermaid or text diagram copied or simplified from the lesson.\n` +
      `4. Syntax and commands: the exact function names, parameters, config keys, commands and file paths the topic uses, in short code blocks ` +
      `(snippets of at most about 10 lines, taken from the lesson or solution, not new code).\n` +
      `5. Decision rules: "use X when..., not when..." bullets.\n6. Common mistakes: mistake → fix, one line each.\n` +
      `7. Numbers and limits worth remembering (only if the lesson or resources state them, with the source).\n` +
      `8. Interview one-liners: 5 short questions with crisp answers.\n9. Links: the 3 most useful URLs from resources.md.\n` +
      `Rules: use only facts that appear in the source files; never add facts from memory; keep the lesson's labels (Established/Emerging/Experimental, ` +
      `"not run by the content team"). Plain English, terse. Write only this one file.`,
      { phase: 'Cheat sheets', model: 'sonnet', label: `sheet ${t.id}` })
    return dir
  },
  async (dir, t) => {
    let c = await agent(
      `Compare ${dir}cheatsheet.md with ${dir}lesson.md and ${dir}resources.md. Pass only if all 9 sections are present and every fact, ` +
      `name, parameter, command and number in the cheat sheet also appears in lesson.md or resources.md (same meaning). Read-only. List each problem precisely.`,
      { phase: 'Check', schema: CHECK, model: 'haiku', label: `check ${t.id}` })
    if (c && !c.ok) {
      await agent(`Fix ${dir}cheatsheet.md. A check against ${dir}lesson.md and ${dir}resources.md found these problems; fix only these, ` +
        `removing anything not supported by those files:\n- ${c.problems.join('\n- ')}`,
        { phase: 'Cheat sheets', model: 'sonnet', label: `fix sheet ${t.id}` })
    }
    return { id: t.id, ok: c ? c.ok : null, problems: c ? c.problems.length : null }
  }
)

const [audits, sheets] = await parallel([auditJob, sheetJob])
const s = (sheets || []).filter(Boolean)
log(`Cheat sheets: ${s.length}/${topics.length}; passed first check: ${s.filter(x => x.ok).length}`)
return {
  modulesAudited: (audits || []).length,
  sheets: s.length,
  sheetsFixed: s.filter(x => x.ok === false).map(x => x.id),
  missingSheets: topics.filter(t => !s.find(x => x.id === t.id)).map(t => t.id),
}
