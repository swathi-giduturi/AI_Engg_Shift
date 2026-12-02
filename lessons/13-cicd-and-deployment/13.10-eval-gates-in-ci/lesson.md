# 13.10 Evaluation gates in CI

**Outcome:** you can build a pipeline job that runs the 9.3 harness on a small sample, compares the result with a stored baseline, and blocks a planted regression, within a spending limit.

**Maturity:** gating a build on an evaluation score is **Emerging** as a practice for agents. CI itself and required status checks are **Established** (13.2). The Anthropic article recommends running evals in CI/CD, but it names no threshold method or tool, and it says agent results are noisy. The Agent SDK is a 0.x version (0.2.189), and its cost field is only an estimate, so the tooling is Emerging too. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [PyPI](https://pypi.org/project/claude-agent-sdk/))

*(added 2026-11, deepening)* Confidence intervals and paired comparisons are **Established** in statistics, and Anthropic's research post recommends them for model evals. Applying them to a very small CI sample is the content team's judgement, so treat that use as **Emerging**. Eval-framework GitHub Actions (promptfoo, Braintrust) are vendor tools with moving versions: **Emerging**. The Batch API is stable per its page. Replaying recorded agent runs is **Experimental**: nothing official was found. ([statistics post](https://www.anthropic.com/research/statistical-approach-to-model-evals), [batch](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Tool used:** GitHub Actions, as in 13.2.

> **COST WARNING — read before you run anything.** This topic runs a paid agent on every pipeline run. Every push to a pull request branch can start a run, and so start a bill. The `pull_request` event runs by default on `opened`, `synchronize` and `reopened`. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) Section 5 sets five layers of limit. Work out an estimate before the first run (section 5, Sample 3). Set a Console spend limit before you create any secret.

> **APPROVAL NOTE — this topic leaves your workspace.** Pushing, creating a repository secret, and turning on a required check all send something outside your machine. **You approve each one before it is done.** Nothing is pushed or created without your explicit yes. Section 5 has a **local-only route** (no push, no secret) and a **zero-cost route** (no model calls at all).

---

## 1. Why this matters

**In the job description**

- **R4** — the CI/CD and deployment line of `curriculum/JD.md`. This lesson adds a new kind of check to the pipeline you built in 13.2.
- **R6** — "Build evaluation harnesses to measure agent accuracy, reliability, latency, and cost; iterate based on results." The harness from 9.3 measures. This lesson makes the measurement run by itself on every change.
- **R8** — the cost-control line of `curriculum/JD.md`. An eval in CI is paid work that repeats. The spending limit is part of the outcome, not an extra.

**In real systems**

Anthropic says automated evals are useful "in CI/CD, running on each agent change and model upgrade as the first line of defense against quality problems." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

A person reading 9.3 output can forget to run it, or run it on a different sample. A pipeline job runs the same sample every time. It compares with the same baseline. It fails when the score drops.

The word "gating" is this course's own framing. The Anthropic page does not use it. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

---

## 2. Prerequisites

You need two earlier topics.

- **13.2 CI pipeline basics.** You must be able to write a workflow file in `.github/workflows/`, and know trigger, job, step, runner, repository secret, exit code and required status check. This lesson re-explains only the parts it extends.
- **9.3 The agent evaluation harness.** You must have `harness.py` with `TASKS`, `TRIALS`, `TOTAL_BUDGET_USD`, `run_trial` and `report`. A trial record has the fields `passed`, `subtype`, `cost_usd` and `latency_s`, among others.

**Fallback if your 9.3 code is not usable:** the zero-cost route in section 5 needs no harness. It uses a stub `results.json` with the same shape as the records. You can finish the gate part of this lesson with only that.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Regression evals and capability evals

A **regression eval** asks: does the agent still handle the tasks it used to handle? It "should have a nearly 100% pass rate", and a decline in score "signals that something is broken". A **capability eval** should start at a low pass rate. A capability eval that now passes often can "graduate" into the regression suite. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

A CI gate is a regression eval. Its job is to catch backsliding, not to find new abilities.

### 3.2 Baseline

A **baseline** is a stored result from a known-good run. Anthropic says: "Once evals exist, you get baselines and regression tests for free". Latency, token usage, cost per task and error rates "can be tracked on a static bank of tasks." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Team advice: commit `baseline.json` to the repository. Then changing it is a reviewed change. Store the model ID, the task set version and the date in it.

### 3.3 Gate

A **gate** is a check that can stop a change. In this lesson the gate is a small Python program, `gate.py`. It loads the baseline and the new results, compares them, and exits with a non-zero code when the score has dropped too far. (Team advice; the page does not define the word.)

### 3.4 Exit code, and how a non-zero code blocks

An **exit code** is a number a program returns when it ends. The runner "will report the status of the step as fail/succeed based on this exit code." For bash, "fail-fast behavior is enforced using `set -e`", and the default Linux shell when none is given is `bash -e {0}`. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

In Python, `sys.exit(arg)` with the integer 0 means "successful termination". Any non-zero integer means "abnormal termination". `None` equals 0. Any other object, such as a string, is printed to `stderr` and gives exit code 1. "`sys.exit("some error message")` is a quick way to exit a program when an error occurs." ([sys](https://docs.python.org/3/library/sys.html))

### 3.5 A failed check blocks only if it is required

A failing check blocks a merge only when "Require status checks to pass before merging" is on and the check is required: "all required status checks must pass before collaborators can merge". Required checks must be successful, skipped or neutral. Also "make sure that job names are unique across all workflows." ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

So the block is made of two parts: a non-zero exit, plus a required check.

**Correction (added 2026-11, deepening).** An earlier version of this lesson said "a skipped check does not block" and advised a `paths` filter on the trigger. That is only half true, and the advice was unsafe. GitHub's troubleshooting page separates two cases. ([troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))

| What was skipped | What the check shows | Blocks the merge? |
|---|---|---|
| A whole **workflow**, skipped by `paths` filtering | Stays "Pending" ("Waiting for status to be reported") | **Yes** |
| A **job**, skipped by a conditional (`jobs.<job_id>.if`) | Reports "Success" | No |
| A **job that depends on a failed job** (a job in its `needs` failed) | "The dependent job is skipped and may not block merging" | **May not** |

The page's own fix for the first case is "Avoid requiring workflows that can be skipped." The page's fix for the third row is "Use `always()` with `needs` for required checks that depend on other jobs." The third row matters for the `needs: [changes, unit-tests]` design in section 4b: if `unit-tests` fails, `eval` is skipped, and that skip may not block the merge. Also: "If a check and a commit status have the same name, both must pass when that name is required." The pattern that follows from this table is in section 4b: always start the workflow, and skip the expensive work inside it with a job condition.

### 3.6 Noise, and why the gate needs a tolerance

"Agent behavior varies between runs, which makes evaluation results harder to interpret." A task that passed on one run might fail on the next. Without evals, teams "can't distinguish real regressions from noise." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

So a gate on exact equality will fail for no reason. A **tolerance** is the size of drop you accept before you block. Team advice: run several trials per task, and fail only when the drop is larger than the tolerance (for example, more than one trial). The page gives no threshold method. The value is a team choice. Tune it by running the unchanged agent several times and watching how much the score moves. Section 3.9 turns that into a concrete method, and section 3.8 explains the two ways to count trials.

### 3.7 Spend limits, in layers

Cost is controlled in layers, because each one can fail.

1. **Per trial:** `max_budget_usd` and `max_turns`. `max_budget_usd` is a "client-side cost estimate" cap; "The estimate can pass this value, so leave headroom." Both default to `None`, meaning no limit. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
2. **Per run:** `TOTAL_BUDGET_USD` in the 9.3 harness. (Team advice.)
3. **Per step:** step-level `timeout-minutes`: "The maximum number of minutes to run the step before killing the process. Maximum: 360". It "must be a positive integer". ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)) *(added 2026-11, deepening)* There is a job-level setting too: `jobs.<job_id>.timeout-minutes` is "The maximum number of minutes to let a job run before GitHub automatically cancels it. Default: 360". Six hours is a long time to leave a paid eval running, so set a smaller value on the `eval` job as well. The Agent SDK has "No top-level session timeout", so `max_turns` is how you bound a single run. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), [hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
4. **Per pipeline:** a concurrency group, so a new push cancels the stale paid run. (Section 4.)
5. **Per account:** a hard limit set in the Anthropic Console, outside your code.

`total_cost_usd` is a client-side estimate, "not authoritative billing data". It can drift when pricing changes or the SDK does not recognize a model. "Don't bill end users or trigger financial decisions from these fields." ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)) So layer 5 is the real hard stop. The first four are guard rails.

The Console "Spend limits" setting lets you set a monthly limit below your tier's cap. At your own limit, requests return HTTP 400, `invalid_request_error`, with a message starting `You have reached your specified API usage limits`. If the limit that you hit is a workspace limit, the message reads `You have reached your specified workspace API usage limits` instead. The first text is not a substring of the second, so learn both. At the tier cap you get HTTP 429 with `error.details.error_code` of `enforced_spend_limit_reached` and no `retry-after`. "Retrying, including the SDK's automatic retries, fails until access resumes." ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

You can also set custom spend and rate limits per workspace. "If not set, workspace limits match the organization's limit." ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) Team advice: a separate workspace and key for CI caps CI spend on its own.

### 3.8 Trials, pass@k and pass^k (added 2026-11, deepening)

Each attempt at a task is a **trial**. "Because model outputs vary between runs, we run multiple trials to produce more consistent results." Anthropic defines two ways to score k trials of one task. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- **pass@k** "measures the likelihood that an agent gets at least one correct solution in k attempts."
- **pass^k** "measures the probability that all k trials succeed."

The page gives the definitions only. It gives no formula and no estimator. I could not verify an unbiased estimator from any source, so this lesson does not teach one.

