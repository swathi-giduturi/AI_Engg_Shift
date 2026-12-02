# Review — 13.5 Claude Code in a CI pipeline: refactoring, documentation and migration jobs

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 3 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md: Section 3.11 model status table (line 180), row claude-sonnet-5-5 / claude-opus-5-5, column 'Retirement' says 'none listed', but the deprecations page gives tentative dates (Sonnet 5.5 'Not sooner than September 28, 2027'; Opus 5.5 'Not sooner than September 22, 2027'). FIX: Replace 'none listed' with the page's tentative dates and add the same dates to resources.md B13.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md: Section 5.4 cap step and bullet at line 533 say 'Treat a binary change as a reason to stop', but the 5.4 YAML and the lab step 19 copy have no binary check, unlike solution.md Part 2B split.yml (`git diff --numstat | grep -q '^-'`). FIX: Add `if git diff --numstat | grep -q '^-'; then echo "binary change"; exit 1; fi` to the 5.4 cap step and the lab step 19 copy, matching solution.md Part 2B.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md: Part 4 'What to do about it' (line 292): 'For a commit it makes itself, the repository must be checked out on a branch with a remote.' reads as if it refers to the commit create-pull-request makes. The README condition actually applies to commits made by earlier workflow steps. FIX: Reword to: 'If an earlier step commits the changes itself (instead of leaving them uncommitted), the repository must be checked out on a branch with a remote for create-pull-request to pick those commits up.'

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 2 run, 2 passed, 0 reported failures before fixes; not run: Only 2 Python blocks fall under the deepening headings, so nothing was skipped. Not run: 7 bash blocks and 1 text block under deepening headings in lab.md (lines 522, 588, 632, 672, 687, 714, 743, 886) contain Python-looking heredocs or python3 commands. They are not tagged python, so they were out of scope. No named failure blocks existed in code-check.md. Nothing was run live, and no port was bound. The 6 scenarios of check_golden.py passed. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://code.claude.com/docs/en/cli-reference — matched (--max-budget-usd wording, client-side estimate, 'Spend can pass the cap', 'Budget limit reached', v2.1.217; --max-turns 'No limit by default'; --disallowedTools bare-name vs scoped rule; --permission-prompts v2.1.259). https://github.com/peter-evans/create-pull-request — matched ('exits silently' on no diff, 'updated if necessary', 'automatically closed', delete-branch text, branch-suffix and draft values, pull-request-operation values, 'checked out on a branch with a remote', GITHUB_TOKEN trigger limit). https://platform.claude.com/docs/en/about-claude/model-deprecations — matched for lifecycle states, Sonnet 4.5 Retired 2026-11-30 with Bedrock note, Opus 4.5 Deprecated 2026-11-23 / retire 2027-01-22, undated-ID inclusion, 404 not_found_error, 60 days' notice, temperature/top_p/top_k removed in 2026-10-21, Console Usage Export CSV. One mismatch: the lesson says 'none listed' for the 5.5 models' retirement, but the page gives tentative dates (item 2).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md — Section 6, 'Batching a large migration', worked matrix example (lines ~706-752): the step `run: mkdir -p migration-progress && touch "migration-progress/${{ matrix.slug }}.done" && python -m pytest` and the 'Progress, way 1' bullet: The marker file is created on every non-skipped run, even when the agent changed nothing (for example it hit --max-turns or the budget cap). The tests then pass on unchanged code, and create-pull-request opens a PR that contains only `migration-progress/<slug>.done`. Merging it records an unmigrated slice as done. This contradicts the lesson's own no-change rule (sections 3.12 and 5.4: a run with no change should open no PR). It also weakens the bullet's claim that 'a marker only ever reaches the repository inside a PR whose tests passed': tests that pass on unchanged code prove nothing about the migration. FIX: Before the marker step, add a no-change guard like the one in 5.4: `git status --porcelain --untracked-files=all` must be non-empty and must list a path under `${{ matrix.path }}`. Create the marker only when that is true, and skip the PR step otherwise. Alternatively, keep the code as it is and add a bullet that names this failure mode and tells the reviewer to reject a PR whose only change is the marker file.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md — Section 3.11, model status table, row `claude-sonnet-5-5`, `claude-opus-5-5`, column 'Retirement': The table says 'none listed'. The deprecations page (opened 2026-12-01) lists tentative retirement dates for both: claude-sonnet-5-5 'Not sooner than September 28, 2027' and claude-opus-5-5 'Not sooner than September 22, 2027'. This is a statement the page does not make. FIX: Replace 'none listed' with the page's tentative dates: 'not sooner than September 28, 2027' (Sonnet 5.5) and 'not sooner than September 22, 2027' (Opus 5.5). Add the same dates to resources.md B13.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md — Section 5.4, split workflow 'cap' step, and its bullet 'git diff --numstat ... Treat a binary change as a reason to stop': The bullet tells the learner to treat a binary change as a reason to stop, but the 5.4 YAML (and the identical lab step 19 file) has no binary check, so a binary edit passes the cap at 0 lines. The solution's split.yml does have the check (`git diff --numstat | grep -q '^-'`), so the lesson code and the solution code are inconsistent. FIX: Add `if git diff --numstat | grep -q '^-'; then echo "binary change"; exit 1; fi` to the 5.4 cap step and to the lab step 19 copy, matching solution.md Part 2B.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md — Part 4, 'Does the action commit or push on a schedule run?', paragraph 'What to do about it': 'For a commit it makes itself, the repository must be checked out on a branch with a remote.': The wording suggests create-pull-request makes this commit. The README condition ('the repository must be checked out on a branch with a remote') applies to commits made earlier in the workflow that have not been pushed (resources A6: 'self-made commits'), not to the commit the action creates. A learner could read it the wrong way round. FIX: Reword to: 'If an earlier step commits the changes itself (instead of leaving them uncommitted), the repository must be checked out on a branch with a remote for create-pull-request to pick those commits up.'

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/resources.md. Added about 70 key facts (sections 1A–1F), setup facts, 3 reference samples, versions, 8 resources, team advice and could-not-verify items. Each added heading is marked "(added 2026-11, deepening)". I fixed two "could not verify" lines: timeout-minutes default (360) and the --max-budget-usd semantics.

