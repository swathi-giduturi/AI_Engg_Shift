export const meta = {
  name: 'deepen-topics',
  description: 'Deepen existing topics from the depth audit: research, lesson, practice, offline code run, review with fix loop, record',
  whenToUse: 'Close the gaps listed for a topic in curriculum/DEPTH_AUDIT.md and fix real code defects from its code-check.md. args: {ids: ["1.2", "8.4"]}',
  phases: [
    { title: 'Plan', detail: 'read topic rows from curriculum/TOPICS.md' },
    { title: 'Research', detail: 'resource-researcher verifies facts for every audit gap' },
    { title: 'Lesson', detail: 'lesson-builder deepens lesson.md and cheatsheet.md' },
    { title: 'Practice', detail: 'practice-builder extends practice and fixes code defects' },
    { title: 'Run code', detail: 'small model runs the offline code and reports failures' },
    { title: 'Review', detail: 'content-reviewer verdict, up to 2 fix rounds' },
    { title: 'Record', detail: 'update review.md' },
  ],
}

const ROOT = (args && args.root) || '.'   // optional: args.root = absolute path of this project folder
const VENV = (args && args.venv) || '.venv-coderun'   // folder that holds the Python venv used to run lesson code
const ids = (args && Array.isArray(args.ids)) ? args.ids : []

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
    gapsStillOpen: { type: 'array', items: { type: 'string' } },
    linksChecked: { type: 'string' },
  },
  required: ['verdict', 'items', 'gapsStillOpen', 'linksChecked'],
}

const RUN_SCHEMA = {
  type: 'object',
  properties: {
    samplesRun: { type: 'number' }, passed: { type: 'number' },
    failures: {
      type: 'array',
      items: {
        type: 'object',
        properties: { file: { type: 'string' }, where: { type: 'string' }, error: { type: 'string' }, likelyCause: { type: 'string' } },
        required: ['file', 'where', 'error', 'likelyCause'],
      },
    },
    notRun: { type: 'string' },
  },
  required: ['samplesRun', 'passed', 'failures', 'notRun'],
}

phase('Plan')
const plan = await agent(
  `Read ${ROOT}/curriculum/TOPICS.md. From the table "Topics and project milestones", return the rows whose ID is one of: ` +
  `${ids.join(', ')}. Copy each field exactly (strip backticks from folder names).`,
  { phase: 'Plan', schema: ROWS_SCHEMA, model: 'sonnet', label: 'read topic rows' })
const rows = (plan && plan.topics) ? plan.topics : []
const work = ids.map(id => ({ id, row: rows.find(r => r.id === id) })).filter(w => w.row)
if (work.length !== ids.length) log(`WARNING: ${ids.length - work.length} id(s) not found in TOPICS.md`)

const dir = w => `${ROOT}/lessons/${w.row.moduleFolder}/${w.row.topicFolder}`
const ctx = w =>
  `Topic row from curriculum/TOPICS.md:\n- ID: ${w.row.id}\n- Title: ${w.row.title}\n- Outcome: ${w.row.outcome}\n` +
  `- Prerequisites: ${w.row.prerequisites}\n- JD IDs: ${w.row.jdIds}\n- Topic folder: ${dir(w)}/\n` +
  `This topic ALREADY EXISTS. This is a DEEPENING task. The work list is the section headed "#### ${w.row.id} " in ` +
  `${ROOT}/curriculum/DEPTH_AUDIT.md (use Grep to find it, then read only that section): every bullet under "Missing subtopics" and ` +
  `"Shallow sections" must be closed with real teaching depth (mechanism, exact names and parameters, a small example, failure modes), ` +
  `not a one-line mention. The audit's bullets are a work list, not verified facts: verify each against current official documentation. ` +
  `If a bullet cannot be verified from an official or maintainer source, do not invent it: cover what can be verified and state plainly what could not. ` +
  `Quality, depth and breadth come before length or speed. Keep all existing content; change existing text only where it is wrong or would contradict the additions. ` +
  `Use the Edit tool for changes. Mark each added section heading with "(added 2026-11, deepening)".`
const CODEFIX = w =>
  `Also read ${dir(w)}/code-check.md if it exists, and the rows for this folder in ${ROOT}/curriculum/CODE_CHECK.md. ` +
  `Fix failures in YOUR files that are real defects in the text or code (missing imports, snippet that cannot run as printed, wrong expected output, ` +
  `checker false positives, wrong symptom wording, ordering problems). Do NOT "fix" the planted faults of a debug task that fail as designed, ` +
  `and ignore failures caused only by the test machine (port 8000 in use, no API key, no Docker).`

