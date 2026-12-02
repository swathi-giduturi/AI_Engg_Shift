# 14.2 Build: rubric

Grade your own work against your evidence file. A claim with no recorded evidence is "not met". Score each item: met, partly, or not met.

## Must-have

All of these must be met.

### Pipeline

- [ ] The review job runs on pull request events and posts findings as inline comments, or the evidence file says "not run" with a reason.
- [ ] The inline-comment tool is named in `--allowedTools`, and the job does not rely on that being implicit.
- [ ] Workflow `permissions:` are no wider than the job needs. `id-token: write` is there only because the action needs it.
- [ ] The permission mode is set explicitly in every job. It is not left at the action's default.
- [ ] Every job has `timeout-minutes`, `--max-turns`, `--max-budget-usd` and a `concurrency` group.
- [ ] A push is denied by an explicit rule.
- [ ] The API key is read from a GitHub Secret. It appears nowhere in the repository.
- [ ] The test-proposal job cannot edit, write or run commands, and reads its output with a fallback for an empty value.
- [ ] The docs job runs the project's own tests in a step outside the agent, and opens the pull request only when they pass.
- [ ] The docs job uses a fixed branch name, and nothing auto-merges anywhere.
- [ ] The model is pinned with `--model`, and the ID was verified.

### Hooks

- [ ] A block hook uses exit 2, with a message that says what to do instead.
- [ ] The block hook catches at least two spellings of one dangerous command.
- [ ] A log hook with no matcher records every tool call, and records the tool name only. The log is outside the repository or ignored.
- [ ] A post-edit hook exists.
- [ ] Automated tests pipe sample JSON into each script and check the exit codes. They pass.
- [ ] You saw a hook fire in a real `claude` session.
- [ ] The evidence file says whether hooks fire inside the pipeline action.

### Approvals

- [ ] The gate has trigger, display, decision and fallback.
- [ ] The never-replies test proves a deny. The gate fails closed.
- [ ] Refusal and no reply give different messages and different log lines.
- [ ] A retry cap in code stops repeated asks after a refusal.
- [ ] The human is shown the exact command or payload.
- [ ] A hook or deny rule holds the must-never rules. The gate is not the only guard.
- [ ] The pipeline path uses `dontAsk` (or the verified alternative) with a short allow list.
- [ ] `assist apply-tests` writes only after a yes, and writes nothing after a no.

### Honesty

- [ ] `docs/limits.md` lists every limit, with what it cannot protect against.
- [ ] `docs/evidence.md` records each check, with failures, and "not run" where applicable.
- [ ] Each open question from the README has a recorded finding.
- [ ] Total spend is recorded and under your limit.

## Quality

Aim for most of these.

- [ ] The build matches the 14.1 design, or each change is explained.
- [ ] Each job is built and tested alone before the next is added.
- [ ] The tool list per job is the smallest that works. You added tools one at a time.
- [ ] Hook scripts are fast and have a `timeout` set below the default.
- [ ] The deny messages tell the agent what to do instead.
- [ ] The log hook and the gate log outcomes without inputs that could hold secrets.
- [ ] The findings are short: top N, with file and line.
- [ ] A short `CLAUDE.md` with house rules, and nothing in it that must hold by force.
- [ ] Code for the gate and hooks has clear names and small functions.
- [ ] Setup steps are written so someone else can follow them.

## Gaps to look for

### Architecture

- The model decides something your code could decide, such as which files to read, with no reason.
- A pipeline step trusts the agent's word that tests pass.
- Review job made a required check on its own. A fork skip or a draft skip can then pass with no review.
- Approval gate placed where nobody is present, so the job hangs or silently allows.
- Approvals described in the design but no place in the build where a person actually decides.
- The gate is the only guard on a rule that must always hold.
- Two jobs share one concurrency group by mistake and cancel each other.
- The docs job and the review job each define their own copy of the same rules. They drift apart.

### Code

- Hook uses `exit 1` to block.
- Hook matches one spelling of a command, for example only `rm -rf`.
- Script is not executable, or `jq` is missing and the failure is silent.
- A hook mixes exit 2 and JSON output.
- `permissionDecision` placed at the top level of hook JSON instead of inside `hookSpecificOutput`.
- An `Edit|Write` hook treated as covering shell writes.
- Gate returns allow without `updated_input`.
- Gate changes the input after the human approved it.
- Gate tested only with a yes approver.
- `structured_output` read without a fallback.
- Missing space before `*` in a rule.
- Old action names: `@beta`, `direct_prompt`, `mode`.
- A `Stop` hook that can block forever, with no check of `stop_hook_active`.

### Security

- Auto mode treated as a boundary.
- Broad rules: bare `Bash`, `Write`, or `Bash(git:*)`.
- Tools granted to make an error go away, with no reason.
- A key in a workflow file, a log or git history. If it happened, was it revoked?
- `show_full_output` left on.
- Fork pull requests enabled, or `allowed_non_write_users` set, without a reason.
- A pull request path that lets the pull request rewrite the agent's own rules.
- Logs that record whole tool inputs.
- The docs job given `contents: write` without noting why, and without a human gate on the result.
- Commits are unsigned and no note says so.
- A hook that runs with full user permissions, and was not reviewed like any script.

### Performance

- A job with no `--max-turns`, no timeout or no budget cap.
- A budget cap set at the amount you can afford, not below it.
- No `concurrency` with `cancel-in-progress` on the review job, so rapid updates pile up runs.
- A long `CLAUDE.md`. It is read on every run.
- A request that is not specific, so the agent reads far more than it needs.
- A schedule more often than the team can review.
- A hook slow enough to delay every tool call.
- Evidence of cost recorded for no job, so you cannot say what a week costs.