What this means for a gate (team advice, built on the definitions):

- **pass^k is the strict view.** One failed trial out of k breaks it. Use it for tasks that must never break. That fits a regression suite, which "should have a nearly 100% pass rate".
- **pass@k is the generous view.** One lucky trial in k satisfies it, so it hides flakiness. Use it to track capability, not to gate.
- Your `baseline.json` stores passed trials per task out of k. From that you can read both views: a task at 3 of 3 satisfies pass^3. A task at 1 of 3 satisfies pass@3 but not pass^3.

### 3.9 Statistics for a small sample (added 2026-11, deepening)

A pass count from a few trials is an estimate, not the truth. Anthropic's statistics post gives five recommendations for model evals. ([statistics post](https://www.anthropic.com/research/statistical-approach-to-model-evals))

1. **Report the standard error of the mean (SEM) with each score.** The SEM is "derived from the Central Limit Theorem". "A 95% confidence interval can be calculated from the SEM by adding and subtracting 1.96 x SEM from the mean score." A **confidence interval** is a range that the true score probably lies in.
2. **Cluster standard errors on the unit of randomization.** Clustered errors on popular evals "can be over three times as large as naive standard errors." In plain words: trials of the same task are not independent, so treating 15 trials as 15 separate questions makes you too confident.
3. **Reduce variance within questions** by resampling answers from the same model several times. That is what `TRIALS` does.
4. **Analyze paired differences.** "Since the question list is shared across models, conducting a paired-differences test lets us eliminate the variance in question difficulty." A CI run compares the same tasks before and after, so it is paired by nature. The post says question-score correlations between frontier models are roughly 0.3 to 0.7.
5. **Use power analysis.** (Power and effect size are defined in the word list in 3.9b.) Power analysis links the number of observations, the statistical power and the effect size. The post's example is "Model A outperforms Model B by 3 percentage points."

What I could not verify: the fetch of the post returned no formula for the SEM of a pass/fail score. So no formula is given here.

**An exact interval you can compute.** SciPy has `scipy.stats.binomtest(k, n, p=0.5, alternative='two-sided')`. The result has `k`, `n`, `alternative`, `statistic` ("The estimate of the proportion of successes") and `pvalue` (the p-value and "two-sided" are explained in the word list in section 3.9b). Its `proportion_ci(confidence_level=0.95, method='exact')` method gives a confidence interval for the pass rate. The docs page I read showed only `method='exact'`. I could not confirm a `'wilson'` option. ([SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html)) Install with `pip install scipy`; the package name comes from the docs domain, and the install command was not on the page.

**How to read it (team advice).** With 3 trials of 2 tasks, the interval around the pass rate is very wide. Say so in the report. Do not pretend a 6-of-6 versus 5-of-6 difference is precise. The Central Limit Theorem rule (1.96 x SEM) is weak at 5 tasks, so for a small sample prefer an exact method on per-task outcomes to a z-interval.

**A method for the tolerance (team advice, replaces "a team choice").**

1. Run the unchanged agent N times on the gate sample (for example N = 10). Use the pinned model ID.
2. Record the total passed trials of each run.
3. Look at the spread: lowest to highest.
4. Set the tolerance just beyond the normal drop from the baseline.
5. Re-measure after any model, prompt or task change.

The Anthropic article gives no threshold method, so this procedure is not from it. It is a way to replace a guess with a measurement. The cost of N runs is real spend, so work it out with Sample 3 first.

### 3.9b Bootstrap intervals and sample size (added 2026-11, deepening)

**Bootstrap.** A **bootstrap** builds a confidence interval by resampling your own data many times and recomputing the score each time. SciPy has it as `scipy.stats.bootstrap(data, statistic, *, n_resamples=9999, batch=None, vectorized=None, paired=False, axis=0, confidence_level=0.95, alternative='two-sided', method='BCa', bootstrap_result=None, rng=None, random_state=None)`. `confidence_level` defaults to 0.95 and `n_resamples` to 9999. `method` can be `'percentile'`, `'basic'` ("reverse percentile") or `'BCa'` (bias-corrected and accelerated, the default). The page writes the default as `'BCa'` and lists `'bca'`, so check which spelling your SciPy accepts. `data` must be a sequence of samples, for example `data = (data,)`. The result's `.confidence_interval` prints as `ConfidenceInterval(low=..., high=...)`. ([SciPy bootstrap](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html))

A per-task resample means: take the per-task pass rates (one number per task) as the data, resample tasks with replacement, and average each resample. That respects the clustering in point 2 above, because the unit you resample is the task, not the trial.

```python
import numpy as np
from scipy.stats import bootstrap

per_task_rate = np.array([1.0, 1.0, 0.67, 1.0, 0.33])  # hypothetical
res = bootstrap((per_task_rate,), np.mean, confidence_level=0.95,
                rng=np.random.default_rng(0))
print(res.confidence_interval)
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype, built from the SciPy page's call shape. The rates are made-up numbers. You run this in lab step 16b (`pip install statsmodels numpy` first; numpy is needed here). No expected digits are given, because none were verified.

Why it is weak with 2 to 5 tasks. This is my judgement, not a statement on the SciPy page. With 5 tasks there are only a handful of distinct resamples, and a resample can hold all-identical values. The SciPy page does say a degenerate bootstrap distribution (for example all values identical) can raise `DegenerateDataWarning` and give NaN bounds with `'BCa'`, and that the interval is approximate. So at gate size, prefer the exact binomial interval above and show the counts.

**Words you need first.** Plain explanations; the first two follow the statsmodels page, the rest are standard statistics terms explained in the content team's own words.

- **Significance (alpha)** is the probability of a type I error. A **type I error** is a false alarm: you raise a regression when nothing changed. A common choice is 0.05 (statsmodels page example).
- **Type II error** is a miss: the agent really got worse and the gate did not notice.
- **Power** is "one minus the probability of a type II error": the chance of catching a real drop. A common choice is 0.8 (statsmodels page example).
- **Two-sided** means the test counts a change in either direction, up or down. It is the default, `alternative='two-sided'`, in both SciPy's `binomtest` and statsmodels' `solve_power`.
- **p-value** (`pvalue` on the `binomtest` result) is how surprising your data would be if nothing had changed. A small p-value, below your alpha, means "probably a real change". The gate in this lesson does not use it; the exact interval is easier to read.
- **Standard deviation** is the typical spread of values around their mean. The statsmodels page defines effect size as "the difference between the two means divided by the standard deviation", so effect size is a drop measured in units of spread.

**How many trials do you need? (worked, team arithmetic)** Question: how many trials to detect a fall from a 95 percent to an 80 percent pass rate, at significance 0.05 (two-sided) and power 0.8? Power is defined just above. statsmodels gives the pieces. `proportion_effectsize(prop1, prop2, method='normal')` is `2 * (arcsin(sqrt(prop1)) - arcsin(sqrt(prop2)))`. `NormalIndPower.solve_power(effect_size=None, nobs1=None, alpha=None, power=None, ratio=1.0, alternative='two-sided')` solves for the one argument you leave as `None`. `nobs1` is the number of observations in sample 1, and sample 2 has `nobs1 * ratio`. ([proportion_effectsize](https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_effectsize.html), [solve_power](https://www.statsmodels.org/stable/generated/statsmodels.stats.power.NormalIndPower.solve_power.html))

```python
from statsmodels.stats.proportion import proportion_effectsize
from statsmodels.stats.power import NormalIndPower

es = proportion_effectsize(0.95, 0.80)   # about 0.476 by hand
n = NormalIndPower().solve_power(effect_size=es, alpha=0.05, power=0.8)
print(es, n)
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Check the output against my hand figure below. Lab step 16b runs it and tells you what to expect (approximately 0.476 and 34.6).

By hand: effect size = 2 x (1.3453 - 1.1071) = about 0.476. With the usual normal approximation, n per group = (1.96 + 0.8416)^2 / 0.476^2 = about 35 trials per group. This is my arithmetic, not from a source, and no official page I opened gives this worked figure. Two cautions. It treats baseline and candidate as two independent groups of trials. Tasks are clustered (point 2 above), so the real need is larger. And a 5-task, 3-trial gate has 15 trials, under half of 35.

Cost, using Sample 3's invented per-trial figures ($0.0015 for Haiku, $0.03 for Sonnet): 35 trials is about $0.05 on Haiku and $1.05 on Sonnet. The baseline group costs the same again if you rerun it. Replace these with your own measured cost per trial. Smaller drops need far more trials, because n grows as the effect size shrinks.

### 3.10 Per-task regression detection (added 2026-11, deepening)

A total count can hide a break. If task A falls from 3 of 3 to 0 of 3 while task B rises from 2 of 3 to 3 of 3, the total moves by only 2. Per-task checks avoid this.

Team advice: store per-task passes and trials in the baseline and the results. Fail if any task that always passed before now fails any trial (the pass^k view). Also report the total pass rate with an interval. This follows the regression-eval rule that a decline in score "signals that something is broken". ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) The trade-off: a strict per-task rule fails more often on noise. Tune it with the N-runs measurement above, or apply strictness only to tasks you have measured as stable.

### 3.11 Gating on cost, latency and failure to measure (added 2026-11, deepening)

`gate.py` in Sample 2 (section 5) checks only the pass count. The harness has more to gate on. Anthropic says latency, token usage, cost per task and error rates "can be tracked on a static bank of tasks." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) The `ResultMessage` fields available are `total_cost_usd` (`float | None`), `duration_ms`, `duration_api_ms`, `num_turns` and `subtype`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

