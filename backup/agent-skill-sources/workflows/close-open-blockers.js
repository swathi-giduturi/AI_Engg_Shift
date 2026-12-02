export const meta = {
  name: 'close-open-blockers',
  description: 'Close the open review items (blockers first) in topics left at NEEDS FIX, then re-review and update review.md',
  whenToUse: 'After a build or deepening run leaves topics with blockers. args: {folders: ["01-foundations/1.5-calling-http-apis"]}',
  phases: [
    { title: 'Fix sources', detail: 'researcher verifies or corrects the facts behind each open item' },
    { title: 'Fix content', detail: 'lesson and practice builders apply the fixes' },
    { title: 'Re-review', detail: 'reviewer checks each item is closed' },
    { title: 'Record', detail: 'update the status block in review.md' },
  ],
}
const ROOT = (args && args.root) || '.'   // optional: args.root = absolute path of this project folder
const folders = (args && Array.isArray(args.folders)) ? args.folders : []
const DATE = (args && args.date) || 'today'
// args.scope = 'should': work only on [Blocker] and [Should fix] items and leave [Minor] items alone (they stay listed).
const SCOPE = (args && args.scope === 'should')
  ? ` Work ONLY on items marked [Blocker] or [Should fix]. Do not change anything for [Minor] items: leave them exactly as they are.` : ''
const CHECK_SCHEMA = {
  type: 'object',
  properties: {
    blockersOpen: { type: 'number' },
    stillOpen: { type: 'array', items: { type: 'object', properties: {
      severity: { type: 'string', enum: ['Blocker', 'Should fix', 'Minor'] }, file: { type: 'string' }, problem: { type: 'string' }, fix: { type: 'string' } },
      required: ['severity', 'file', 'problem', 'fix'] } },
    closed: { type: 'number' },
    newProblems: { type: 'string' },
  },
  required: ['blockersOpen', 'stillOpen', 'closed', 'newProblems'],
}
const base = f => `Topic folder: ${ROOT}/lessons/${f}/. Read review.md there: the FIRST block whose heading starts "## Current status" lists "Open items", any "Audit gaps still open" and any "New problems from the fixes" ` +
  `(everything below "## History" is old; ignore it). If that first block has no numbered "Open items" list (for example a block about a lesson rewrite), use the nearest superseded block's list instead, and check each item against the current files: an item the rewrite already resolved counts as closed. These items are the work list.${SCOPE} Quality and accuracy come first: never invent a fact, version, output or source. Use Edit for changes; keep all other content.`

const results = await pipeline(
  folders,
  async (f) => ({ research: await agent(
    `${base(f)}\n\nFor every open item that says a statement has no source, contradicts a source, or leaves something "not verified" that an official page states: ` +
    `open the official page, then add or correct the fact in resources.md with its URL. Also fix items filed against resources.md itself. ` +
    `If a page cannot be opened or does not state the claim, say so in resources.md section "Could not verify". Reply with one line per item: SOURCED, CORRECTED or NOT VERIFIABLE.`,
    { agentType: 'resource-researcher', phase: 'Fix sources', label: `sources ${f.split('/')[1]}` }) }),
  async (p, f) => {
    const note = `\n\nThe researcher just updated resources.md and reported:\n${p.research || 'no reply'}`
    const r = await parallel([
      () => agent(`${base(f)}${note}\n\nClose every open item that is in lesson.md or cheatsheet.md, Blockers first, following each item's FIX text and the updated resources.md. ` +
        `Where the researcher says NOT VERIFIABLE, reword the statement as unverified or as content team advice. Reply with one line per item.`,
        { agentType: 'lesson-builder', phase: 'Fix content', label: `lesson ${f.split('/')[1]}` }),
      () => agent(`${base(f)}${note}\n\nClose every open item that is in lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md or interview.md, Blockers first, following each item's FIX text and the updated resources.md. ` +
        `Where the researcher says NOT VERIFIABLE, reword the statement as unverified or as content team advice. Keep exercise, solution and rubric consistent with each other. Reply with one line per item.`,
        { agentType: 'practice-builder', phase: 'Fix content', label: `practice ${f.split('/')[1]}` }),
    ])
    return { ...p, lesson: r[0], practice: r[1] }
  },
  async (p, f) => ({ ...p, check: await agent(
    `${base(f)}\n\nThe team has just tried to close these items. Check each one against the files and, for sourced claims, against the cited page. ` +
    `Return ALL items that are still open (with severity), including any [Minor] items that were deliberately left alone, the number of [Blocker] and [Should fix] items closed, and any new contradiction the fixes introduced (put "none" if none). Do not review the rest of the topic.`,
    { agentType: 'content-reviewer', phase: 'Re-review', schema: CHECK_SCHEMA, label: `check ${f.split('/')[1]}` }) }),
  async (p, f) => {
    const c = p.check
    const open = c ? c.stillOpen : []
    const status = !c ? 'NOT RE-CHECKED' : c.blockersOpen > 0 ? 'NEEDS FIX (blockers open)' : open.length ? 'USABLE (items open, no blockers)' : 'PASS'
    const block = `## Current status (fix round ${(args && args.round) || 1}, ${DATE})\n\n- Status: ${status}\n- Items closed in this round: ${c ? c.closed : 'unknown'}\n` +
      `- Open items: ${open.length} (Blockers: ${c ? c.blockersOpen : 'unknown'})\n- New problems from the fixes: ${c ? c.newProblems : 'not checked'}\n\n### Open items\n\n` +
      `${open.length ? open.map((o, i) => `${i + 1}. [${o.severity}] ${o.file}: ${o.problem} FIX: ${o.fix}`).join('\n') : 'None.'}\n`
    await agent(`Edit ${ROOT}/lessons/${f}/review.md. Insert the NEW BLOCK below, copied exactly, directly after the first title line (the line starting "# Review"). ` +
      `Then move the block that was the first "## Current status ..." block before your insert (up to but not including the line "## History") to directly below the "## History" line, ` +
      `changing its heading from "## Current status (X)" to "### X (superseded)". Do not drop or shorten any content. Reply "done".\n\n-----NEW BLOCK-----\n${block}`,
      { phase: 'Record', model: 'sonnet', label: `record ${f.split('/')[1]}` })
    log(`${f}: ${status}`)
    return { folder: f, status, open: open.length, blockers: c ? c.blockersOpen : null }
  })
return { results: results.filter(Boolean), failed: folders.filter((f, i) => !results[i]) }
