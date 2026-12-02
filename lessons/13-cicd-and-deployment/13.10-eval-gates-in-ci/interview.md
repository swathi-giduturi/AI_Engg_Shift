# 13.10 Interview questions — evaluation gates in CI

Nine questions an interviewer may ask for an agent engineering role (five original, four senior-level questions added 2026-11, deepening). They map to JD lines R4 (CI/CD and deployment), R6 (build evaluation harnesses and iterate on results) and R8 (cost control).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own lab and exercise as the example: "in my gate I ..." is stronger than a general statement.

---

## Question 1 — How would you stop a change that makes your agent worse from being merged?

**A strong answer contains**

- A regression eval: a fixed set of tasks the agent used to handle, run on each agent change and model upgrade.
- The harness measures and writes results. A separate small gate compares them with a stored baseline.
- The block is made of two parts: a non-zero exit code from the gate, and a required status check in branch protection. Say what happens if either is missing.
- The baseline is a committed file, with the model ID, task-set version and date.
- A mention that this practice is still emerging for agents, and the article gives no threshold method.
- An example from your own lab: the planted regression and the `1` exit code.

**A common weak answer**

"I'd run the tests in CI." This leaves out the measured baseline, the exit code, and the required check. A second weak answer is "the check goes red so it can't merge", which forgets that a red check blocks only if it is required.

---

## Question 2 — Agent results are noisy. How do you stop the gate failing at random?

**A strong answer contains**

- Agent behavior varies between runs, so exact equality will give false blocks.
- Several trials per task, and a tolerance: fail only when the drop is larger than a chosen number of passed trials.
- How to pick it: run the unchanged agent several times, watch how much the score moves, and set the tolerance above that.
- Show counts, not only rates, because a rate from a few trials is very uncertain.
- The trade-off said plainly: a loose tolerance hides small real regressions, a tight one trains people to ignore the gate.
- Honesty about the source: the Anthropic article does not give a method, so the value is a team choice.

**A common weak answer**

"Set the threshold to 90 percent." This invents a number with no measurement and ignores the sample size. Another weak answer is "retry the job until it goes green", which hides real regressions.

---

## Question 3 — The eval costs money on every pull request. How do you keep the spend under control?

**A strong answer contains**

- Estimate first: tokens per trial times price, times trials, times expected pushes.
- Layers, since each can fail: per trial (`max_budget_usd`, `max_turns`), per run (a total budget in the harness), per step (`timeout-minutes`), per pipeline (a concurrency group that cancels stale runs, `needs` so the cheap tests run first, and a `changes` job with a job-level `if` so docs-only pushes make no model call; also a job-level `timeout-minutes`, since the default is 360), and per account (a Console or workspace spend limit).
- A small sample, a pinned model, and a separate workspace and key for CI.
- The hard stop is the Console limit, because the SDK's `total_cost_usd` is a client-side estimate and "not authoritative billing data".
- What it looks like at the cap: HTTP 400 at your own limit, HTTP 429 `enforced_spend_limit_reached` at the tier cap, and retries do not help.

**A common weak answer**

"I set `max_budget_usd`." That is one layer, it is an estimate that can be passed, and it does nothing against many pipeline runs. Another weak answer is "it's cheap, so I didn't worry about it", with no estimate.

---

## Question 4 — Your gate is green but a teammate says it would not have caught an obvious regression. What could be wrong?

**A strong answer contains**

- `continue-on-error: true` on the gate step, so a failing step does not fail the job.
- The check is not required, so red does not block.
- The gate counts what arrived and not what should have arrived, so an incomplete run passes. The expected count must come from the baseline.
- The tolerance is too loose, or the regression is on a task that is not in the sample.
- The baseline was regenerated in the same pull request as the change.
- Baseline and gate use different models.
- A method: plant a deliberate regression, run it, and confirm the gate fails. Test the gate with fake records, with no model calls.

**A common weak answer**

"I'd add more tests." This does not look at the gate itself. A second weak answer is to trust the green check without ever having seen it go red.

---

## Question 5 — What are the security concerns of a paid eval job in CI?

**A strong answer contains**

- The key lives in a repository secret and is passed by `${{ secrets.NAME }}` to the one job that needs it. It is never in the file, a log or an error.
- Forks: on `pull_request` from a fork, secrets are not passed, so the paid job cannot spend. Decide on purpose what that means for your required check: a job skipped by `if` reports Success and does not block, while a path-skipped workflow stays Pending and does block.
- Do not use `pull_request_target` to run code from a pull request: the docs warn it may lead to security vulnerabilities.
- Anyone who can push to a branch can start a paid run, so the `changes` job with its `if`, the concurrency group and the spend limits are also protection against runaway cost.
- A separate workspace and key with its own limit caps the worst case.
- The baseline is a reviewed file, because whoever can change it can change what the gate accepts.
- Pin action versions and SHAs beyond a prototype.

**A common weak answer**

"Secrets are encrypted so it's fine." This ignores the fork and `pull_request_target` cases and the cost exposure. Another weak answer talks only about the key and never mentions who can trigger a paid run.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 — Your eval check is required, and a docs-only pull request is stuck. Design the pipeline so it cannot happen, and say what you would test.

**A strong answer contains**