const fmt = xs => xs.map((it, i) =>
  `${i + 1}. [${it.severity}] ${it.file}${it.location ? ' — ' + it.location : ''}: ${it.problem} FIX: ${it.fix}`).join('\n')
const fmtRun = xs => xs.map((f, i) => `${i + 1}. ${f.file} — ${f.where}: ${f.error} (likely cause: ${f.likelyCause})`).join('\n')

const results = await pipeline(
  work,
  async (w) => ({ research: await agent(
    `${ctx(w)}\n\nResearch every bullet in the audit section and update resources.md: add key-facts subsections, reference code, setup facts and resources ` +
    `for each gap, each with the page it came from. Leave verified existing facts unchanged; correct any existing fact you find is now outdated. ` +
    `At the end of your reply list each audit bullet as VERIFIED, PARTLY VERIFIED or NOT VERIFIED. ` +
    `Follow the Output sections in ${ROOT}/.claude/agents/resource-researcher.md.`,
    { agentType: 'resource-researcher', phase: 'Research', label: `research ${w.id}` }) }),
  async (p, w) => ({ ...p, lesson: await agent(
    `${ctx(w)}\n\nDeepen lesson.md from the updated resources.md. Keep the ten-section structure and place new material inside the right sections ` +
    `(concept, architecture and internals, worked example, real-world use, limits and alternatives, common mistakes, explain-it-back, sources). ` +
    `Replace "not covered" or "not verified" statements with the real material where resources.md now has it. ` +
    `Then update cheatsheet.md in the same folder so it includes the key new facts, staying a quick-reference page. ${CODEFIX(w)}`,
    { agentType: 'lesson-builder', phase: 'Lesson', label: `lesson ${w.id}` }) }),
  async (p, w) => ({ ...p, practice: await agent(
    `${ctx(w)}\n\nExtend the practice set to cover the new material: new lab steps, an extra part in exercise.md, a matching solution and rubric items, ` +
    `at least 4 new quiz questions and at least 3 new interview questions at senior level with strong-answer notes. ` +
    `Add a planted fault to debug.md where the new material has a natural common mistake. ` +
    `New code must run offline where possible (stand-ins or mocks for paid APIs), with the expected output shown. ${CODEFIX(w)}`,
    { agentType: 'practice-builder', phase: 'Practice', label: `practice ${w.id}` }) }),
  async (p, w) => {
    const run = await agent(
      `You are a code runner. Do not edit any file under ${ROOT}/lessons except ${dir(w)}/code-check.md.\n` +
      `Folder: ${dir(w)}/. Find the Python code blocks in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md that sit under headings ` +
      `containing "(added 2026-11, deepening)", plus any block named as a failure in ${dir(w)}/code-check.md.\n` +
      `Copy each into a new folder under ${VENV}/deepen/${w.id}/ and run it with ${VENV}/.venv/bin/python (pytest is installed there). ` +
      `Rules: offline only. Never call a paid or live API, never use Docker or cloud CLIs, never install packages. Code that needs those: ` +
      `check syntax with py_compile only and count it under notRun. Port 8000 is busy on this machine: when code binds a port, run a copy on a free port ` +
      `and do not report the port as a failure. A debug task's broken version failing as its text describes is a PASS, not a failure. ` +
      `Put a 60 second limit on every run. Compare printed output with the expected output in the text; a mismatch is a failure.\n` +
      `Then append a section "## Deepening run (2026-11-27)" to ${dir(w)}/code-check.md with counts and a failures table (create the file if missing). ` +
      `Report real results only; if you could not run something, say so.`,
      { phase: 'Run code', schema: RUN_SCHEMA, model: 'haiku', label: `run code ${w.id}` })
    const fails = (run && run.failures) ? run.failures : []
    if (fails.length) {
      const list = fmtRun(fails)
      await parallel([
        () => agent(`${ctx(w)}\n\nA code runner executed the samples and reported the failures below. The runner is a small model: reproduce or re-read each one first, ` +
          `fix only the real defects in lesson.md and cheatsheet.md, and change nothing for false alarms. Reply with what you changed and what you judged a false alarm.\n\n${list}`,
          { agentType: 'lesson-builder', phase: 'Run code', label: `fix code lesson ${w.id}` }),
        () => agent(`${ctx(w)}\n\nA code runner executed the samples and reported the failures below. The runner is a small model: re-read each one first, ` +
          `fix only the real defects in your practice files, and change nothing for false alarms or intended debug faults. Reply with what you changed and what you judged a false alarm.\n\n${list}`,
          { agentType: 'practice-builder', phase: 'Run code', label: `fix code practice ${w.id}` }),
      ])
    }
    return { ...p, run }
  },
  async (p, w) => {
    let rounds = 0, v = null
    while (true) {
      rounds++
      v = await agent(`${ctx(w)}\n\nReview this topic folder after the deepening (round ${rounds}). Check the whole topic, with extra attention to the added material, ` +
        `to contradictions between old and new parts, and to statements attributed to a page that the page does not make (a fix item in resources.md). ` +
        `Then go through the audit section bullet by bullet: any bullet that is still missing or still only a one-line mention, and is not honestly marked as unverifiable, ` +
        `goes in gapsStillOpen and is a "Should fix" item. A confirmed accuracy defect named in the audit that is still present is a Blocker.`,
        { agentType: 'content-reviewer', phase: 'Review', schema: VERDICT_SCHEMA, label: `review ${w.id} r${rounds}` })
      if (!v || v.verdict === 'PASS' || rounds >= 3) break
      const list = fmt(v.items)
      if (v.items.some(i => (i.file || '').includes('resources.md'))) {
        await agent(`${ctx(w)}\n\nFix only the items in resources.md. Re-open the source first. If Edit is unavailable you may rewrite your own resources.md with Write, keeping everything else.\n\n${list}`,
          { agentType: 'resource-researcher', phase: 'Review', label: `fix research ${w.id} r${rounds}` })
      }
      await parallel([
        () => agent(`${ctx(w)}\n\nFix only the items in lesson.md and cheatsheet.md (re-read resources.md first). If none, change nothing.\n\n${list}`,
          { agentType: 'lesson-builder', phase: 'Review', label: `fix lesson ${w.id} r${rounds}` }),
        () => agent(`${ctx(w)}\n\nFix only the items in your practice files. Others are not yours.\n\n${list}`,
          { agentType: 'practice-builder', phase: 'Review', label: `fix practice ${w.id} r${rounds}` }),
      ])
    }
    return { ...p, verdict: v, rounds }
  },
  async (p, w) => {
    const v = p.verdict, open = v ? v.items : []
    const gaps = (v && v.gapsStillOpen) ? v.gapsStillOpen : []
    const blockers = open.filter(i => i.severity === 'Blocker').length
    const status = !v ? 'NOT REVIEWED' : v.verdict === 'PASS' ? (open.length ? 'PASS with minor items' : 'PASS')
      : (blockers ? 'NEEDS FIX (blockers open)' : 'USABLE (items open, no blockers)')
    const run = p.run
    const body = `# Review — ${w.id} ${w.row.title}\n\n## Current status (deepening pass, 2026-11-27)\n\n- Status: ${status}\n- Review rounds: ${p.rounds}\n` +
      `- Open items: ${open.length} (Blockers: ${blockers})\n- Audit gaps still open: ${gaps.length}\n` +
      `- Offline code run: ${run ? `${run.samplesRun} run, ${run.passed} passed, ${run.failures.length} reported failures before fixes; not run: ${run.notRun}` : 'runner gave no result'}\n` +
      `- Links checked: ${v ? v.linksChecked : 'none'}\n\n### Open items\n\n${open.length ? fmt(open) : 'None.'}\n\n` +
      `### Audit gaps still open\n\n${gaps.length ? gaps.map((g, i) => `${i + 1}. ${g}`).join('\n') : 'None.'}\n\n` +
      `### Notes\n\n- Researcher: ${p.research || 'no reply'}\n- Lesson Builder: ${p.lesson || 'no reply'}\n- Practice Builder: ${p.practice || 'no reply'}\n`
    await agent(`Rewrite ${dir(w)}/review.md so the file has exactly this shape: first the NEW BLOCK below, copied exactly; then a line "## History"; ` +
      `then everything the file contains now, unchanged and in its current order, with its old top-level title line removed and any existing "## History" heading line removed ` +
      `(keep the content that was under it). Read the file first. Do not drop or shorten any old content. Reply "done".\n\n-----NEW BLOCK-----\n${body}`,
      { phase: 'Record', model: 'sonnet', label: `record ${w.id}` })
    log(`${w.id} deepened: ${status}, gaps open ${gaps.length}`)
    return { id: w.id, status, rounds: p.rounds, openItems: open.length, blockers, gapsStillOpen: gaps.length, codeFailures: run ? run.failures.length : null }
  })

const done = results.filter(Boolean)
return { deepened: done, failed: work.filter((w, i) => !results[i]).map(w => w.id) }