- **A cost gate is a regression signal, not a bill.** `total_cost_usd` is "not authoritative billing data". So "mean cost per task rose" is a fair thing to fail on. "Don't bill end users or trigger financial decisions from these fields" still applies. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- **Use a ratio.** Team advice: fail if mean cost per task rises more than a set ratio over the baseline (for example 30 percent; the value is a choice). Keep `None` costs out of the mean and count them, as section 5 does.
- **Latency on shared runners is noisy** and includes queueing (team advice). Gate on `num_turns` and cost first. Report latency without failing on it.
- **Failure to measure is not a pass.** `subtype` is one of `"success"`, `"error_during_execution"`, `"error_max_turns"`, `"error_max_budget_usd"`, `"error_max_structured_output_retries"`. When `max_turns` is hit, a single-shot `query()` call "raises an error after yielding" the result, "so wrap the loop in a try block". Connection or process failures yield no result message at all. A gate must treat these as failures to measure, not as passes. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

### 3.12 LLM-as-judge graders in CI, and grader drift (added 2026-11, deepening)

If a grader is itself a model call, the gate gains three new risks: extra spend inside the same limit, a judge that changes, and a judge that is wrong.

- Anthropic says "LLM-as-judge graders should be closely calibrated with human experts", and for research agents "LLM-based rubrics should be frequently calibrated against expert human judgment." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- Anthropic's develop-tests page lists the principle "Automate when possible" (multiple-choice, string match, code-graded, LLM-graded). Its LLM-grader examples carry the comment "Generally best practice to evaluate with a different model from the one used to generate the evaluated output", and they ask the judge for "Output only the number." or "Output only 'yes' or 'no'." Its own example code uses `claude-opus-5-5` for both roles. The page's rubric and reason-first tips were beyond what I could read. ([develop-tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests))
- **Pin the judge.** "Every Claude model ID is a pinned snapshot." A pinned judge ID is the documented way to keep the judge from changing under you. An edit to the rubric or judge prompt still changes scores, so it needs a baseline refresh (team advice). ([models](https://platform.claude.com/docs/en/models/overview))

**Grader drift** means the same agent scores differently because the grader moved. The Anthropic page does not use the term. Its nearest line is that automated evals require "ongoing maintenance as product and model evolves to avoid drift." ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Team advice for catching it:

1. Keep the judge prompt in the repository.
2. Keep a small human-labelled calibration set (for example 20 cases).
3. Run it in a nightly job. Track agreement. The metric is a suggestion; the page only says to calibrate. **Percent agreement** is the share of cases where the judge and the human gave the same verdict. **Kappa** (optional background, not a prerequisite) is agreement between two raters corrected for the agreement they would reach by chance. Start with percent agreement.
4. If agreement drops, freeze the gate until the judge is recalibrated.
5. Use deterministic code graders for the blocking PR gate wherever you can. They cost nothing and cannot drift.

### 3.13 Drift tracking and baseline refresh (added 2026-11, deepening)

Two ideas that a per-PR gate cannot cover alone.

- **Drift** here means the same code scoring differently over time. Causes: a provider-side change, an unpinned alias, a grader change. A per-PR gate runs only when someone pushes, and compares only to the baseline, so it cannot see this. The fix is a **scheduled run** of the same sample on `main`. The `schedule` event is documented: example `- cron: "15 4,5 * * *"`; "The shortest interval you can run scheduled workflows is once every 5 minutes."; "Scheduled workflows run on the latest commit on the default branch."; runs can be delayed under load; and "In a public repository, scheduled workflows are automatically disabled when no repository activity has occurred in 60 days." ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) No official page defines "drift tracking" for evals. Only the schedule mechanism is verified.
- **Baseline refresh** is the deliberate act of replacing `baseline.json` with a new known-good run. Team advice: do it only through a separate workflow that a person starts, and that a reviewer approves. Never in the same pull request that changes the agent.

### 3.14 Eval saturation and ownership (added 2026-11, deepening)

"Eval saturation occurs when an agent passes all of the solvable tasks, leaving no room for improvement." A saturated gate still catches backsliding, but it no longer measures progress. "An eval suite is a living artifact that needs ongoing attention and clear ownership to remain useful." Name an owner for the gate sample, and review it when you graduate capability tasks into it. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Push to PR branch<br/>synchronize] --> C[Concurrency group:<br/>cancel older run for same ref]
    C --> B[Job changes:<br/>outputs run_eval true or false]
    C --> D[Job unit-tests<br/>cheap, no model, runs every PR]
    B --> W[Job eval: needs changes and unit-tests]
    D -- fails --> X[Eval job never starts]
    D -- passes --> W
    W --> V{run_eval is true,<br/>or manual run?}
    V -- no --> Z[Job eval skipped by if:<br/>reports Success, no cost]
    V -- yes --> E[Job eval starts]
    E --> F[Step: harness.py on small sample<br/>step timeout, per-run budget]
    F --> G[results.json]
    G --> H[Upload artifact]
    H --> I[Step: gate.py<br/>baseline.json vs results.json]
    I -- within tolerance, complete --> P[exit 0: check passes]
    I -- drop too big or run incomplete --> Q[exit 1: check fails]
    Q --> R{Check is required?}
    R -- yes --> S[Merge blocked]
    R -- no --> T[Red check, merge still possible]
```

Built from [syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), [protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches) and the team's gate design.

### Step by step

1. **A commit is pushed to a pull request branch.** That is the `synchronize` activity, and it starts a run. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
2. **A cheap `changes` job decides whether the eval is needed.** (Corrected 2026-11.) The first version of this lesson put a `paths` filter on the trigger. `paths` does restrict a workflow to runs where specific files changed ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)). But a workflow skipped that way leaves its checks "Pending", and a required check that stays Pending blocks the merge ([troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks)). So the workflow now always starts. A `changes` job outputs `run_eval=true` or `false`, and the `eval` job skips itself with an `if`. A job skipped by a conditional "reports Success". Details in section 4b.
3. **The concurrency group cancels older runs.** "There can be at most one running job or workflow in a concurrency group at any time." With `cancel-in-progress: true`, a new push cancels the older run, so you stop paying for a stale eval. ([concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency))
4. **The cheap job runs first.** `jobs.<job_id>.needs` makes jobs run in sequence: "To run jobs sequentially, you can define dependencies on other jobs using the `jobs.<job_id>.needs` keyword." The paid eval job lists the test job in `needs`. If the tests fail, no model call is made. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
5. **The secret reaches the eval job.** The key is passed as an `env:` entry, in the form `${{ secrets.NAME }}`. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions)) `jobs.<job_id>.env` is "A `map` of variables that are available to all steps in the job." ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
6. **The harness runs the sample.** It runs `TASKS` for `TRIALS` trials each, with per-trial limits and the `TOTAL_BUDGET_USD` check, then writes `results.json`. Each independent `query()` result covers only its own call, so the harness adds the totals itself. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
7. **The results are saved as an artifact.** `actions/upload-artifact` keeps files from the run, with `retention-days` from 1 to 90. ([upload-artifact](https://github.com/actions/upload-artifact))
8. **The gate compares.** `gate.py` loads `baseline.json` and `results.json`. It checks the run is complete, then checks the drop. (Team design.)
9. **The exit code decides.** Exit 0 passes the step. A non-zero exit fails the step and the job. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
10. **Branch protection turns red into blocked.** Only if the eval job's check is required. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

### 4b. Required check without the Pending trap (added 2026-11, deepening)

This is team design, built from the two documented behaviours in section 3.5. I did not run it. **Test it yourself with a docs-only pull request and confirm the check goes green, not Pending.**

1. The trigger is plain `pull_request`, with **no `paths`**. The workflow always starts, so the checks always report.
2. Job `changes` (cheap, no model) works out whether eval-relevant files changed. For example, `git diff --name-only origin/${{ github.base_ref }}...HEAD`, matched against `agent/`, `prompts/`, `evals/`, `gate.py` and `baseline.json`. It publishes `run_eval=true` or `run_eval=false` as a job output.
3. Job `eval` has `needs: changes` (and `unit-tests`) and `if: needs.changes.outputs.run_eval == 'true' || github.event_name == 'workflow_dispatch'`. `jobs.<job_id>.if` "prevent[s] a job from running unless a condition is met".
4. When the condition is false, the job is skipped and "reports Success". The required check goes green. No model call is made.
5. **Require `unit-tests` as well as `eval`** (job names must be unique across workflows). Requiring only `eval` is unsafe: if `unit-tests` fails, `eval` is skipped and "may not block merging". ([troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))
6. The documented alternative: "Use `always()` with `needs` for required checks that depend on other jobs." So you can add a final small `gate-status` job with `needs: [unit-tests, eval]` and `if: always()` that fails when either failed, and require that single job instead. The `always()` and `needs` advice is from the troubleshooting page. The name `gate-status` and its script are the content team's design, untested. ([troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))
7. Check it in your repository: push a failing unit test and confirm the merge is blocked.

Two things the brief did not confirm, so check them in the lab: how a job publishes an output (the Sample 4 workflow uses the `$GITHUB_OUTPUT` file and a job `outputs:` map, which I know from general practice, not from the brief), and whether `git diff` against the base branch needs a deeper checkout than the default.

**Permissions.** If a job posts a comment or label, set `permissions`. The scopes include `contents` and `pull-requests`, each `read`, `write` or `none`. "If you specify the access for any of these permissions, all of those that are not specified are set to `none`." A job that comments on a pull request needs `pull-requests: write`, and `contents: read` to check out. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

**Two security points about who can trigger a paid run**

- On a pull request from a fork, "secrets are not passed to the runner when a workflow is triggered from a forked repository", and the `GITHUB_TOKEN` is read-only. So a paid eval on a fork PR gets no API key and cannot spend. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
- "Running untrusted code on the `pull_request_target` trigger may lead to security vulnerabilities." Do not use `pull_request_target` to run eval code from a PR. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

---

## 5. Small working example

Four samples. Samples 1 and 2 are code. Sample 3 is the cost estimate. Sample 4 is the pipeline. A fifth part gives the zero-cost route.

Setup: Python 3.10 or later, a venv, and `pip install claude-agent-sdk`. `ANTHROPIC_API_KEY` must be in the process environment, as in 9.3. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [PyPI](https://pypi.org/project/claude-agent-sdk/))

### Sample 1 — make `harness.py` save its results (learning prototype)

Change two things in your 9.3 `harness.py`. First, in `run_agent`, replace `model="sonnet"` with a pinned full model ID. "Every Claude model ID is a pinned snapshot", and the 9.3 alias `"sonnet"` is not one. The IDs in the models overview are `claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5` and `claude-fable-5-2`. ([models](https://platform.claude.com/docs/en/models/overview)) Second, add the lines below to the end of `main()`, right after `report(records)`. The block shows `main()` as a stub so the indentation is clear. Your real `main()` keeps all its 9.3 code in place of the `...` line. (Fixed 2026-11: the earlier fragment started with an indented line and would not compile if pasted on its own, and it did not import `Path`.)

```python
import json  # at the top of the file with the other imports
from pathlib import Path  # skip if your 9.3 file already imports it


