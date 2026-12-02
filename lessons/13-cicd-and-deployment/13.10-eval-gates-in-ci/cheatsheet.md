# 13.10 Evaluation gates in CI: cheat sheet

**What it is:** a pipeline job runs the 9.3 harness on a small sample, compares the result with a committed baseline, and fails (exit 1) on a drop beyond tolerance. With a required check, that blocks the merge, within a spending limit.

**Maturity:** eval gating for agents is **Emerging**. CI and required status checks are **Established** (13.2). The Agent SDK is 0.x (0.2.189) and its cost field is an estimate, so that tooling is Emerging too. Tool: GitHub Actions. All code is a learning prototype, **not run by the content team**.

> Cost warning: every push to a PR branch can start a paid run. Set a Console spend limit before you create any secret. You approve every push, secret and required check. Only the zero-cost route is spend-free (fake records, no model calls). The local-only route (no push, no secret) still calls the model and costs money, so set the Console limit first.

## 1. Key terms

| Term | Meaning |
|---|---|
| Regression eval | Does the agent still handle tasks it used to? Should have a nearly 100% pass rate. A CI gate is one. |
| Capability eval | Starts at a low pass rate. When it passes often it can "graduate" to the regression suite. |
| Baseline | Stored result from a known-good run. Commit `baseline.json`, so changes are reviewed. |
| Gate | A check that can stop a change. Here: `gate.py`. |
| Exit code | Number returned on exit. 0 = success, non-zero = step fails. |
| Required status check | Branch protection setting that makes a red check block merge. |
| Tolerance | Size of drop you accept before blocking. A team choice. |
| Noise | Agent behavior varies between runs. |
| Concurrency group | At most one running job or workflow per group. `cancel-in-progress` kills the stale run. |

## 2. How it works