- The cause: a workflow skipped by a `paths` filter leaves its checks Pending ("Waiting for status to be reported"), and a Pending required check blocks the merge. A job skipped by a conditional reports Success. GitHub's advice is "Avoid requiring workflows that can be skipped."
- The design: no `paths` on the trigger, a cheap `changes` job that diffs against the base branch and publishes `run_eval`, and a job-level `if` on the paid job. Unit tests also run first through `needs`.
- What is verified and what is not: the path-skip and conditional-skip behaviours are documented, and so is the dependency case: the troubleshooting page says the dependent job "may not block merging", so use `always()` with `needs` on the required check, or require `unit-tests` too. The combination is team design, and `$GITHUB_OUTPUT` and `fetch-depth: 0` were not confirmed. Say you would test with a docs-only pull request, a code pull request and a failing unit test.
- Edge cases: manual runs have no base branch, so the diff finds nothing and needs an explicit condition. Job names must be unique across workflows. Require the unit-test job too.
- Either require `unit-tests` as well, or use a single `gate-status` job with `needs: [unit-tests, eval]` and `if: always()` as the required check. The `always()` fix is documented on the troubleshooting page; the `gate-status` name and script are the content team's design.

**A common weak answer**

"Add a `paths` filter so docs changes skip the eval." That is the exact mistake. Another weak answer is "make the check not required", which removes the gate for everyone.

---

## Question 7 — You have 5 tasks and 3 trials each. How do you pick the tolerance, and what can you honestly claim from the result?

**A strong answer contains**

- A measurement, not a guess: run the unchanged agent N times (for example 10) on the pinned model, record the totals, set the tolerance just beyond the normal drop, and re-measure after a model, prompt or task change. Say N = 10 is itself a small sample, and what it costs.
- The trade-off: a loose tolerance hides a small real regression, a tight one trains people to ignore the gate.
- Per-task strictness as well as a total, since a total can hide one task collapsing while another rises. Use pass^k on tasks that were stable in the baseline, and accept that it fails more often on noise.
- Honest reporting: counts per task, and an exact binomial interval for the pass rate. With 15 trials the interval is wide, and trials of one task are not independent, so a naive 15-question estimate is overconfident (clustering, which can inflate errors by over three times in the Anthropic post). The comparison is paired, which helps.
- Power analysis: the number of trials needed to see a given drop may be more than you can afford.
- Honesty about sources: the Anthropic article gives no threshold method, and no unbiased pass@k estimator was found. Do not invent one.

**A common weak answer**

"Fail if the pass rate drops below 90 percent." The number has no measurement behind it, and with 15 trials a single trial moves the rate by about 7 points. Another weak answer quotes a 95 percent interval from 1.96 x SEM on a handful of trials with no comment.

---

## Question 8 — How do you detect that the same code now scores differently, and how do you keep an LLM judge from making your gate meaningless?

**A strong answer contains**

- Drift is the same code scoring differently over time (provider-side change, an unpinned alias, a grader change). A per-PR gate runs only when someone pushes and compares only to the baseline, so it cannot see it.
- A scheduled workflow on `main` that runs the same sample, uploads dated artifacts, and compares with the last few runs. The facts: it runs on the default branch, can be delayed, and in a public repository is disabled after 60 days without activity. A job-level timeout and the Console limit matter because it spends with nobody watching.
- Be honest that "drift tracking" has no official definition for evals; only the schedule mechanism is documented.
- Judge risks: extra spend, a judge that changes, and a judge that is wrong. Pin the judge model ID (model IDs are pinned snapshots), keep the judge prompt in the repository, keep a small human-labelled calibration set, run it nightly and track agreement, and freeze the gate if agreement falls. Anthropic says judge graders "should be closely calibrated with human experts". The agreement metric is a suggestion.
- Use deterministic code graders on the blocking gate wherever you can: they cost nothing and cannot drift.
- Baseline refresh as a separate, reviewed workflow, never in the pull request that changes the agent. Record model ID, task-set hash, harness commit, date and trials.

**A common weak answer**

"Re-run the evals now and then." It names no mechanism, no pinning, no calibration, and nothing that runs when no one is looking. Another weak answer is to let the LLM judge be the only grader on the PR gate with its model alias unpinned.

---

## Question 9 — Would you build the gate by hand, or adopt Promptfoo, Inspect or Braintrust? Defend the choice, including cost control.

**A strong answer contains**

- Start with the plain script: no accounts, no extra dependencies, and you learn what the gate does. Then compare one framework against it.
- Mapping: Promptfoo's `--repeat`, exit code `100` and `PROMPTFOO_PASS_RATE_THRESHOLD` (default 100 percent, so no failures allowed) map onto trials and a gate. Inspect's `--epochs`, `--limit` and `--fail-on-error` map onto trials, sample size and error tolerance, but its exit codes are not documented on the pages read. Braintrust's action posts a PR comment, and `bt eval` returns non-zero if an eval throws, but how a failing eval blocks a merge is not documented.
- The trade-offs: extra dependencies, accounts and secrets (a Braintrust key, Node.js `>=22.22.0` for the Promptfoo action), vendor versions that move (Emerging), and every model call is paid inside the same spending limit.
- The same traps apply: the Promptfoo action's example uses a `paths` filter, so a required check on it gets the Pending problem. A cache (Promptfoo has one, `--no-cache` turns it off) must never feed the real gate.
- Cost levers: a small sample on every PR and the full suite on a schedule (the Braintrust page suggests the same split), a cheaper pinned model with a baseline recorded on the same model, the Batch API for single-call judge grading in a nightly run (50 percent off, but up to 24 hours and not for full agent runs), and a separate workspace and key with its own spend limit as the hard stop.
- Say that the facts about frameworks came from vendor docs and moving versions, and you would verify them.

**A common weak answer**

"Use Promptfoo, it's popular." It gives no mapping to gate requirements and ignores cost, accounts and the merge-blocking question. Another weak answer is "build everything yourself" with no reason.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** at least four of the listed points, without notes, with one example from your own work.
- **Partial:** two or three points, or no example.
- **Weak:** your answer was close to the weak answer.

Redo any question marked partial or weak tomorrow, without notes.