def main():
    ...  # your existing 9.3 code that builds `records`
    report(records)
    out = {
        "meta": {
            "model": "claude-haiku-5-5",
            "trials_per_task": TRIALS,
            "tasks": len(TASKS),
            "spent_known_usd": sum(r["cost_usd"] or 0.0 for r in records),
            "unknown_cost_trials": sum(r["cost_usd"] is None for r in records),
        },
        "records": records,
    }
    Path("results.json").write_text(json.dumps(out, indent=2))
```

Not run by the content team — you will run and verify it in the lab.

Based on the 9.3 harness. The saved fields come from the 9.3 records. The `meta` layout is the team's own.

**What each important part does**

- The pinned model ID makes the gate test the same thing every time. A baseline recorded on one model and a gate run on another would compare two different agents. (Team advice, using [models](https://platform.claude.com/docs/en/models/overview).) Use the same ID that `baseline.json` records.
- `trials_per_task` and `tasks` let the gate know how many records a complete run must have.
- `unknown_cost_trials` keeps `None` costs visible. `total_cost_usd` can be `None`, and the 9.3 lesson treats that as unknown, not free. (The brief's reading-cost sample treats `None` as 0; this lesson follows 9.3.)
- `results.json` is written even if the budget stopped the loop early. The gate then sees fewer records than expected and fails the run.
- Keep the sample small: 3 to 5 tasks and about 3 trials. (Team advice.)

### Sample 2 — `gate.py` and `baseline.json` (learning prototype)

`baseline.json` is a known-good run, saved by hand from a run you checked:

```json
{
  "meta": {"model": "claude-haiku-5-5", "task_set_version": "1",
           "date": "2026-11-26", "trials_per_task": 3},
  "tasks": {"order-number": 3, "status": 3}
}
```

`gate.py`:

```python
import json
import os
import sys
from collections import Counter

TOLERANCE = 1  # team choice: allowed drop in passed trials


def check(baseline, records, tolerance=TOLERANCE):
    expected = baseline["meta"]["trials_per_task"] * len(baseline["tasks"])
    passes = Counter()
    for r in records:
        passes[r["task_id"]] += bool(r["passed"])
    problems = []
    if len(records) < expected:
        problems.append(f"incomplete run: {len(records)} of {expected} trials")
    drop = sum(baseline["tasks"].values()) - sum(passes.values())
    if drop > tolerance:
        problems.append(f"passed trials fell by {drop} (tolerance {tolerance})")
    return problems, passes


def main():
    baseline = json.load(open("baseline.json"))
    records = json.load(open("results.json"))["records"]
    problems, passes = check(baseline, records)
    lines = ["| task | baseline passed | now passed |", "|---|---|---|"]
    for task_id, base in baseline["tasks"].items():
        lines.append(f"| {task_id} | {base} | {passes[task_id]} |")
    print("\n".join(lines))
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a") as f:
            f.write("\n".join(lines) + "\n")
    if problems:
        sys.exit("EVAL GATE FAILED: " + "; ".join(problems))
    print("Eval gate passed.")


if __name__ == "__main__":
    main()
```

Not run by the content team — you will run and verify it in the lab.

This is the team's own code, following the gate design in the team advice for this topic. The exit behaviour is from [sys](https://docs.python.org/3/library/sys.html). The summary file is from [workflow commands](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands).

**What each important part does**

- `check` is a plain function with no file or network access. That makes it easy to test with no model calls (zero-cost route below).
- `expected` is the number of records a complete run must have. If the total budget stopped the harness early, `len(records)` is smaller, and the gate fails. A run that could not finish measuring must not pass. (Team advice.)
- `passes` counts passed trials per task. A `Counter` returns 0 for a task that has no records.
- `drop` compares total passed trials with the baseline. It blocks only when the drop is bigger than `TOLERANCE`. With 2 tasks and 3 trials, a baseline of 6 and a tolerance of 1 means a run with 5 passes is allowed and a run with 4 is blocked. The value 1 is a starting guess. Tune it (section 3.6).
- `sys.exit("...")` with a string prints the message to `stderr` and gives exit code 1. That fails the step. ([sys](https://docs.python.org/3/library/sys.html))
- The table is appended to `$GITHUB_STEP_SUMMARY` as GitHub-flavored Markdown. Each step has its own summary file, combined per job, limited to 1 MiB per step. ([workflow commands](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands)) It shows counts, not only rates.
- Optional: an error annotation uses the form `::error file={name},line={line},endLine={endLine},title={title}::{message}`. ([workflow commands](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands))

### Sample 3 — estimate the cost before the first run (worked arithmetic)

Cost per run is tokens times price. Prices are per million tokens, input / output. Claude Haiku 5.5 is from $0.10 / $0.50 for prompts up to 100,000 tokens. Claude Sonnet 5.5 is $2 / $10. Claude Opus 5.5 is $4 / $20. The Batch API is 50 percent off. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

The token counts below are **made-up numbers for practice**, not measurements. Replace them with your own from a real run.

```text
Assume per trial: 10,000 input tokens, 1,000 output tokens (hypothetical)
Haiku 5.5:  10,000 x $0.10 / 1,000,000 = $0.0010 input
             1,000 x $0.50 / 1,000,000 = $0.0005 output
             per trial = $0.0015
2 tasks x 3 trials = 6 trials  ->  $0.009 per run
Sonnet 5.5: 10,000 x $2 / 1e6 = $0.02;  1,000 x $10 / 1e6 = $0.01
             per trial = $0.03;  6 trials = $0.18 per run
```

Now multiply by the number of pushes you expect. Ten pushes to one pull request is ten runs, unless the concurrency group cancels some. Then set `TOTAL_BUDGET_USD` comfortably above one run's estimate and far below what you would accept losing. The SDK's own estimate is "not authoritative billing data" ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)), so the Console limit is the real cap.

### Sample 4 — the pipeline (learning prototype)

Save as `.github/workflows/eval-gate.yml`. Use the action versions from your own 13.2 workflow. The `@v6` and `@v5` tags below are from the 13.2 lesson and were not re-checked. `actions/upload-artifact@v7` is the major tag on the repository page. Check all three before relying on them.

```yaml
name: Eval gate

on:
  pull_request:          # no `paths:` here, on purpose (section 3.5 and 4b)
  workflow_dispatch:

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  changes:
    runs-on: ubuntu-latest
    outputs:
      run_eval: ${{ steps.diff.outputs.run_eval }}
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0   # not verified in the brief; diff needs history
      - id: diff
        run: |
          if git diff --name-only "origin/${{ github.base_ref }}...HEAD" \
             | grep -E '^(agent/|prompts/|evals/|harness\.py|gate\.py|baseline\.json)'; then
            echo "run_eval=true" >> "$GITHUB_OUTPUT"
          else
            echo "run_eval=false" >> "$GITHUB_OUTPUT"
          fi

  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: pip install pytest && pytest

  eval:
    needs: [changes, unit-tests]
    if: needs.changes.outputs.run_eval == 'true' || github.event_name == 'workflow_dispatch'
    timeout-minutes: 30
    runs-on: ubuntu-latest
    env:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: pip install claude-agent-sdk
      - name: Run harness on the sample
        timeout-minutes: 15
        run: python harness.py
      - uses: actions/upload-artifact@v7
        with:
          name: eval-results
          path: results.json
          if-no-files-found: error
          retention-days: 5
      - name: Gate against baseline
        run: python gate.py