Audit bullets:
1. Action commits/pushes on schedule: PARTLY VERIFIED. Docs are silent. Source code was read only through a summarising fetch tool, and the two files seemed to disagree.
2. Codemods/AST/batching/matrix/progress tracking: PARTLY VERIFIED. jscodeshift, ast-grep, LibCST, the matrix and artifacts are verified. The matrix 256-job limit and the tools' install commands are not.
3. Behaviour-preservation proof: VERIFIED for the tools (characterization tests via Wikipedia, diff-cover, git diff). How to combine them is team advice.
4. Diff-size cap and cost in PR body: PARTLY VERIFIED (git numstat/shortstat, budget flags, PR body inputs verified; the cap script is advice).
5. Least-privilege job split: PARTLY VERIFIED (per-job permissions, needs, artifacts verified; the layout is team advice).
6. Agent runs scoped tests vs no shell: VERIFIED (Bash rule syntax and limits).
7. Library/model migrations, Dependabot/Renovate: PARTLY VERIFIED. Dependabot and the model deprecation page are verified. The Renovate config file name and onboarding PR were not on the page opened. No opened page says either bot can bump a model ID.
8. Idempotency, no-change runs, branch cleanup: VERIFIED. The create-pull-request README was read through a fetch summary.
9. Three kinds of job: PARTLY VERIFIED (tools per kind verified; the three-way split is the lesson's framing).
10. Keeping the change small, mechanism: VERIFIED.
11. --max-budget-usd in claude_args: PARTLY VERIFIED (flag confirmed in CLI reference; behaviour inside the action not run).
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/. Every audit bullet is closed. New sections are tagged "(added 2026-11, deepening)".

Added:
- Per-job-kind mechanics, codemods (jscodeshift, ast-grep, LibCST), and three proofs of unchanged behaviour.
- Dependabot, Renovate and model retirement.
- Idempotency and branch cleanup.
- Bash-rule limits.
- What the action does on a schedule run.
- A three-job workflow split.
- Diff cap, PR body and matrix batching.
- Trade-offs, mistakes 15-22, explain-back prompts 4-6.

Fixed: the timeout default (360) and the budget-flag text. I removed the cheatsheet's confusing bot note.

Unverified, stated in the lesson:
- Whether the action pushes on a schedule run (partly verified).
- `--max-budget-usd` and `dontAsk` inside the action.
- Artifact-action input names.
- `git apply`.
- Install commands.
- The matrix 256-job limit.
- Renovate config.

I did not read CODE_CHECK.md because Grep was disabled. code-check.md reports no failures.
- Practice Builder: 13.5 practice set deepened; all edits are in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/. I ran no code.

- **Inputs:** Grep was disabled, so I read DEPTH_AUDIT.md with Read but did not reach the 13.5 section in the part I read. I worked from lesson.md and resources.md, which already carry the deepening. I did not read the CODE_CHECK.md rows. code-check.md reports 0 failures, so I made no fixes for it.
- **lab.md:** steps 15-21. Offline steps with expected output: diff cap, a codemod stand-in for model-ID swap, golden-master check, workflow-shape checker. Optional: diff-cover, `pull-request-operation` rerun.
- **exercise.md:** Parts C (`golden.py` with a checker) and D (`split.yml`).
- **solution.md:** matching reference answers, plus fault 4 for debug.md.
- **debug.md:** fault 4, `branch-suffix`.
- **rubric.md, quiz.md, interview.md:** new items added. The quiz gains Q11-16 and interview gains Q6-9.
- **Contradiction fixed:** solution.md still said the `timeout-minutes` default was unconfirmed. It now says 360.

The new checkers and scripts are unrun, and diff-cover output is not shown.


## Current status (deepening pass, 2026-11-27)

- Status: NOT REVIEWED
- Review rounds: 1
- Open items: 0 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 2 run, 2 passed, 0 reported failures before fixes; not run: Only 2 Python blocks fall under the deepening headings, so nothing was skipped. Not run: 7 bash blocks and 1 text block under deepening headings in lab.md (lines 522, 588, 632, 672, 687, 714, 743, 886) contain Python-looking heredocs or python3 commands. They are not tagged python, so they were out of scope. No named failure blocks existed in code-check.md. Nothing was run live, and no port was bound. The 6 scenarios of check_golden.py passed. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: none

### Open items

None.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/resources.md. Added about 70 key facts (sections 1A–1F), setup facts, 3 reference samples, versions, 8 resources, team advice and could-not-verify items. Each added heading is marked "(added 2026-11, deepening)". I fixed two "could not verify" lines: timeout-minutes default (360) and the --max-budget-usd semantics.

Audit bullets:
1. Action commits/pushes on schedule: PARTLY VERIFIED. Docs are silent. Source code was read only through a summarising fetch tool, and the two files seemed to disagree.
2. Codemods/AST/batching/matrix/progress tracking: PARTLY VERIFIED. jscodeshift, ast-grep, LibCST, the matrix and artifacts are verified. The matrix 256-job limit and the tools' install commands are not.
3. Behaviour-preservation proof: VERIFIED for the tools (characterization tests via Wikipedia, diff-cover, git diff). How to combine them is team advice.
4. Diff-size cap and cost in PR body: PARTLY VERIFIED (git numstat/shortstat, budget flags, PR body inputs verified; the cap script is advice).
5. Least-privilege job split: PARTLY VERIFIED (per-job permissions, needs, artifacts verified; the layout is team advice).
6. Agent runs scoped tests vs no shell: VERIFIED (Bash rule syntax and limits).
7. Library/model migrations, Dependabot/Renovate: PARTLY VERIFIED. Dependabot and the model deprecation page are verified. The Renovate config file name and onboarding PR were not on the page opened. No opened page says either bot can bump a model ID.
8. Idempotency, no-change runs, branch cleanup: VERIFIED. The create-pull-request README was read through a fetch summary.
9. Three kinds of job: PARTLY VERIFIED (tools per kind verified; the three-way split is the lesson's framing).
10. Keeping the change small, mechanism: VERIFIED.
11. --max-budget-usd in claude_args: PARTLY VERIFIED (flag confirmed in CLI reference; behaviour inside the action not run).
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/. Every audit bullet is closed. New sections are tagged "(added 2026-11, deepening)".

Added:
- Per-job-kind mechanics, codemods (jscodeshift, ast-grep, LibCST), and three proofs of unchanged behaviour.
- Dependabot, Renovate and model retirement.
- Idempotency and branch cleanup.
- Bash-rule limits.
- What the action does on a schedule run.
- A three-job workflow split.
- Diff cap, PR body and matrix batching.
- Trade-offs, mistakes 15-22, explain-back prompts 4-6.

Fixed: the timeout default (360) and the budget-flag text. I removed the cheatsheet's confusing bot note.

Unverified, stated in the lesson:
- Whether the action pushes on a schedule run (partly verified).
- `--max-budget-usd` and `dontAsk` inside the action.
- Artifact-action input names.
- `git apply`.
- Install commands.
- The matrix 256-job limit.
- Renovate config.

I did not read CODE_CHECK.md because Grep was disabled. code-check.md reports no failures.
- Practice Builder: 13.5 practice set deepened; all edits are in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/. I ran no code.

- **Inputs:** Grep was disabled, so I read DEPTH_AUDIT.md with Read but did not reach the 13.5 section in the part I read. I worked from lesson.md and resources.md, which already carry the deepening. I did not read the CODE_CHECK.md rows. code-check.md reports 0 failures, so I made no fixes for it.
- **lab.md:** steps 15-21. Offline steps with expected output: diff cap, a codemod stand-in for model-ID swap, golden-master check, workflow-shape checker. Optional: diff-cover, `pull-request-operation` rerun.
- **exercise.md:** Parts C (`golden.py` with a checker) and D (`split.yml`).
- **solution.md:** matching reference answers, plus fault 4 for debug.md.
- **debug.md:** fault 4, `branch-suffix`.
- **rubric.md, quiz.md, interview.md:** new items added. The quiz gains Q11-16 and interview gains Q6-9.
- **Contradiction fixed:** solution.md still said the `timeout-minutes` default was unconfirmed. It now says 360.

The new checkers and scripts are unrun, and diff-cover output is not shown.

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: 1) https://code.claude.com/docs/en/github-actions: matched (allowed_bots and scheduled-run actor check, id-token: write, github_token removal, --allowedTools, schedule example, cost controls, @v1 upgrade list, App permissions). 2) https://github.com/peter-evans/create-pull-request: matched (default branch, commit message and title, GITHUB_TOKEN does not trigger workflows, contents and pull-requests write, setting to allow Actions to create PRs, 'updated if necessary', checkout@v6). 3) https://code.claude.com/docs/en/headless: matched (exit codes, acceptEdits, dontAsk, --permission-prompts none v2.1.259, Manual mode from v2.1.302, Read/Edit statement, total_cost_usd as client-side estimate, --max-budget-usd named, --bare). Also https://github.com/anthropics/claude-code-action/blob/main/docs/security.md: the github.com URL returned 503, so I fetched the raw.githubusercontent.com copy of the same file. It matched on the auto-mode quote, git push deny rule, issue-N/pr-N/CLAUDE_BRANCH, unsigned commits and hidden markdown. It did not match the lesson's unscoped 'Claude does not create PRs' claim (see item 1).

## Open items

1. [Should fix] resources.md (key fact 11), lesson.md (3.5, mistake 1), quiz.md (Q5, Q8), interview.md (Q3) — resources.md section 1 fact 11; lesson.md 3.5 and section 8 mistake 1: The security doc scopes the sentence to @claude mentions: 'In its default configuration, Claude does not create pull requests automatically when responding to @claude mentions.' The page does not say how it applies to `prompt` (automation) runs. resources.md and the lesson present it as a general default and use it as the reason the scheduled job needs a separate PR step. That attributes more to the page than it says. The lesson's 5.2 caveat and lab step 12 do admit the schedule case is unconfirmed, but 3.5, mistake 1, quiz Q5 and interview Q3 state it flatly. FIX: In resources.md fact 11, quote the sentence with its 'when responding to @claude mentions' scope and add: 'The page does not say what happens in prompt/automation runs.' In lesson 3.5, mistake 1, quiz Q5 and Q8, and interview Q3, say 'for @claude mentions, the docs say Claude does not open PRs. For an unattended prompt run, assume the same and check in the lab.' Keep the separate create-pull-request step as the design choice, justified as content-team design rather than as a documented requirement.
2. [Should fix] lab.md — Step 4 (and step 8 Part B): Step 4 says it is 'the lesson's section 5.1 command with run.json moved up one folder', but it leaves out `--max-budget-usd 1.00`, which lesson 5.1 includes. Step 8 Part B also has no spend cap. These are the lab's model-calling steps, so the cost guard is missing exactly where cost occurs, and the lab and lesson do not match. FIX: Add `--max-budget-usd 1.00` to the step 4 command and, optionally, to step 8 Part B. Update the 'Why' line to name it, so it matches lesson 5.1 and the cost note. Alternatively, state in the lab why it is omitted.
3. [Minor] lesson.md / solution.md — lesson.md 5.2 concurrency block; solution.md Part 2 migrate.yml: The 13.4 recap in resources.md says 13.4 uses `concurrency` with `cancel-in-progress: true`. Here the groups omit it. The lesson mentions it only in passing, and never says why a queue is wanted for a job that changes code, or why `acceptEdits` is used here when 13.4 used `dontAsk`. A learner coming from 13.4 sees an unexplained difference. FIX: Add one sentence in 5.2 saying that without `cancel-in-progress` a second run waits for the first (preferred here so a half-finished edit job is not killed), and one sentence saying `acceptEdits` replaces 13.4's `dontAsk` because this job must write files.
4. [Minor] lab.md / exercise.md — lab Steps 10 to 13 (optional); exercise 'Do not' section: The roadmap outcome is a job that opens a pull request for a person to approve. The required practice (lab steps 0 to 9 and the exercise) never opens one. The lab admits this ('partly met'), so it is honest, but a learner who skips the optional steps never does the outcome. FIX: Add a line to the lesson intro or lab header: 'The outcome is only fully met with steps 11 to 13. Record in your notes whether you did them.' This helps the progress tracking in CLAUDE.md.
5. [Minor] review.md — Lines 3 to 20: The file is stale: it says 'NOT REVIEWED', 'Review rounds: 1', and 'The 13.4 lesson absent', while resources.md says the 13.4 lesson was read on 2026-11-26. It also lists 'Missing from brief' items that later rounds filled in. FIX: Update the status, round count and notes to match the current state, or leave it for the coordinator to rewrite after this round.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/resources.md with all 8 sections and 29 key facts. Could not verify: whether the 13.4 lesson exists; the current default model ID (the model-config page was not opened); the `timeout-minutes` default of 360 (the page was cut off); `--max-budget-usd` semantics; the full create-pull-request README; whether `gh pr create` is documented as an alternative. Maturity is rated Emerging.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/lesson.md (Emerging; approval gate in 5.3).
  Missing from brief (flagged in lesson, not filled): draft/label PR inputs; diff-size cap code; putting cost/test output in PR body; reading `workflow_dispatch` inputs in steps; exact `--allowedTools` names for file edits; `timeout-minutes` default; definitions of refactoring/migration (team wording).
  Unsure: whether Claude's edits stay uncommitted in the workspace for create-pull-request, or the action pushes its own branch; whether a fixed branch updates one PR. `python -m pytest` and `src/calc.py` are placeholders. 13.4 lesson absent. I also read curriculum/JD.md for R4 wording.
- Practice Builder: Wrote all seven practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.5-ci-refactor-docs-migration/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- **Lab:** a local dry run first, then an optional push to a throwaway repo behind an explicit approval step.
- **Exercise:** a Python `gate.py`, a `migrate.yml` workflow, and a `check_gate.py` self-checker that is free and offline.
- **Debug task:** a workflow with three planted faults (an invalid cron line, no test step, no limits).

Not covered by the sources, so flagged rather than asserted in the files:
- whether Claude's edits stay uncommitted in the runner workspace;
- whether `body-path` accepts a path outside the workspace;
- whether a fixed branch name updates one PR;
- the `timeout-minutes` default.

Nothing was run.
