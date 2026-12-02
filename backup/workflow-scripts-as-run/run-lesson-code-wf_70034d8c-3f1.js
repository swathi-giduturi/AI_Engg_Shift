export const meta = {
  name: 'run-lesson-code',
  description: 'Run the offline Python code of every topic and module lab in an isolated venv and record what passed',
  phases: [
    { title: 'Plan', detail: 'list topic and lab folders', model: 'haiku' },
    { title: 'Run', detail: 'one runner per folder, offline code only', model: 'haiku' },
    { title: 'Report', detail: 'write curriculum/CODE_CHECK.md', model: 'sonnet' },
  ],
}

const ROOT = '/Users/coschool/Documents/Agentic_AI_engg'
const S = '/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun'
const PY = `${S}/.venv/bin/python`

const DIRS = { type: 'object', properties: { folders: { type: 'array', items: { type: 'string' } } }, required: ['folders'] }
const RESULT = {
  type: 'object',
  properties: {
    folder: { type: 'string' },
    samplesFound: { type: 'integer' },
    ran: { type: 'integer' },
    passed: { type: 'integer' },
    failed: { type: 'integer' },
    syntaxOnly: { type: 'integer' },
    skipped: { type: 'integer' },
    failures: { type: 'array', items: { type: 'object', properties: {
      file: { type: 'string' }, where: { type: 'string' }, error: { type: 'string' }, likelyCause: { type: 'string' },
    }, required: ['file', 'where', 'error', 'likelyCause'] } },
    notes: { type: 'string' },
  },
  required: ['folder', 'samplesFound', 'ran', 'passed', 'failed', 'syntaxOnly', 'skipped', 'failures', 'notes'],
}

phase('Plan')
const plan = await agent(
  `Use Glob on ${ROOT}/lessons/*/*/lesson.md and ${ROOT}/lessons/*/module-lab/lab.md. Return the list of their parent folders as paths ` +
  `relative to ${ROOT} (for example "lessons/02-claude-api/2.2-tool-use-agent-loop" and "lessons/02-claude-api/module-lab"), sorted. ` +
  `There should be 87 topic folders and 13 module-lab folders. Do not leave any out.`,
  { phase: 'Plan', schema: DIRS, model: 'haiku', label: 'list folders' })
const folders = plan ? plan.folders : []
log(`${folders.length} folders to check`)

const results = await pipeline(folders, async (f, _o, i) => {
  const work = `${S}/work/${f.replace(/[^a-zA-Z0-9.-]/g, '_')}`
  return agent(
    `You are a code runner. Check that the Python code in one learning folder actually works. Folder: ${ROOT}/${f}/ (read-only: never edit ` +
    `any file in it except creating code-check.md at the end).\n\n` +
    `Setup: a ready virtual environment exists. Always run Python as ${PY} . Work only inside ${work}/ (create it with mkdir -p). ` +
    `Never install packages, never use sudo, never run docker, git push, cloud CLIs, curl to external hosts, or anything that deletes files ` +
    `outside ${work}/. No ANTHROPIC_API_KEY is set and you must not set one: do not make real API calls.\n\n` +
    `Steps:\n1. Read the folder's lab.md, solution.md, exercise.md, debug.md and lesson.md (whichever exist; module labs have lab.md, starter.md, solution.md).\n` +
    `2. Find every Python code block that forms a runnable script or module (skip fragments shown only to illustrate one line).\n` +
    `3. Sort each into: OFFLINE (runs with no network and no API key: pure Python, fake/mock clients, tests, the debug task and its fixed version); ` +
    `LIVE (needs the Claude API, another paid API, a cloud account, Docker, or Claude Code itself).\n` +
    `4. OFFLINE: write the files into ${work}/ using the file names the text gives, then run them the way the text says ` +
    `(${PY} file.py, or ${PY} -m pytest -q). Use a 60 second timeout per command (prefix with: timeout 60, or perl -e 'alarm 60; exec @ARGV'). ` +
    `Compare the real output with what the text says you should see. For debug.md: confirm the broken code really shows the stated symptoms, ` +
    `and that solution.md's fixed version runs clean. A sample "passes" only if it runs and the output matches what the text promises.\n` +
    `5. LIVE: do not run. Only check syntax with: ${PY} -m py_compile file.py . Also check that every name imported from the anthropic, ` +
    `mcp, claude_agent_sdk or pydantic packages exists, e.g. ${PY} -c "from anthropic import X". Count these as syntaxOnly; an import or ` +
    `syntax error counts as a failure.\n` +
    `6. If a needed package is not installed, count the sample as skipped and name the package in notes.\n` +
    `7. Write ${ROOT}/${f}/code-check.md: date 2026-11-27, Python version, a table of every sample (source file and section, OFFLINE or LIVE, ` +
    `result: PASS / FAIL / SYNTAX OK / SKIPPED), then for each failure the exact command, the real error text (first 15 lines) and the likely ` +
    `cause. State plainly that LIVE samples were not executed. Report only what you actually ran; never guess a result.\n` +
    `Return the counts and failures.`,
    { phase: 'Run', schema: RESULT, model: 'haiku', label: `run ${f.split('/').slice(-1)[0]}` })
})

const ok = results.filter(Boolean)
phase('Report')
await agent(
  `Write ${ROOT}/curriculum/CODE_CHECK.md from these per-folder code-run results (JSON below). Sections: 1) Summary: totals of samples found, ` +
  `ran, passed, failed, syntax-only, skipped; how many folders had at least one failure; a clear statement that code needing the live Claude API, ` +
  `cloud accounts, Docker or Claude Code was NOT executed, only syntax- and import-checked, and that the runner was a small model (Haiku) so a ` +
  `reported failure may be the runner's mistake and needs a human or stronger-model look before the lesson is changed. 2) Failures table sorted ` +
  `by module: folder, file, where, error (short), likely cause. 3) Per-folder table with all counts. 4) Folders that returned no result: ` +
  `${JSON.stringify(folders.filter((f, i) => !results[i]))}. Copy faithfully, add nothing. Write only this file. Reply with the totals in 4 lines.\n\n` +
  JSON.stringify(ok), { phase: 'Report', model: 'sonnet', label: 'write CODE_CHECK.md' })

const sum = k => ok.reduce((a, r) => a + (r[k] || 0), 0)
return {
  folders: folders.length, reported: ok.length,
  samplesFound: sum('samplesFound'), ran: sum('ran'), passed: sum('passed'), failed: sum('failed'), syntaxOnly: sum('syntaxOnly'), skipped: sum('skipped'),
  foldersWithFailures: ok.filter(r => r.failed > 0).map(r => r.folder),
}