```

Not run by the content team — you will run and verify it in the lab.

The concurrency block and the artifact step are copied from the docs ([concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency), [upload-artifact](https://github.com/actions/upload-artifact)); the artifact `name` and `path` are changed. The rest is the team's own, in the shape of the 13.2 workflow.

**What each important part does**

- (Changed 2026-11.) The trigger has **no `paths` filter**. The earlier version had one, which would leave a required `eval` check Pending on a docs-only pull request and block the merge. Now the `changes` job does the filtering and the `eval` job skips itself with `if`, which reports Success. `workflow_dispatch` adds a manual "Run workflow" trigger, a manual-only variant. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), [troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))
- The `changes` job lists the eval-relevant paths in its `grep`. Adjust to your layout. The `$GITHUB_OUTPUT` file, the job `outputs:` map and `fetch-depth: 0` are from general practice, not from the brief. Verify them in the lab. With `fetch-depth: 0` unverified, a shallow checkout may leave `origin/<base>` missing, and then the diff step fails. Fix by checking the step log. The `grep` exits non-zero when nothing matches, which the `if` turns into `run_eval=false`.
- `timeout-minutes: 30` on the `eval` job is the job-level limit: "The maximum number of minutes to let a job run before GitHub automatically cancels it. Default: 360". ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- The `|| github.event_name == 'workflow_dispatch'` part of the `eval` job's `if` lets a manual run go ahead. A manual run has no base branch (`github.base_ref` is empty), so the diff would find nothing, `run_eval` would be `false`, and the manual trigger would never run the eval. (Team design, untested.)
- The `concurrency` block cancels a stale run when you push again.
- `unit-tests` runs first. `eval` has `needs: [changes, unit-tests]`, so a failing unit test stops the spending. Note that when a needed job fails, `eval` is skipped. The troubleshooting page says "The dependent job is skipped and may not block merging", so require `unit-tests` as well as `eval`, or use `always()` with `needs` on a single required job (section 4b). Test that a failing `unit-tests` job blocks the merge in your repository. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), [troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))
- `env:` at job level hands the key to every step of the eval job. The secret is created in Settings, Secrets and variables, Actions, "New repository secret", or with `gh secret set SECRET_NAME`. **You approve this before it is created.** ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))
- `timeout-minutes: 15` on the harness step kills the process if the agent hangs. The job-level limit above is the outer guard; this step limit is the tighter one on the harness.
- `if-no-files-found: error` fails the upload if `results.json` was never written.
- The upload step sits **before** the gate step, on purpose. That way the results are kept whether or not the gate then fails, without needing any extra condition.
- The gate step has **no `continue-on-error`**. At step level it "Prevents a job from failing when a step fails", and at job level it lets the run pass when the job fails. Setting it on the gate would defeat the block. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- The job names `changes`, `unit-tests` and `eval` must be unique across all workflows if you make them required. Your 13.2 workflow already has a job called `test`; these names avoid a clash. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

### The planted regression test

You prove the gate works with two runs. **You approve every push.**

1. **No false block.** Push the unchanged agent. The check must go green. If it goes red, the tolerance is too tight or the sample is too noisy (section 8).
2. **Planted regression.** Make a deliberate bad change: break the agent's system prompt or tool description, or change a grader's expected value (for example, `"A-1042"` to `"A-9999"`). Push it. With the baseline above, the task `order-number` falls from 3 to 0, a drop of 3 against a tolerance of 1, so the gate exits 1.
3. **See the block.** The check is red. With "Require status checks to pass before merging" on and the `eval` check required, the merge is blocked. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))
4. **Revert** the bad change and push again. The check should go green. Then turn off or keep the required check as you choose.
5. **(added 2026-11, deepening) Docs-only pull request.** Open a pull request that changes only a docs file, with the `eval` check required. The `eval` check must go green (skipped by `if`, reporting Success), not sit at "Waiting for status to be reported". If it sits Pending, the filter is on the trigger or the check name is wrong. I did not run this, so this step is how you verify section 4b.

### Local-only route (no push, no secret)

Run your harness, then the gate, and read the exit code.

```text
python harness.py          # writes results.json (costs money)
python gate.py
echo $?                    # expect 0
# now plant the regression locally, rerun both, then:
echo $?                    # expect 1
```

Not run by the content team — you will run and verify it in the lab.

The harness still calls the model, so set the Console limit first.

### Zero-cost route (no model calls, no push)

Test `check()` with fake records. This also works as the fallback if your 9.3 code is unusable. Save as `test_gate.py` next to `gate.py` (learning prototype):

```python
from gate import check

BASE = {"meta": {"trials_per_task": 3},
        "tasks": {"order-number": 3, "status": 3}}


def fake(order_passes, status_passes):
    rows = [("order-number", i < order_passes) for i in range(3)]
    rows += [("status", i < status_passes) for i in range(3)]
    return [{"task_id": t, "passed": p} for t, p in rows]


def test_unchanged_passes():
    problems, _ = check(BASE, fake(3, 3))
    assert problems == []


def test_one_flaky_trial_is_tolerated():
    problems, _ = check(BASE, fake(2, 3))
    assert problems == []


def test_planted_regression_blocks():
    problems, _ = check(BASE, fake(0, 3))
    assert problems


def test_incomplete_run_blocks():
    problems, _ = check(BASE, fake(3, 3)[:4])
    assert problems
```

Not run by the content team — you will run and verify it in the lab.

Run `pytest`. A planted regression flips answers in the fake data, so the gate logic is tested with no API calls. (Team advice.) The unit-tests job in Sample 4 runs these same tests on every change.

### Sample 5 — per-task strict check and an exact interval (added 2026-11, deepening) (learning prototype)

This adds the ideas from sections 3.8 to 3.10. It reads the same `baseline.json` and `results.json` shapes as Sample 2. Save as `gate_stats.py`.

```python
from collections import defaultdict
from scipy.stats import binomtest


def per_task(records):
    seen = defaultdict(lambda: [0, 0])  # task_id -> [passes, trials]
    for r in records:
        seen[r["task_id"]][1] += 1
        seen[r["task_id"]][0] += bool(r["passed"])
    return seen


def check_strict(baseline, records):
    k = baseline["meta"]["trials_per_task"]
    seen, problems = per_task(records), []
    for task_id, base_passes in baseline["tasks"].items():
        passes, trials = seen[task_id]
        if trials < k:
            problems.append(f"{task_id}: only {trials} of {k} trials ran")
        elif base_passes == k and passes < k:
            problems.append(f"{task_id}: was {base_passes}/{k}, now {passes}/{trials}")
    return problems


def pass_rate_interval(records):
    n = len(records)
    k = sum(bool(r["passed"]) for r in records)
    ci = binomtest(k, n).proportion_ci(confidence_level=0.95, method="exact")
    return k / n, ci.low, ci.high
```

Not run by the content team — you will run and verify it in the lab.

Based on the SciPy `binomtest` and `proportion_ci(confidence_level=0.95, method='exact')` calls. The rest is the team's own. ([SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html))

**What each important part does**

- `per_task` counts passes and trials for each task. A task with no records gets `[0, 0]`, so `trials < k` catches a task the run never reached (the same failure as the 9.3 early-stop case).
- `check_strict` is the pass^k view. A task that went 3 of 3 in the baseline must still go 3 of 3. A task already flaky in the baseline (say 2 of 3) is not held to it, because the baseline says it was never stable. That is a team design choice.
- `pass_rate_interval` returns the rate and the exact 95 percent bounds. Print them in the report. With a handful of trials the bounds will be wide, which is the honest message.
- The interval has attributes `.low` and `.high`. The SciPy page's example output shows `ConfidenceInterval(low=0.05684686759024681, high=1.0)` from `result.proportion_ci(confidence_level=0.95)`. ([SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html)) Still print `ci` in the lab to see it for yourself.

### Sample 6 — cost and failure-to-measure checks (added 2026-11, deepening) (learning prototype)

This adds section 3.11. It assumes you add `"mean_cost_usd"` to the baseline `meta` (a team field; the value comes from a run you checked). The records already have `cost_usd` and `subtype` from 9.3.

```python
BAD_SUBTYPES = {"error_during_execution", "error_max_turns",
                "error_max_budget_usd", "error_max_structured_output_retries"}


def check_cost(baseline, records, max_ratio=1.3):
    problems = []
    known = [r["cost_usd"] for r in records if r["cost_usd"] is not None]
    unknown = len(records) - len(known)
    if known:
        mean = sum(known) / len(known)
        limit = baseline["meta"]["mean_cost_usd"] * max_ratio
        if mean > limit:
            problems.append(f"mean cost per trial {mean:.4f} above {limit:.4f}")
    failed = [r["task_id"] for r in records if r.get("subtype") in BAD_SUBTYPES]
    if failed:
        problems.append(f"{len(failed)} trial(s) ended in an error subtype: {failed}")
    return problems, unknown
```

Not run by the content team — you will run and verify it in the lab.

The subtype names are from the Python reference. The ratio and the baseline field are the team's own. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**What each important part does**

- `None` costs are left out of the mean and counted in `unknown`. Print that count. Do not treat unknown as zero.
- `max_ratio=1.3` means "fail if mean cost per trial rises over 30 percent". The 30 is an example, not a recommendation. Pick yours from the N-runs measurement.
- A trial that ended in an error subtype is a problem by itself. It did not measure anything, so it must not slide through as a quiet pass.
- Latency is not checked. Report `latency_s` in the summary table instead (section 3.11).
- Call `check_cost` from `main()` next to `check`, and join both problem lists before `sys.exit`.

### Sample 7 — PR comment, scheduled drift run, baseline refresh (added 2026-11, deepening) (learning prototype)

Three small workflow pieces. Each is a **cost and approval event**: a scheduled run spends money with nobody pushing, and the refresh workflow writes to your repository. You approve each before it exists.

**(a) Show the diff table. Summary first, comment second.** The Sample 2 step summary always works and needs no extra permission. Job summary: append Markdown with `echo "{markdown content}" >> $GITHUB_STEP_SUMMARY`. Each step's summary is limited to 1 MiB. ([workflow commands](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands)) Add a comment only if you want one. Every pull request is an issue, so the comment endpoint is `POST /repos/{owner}/{repo}/issues/{issue_number}/comments`. ([REST](https://docs.github.com/en/rest/issues/comments?apiVersion=2022-11-28)) With `actions/github-script@v9`, "By default, github-script will use the token provided to your workflow." ([github-script](https://github.com/actions/github-script))

```yaml
permissions:
  contents: read
  pull-requests: write
steps:
  - uses: actions/github-script@v9
    with:
      script: |
        github.rest.issues.createComment({
          issue_number: context.issue.number,
          owner: context.repo.owner,
          repo: context.repo.repo,
          body: "Eval gate: see the job summary for the table."
        })
