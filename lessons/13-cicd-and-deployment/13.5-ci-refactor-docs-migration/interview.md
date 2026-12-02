# 13.5 Interview questions — Claude Code in a CI pipeline for refactoring, docs and migration

Questions 1 to 5 are the original set. Questions 6 to 9 (added 2026-11, deepening) are at senior level. Nine questions in all, which an interviewer may ask for an agent engineering role. They map to JD line R4: integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation and migration tasks.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise: "in my migration gate I ..." is stronger than a general statement.

---

## Question 1 — Design a nightly job that migrates a codebase to a new library version using Claude Code. What are the parts?

**A strong answer contains**

- The four parts in order: check out, the agent edits files, the project's own tests run as a separate step, and only if they pass a pull request is opened.
- A person reviews and merges. Never auto-merge. Branch protection with a required reviewer makes that real.
- Narrow scope: small, mechanical, reversible changes first; a prompt that names the old and new call and says behaviour must not change.
- Guard rails around the agent: narrow `--allowedTools`, `--max-turns`, `timeout-minutes`, `concurrency`.
- A size cap on the diff and a path allow-list, enforced by code that is not the agent.
- It is honest about the maturity: the area is emerging and flags change, so you check the current docs.

**A common weak answer**

"I'd have Claude do the migration and open a PR when it's done." This has no proof step, no limits and no person as the gate. An interviewer hears someone who has used the happy path only.

---

## Question 2 — Why run the tests in a separate step instead of telling the agent to run them?

**A strong answer contains**

- The agent wrote the change, so it is not an independent witness. Its statement that tests pass is a claim, not evidence.
- A separate `run:` step is ordinary pipeline code: a failing step fails the job and later steps do not run. It does not depend on what the model says.
- The agent can be given fewer tools. With only file tools there is no shell to abuse.
- The limit: tests prove only what they test. For a docs job they do not check that a docstring is true. Human review covers part of that gap.
- A decent answer adds that the gate itself must be out of the agent's reach. A path allow-list does not do that on its own: the gate runs from the working tree the agent edited, and the agent's `Edit` has no path limit, so a changed gate could exit 0. Running a copy made before the agent step helps, and a person reading the diff is the last gate.

**A common weak answer**

"The agent can run the tests and tell us the result." This trusts the party that made the change to grade it. It also ignores that the failure would only be a sentence in a log, not a failed step.

---

## Question 3 — The job runs and the log is green, but no pull request appears. List the causes you would check.

**A strong answer contains**

- By default Claude commits to a branch and gives a link, and does not open pull requests. Look for the branch and the link in the log.
- No separate pull request step, or the step had nothing to commit because the action had already committed.
- The repository setting that lets Actions create pull requests is off, or `contents: write` and `pull-requests: write` are missing.
- No `id-token: write` would show as an authentication failure in the action rather than a silent green run.
- It is honest that which of these happens in automation mode with only file tools is something to check in the log, not to assume.

**A common weak answer**

"The Claude action must have failed silently, I'd rerun it." This guesses and has no list of causes. It does not know that opening the pull request is a separate step by default.

---

## Question 4 — Which risks are special to an unattended agent that edits code, and how do you reduce each?

**A strong answer contains**

- Wrong but test-passing change: a person reviews; the change is small and mechanical; tests cover the code.
- Runaway cost and time: `--max-turns`, `timeout-minutes`, `concurrency`, and no schedule when on-demand is enough. Every run costs money, with or without a change.
- Over-powerful agent: grant tools one at a time; `acceptEdits` rather than `auto`, because auto mode is a review, not a boundary; deny `git push`; least-privilege `permissions`.
- Prompt injection: scheduled jobs read whatever is in the repository. Treat text from outsiders as untrusted. The security doc warns about hidden markdown.
- Secrets: the key lives in a repository secret, never in a file or log.
- Unsigned commits by default, with `use_commit_signing` as an option.

**A common weak answer**

"Make the prompt very clear and tell it not to touch anything else." A prompt is a request, not a control. Strong answers name controls that hold even if the model ignores the prompt: tool limits, a path check, a test step and a human.

---

## Question 5 — When would you refuse to build this job, or choose something simpler?

**A strong answer contains**

- No tests, so there is no proof step.
- A large change or one that cannot easily be undone.
- Nobody will review the pull requests; they pile up and cost money.
- Untrusted text in the repository when prompt injection has not been thought through.
- A change that follows an exact rule: a plain script is repeatable and free of model cost. The agent is worth it when judgement is needed.
- Alternatives: an on-demand-only run, interactive mode where a person starts each change, or `claude -p` in your own script with full control of the flags.

**A common weak answer**

"I'd always use the agent, it's more flexible." This misses cost, review load and the cases where a script is better. An interviewer hears enthusiasm without judgement.

---

## Question 6 (added 2026-11, deepening, senior) — You must change a function name in 400 files and move to a new library API in 60 of them. How do you run it?

**A strong answer contains**

- Split by kind of change. A rename or call-shape rewrite that a pattern describes goes to a codemod (jscodeshift for JS or TS, ast-grep for many languages, LibCST for Python): predictable diff, no tokens, repeatable. The agent handles the residue the pattern cannot express. (Say that the comparison of predictability is your judgement; the tool docs do not measure it.)
- Preview before write: `--dry` in jscodeshift, the default diff print in ast-grep. Read the diff, because a loose pattern rewrites code it should not.
- Batch by directory or module, with a matrix: `strategy.matrix`, `fail-fast: false`, a small `max-parallel`. One pull request per slice, each on its own branch name, and a progress record (for example the marker files from lesson section 6, or a manually kept checklist or issue). Reviewers can read 20 files, not 400.
- Behaviour proof for every slice: the project's tests, changed-line coverage with `diff-cover`, and recorded outputs compared with `git diff --exit-code`. Record in a separate commit before the change.
- Admits the limits: tests prove only what they test, and recordings only the inputs chosen. A person reviews each slice, no auto-merge.
- Names what it did not verify: the matrix size limit, install commands, and anything it has not run.

