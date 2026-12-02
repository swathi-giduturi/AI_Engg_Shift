export const meta = {
  name: 'finish-pending-content',
  description: 'Write the use case catalogue and START_HERE guide, and clean up review records with conflicting status lines',
  phases: [
    { title: 'Write', detail: 'use case catalogue, start-here guide, review record cleanup' },
    { title: 'Check', detail: 'independent check of each output, one fix round' },
    { title: 'Done', detail: 'write the completion marker' },
  ],
}

const ROOT = '/Users/coschool/Documents/Agentic_AI_engg'
const reviewFiles = args.reviewFiles

const CHECK = {
  type: 'object',
  properties: {
    ok: { type: 'boolean' },
    problems: { type: 'array', items: { type: 'string' } },
  },
  required: ['ok', 'problems'],
}

const jobs = [
  {
    key: 'use-cases',
    write:
      `Workspace: ${ROOT}. Fill ${ROOT}/USE_CASE_CATALOGUE.md (keep its heading and table columns). ` +
      `Read MASTER.md (Project-based learning section and "How to begin" step 4), curriculum/JD.md, ROADMAP.md, and the three project READMEs in ` +
      `lessons/07-project-1-agentic-qa-platform/, lessons/12-project-3-enterprise-knowledge-agent/, lessons/14-project-2-developer-assistant/.\n` +
      `Write at least 15 realistic enterprise use cases for agentic systems, spread across QA and testing, software delivery, internal knowledge, ` +
      `customer operations, security and compliance, data and analytics, and regulated industries (healthcare, finance, life sciences).\n` +
      `For each row: business problem; who uses it; the design that fits (plain workflow, single agent, or multi-agent) and why the simpler options ` +
      `are or are not enough (MASTER.md: do not use multi-agent when a simpler design is better; at least 4 rows should conclude a plain workflow or ` +
      `single agent is the right answer); main tools and MCP integrations; key risks and guardrails; how success is measured; related project and roadmap topic IDs.\n` +
      `After the table, add a short section ranking which use cases best support the three projects and which make good portfolio pieces, with reasons. ` +
      `Do not invent statistics, customer names or market figures. Plain English, define terms on first use. Write only this file.`,
    check:
      `Check ${ROOT}/USE_CASE_CATALOGUE.md against ${ROOT}/MASTER.md. Pass only if: at least 15 use cases; every row has all columns filled; ` +
      `at least 4 rows conclude a plain workflow or single agent; no invented statistics, company names or figures; topic IDs exist in ${ROOT}/curriculum/TOPICS.md; ` +
      `each design choice gives a real reason. List each problem precisely.`,
  },
  {
    key: 'start-here',
    write:
      `Workspace: ${ROOT}. Write a new file ${ROOT}/START_HERE.md: the handover guide for a learner who will study alone and may later reopen this ` +
      `folder from a different Claude account. Read MASTER.md, CLAUDE.md, ROADMAP.md, curriculum/TOPICS.md, LEARNING_PROGRESS.md, DECISIONS.md, ` +
      `TEAM_BLUEPRINT.md, the files in .claude/agents/ and .claude/skills/, and list .claude/workflows/. Look at one topic folder ` +
      `(lessons/01-foundations/1.1-python-environment/), one module lab and one project README to describe them accurately.\n` +
      `Sections: 1) What this folder is (two short paragraphs). 2) Your first hour: exact steps to begin topic 1.1. 3) How to study one topic: the order ` +
      `of the files (lesson, lab, exercise, debug, solution, rubric, quiz, interview), when to read solution.md, how to read review.md open items, and the ` +
      `completion rule. 4) Folder map: what each top-level file and folder holds. 5) Where the module labs and project briefs are and when to do them. ` +
      `6) Tracking your progress: which files you update and how. 7) Using the agent team later: what each agent does, how to call /team, how to rerun ` +
      `the two workflow scripts in .claude/workflows/ and with what args (read the scripts' meta and args handling to get this right), and that the whole ` +
      `folder including the hidden .claude folder must be copied. 8) What was never verified: no code was run by the content team; model IDs, prices and ` +
      `package versions were checked on 2026-11-25/26 and may change; some doc pages were read only in part; reviews were done by AI, not a person. ` +
      `9) Cost and safety notes: API calls cost money, never put keys in files, approve anything that publishes or pushes.\n` +
      `Be accurate to what is actually on disk. Plain English, short sentences. Write only this file.`,
    check:
      `Check ${ROOT}/START_HERE.md against what is on disk in ${ROOT}. Pass only if every file, folder, agent, skill, script name and command it ` +
      `mentions exists and is described correctly (open them to confirm), the workflow args it shows match the scripts in ${ROOT}/.claude/workflows/, ` +
      `and all nine sections are present. List each problem precisely.`,
  },
  {
    key: 'review-cleanup',
    write:
      `Workspace: ${ROOT}. These review records have more than one "- Status:" line because a later review or extension block was appended below an ` +
      `out-of-date header:\n${reviewFiles.map(f => `- ${ROOT}/${f}`).join('\n')}\n\n` +
      `For each file: read the whole file; work out the CURRENT status, round count and open items, which come from the most recent review block ` +
      `(normally the last one in the file). Then edit the file so that the top header shows only the current Status, Review rounds, Open items ` +
      `(with blocker count) and Links checked, and the "## Open items" list right below it holds only the items still open now. Move all older ` +
      `blocks, statuses and resolved items under a new final section "## History", unchanged, oldest first. Do not change any wording of review ` +
      `findings and do not delete information. Exactly one "- Status:" line must remain outside the History section. ` +
      `If a status says something like "blocker resolved", write the standard form: "PASS with minor items", "USABLE (items open, no blockers)", ` +
      `"NEEDS FIX (blockers open)" or "PASS", choosing by the open items that remain. Edit only these files. ` +
      `Reply with one line per file: path, current status, open item count.`,
    check:
      `Check these review records:\n${reviewFiles.map(f => `- ${ROOT}/${f}`).join('\n')}\n\nPass only if, in each file, exactly one "- Status:" ` +
      `line appears before any "## History" heading; it uses one of the standard forms (PASS / PASS with minor items / USABLE (items open, no blockers) / ` +
      `NEEDS FIX (blockers open)); it matches the most recent review block in History; the open items listed at the top are consistent with that status; ` +
      `and no review finding was deleted. Also compare each file's current status with its row in ${ROOT}/LEARNING_PROGRESS.md and list any mismatch. ` +
      `List each problem precisely, with the file path.`,
  },
]