```

Not run by the content team — you will run and verify it in the lab.

Only the `uses` line and `issue_number: context.issue.number` are confirmed by the brief. The `with: script:` wrapper, `owner`, `repo` and `body` were **not confirmed**; they are filled in from the REST endpoint's parameters and general practice. Check them against the github-script page. Updating one existing comment instead of posting a new one on every push is the better habit (team advice), but the update call was not verified, so it is not shown. A fork PR gets a read-only token, so expect this step to fail there ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)).

**(b) Scheduled drift run.** A second workflow runs the same sample on `main` and keeps the result.

```yaml
name: Eval drift
on:
  schedule:
    - cron: "15 4 * * 1"   # example: Mondays 04:15 UTC
  workflow_dispatch:
jobs:
  drift:
    runs-on: ubuntu-latest
    timeout-minutes: 30
    env:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with: {python-version: '3.12'}
      - run: pip install claude-agent-sdk
      - run: python harness.py
      - uses: actions/upload-artifact@v7
        with:
          name: eval-drift-${{ github.run_id }}
          path: results.json
          retention-days: 90
```

Not run by the content team — you will run and verify it in the lab.

The `schedule` event, its runs on the default branch and the 60-day pause are from [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows). The artifact keys are from [upload-artifact](https://github.com/actions/upload-artifact), with `retention-days` allowed from 1 to 90. The artifact name uses `github.run_id` so each run keeps its own file (a team choice; the expression comes from general practice, not the brief). Compare each run with the last few, not only with the baseline (team advice). Remember it spends money weekly with nobody watching: it has the job timeout, and the Console limit still applies.

**(c) Baseline refresh as a separate workflow (design, not code).** Team advice, none of it stated by a source:

1. A `workflow_dispatch` workflow, started by a person, runs the harness on `main`.
2. It regenerates `baseline.json`, recording the model ID, task-set hash, harness commit, date and number of trials.
3. It opens a pull request with the diff table in the description.
4. A reviewer must approve. Branch protection (section 3.5) enforces that.
5. The agent-changing pull request never edits the baseline.

How the workflow opens the pull request is not in the brief, so no step is shown. Do it with `gh` or an action you have checked yourself.

### Sample 8 — a harness-level cache for testing the gate (added 2026-11, deepening) (learning prototype)

**Experimental.** VCR.py records HTTP interactions on first run and replays them later. Its record modes are `once` (default), `new_episodes`, `none` and `all`. ([VCR.py](https://vcrpy.readthedocs.io/en/latest/usage.html)) But the Agent SDK "spawns and supervises a `claude` CLI subprocess" ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)), so the HTTPS calls come from that subprocess, not from your Python process. An in-process HTTP recorder would probably not see them. That is my inference from the hosting page; I did not test it.

So cache one level up, on the trial record (team design):

```python
import hashlib
import json
from pathlib import Path

CACHE = Path(".eval_cache")


def cache_key(task_id, trial, model, system_prompt, tools):
    raw = json.dumps([task_id, trial, model, system_prompt, tools], sort_keys=True)
    return hashlib.sha256(raw.encode()).hexdigest()


def cached_trial(key, run):
    CACHE.mkdir(exist_ok=True)
    path = CACHE / f"{key}.json"
    if path.exists():
        rec = json.loads(path.read_text())
        rec["cost_usd"] = 0.0   # a replay costs nothing
        rec["from_cache"] = True
        return rec
    rec = run()
    path.write_text(json.dumps(rec))
    return rec
```

Not run by the content team — you will run and verify it in the lab.

This is the team's own code. Nothing official was found.

**What each important part does**

- The key covers task, trial index, model ID and a hash input of the system prompt and tool definitions. Change any of them and the cache misses, so a real change is never replayed.
- A replay sets `cost_usd` to 0 and marks `from_cache`. Do not add cached cost to the spending total.
- **Use it only to test gate logic and comment formatting for free.** A cache hit must never feed the real gate. It would replay the old good result and hide exactly the regression the gate exists to catch. Turn the cache off in the CI eval job.
- The tools list must be JSON-serializable for `json.dumps`. If yours is not, hash a stable string form instead.
- Promptfoo has its own cache: `--no-cache` is "Do not read or write results to disk cache". Its GitHub Action page says caching "saves cost and time because it stores LLM requests and outputs". ([CLI](https://www.promptfoo.dev/docs/usage/command-line/), [action](https://www.promptfoo.dev/docs/integrations/github-action/)) Same warning applies.

### Sample 9 — the Batch API for a judge step (added 2026-11, deepening) (learning prototype)

The Message Batches API cuts cost by 50 percent: "All usage is charged at 50 percent of the standard API prices". Batch prices per million tokens in / out: Sonnet 5.5 $1 / $5, Haiku 5.5 up to 100,000 tokens $0.05 / $0.25, Opus 5.5 $2 / $10. Limits: 100,000 requests or 256 MB per batch. "Most batches" finish within 1 hour. Results are available when all requests finish, or after 24 hours. A batch expires if processing does not complete in 24 hours. Results can be downloaded for 29 days. ([batch](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Where it fits.** The Batch API takes Messages requests. The Agent SDK runs a whole agent loop in a CLI subprocess, and I found no page saying agent-SDK runs can be batched. So Batch suits **single-call graders** (such as an LLM judge) or single-turn tasks. It does not suit the full 9.3 agent trials. Because results can take up to 24 hours, it fits the nightly run, not a blocking PR gate (team reasoning).

Request shape: a `requests` list of `{custom_id, params}`. `custom_id` must match `^[a-zA-Z0-9_-]{1,64}$`. `params` are standard Messages parameters. Poll `client.messages.batches.retrieve(id)` until `processing_status == "ended"` (it starts as `in_progress`). Then read `client.messages.batches.results(id)`, which streams `.jsonl`. Result types are `succeeded`, `errored`, `canceled` and `expired`. Only `succeeded` is billed. `request_counts` has `processing`, `succeeded`, `errored`, `canceled` and `expired`. ([batch](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

```python
import anthropic
import time

client = anthropic.Anthropic()
MESSAGE_BATCH_ID = "msgbatch_01HkcTjaV5uDC8jWR4ZsDV8d"  # from batches.create(...)

while True:
    message_batch = client.messages.batches.retrieve(MESSAGE_BATCH_ID)
    if message_batch.processing_status == "ended":
        break
    print(f"Batch {MESSAGE_BATCH_ID} is still processing...")
    time.sleep(60)

for result in client.messages.batches.results(MESSAGE_BATCH_ID):
    outcome = result.result
    match outcome.type:
        case "succeeded":
            print(f"Success! {result.custom_id}")
        case "errored":
            print(f"Errored {result.custom_id}")
        case "canceled" | "expired":
            print(f"Not graded: {outcome.type} {result.custom_id}")