**A common weak answer**

"Give Claude the whole repo and let it open one big pull request." No pattern tool for the mechanical part, no batching, no way for anyone to review the diff, and the only proof is the model's own account.

---

## Question 7 (added 2026-11, deepening, senior) — Design the permissions for an unattended job that edits code and opens a pull request. Where could it go wrong even if you did everything "right"?

**A strong answer contains**

- Three jobs with job-level `permissions`: the agent job has a read-only token and the model key; a verify job runs the tests with no key; only the last job holds `contents: write` and `pull-requests: write`, with no key. Data moves as an artifact (or output, 1 MB per job, 50 MB per run). The job that can push never runs a command the agent chose. Admits this layout is derived from documented per-job rules and no source calls it recommended, and that whether the Claude GitHub App's own permissions widen the agent job is unconfirmed.
- The agent has `Read,Edit` and no shell by default. If it must run tests, give `Bash(<test command> *)` only, and no cloud secrets: tests run code the agent just wrote, in the job that holds that job's token.
- Knows the limits of Bash rules: `*` includes spaces, the space before a trailing `*` matters, every part of a compound command must be allowed, wrappers like `timeout` are stripped but `npx` and `devbox run` are not, and a deny rule is "not a security boundary": `git -C . push` and `bash -c '...'` slip past `Bash(git push *)` and `Bash(rm *)`. For enforcement independent of command text, sandboxing or a PreToolUse hook.
- Unattended: `--permission-mode dontAsk` or `--permission-prompts none` (v2.1.259 or later), and says whether `dontAsk` works inside the action is unconfirmed.
- The gate that checks paths and size must not live in the tree the agent can edit: run it inline or from a copy made before the agent step. That is a mitigation, not a wall.
- Prompt injection, branch protection with a required reviewer, unsigned commits by default.

**A common weak answer**

"Give it `contents: write` and deny `git push`." One job holds everything, and the deny rule is treated as a wall. The candidate has not noticed the rule matches command text, or that the job holding the key also runs the tests.

---

## Question 8 (added 2026-11, deepening, senior) — "The tests pass" is the usual proof for a refactor. Why is it not enough, and what do you add?

**A strong answer contains**

- Tests prove only what they test. For code with weak coverage, or for changed lines no test executes, a green run says little.
- Gate 2: `diff-cover` reports the share of new or modified lines that tests execute, with `--fail-under`. Knows it compares against `origin/main` by default, `--compare-branch` changes the base, and that history on the runner needs checking. Says it is a weak gate when the change has no executable lines (a docstring edit).
- Gate 3: a characterization or golden master test: record outputs for chosen inputs before the change, in their own commit, regenerate after, fail on any difference (`git diff --exit-code` exits 1 on a difference). The recordings act as change detectors and a person decides if a change was intended.
- Its limit: "unchanged on these inputs", not correctness. The inputs must include edges. The recording must live where the agent cannot edit it.
- A model-version migration needs more: the project's evals, not only unit tests, because a new model can behave differently even when the swapped ID compiles. Also the removal of `temperature`, `top_p` and `top_k` (API version `2026-10-21`) that returns a 400.
- A person still reviews. Three proofs show "no detected change on what is checked".

**A common weak answer**

"CI is green so it's safe." Or the opposite: "Ask the model whether it kept behaviour the same." Neither shows an independent check, and neither knows what a test cannot see.

---

## Question 9 (added 2026-11, deepening, senior) — Your scheduled migration bot has been running for two months. List what you check to be sure it is safe to leave running, and one failure you would only find by looking.

**A strong answer contains**

- Idempotency: a second run with nothing new gives `pull-request-operation: none`; a changed result updates the same PR; a merged PR leaves no branch behind (`delete-branch: true`); overlapping runs do not race (`concurrency`, `cancel-in-progress: true`). No `branch-suffix`.
- The four cost layers: `--max-turns`, `--max-budget-usd` (a client-side estimate, spend can pass it, needs v2.1.217 or later, behaviour in the action unconfirmed), `timeout-minutes` (default is 360, so it is set lower) and `concurrency`. Every run costs money whether or not it changes anything.
- Dormancy: in a public repo, scheduled workflows are disabled after 60 days without repository activity. A job that opens nothing on a quiet repo can stop without anyone noticing. Check the Actions tab.
- The actor rule: a scheduled run is attributed to a repository user, usually whoever last edited the `cron`; a bot actor is rejected unless in `allowed_bots`.
- Starts with `workflow_dispatch` only until two dry runs produced reviewable PRs, then adds the schedule.
- Dependency bots for plain version bumps (`.github/dependabot.yml`, `version: 2`), and never two bots writing to one branch. A model ID in code is not something the sources show them changing, so a retirement date (for example `claude-sonnet-4-5-20250929` on November 30, 2026) is tracked as a code-search job, with at least 60 days' notice from Anthropic.
- The failure you only find by looking: the schedule stopped (dormancy), or PRs nobody reads piling up.

**A common weak answer**

"It has limits and a timeout, so I'd leave it." Does not mention idempotency or dormancy, treats the timeout as set when the default is six hours, and never asks who reads the pull requests.