phase('Write')
const results = await pipeline(
  jobs,
  async (j) => {
    const r = await agent(j.write, { phase: 'Write', label: `write ${j.key}` })
    return { write: r }
  },
  async (prev, j) => {
    let c = await agent(j.check, { phase: 'Check', schema: CHECK, label: `check ${j.key}` })
    if (c && !c.ok) {
      await agent(`${j.write}\n\nThe file(s) already exist. An independent check found these problems. Fix only these, editing in place:\n- ${c.problems.join('\n- ')}`,
        { phase: 'Check', label: `fix ${j.key}` })
      c = await agent(j.check, { phase: 'Check', schema: CHECK, label: `recheck ${j.key}` })
    }
    return { key: j.key, ok: c ? c.ok : false, problems: c ? c.problems : ['check did not run'], write: prev.write }
  }
)

phase('Done')
const summary = results.filter(Boolean)
const lines = summary.map(r => `- ${r.key}: ${r.ok ? 'OK' : 'open problems: ' + r.problems.join(' | ')}`).join('\n')
await agent(`Write the following text, exactly as given, to ${ROOT}/curriculum/.pending-jobs-done (create or overwrite). Do nothing else. Reply "done".\n\n` +
  `finish-pending-content completed\n${lines}\n`, { phase: 'Done', model: 'haiku', label: 'write marker' })
return summary