```

Not run by the content team — you will run and verify it in the lab.

Based on the official polling and results example; I joined its two snippets, added `import anthropic`, and simplified the `errored` branch. The page's own loop has no `canceled` case; I added it. The ID is a placeholder from the docs. ([batch](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**What each important part does**

- The first loop waits for `ended`. Sleeping 60 seconds between polls follows the docs example.
- Match results to inputs by `custom_id`, not by order. Whether results come back in input order was not read, so do not assume it.
- `canceled` and `expired` mean no grade. A gate must count them as "not measured", never as a pass.
- Not supported in batches: `stream: true`, `speed`, `fallbacks`, `max_tokens: 0`. Params are validated asynchronously, so errors show only when the whole batch ends. Test the request shape with the normal Messages API first. And "batches might go slightly over the spend limit configured in the Claude Console for your Workspace." So the Console limit is softer here. ([batch](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- Setup: same `anthropic` package and `ANTHROPIC_API_KEY`. The page shows header `anthropic-version: 2026-10-21`. Batches are scoped to a Console workspace.

---

## 6. Real-world use

A production eval gate keeps this skeleton, with more care around it.

- **Run it on same-repo pull requests only.** Forks get no secrets, so the paid job cannot spend there. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) Team inference: such a job would see an empty key and fail. A job skipped by a conditional reports Success and so does not block, while a path-skipped workflow stays Pending and does block. So decide deliberately how fork PRs are handled, for example with a job-level `if` condition (the exact expression is not in the brief). ([troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))
- **Use a separate Anthropic workspace and key for CI**, with its own spend limit, so the worst case is capped. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) Team advice for the CI use.
- **The agent under test is the real agent.** Import the production options into `run_agent`, as 9.3 advised.
- **The baseline is a reviewed file.** Regenerating it is a deliberate, separate step. Team advice: do not let the same pull request both change the agent and regenerate the baseline, or the gate checks nothing.
- **Track more than pass rate.** Cost per task, latency and error rates can be tracked on the same static bank of tasks. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Your records already hold `cost_usd` and `latency_s`.
- **Re-baseline on model upgrades.** Anthropic lists "each agent change and model upgrade" as a time to run evals. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) A new pinned model ID needs a new baseline.
- **Pin action SHAs beyond a prototype** (13.2 advice).

**Added 2026-11, deepening**

- **Two tiers: a small sample on every PR, the full suite on a schedule.** Team advice. The Braintrust page suggests the same split: `--first N` or `--sample N` smoke runs on pull requests and the full run on merges. ([Braintrust](https://docs.braintrust.dev/evaluate/run-in-ci)) Your `schedule` workflow from Sample 7 is the full-suite tier.
- **Set the tolerance from data.** Run the unchanged agent N times, set the tolerance just beyond the spread, and write the measured value and date next to `TOLERANCE` (section 3.9). Re-measure after a model, prompt or task change.
- **Show counts and an interval in every report.** Per-task table, total pass rate, and the exact 95 percent bounds from Sample 5. Say in the report that three trials give a wide interval.
- **Publish the diff three ways.** Job summary (always works), artifact with the results JSON for history, and an optional PR comment that needs `pull-requests: write`. ([workflow commands](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands), [upload-artifact](https://github.com/actions/upload-artifact))
- **Review the baseline like code.** The refresh workflow in Sample 7(c) produces a diff table for the reviewer. The baseline records model ID, task-set hash, harness commit, date and trials, so a reviewer can see what changed.
- **Own the suite.** Someone is named as owner, and the suite is reviewed for saturation (section 3.14).
- **Watch drift on a schedule.** Weekly or nightly on `main`, compared with recent runs. Know that scheduled workflows stop after 60 idle days in a public repository, so check they are still running.
- **Judge graders get a calibration job.** Nightly human-label agreement, pinned judge ID, freeze the gate on a drop (section 3.12).

---

## 7. Limits, alternatives and trade-offs

**Limits of this gate**

- **Small samples are noisy.** Three trials of two tasks is a coarse signal. A drop of one trial may be noise, and a real small regression may hide inside the tolerance. The page gives no threshold or significance method. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Section 3.9 gives a measuring method for the tolerance and an exact interval, but with so few observations the interval stays wide and power is low: only large drops can be told from noise. Power analysis (observations, power and effect size) tells you how many trials you would need for a given drop, and that number may be more than you can afford. ([statistics post](https://www.anthropic.com/research/statistical-approach-to-model-evals)) Section 3.9b works one example.
- **It measures the agent harness and the model together.** A changed score may come from either. (From 9.3.)
- **It only guards the tasks in the sample.** A regression outside the sample passes.
- **The cost field is an estimate.** `total_cost_usd` is "not authoritative billing data". ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)) It is unknown whether `max_budget_usd` is enforced exactly when `total_cost_usd` is `None` for a run; the brief did not find this.
- **The tooling is 0.x.** Pin the SDK version.
- **At a spend cap, retries do not help.** At the tier cap the API returns 429 `enforced_spend_limit_reached` with no `retry-after`, and retries fail until access resumes. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) Your gate will fail for a reason that is not a regression. Read the error before blaming the agent.
- **Runner time is billed separately** from model spend. (13.2 brief; the billing page was not reopened for this topic.)

**Alternatives**

- **Run the eval on a schedule or by hand only.** `workflow_dispatch` is the manual trigger. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) This costs less and blocks nothing. Team advice: it suits a large or slow eval suite.
- **Cheaper model for the gate.** Haiku 5.5 is the cheapest in the pricing table. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) But the baseline must be recorded with the same model as the gate. A cheaper model may also not match the agent you ship, which breaks the rule that the evaluated agent should function roughly like the production one. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Batch API at 50 percent off.** ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) Covered in Sample 9. It suits single-call judge graders in a nightly run. It does not suit the blocking PR gate (results may take up to 24 hours) and no page says full agent-SDK runs can be batched. ([batch](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- **An evaluation framework** instead of your own harness. See 9.3 section 7 and section 7b below.

### 7b. Eval frameworks in CI (added 2026-11, deepening)

For a first lesson, keep the hand-written `gate.py`. It has no accounts and no extra dependencies. Then look at one framework. Each of these is **Emerging**, and the facts below came through a summarising fetch tool, not raw page text. Anthropic's article describes Braintrust as "a platform that combines offline evaluation with production observability and experiment tracking" and Harbor as "designed for running agents in containerized environments". It does not mention Promptfoo or Inspect. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

| | Promptfoo | Inspect AI | Braintrust |
|---|---|---|---|
| Install / run | `promptfoo/promptfoo-action@v1` in CI; CLI | `pip install inspect-ai`; `inspect eval <file.py> --model anthropic/claude-sonnet-5-5` | `braintrustdata/eval-action@v2`; `bt eval` |
| Trials | `--repeat <number>`: "Number of times to run each test" | `--epochs`: "Number of times to repeat each sample (defaults to 1)" | not covered |
| Sample size | not covered | `--limit`: a maximum (e.g. `10`) or range (e.g. `10-20`) | `--first N` or `--sample N` |
| Gate | Exit code `100` when "at least 1 test case failure" or the pass rate falls below the threshold; `1` for other errors | `--fail-on-error`: "Threshold of sample errors to tolerate (by default, evals fail when any error occurs)"; exit codes **not documented** | `bt eval` "returns a non-zero exit code if any eval throws an exception"; how a failing eval blocks a merge is **not documented** |
| PR output | Posts results to the PR with a link to a before-vs-after comparison | `inspect view`; logs in `--log-dir` (default `./logs`) | "automatically posts a comment with results to the pull request" |
| Needs | `pull-requests: write`; Node.js `>=22.22.0` | `ANTHROPIC_API_KEY` | `BRAINTRUST_API_KEY` secret, account; `pull-requests: write`, `contents: read` |

Sources: [Promptfoo CLI](https://www.promptfoo.dev/docs/usage/command-line/), [Promptfoo action](https://www.promptfoo.dev/docs/integrations/github-action/), [Inspect](https://inspect.aisi.org.uk/), [Inspect options](https://inspect.aisi.org.uk/options.html), [Braintrust](https://docs.braintrust.dev/evaluate/run-in-ci).

Details worth knowing:

- **Promptfoo threshold.** `PROMPTFOO_PASS_RATE_THRESHOLD` sets "a minimum pass rate threshold (as a percentage). If not set, defaults to 100% (no failures allowed)". Override the failing exit code with `PROMPTFOO_FAILED_TEST_EXIT_CODE`. `-o, --output` writes csv, json, jsonl, junit.xml and others; `-j, --max-concurrency` sets parallelism.
- **Promptfoo assertions.** Pass or fail comes from the combined weighted score against a test-level `threshold`. "Omit the test-level threshold to require every nonzero-weight assertion to pass." `weight: 0` "makes it pass and excludes its score from the aggregate." How `llm-rubric` maps to pass or fail is not documented on the page I read. ([expected outputs](https://www.promptfoo.dev/docs/configuration/expected-outputs/))
- **Promptfoo action example** (condensed, not a verbatim copy). Its trigger uses a `paths` filter, so **the same Pending trap from section 3.5 applies if you make it required**:

```yaml
on:
  pull_request:
    paths:
      - 'prompts/**'
permissions:
  pull-requests: write
steps:
  - uses: promptfoo/promptfoo-action@v1
    with:
      github-token: ${{ secrets.GITHUB_TOKEN }}
      prompts: 'prompts/**/*.json'
      config: 'prompts/promptfooconfig.yaml'