1. Push to PR branch (`synchronize`) starts a run.
2. Cheap `changes` job decides if eval files changed; `eval` job skips itself with `if` (docs-only = no model call). No `paths` on the trigger (a path-skipped workflow leaves a required check Pending).
3. Concurrency group cancels the older run for the same ref.
4. `unit-tests` job runs first (no model). `eval` has `needs: [changes, unit-tests]`. If `unit-tests` fails, `eval` is skipped, and the docs say that "may not block merging". So require `unit-tests` as well as `eval`, or require one `gate-status` job with `needs` and `if: always()` (the docs' fix; the `gate-status` name and script are content team design, untested).
5. `eval` job gets the key via `env: ${{ secrets.NAME }}`, runs `harness.py` (step timeout, per-run budget), writes `results.json`.
6. `upload-artifact` saves `results.json` (before the gate step, so it is kept either way).
7. `gate.py` compares `baseline.json` with `results.json`: completeness first, then drop. `sys.exit("...")` gives exit 1.
8. Exit 1 fails step and job. The merge is blocked only if the check is required.

Block = non-zero exit **plus** required check. A **job** skipped by `if` reports Success (does not block). A **workflow** skipped by `paths` leaves the check Pending ("Waiting for status to be reported") and **blocks**. Docs: "Avoid requiring workflows that can be skipped." A **job** skipped because a job in its `needs` failed: "The dependent job is skipped and may not block merging." Docs' fix: "Use `always()` with `needs` for required checks that depend on other jobs." ([troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))

## 3. Syntax and commands

```python
# gate.py core
TOLERANCE = 1  # team choice: allowed drop in passed trials
expected = baseline["meta"]["trials_per_task"] * len(baseline["tasks"])
if len(records) < expected:
    problems.append(f"incomplete run: {len(records)} of {expected} trials")
drop = sum(baseline["tasks"].values()) - sum(passes.values())
if drop > tolerance: ...
sys.exit("EVAL GATE FAILED: " + "; ".join(problems))
```

```json
{"meta": {"model": "claude-haiku-5-5", "task_set_version": "1",
          "date": "2026-11-26", "trials_per_task": 3},
 "tasks": {"order-number": 3, "status": 3}}
```

```yaml
# .github/workflows/eval-gate.yml (key parts)
on:
  pull_request:          # no paths: here
  workflow_dispatch:
concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true
jobs:
  changes:               # outputs run_eval=true|false (git diff vs base)
  eval:
    needs: [changes, unit-tests]
    if: needs.changes.outputs.run_eval == 'true'
    timeout-minutes: 30  # job default is 360
    env:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
```

```yaml
      - name: Run harness on the sample
        timeout-minutes: 15
        run: python harness.py
      - uses: actions/upload-artifact@v7
        with: {name: eval-results, path: results.json, if-no-files-found: error, retention-days: 5}
      - name: Gate against baseline
        run: python gate.py     # no continue-on-error
```

```text
python harness.py; python gate.py; echo $?     # local-only: expect 0, then 1 after planted regression
gh secret set SECRET_NAME                       # or Settings > Secrets and variables > Actions (you approve first)
pytest                                          # zero-cost route: test_gate.py with fake records
```

Other: results go to `$GITHUB_STEP_SUMMARY` (table of counts). Annotation form: `::error file={name},line={line},endLine={endLine},title={title}::{message}`. Pin a full model ID in the harness (not the alias `"sonnet"`).

## 4. Decision rules

- Use a **tolerance** when the agent is noisy (always), not exact equality.
- Use **several trials per task** and counts, not only rates. Keep the sample small (3 to 5 tasks, about 3 trials).
- Use `needs` when the eval is paid, so cheap tests fail first and spend nothing.
- Use a **concurrency group + `changes` job with `if`** when pushes are frequent, not just `max_budget_usd`. Do **not** put `paths` on the trigger of a workflow whose check is required.
- Use **same-repo PRs only** for the paid eval. Fork PRs get no secrets (a job skipped by `if` reports Success, a path-skipped workflow stays Pending, so decide on purpose).
- Use a **schedule or `workflow_dispatch`** when the suite is large, slow or costly. It blocks nothing.
- Use a **separate workspace and key** for CI with its own spend limit.
- Do **not** gate before you have checked one trial and one grader by hand.
- Do **not** use `pull_request_target` to run PR code.
- Re-baseline on purpose on every model upgrade (new pinned ID = new baseline), in a separate reviewed PR.

## 5. Common mistakes

- `continue-on-error: true` on the gate step -> remove it, or the red step gives a green job.
- Red check but merge allowed -> turn on "Require status checks to pass before merging" and mark the check required.
- Gate fails on a clean run -> use a tolerance and several trials; tune by rerunning the unchanged agent.
- Incomplete run passes -> expected count from the baseline, fail when records are short.
- Eval runs on docs-only pushes -> concurrency group + `changes` job and job `if` (not a `paths` trigger filter if the check is required).
- Required check stuck "Pending" on a docs-only PR -> workflow skipped by `paths`; move the filter inside the workflow.
- Guessed tolerance -> run the unchanged agent ~10 times, set tolerance just beyond the spread.
- Total hides a per-task break -> per-task strict check (pass^k view).
- Error subtype (`error_max_turns`, ...) ignored -> count as a failure to measure.
- Cached or replayed result in the real gate -> keep cache off in CI.
- Paid job runs before cheap tests -> add `needs`.
- `max_budget_usd` as the only limit -> use all five layers.
- Baseline and gate on different models -> pin a full model ID, store it in `baseline.json`.
- Unknown cost counted as 0 -> keep `None`, count `unknown_cost_trials`.
- Spend cap mistaken for a regression -> read the error, raise or reset the limit; retries do not help.
- Agent change and baseline regenerated in one PR -> separate, deliberate PR.
- Job names clash across workflows -> keep them unique (`unit-tests`, `eval`) if required.
- Only `eval` is required, so a failing `unit-tests` skips it and the merge may not be blocked -> require `unit-tests` too, or use `always()` with `needs` on one required job. Test with a failing unit test.

## 6. Numbers and limits

- Default `pull_request` types: `opened`, `synchronize`, `reopened` (events doc).
- Five spend layers: per trial (`max_budget_usd`, `max_turns`, default `None` = no limit), per run (`TOTAL_BUDGET_USD`), per step (`timeout-minutes`, max 360, positive integer), per pipeline (concurrency, `changes` job + job-level `if`, `needs`), per account (Console limit = **the hard stop**).
- `max_budget_usd` is a client-side estimate that "can pass this value". `total_cost_usd` is "not authoritative billing data" (cost-tracking).
- Own Console limit: HTTP 400 `invalid_request_error`, text starts `You have reached your specified API usage limits`. Workspace limit text: `You have reached your specified workspace API usage limits` (not a substring of the first).
- Tier cap: HTTP 429, `error.details.error_code` = `enforced_spend_limit_reached`, no `retry-after`. Retries fail until access resumes (rate-limits doc).
- Step summary limit: 1 MiB per step. Artifact `retention-days`: 1 to 90.
- Worked example (tolerance 1, baseline 6 of 6): 5 passes allowed, 4 blocked. Planted regression: `order-number` 3 -> 0, drop 3 > 1, exit 1.
- Prices per million tokens in/out (pricing page): Haiku 5.5 $0.10/$0.50, Sonnet 5.5 $2/$10, Opus 5.5 $4/$20, Batch API 50% off. Sample 3 token counts are invented practice numbers.
- Job-level `timeout-minutes`: "Default: 360". Set smaller on the paid job.
- Not verified in the lesson: action version tags, exact enforcement of `max_budget_usd` when cost is `None`, `$GITHUB_OUTPUT`/`fetch-depth` details, the `gate-status` script (design, untested) for the `changes` job, github-script full syntax.

## 6b. Deepening facts (added 2026-11)

**Statistics**
- pass@k = at least one correct in k attempts (hides flakiness). pass^k = all k succeed (strict; use for regression tasks). Anthropic gives definitions only, no estimator.
- Anthropic stats post: report SEM; 95% CI = mean +/- 1.96 x SEM; cluster errors on the task (can be over 3x naive); resample within questions; paired differences; power analysis. No binary-score SEM formula was found.
- SciPy: `binomtest(k, n, p=0.5, alternative='two-sided')`, `.proportion_ci(confidence_level=0.95, method='exact')`. Only `exact` confirmed. 3 trials = a wide interval; say so.
- Tolerance method (team advice): N runs of the unchanged agent, tolerance just beyond the spread, re-measure after any change.

**Gate on more than passes**
- Cost: fail if mean `cost_usd` per trial > baseline x ratio (e.g. 1.3, a choice). `None` = unknown, count it. `total_cost_usd` is an estimate: a regression signal, not a bill.
- Latency: report, do not fail (shared runners are noisy). Gate on `num_turns` and cost first.
- `subtype` values: `success`, `error_during_execution`, `error_max_turns`, `error_max_budget_usd`, `error_max_structured_output_retries`. `max_turns` hit: `query()` raises after yielding; wrap in try. Not a pass.

**Judges, drift, refresh**
- Pin the judge model ID; keep the prompt in the repo; calibrate against human labels (nightly set of ~20); freeze the gate if agreement drops. Prefer deterministic graders for the PR gate.
- Drift run: `on: schedule` (`cron`, min every 5 min, default branch only, can be delayed, disabled after 60 days idle in public repos) + `upload-artifact` with a dated name.
- Baseline refresh: separate `workflow_dispatch` workflow, PR with diff table, reviewer. Never in the agent-changing PR. Record model ID, task-set hash, harness commit, date, N.
- PR diff: `$GITHUB_STEP_SUMMARY` first (1 MiB per step). Comment: `POST /repos/{owner}/{repo}/issues/{issue_number}/comments`, `actions/github-script@v9`, needs `permissions: pull-requests: write` (+ `contents: read`); setting any permission sets the rest to `none`.

**Batch API (judge steps, nightly only)**
- 50% off (Sonnet 5.5 $1/$5, Haiku 5.5 $0.05/$0.25 up to 100k tokens, Opus 5.5 $2/$10). 100,000 requests or 256 MB per batch. Most finish within 1 hour; expire after 24 h; results kept 29 days.
- `requests=[{custom_id, params}]`; `custom_id` matches `^[a-zA-Z0-9_-]{1,64}$`. Poll `batches.retrieve(id)` until `processing_status == "ended"`; read `batches.results(id)`. Result types: `succeeded`, `errored`, `canceled`, `expired` (last three not billed). Match by `custom_id`.
- Not supported: `stream: true`, `speed`, `fallbacks`, `max_tokens: 0`. Batches may slightly exceed the Console workspace limit. Takes Messages requests; no page says agent-SDK runs can be batched.

**Record-and-replay (Experimental)**
- VCR.py modes: `once` (default), `new_episodes`, `none`, `all`. The SDK's HTTPS calls come from a `claude` subprocess, so an in-process recorder probably misses them (inference, untested). Cache at harness level keyed on task, trial, model, prompt+tools hash; replay cost = 0; never in the real gate.

**Frameworks (Emerging)**
- Promptfoo: `--repeat`, exit code 100 on failures or pass rate below `PROMPTFOO_PASS_RATE_THRESHOLD` (default 100%), `promptfoo/promptfoo-action@v1` (Node >=22.22.0, `pull-requests: write`). Its example uses a `paths` filter: Pending trap if required.
- Inspect: `inspect eval file.py --model anthropic/claude-sonnet-5-5`, `--epochs`, `--limit`, `--fail-on-error`, `--log-dir`. Exit codes undocumented.
- Braintrust: `braintrustdata/eval-action@v2`, PR comment, `--first N` / `--sample N`. Merge-blocking undocumented.

## 7. Interview one-liners

- **How do you stop a worse agent merging?** Regression eval in CI, `gate.py` compares with a committed baseline and exits non-zero, and the check is required in branch protection. Both parts are needed.
- **How do you stop random gate failures?** Several trials plus a tolerance set above the observed movement of the unchanged agent. Show counts. The Anthropic article gives no method, so it is a team choice.
- **How do you control spend?** Estimate first, then five layers: per trial, per run, per step, per pipeline, per account. The Console limit is the hard stop, because the SDK cost is an estimate.
- **Gate is green but missed an obvious regression. Why?** `continue-on-error`, check not required, expected count taken from results, loose tolerance, regression outside the sample, baseline regenerated in the same PR, or different models. Plant a regression to test the gate.
- **Security concerns?** Key only via `${{ secrets.NAME }}` in the one job. Forks get no secrets. Never `pull_request_target` for PR code. Baseline is a reviewed file. Separate CI workspace caps worst case.

## 8. Routes and approvals

- **Local-only route:** no push, no secret. `harness.py` still calls the model and writes `results.json` (costs money), so set the Console limit first.
- **Zero-cost route:** `test_gate.py` with fake records, no model calls.
- **Full CI route:** pushing, creating a repository secret and turning on a required check each leave your machine. You approve each one first.

## 9. Links

- Demystifying evals for AI agents (Essential): https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- About protected branches (Essential): https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- Rate limits and spend limits (Essential): https://platform.claude.com/docs/en/api/rate-limits
- Troubleshooting required status checks (Essential): https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks
- A statistical approach to model evaluations (Essential): https://www.anthropic.com/research/statistical-approach-to-model-evals
- Batch processing (Optional): https://platform.claude.com/docs/en/build-with-claude/batch-processing