```

Not run by the content team — you will run and verify it in the lab.

- **Mapping to this lesson.** Inspect `--epochs` and `--limit` map onto trials and sample size. Promptfoo exit code 100 and the pass-rate threshold map onto a gate. Braintrust's smoke-run flags map onto the small-sample tier. (Team reasoning.)
- **Cost of adopting one.** A framework adds its own dependencies, accounts and secrets. Weigh that against the plain script. Inspect and Braintrust runs that call a model are paid like any other, inside the same spending limit.

**When not to use a CI eval gate**

- When you have not yet checked one trial and one grader by hand. A broken grader gates every change wrongly. (From 9.3.)
- When the eval is so slow or so expensive that nobody can afford it on every change. Use a schedule or a manual trigger.
- When the score is too noisy to separate a regression from variation, and you cannot afford more trials. A gate that fails at random trains people to ignore it. (Team advice.)
- When the pull request comes from a fork or an untrusted source, and you would be tempted to use `pull_request_target`. Do not. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

---

## 8. Common mistakes

**1. The gate step has `continue-on-error: true`**

- *How to spot it:* the planted regression makes the step red, but the job and the check are green.
- *How to fix it:* remove it from the gate step. It prevents the job failing when a step fails. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

**2. The check is red but the merge is not blocked**

- *How to spot it:* the Merge button still works with the red check.
- *How to fix it:* turn on "Require status checks to pass before merging" and mark the eval check as required. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

**3. The gate fails on a clean run (false block)**

- *How to spot it:* the unchanged agent turns the check red on some runs and green on others.
- *How to fix it:* gate on a tolerance, not exact equality, and use several trials. Run the unchanged agent several times and tune the tolerance to what you see. Agent results vary between runs. ([demystifying-evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) The tolerance value is team advice.

**4. An incomplete run passes**

- *How to spot it:* `results.json` has fewer records than tasks times trials, and the gate is green.
- *How to fix it:* count records against the expected total and fail when short, as `check` does. A run the budget cut short has not measured everything. (Team advice.)

**5. The eval runs on every push, including docs-only changes**

- *How to spot it:* many runs, a rising bill, runs on commits that did not touch the agent.
- *How to fix it:* add a concurrency group, and skip the eval for docs-only changes with the `changes` job plus `if` from section 4b. (Corrected 2026-11: the earlier advice, a `paths` filter on the trigger, is unsafe when the eval check is required. See mistake 13.) ([concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency), [troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))

**6. The paid job runs before the cheap tests**

- *How to spot it:* a broken import still produces a full eval bill.
- *How to fix it:* use `needs` so the unit-test job must pass first. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

**7. Relying on `max_budget_usd` as the only spending limit**

- *How to spot it:* no Console limit, no step timeout, no total budget.
- *How to fix it:* use all five layers (section 3.7). The estimate "can pass this value", and it is not billing data. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**8. Baseline and gate use different models**

- *How to spot it:* the gate fails or passes after a model change with no agent change.
- *How to fix it:* pin a full model ID in the harness and store it in `baseline.json`. Re-baseline on purpose when you change it. ([models](https://platform.claude.com/docs/en/models/overview))

**9. Treating an unknown cost as zero**

- *How to spot it:* the run's total cost looks too low, with `cost or 0` in the code.
- *How to fix it:* keep `None` as unknown and count the unknown trials, as `meta.unknown_cost_trials` does. (From 9.3.)

**10. Using `pull_request_target` to get secrets on fork PRs**

- *How to spot it:* the workflow uses that trigger and runs code from the PR.
- *How to fix it:* do not. It "may lead to security vulnerabilities". Run the paid eval on same-repo PRs only. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**11. Not telling a spend cap from a regression**

- *How to spot it:* every trial fails at once, with HTTP 400 `You have reached your specified API usage limits` (organisation limit), HTTP 400 `You have reached your specified workspace API usage limits` (workspace limit, which is what a separate CI workspace will give you), or HTTP 429 `enforced_spend_limit_reached`.
- *How to fix it:* read the error text, raise or reset the limit on purpose, and rerun. Retries will not help. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**12. Regenerating the baseline in the same change that broke the agent**

- *How to spot it:* a pull request edits both the agent and `baseline.json`, and the gate passes.
- *How to fix it:* keep the baseline as a reviewed file and change it in a separate, deliberate pull request. (Team advice.)

**13. A `paths` filter on the trigger plus a required eval check (added 2026-11, deepening)**

- *How to spot it:* a docs-only pull request shows the `eval` check as "Pending" or "Waiting for status to be reported", and the merge is blocked though nothing failed.
- *How to fix it:* remove `paths` from the trigger. Use the `changes` job and a job-level `if` (section 4b). A job skipped by a conditional reports Success. The docs' own advice is "Avoid requiring workflows that can be skipped." ([troubleshooting](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks))

**14. A guessed tolerance**

- *How to spot it:* the value was picked once and never measured; the gate flips on unchanged code or misses real drops.
- *How to fix it:* run the unchanged agent N times and set the tolerance just beyond the spread (section 3.9). Re-measure after a model, prompt or task change. (Team advice.)

**15. Gating on the total only**

- *How to spot it:* one task fell to 0 while another rose, and the total stayed inside the tolerance.
- *How to fix it:* add the per-task strict check from Sample 5. (Team advice.)

**16. An error subtype counted as a pass or ignored**

- *How to spot it:* trials with `error_max_turns` or `error_max_budget_usd` do not show in the report, and the gate is green.
- *How to fix it:* count them as problems (Sample 6). `query()` raises after yielding such a result, so wrap the loop and still write a record. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**17. A cached result reaches the real gate**

- *How to spot it:* a planted regression does not turn the check red, and records carry `from_cache: true`.
- *How to fix it:* keep the cache off in CI. Use it only to test gate logic (Sample 8). (Team advice.)

**18. Treating the cost gate as a bill**

- *How to spot it:* code or a report quotes `total_cost_usd` as money owed.
- *How to fix it:* use it only as a ratio against the baseline. It is "not authoritative billing data". ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**19. A PR comment step with no permission**

- *How to spot it:* the comment step fails with a permission error, or works on same-repo PRs and fails on forks.
- *How to fix it:* set `pull-requests: write` (and `contents: read`). Remember that setting any permission sets all others to `none`. Fork PRs have a read-only token, so skip the comment there. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**20. An unpinned or edited judge**

- *How to spot it:* scores shift with no agent change; the judge prompt or model alias was edited.
- *How to fix it:* pin the judge model ID, keep the prompt in the repo, run a nightly calibration set, and refresh the baseline when the judge prompt changes. (Section 3.12; model IDs are pinned snapshots per [models](https://platform.claude.com/docs/en/models/overview).)

**21. A scheduled drift run that silently stopped**

- *How to spot it:* no new artifacts for weeks.
- *How to fix it:* in a public repository, scheduled workflows are disabled after 60 days with no repository activity. Check the Actions tab, or re-enable. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**22. A Batch result matched by position**

- *How to spot it:* grades are attached to the wrong tasks.
- *How to fix it:* match by `custom_id`. Count `canceled` and `expired` as not graded. ([batch](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Walk through one pull-request push from the `synchronize` event to a blocked merge. Name the jobs in order, say where the exit code is produced, and say the two things that together turn a failed gate into a blocked merge. Then say what happens if either one is missing.
2. Your gate fails on an unchanged agent about one run in five. Explain why this happens, what you would change in `gate.py` and in the harness settings, and how you would pick the new tolerance. Also say why the Anthropic article cannot tell you the right value.
3. Your boss says "the eval will cost almost nothing, `max_budget_usd` is set". List all five spend-limit layers, say which one is the real hard stop and why the others are not, and describe what you would see if the hard stop were reached.
4. *(added 2026-11, deepening)* Your eval check is required, and a docs-only pull request is stuck on "Waiting for status to be reported". Explain exactly why, using the difference between a skipped workflow and a skipped job. Describe the pattern that fixes it, and how you would test it.
5. *(added 2026-11, deepening)* A task that was 3 of 3 is now 2 of 3, and the total is within tolerance. Explain pass^k and pass@k and say which one your gate should use for this task. Say what a confidence interval from three trials looks like and why. Describe how you would measure a tolerance with 10 runs of the unchanged agent.
6. *(added 2026-11, deepening)* Explain why a recorded-and-replayed result must never feed the real gate, why an in-process HTTP recorder may not see Agent SDK traffic, and which parts of the eval could use the Batch API and which could not.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Demystifying evals for AI agents — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Track cost and usage (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python
- Rate limits and spend limits — https://platform.claude.com/docs/en/api/rate-limits
- Pricing — https://platform.claude.com/docs/en/about-claude/pricing
- Models overview — https://platform.claude.com/docs/en/models/overview
- Workflow syntax — https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- Events that trigger workflows — https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- Control workflow concurrency — https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency
- Using secrets in GitHub Actions — https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
- About protected branches — https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- Workflow commands (summary and annotations) — https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
- `actions/upload-artifact` — https://github.com/actions/upload-artifact
- Python `sys` module — https://docs.python.org/3/library/sys.html
- `claude-agent-sdk` on PyPI — https://pypi.org/project/claude-agent-sdk/

Added 2026-11, deepening:

- Troubleshooting required status checks — https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks
- A statistical approach to model evaluations — https://www.anthropic.com/research/statistical-approach-to-model-evals
- SciPy `binomtest` — https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binomtest.html
- Agent SDK hosting — https://code.claude.com/docs/en/agent-sdk/hosting
- Develop tests (Anthropic) — https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
- Batch processing — https://platform.claude.com/docs/en/build-with-claude/batch-processing
- GitHub REST: issue comments — https://docs.github.com/en/rest/issues/comments?apiVersion=2022-11-28
- `actions/github-script` — https://github.com/actions/github-script
- VCR.py usage — https://vcrpy.readthedocs.io/en/latest/usage.html
- Promptfoo CLI — https://www.promptfoo.dev/docs/usage/command-line/
- Promptfoo expected outputs — https://www.promptfoo.dev/docs/configuration/expected-outputs/
- Promptfoo GitHub Action — https://www.promptfoo.dev/docs/integrations/github-action/
- Inspect AI — https://inspect.aisi.org.uk/ and options — https://inspect.aisi.org.uk/options.html
- Braintrust: run evals in CI — https://docs.braintrust.dev/evaluate/run-in-ci
- SciPy bootstrap — https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html
- statsmodels `NormalIndPower.solve_power` — https://www.statsmodels.org/stable/generated/statsmodels.stats.power.NormalIndPower.solve_power.html
- statsmodels `proportion_effectsize` — https://www.statsmodels.org/stable/generated/statsmodels.stats.proportion.proportion_effectsize.html

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson has been run.
- Resolved in the deepening: job-level `timeout-minutes` (default 360) is now cited in section 3.7.
- Version tags of `actions/checkout` and `actions/setup-python`. Use the ones in your 13.2 workflow.
- GitHub-hosted runner pricing.
- Any documented method for baseline comparison or statistical thresholds. The tolerance advice is the content team's own.
- Whether `max_budget_usd` is enforced exactly when `total_cost_usd` is `None`.
- The exact Console screen text for a workspace spend limit.
- The token counts in Sample 3 are invented for practice. The Python standard-library pieces (`json`, `collections.Counter`, `pathlib`) have no source in the brief.
- Whether a fork-PR run with an empty key fails cleanly, and whether your `changes` job's `grep` list matches your layout.

Added 2026-11, deepening, not verified:

- The `changes` job pattern (section 4b) is team design, built from two documented behaviours. Whether a skipped job inside an always-triggered workflow satisfies a required check named by that job: the page says the job reports "Success", but it was not run. Test with a docs-only PR. The dependency-skip case is documented on the troubleshooting page ("may not block merging"; fix: `always()` with `needs`), so it is no longer unverified. Only the `gate-status` job name and script are the content team's untested design.
- `$GITHUB_OUTPUT`, job `outputs:`, `fetch-depth: 0` and `github.run_id` in the artifact name: from general practice, not the brief.
- `actions/github-script` full step syntax (`script:` wrapper, `owner`, `repo`, `body`) and updating an existing comment.
- Any unbiased pass@k estimator, a binary-score SEM formula and a Wilson interval source. (The `.low` and `.high` field names are now confirmed, see Sample 5.) Also not verified: an official worked sample-size figure for 95 to 80 percent, and any official statement that bootstrap is weak with 2 to 5 tasks (section 3.9b).
- Anthropic's grading-tips section on the develop-tests page (rubrics, reason first).
- Whether results of a Batch come back in input order (match on `custom_id`), and whether Agent SDK runs can be batched (no page says so).
- That an in-process HTTP recorder cannot see the Agent SDK's traffic: my inference, untested. The harness cache in Sample 8 is the team's own design.
- Promptfoo `llm-rubric` pass/fail mapping, Inspect exit codes, and Braintrust's merge-blocking behaviour. The framework facts came through a summarising fetch tool, not raw text.
- "Drift tracking" for evals has no official definition. Only the schedule mechanism is verified.
- The mechanism for opening a pull request from the baseline-refresh workflow.
