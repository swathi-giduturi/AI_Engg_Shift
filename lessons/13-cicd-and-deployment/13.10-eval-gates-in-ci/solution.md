Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.10 Worked reference answers

Both answers are learning prototypes. Your code may differ and still be right. Compare the decisions, not the wording.

---

## Part 1 — Exercise

### `gate_v2.py`

```python
import json
import os
import sys
from collections import Counter

SPEND_MARKERS = (
    "You have reached your specified API usage limits",
    "You have reached your specified workspace API usage limits",
    "enforced_spend_limit_reached",
)


def evaluate(baseline, results, per_task_tolerance=1, total_tolerance=2,
             max_cost_factor=2.0):
    problems = []
    base_meta = baseline["meta"]
    base_tasks = baseline["tasks"]
    meta = results.get("meta", {})
    records = results.get("records", [])

    if meta.get("model") != base_meta["model"]:
        problems.append(
            f"model mismatch: baseline {base_meta['model']}, run {meta.get('model')}")

    expected = base_meta["trials_per_task"] * len(base_tasks)
    if len(records) < expected:
        problems.append(f"incomplete run: {len(records)} of {expected} trials")

    passes, seen = Counter(), set()
    for r in records:
        seen.add(r["task_id"])
        passes[r["task_id"]] += bool(r["passed"])

    for task_id in base_tasks:
        if task_id not in seen:
            problems.append(f"missing task: {task_id} has no records")

    for task_id, base in base_tasks.items():
        if task_id in seen and base - passes[task_id] > per_task_tolerance:
            problems.append(
                f"task {task_id}: passed fell from {base} to {passes[task_id]} "
                f"(tolerance {per_task_tolerance})")

    total_drop = sum(base_tasks.values()) - sum(passes[t] for t in base_tasks)
    if total_drop > total_tolerance:
        problems.append(
            f"total passed fell by {total_drop} (tolerance {total_tolerance})")

    unknown = meta.get("unknown_cost_trials") or 0
    if unknown > 0:
        problems.append(f"unknown cost on {unknown} trials: cost limit cannot be checked")

    spent, base_cost = meta.get("spent_known_usd"), base_meta.get("cost_usd")
    if spent is not None and base_cost is not None and spent > base_cost * max_cost_factor:
        problems.append(
            f"cost over limit: ${spent:.4f} known spend, limit "
            f"${base_cost * max_cost_factor:.4f}")

    if any(m in (r.get("error") or "") for r in records for m in SPEND_MARKERS):
        problems.append(
            "spend limit reached: this is not a regression. Check the Console "
            "limit before blaming the agent")

    return problems


def load(path):
    try:
        with open(path) as f:
            return json.load(f)
    except FileNotFoundError:
        sys.exit(f"EVAL GATE FAILED: file not found: {path}")
    except json.JSONDecodeError as exc:
        sys.exit(f"EVAL GATE FAILED: {path} is not valid JSON: {exc}")


def main(baseline_path="baseline.json", results_path="results.json"):
    baseline = load(baseline_path)
    results = load(results_path)
    problems = evaluate(baseline, results)

    now = Counter()
    for r in results.get("records", []):
        now[r["task_id"]] += bool(r["passed"])
    lines = ["| task | baseline passed | now passed |", "|---|---|---|"]
    for task_id, base in baseline["tasks"].items():
        lines.append(f"| {task_id} | {base} | {now[task_id]} |")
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

**Reasoning for each decision**

- **`evaluate` is pure.** It takes dictionaries and returns a list. No file, print or exit. That is why the checker can test every rule with plain data and no model calls, as the lab's `check` did.
- **It returns every problem, not the first.** A run can be both incomplete and show a drop. The person reading a red check wants the whole picture in one look.
- **The expected total comes from the baseline** (`trials_per_task` times the number of baseline tasks), never from the records. Counting what arrived to decide what should have arrived lets a short run pass. This is debug fault 3 below.
- **"Missing task" is its own rule.** An incomplete count can hide a task that has no records at all, so the check names it.
- **A per-task limit and a total limit.** The per-task rule catches one task collapsing (6 down to 3 overall looks small when spread over many tasks, but one task at 0 is a real regression). The total rule catches several small drops. Both limits are team choices (1 and 2 here). The Anthropic article names no threshold method, so you tune them by running your unchanged agent (lesson 3.6).
- **A tolerance, not equality.** With exact equality an unchanged agent fails by chance. Agent results vary between runs.
- **Model mismatch is a problem.** A baseline from one model and a run from another compare two different agents (mistake 8). The model ID is stored in both files for this reason.
- **Unknown cost fails the gate.** `None` means unknown, not free. If you cannot see the cost, you cannot say it is under the limit. This is a design choice: you could instead warn. Failing is the safer default when the point is a spending limit.
- **Cost is compared with a factor of the baseline's cost,** not a fixed number. The factor is a team choice. It is a client-side estimate, not billing data, so this check is a guard rail. The Console limit is the hard stop.
- **Spend-limit text gets its own message.** When the Console limit is reached, requests fail with HTTP 400 `You have reached your specified API usage limits` (organisation limit) or `You have reached your specified workspace API usage limits` (workspace limit, the setup the lesson recommends for CI), or at the tier cap 429 `enforced_spend_limit_reached`. The organisation text is not a substring of the workspace text, so both are listed. Retries do not help. Every trial then fails and the gate would look like a regression. The message says it is not one (mistake 11).
- **`main` writes the summary before it exits.** The table is useful most when the gate fails, so the write comes before the `sys.exit`.
- **`load` turns a bad file into a clear failure.** A gate that cannot read its inputs must not pass. `sys.exit` with a string prints to stderr and gives exit code 1.
- **Known gap:** a record with a missing key (for example no `task_id`) is not handled here. A stretch goal is to validate the shape first.

### `.github/workflows/eval-gate-v2.yml`

```yaml
name: Eval gate v2

on:
  pull_request:
  workflow_dispatch:

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  eval_changes:
    runs-on: ubuntu-latest
    outputs:
      run_eval: ${{ steps.diff.outputs.run_eval }}
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0
      - id: diff
        run: |
          if git diff --name-only "origin/${{ github.base_ref }}...HEAD" \
             | grep -E '^(src/agent/|harness\.py|gate_v2\.py|baseline\.json|test_gate_v2\.py)'; then
            echo "run_eval=true" >> "$GITHUB_OUTPUT"
          else
            echo "run_eval=false" >> "$GITHUB_OUTPUT"
          fi

  gate-unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: pip install pytest && pytest

  gate-eval:
    needs: [eval_changes, gate-unit-tests]
    if: needs.eval_changes.outputs.run_eval == 'true' || github.event_name == 'workflow_dispatch'
    timeout-minutes: 20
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
        timeout-minutes: 10
        run: python harness.py
      - uses: actions/upload-artifact@v7
        with:
          name: eval-results
          path: results.json
          if-no-files-found: error
          retention-days: 3
      - name: Gate against baseline
        run: python gate_v2.py
```

Check the three action version tags against your 13.2 workflow. They were not re-checked.

**Reasoning for each decision**

- **No `paths` on the trigger (corrected 2026-11).** The first version of this answer used `on.pull_request.paths`. If the `gate-eval` check is required, a workflow skipped by path filtering leaves it Pending ("Waiting for status to be reported") and blocks the merge. So the workflow always starts. `workflow_dispatch` is the manual trigger. There is no `pull_request_target`, because it may let untrusted code run with more power.
- **The `eval_changes` job** (cheap, no model) diffs the pull request against its base and publishes `run_eval`. The grep pattern lists the five relevant paths, with the dots escaped. `fetch-depth: 0` gives the diff the history it needs. That, the `$GITHUB_OUTPUT` file and the job `outputs:` map come from general practice, not from the brief, so confirm them with a docs-only pull request.
- **The job-level `if` on `gate-eval`** skips the paid job for docs-only changes. A job skipped by a conditional reports Success, so the required check goes green and no model call is made. The `|| github.event_name == 'workflow_dispatch'` part lets a manual run go ahead: on a manual run there is no base branch, so the diff would otherwise say "nothing changed". That part is the team's own addition, untested.
- **`timeout-minutes: 20` on the job** replaces the default of 360 minutes for the whole job. The 10-minute step limit below is the tighter guard on the harness itself.
- **The `concurrency` block** cancels the older run on the same ref when a new push arrives, so you stop paying for a stale eval.
- **Job names `gate-unit-tests` and `gate-eval`** are unique across workflows. The docs say to "make sure that job names are unique across all workflows", so these avoid the `test` name used in your 13.2 workflow.
- **`needs: gate-unit-tests`** means a failing cheap test stops the paid job before any model call.
- **The key is passed at job level, to the eval job only,** as `${{ secrets.ANTHROPIC_API_KEY }}`. The unit-test job has no key, so a test cannot spend. The value is in the repository secret, never in the file.
- **`timeout-minutes: 10` on the harness step** kills a hung agent (layer 3 of the spend limits).
- **The upload is before the gate,** so results are kept whether or not the gate fails, with no `if: always()` needed. `if-no-files-found: error` fails the upload if the harness never wrote the file. `retention-days: 3` is inside the 1 to 90 range.
- **The gate step has no `continue-on-error`.** Setting it would let the job pass when the step fails.
- **What the file cannot do:** it cannot make the check required. That is a repository setting (branch protection), done only with your approval. Without it a red check does not block a merge. Also, the Console spend limit sits outside this file.

---

## Part 2 — Debug task

### Fault 1: `continue-on-error: true` on the gate step (symptom 1)

- **Where:** the last step of the `eval` job in the workflow.
- **Why it causes the symptom:** the step does fail (exit code 1 from `sys.exit`), which is why you see the red cross and the message. But at step level `continue-on-error` "prevents a job from failing when a step fails". So the job is green, the check is green, and even a required check would pass.
- **Fix:** delete the line.
- **Proof:** plant the regression in a practice repository (with your approval for each push) and see the check go red. Without a push: reason from the file, or run `python gate.py; echo $?` locally and see `1`, then see that nothing else in the file could turn that into a pass.
- **Mistake in the lesson:** 1.

### Fault 2: the `eval` job has no `needs` (symptom 2)

- **Where:** the `eval:` job header. It does not name `unit-tests`.
- **Why it causes the symptom:** jobs with no dependency start at the same time. The unit-test failure cannot stop a job that never waits for it, so the paid harness runs on a broken change.
- **Fix:** add `needs: unit-tests` directly under `eval:`.
- **Proof:** with the fix, a failing `unit-tests` job leaves `eval` skipped, and the Console usage page shows no new calls for that run. A skipped job does not call the model. The GitHub troubleshooting page for required status checks says that when a job depends on a failed job, "The dependent job is skipped and may not block merging", and advises "Use `always()` with `needs` for required checks that depend on other jobs." So either require `unit-tests` as a check as well as `eval`, or require one `gate-status` job with `needs` and `if: always()` (the `gate-status` name and script are the content team's design; the `always()` fix is documented). (After the fault 4 fix, the line becomes `needs: [changes, unit-tests]`.)
- **Mistake in the lesson:** 6.

### Fault 3: the expected total is built from the records (symptom 3)

- **Where:** `gate.py`, the first lines of `check`:

  ```python
  seen = {r["task_id"] for r in records}
  expected = baseline["meta"]["trials_per_task"] * len(seen)
  ```

  and the next-but-one line that sums the baseline only over `seen` tasks.
- **Why it causes the symptom:** the gate asks "did the tasks that arrived get all their trials?" and not "did every task in the baseline run?". With only `order-number` trials, `seen` has one task, `expected` is 3, and 3 records meet it. The baseline total is also summed over seen tasks only, so a missing task cannot lower the score. An early stop by the budget passes. It also explains why `test_incomplete_run_blocks` (which cuts to 4 records, with both tasks present) did not catch the bug: both task IDs were still in `seen`, so `expected` was 6 and 4 was short. Only a run missing a whole task slips through.
- **Fix:** use the baseline as the source of truth.

  ```python
  expected = baseline["meta"]["trials_per_task"] * len(baseline["tasks"])
  ...
  drop = sum(baseline["tasks"].values()) - sum(passes.values())
  ```

  Delete the `seen` set and the filtered `base_total`.
- **Proof:** `pytest -v` shows all five tests passing, including `test_run_stopped_after_first_task_blocks`.
- **Mistake in the lesson:** 4.

### Fault 4 (added 2026-11, deepening): a `paths` filter on the trigger plus a required check (symptom 4)

- **Where:** `on.pull_request.paths` in the workflow.
- **Why it causes the symptom:** a pull request that touches only `README.md` matches none of the listed paths, so GitHub never starts the workflow. The checks that the workflow would have reported never appear, and a required check that has not reported stays "Pending", shown as "Waiting for status to be reported". A pending required check blocks the merge. Nothing failed, which is why nothing is red. GitHub's own advice is "Avoid requiring workflows that can be skipped."
- **Fix:** remove `paths` from the trigger, add a cheap `changes` job that publishes `run_eval`, and put `if: needs.changes.outputs.run_eval == 'true'` on the `eval` job (with `needs: [changes, unit-tests]`). Use the shape of the exercise solution. A job skipped by a conditional reports Success, so the check goes green.
- **Proof:** open a docs-only pull request in a practice repository (with your approval for each push). The `eval` check should go green (skipped), not sit Pending, and the Console usage page should show no new calls. Also open one that touches `agent/` and see `eval` run. Without a push, simulate the filter: `printf 'README.md\n' | grep -E '^(agent/|harness\.py|gate\.py|baseline\.json)'; echo $?` prints `1`.
- **A trap in the fix:** the `if` also hides the eval on manual runs, because a manual run has no base branch. Add `|| github.event_name == 'workflow_dispatch'` if you want manual runs to go ahead (team design, untested).
- **Mistake in the lesson:** 13.

### The new test for step 4 of the task

```python
def test_second_task_has_no_records_blocks():
    rows = [("status", True)] * 3
    records = [{"task_id": t, "passed": p} for t, p in rows]
    problems, _ = check(BASE, records)
    assert problems
```

It is the mirror of the file's existing `test_run_stopped_after_first_task_blocks`: here the first task is the one that is missing. With the faulty code it also slips through: one task is seen, 3 are expected, 3 records exist, so `problems` is empty and the assert fails. It fails before the fix and passes after. The general lesson is to test the gate with fake runs that fail to measure, not only runs that measure badly.

### Order to hunt them in

1. Run `pytest`. A failing test points straight at fault 3.
2. Read the workflow for the two lines that decide whether a red step becomes a red check (`continue-on-error`) and whether the paid job waits (`needs`), and for the trigger lines that decide whether the workflow starts at all (`paths`, fault 4).
3. Fix one fault at a time and re-run, so you can say which change fixed which symptom.

---

## Part 3 — Exercise Parts C, D and E (added 2026-11, deepening)

Learning prototypes, not run by the content team. The checker values were traced by hand (the interval bounds from the exact formula for 6 of 6 and 0 of 6 trials).

### `gate_extra.py`

```python
import re
from collections import Counter

from scipy.stats import binomtest

BAD_SUBTYPES = {"error_during_execution", "error_max_turns",
                "error_max_budget_usd", "error_max_structured_output_retries",
                "no_result"}


def strict_problems(baseline, records):
    k = baseline["meta"]["trials_per_task"]
    trials, passes = Counter(), Counter()
    for r in records:
        trials[r["task_id"]] += 1
        passes[r["task_id"]] += bool(r["passed"])
    problems = []
    for task_id, base in baseline["tasks"].items():
        if trials[task_id] < k:
            problems.append(f"{task_id}: only {trials[task_id]} of {k} trials ran")
        elif base == k and passes[task_id] < k:
            problems.append(f"{task_id}: was {base}/{k}, now {passes[task_id]}/{trials[task_id]}")
    return problems


def pass_rate_interval(records):
    n = len(records)
    if n == 0:
        raise ValueError("no records: cannot compute a pass rate")
    k = sum(bool(r["passed"]) for r in records)
    ci = binomtest(k, n).proportion_ci(confidence_level=0.95, method="exact")
    return k / n, ci.low, ci.high


def cost_and_measure_problems(baseline, records, max_ratio=1.3):
    problems = []
    if any(r.get("from_cache") for r in records):
        problems.append("cached records present: this is not a real run")
    known = [r["cost_usd"] for r in records if r.get("cost_usd") is not None]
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


def tolerance_from_runs(totals, baseline_total):
    if not totals:
        raise ValueError("need at least one run")
    return max(0, max(baseline_total - t for t in totals))


def valid_custom_id(s):
    return re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", s) is not None


def match_batch(expected_ids, results):
    graded = {r.custom_id for r in results if r.result.type == "succeeded"}
    expected = set(expected_ids)
    return sorted(expected & graded), sorted(expected - graded)
```

**Reasoning for each decision**

- **`strict_problems` checks the trial count first.** A task with no records has `trials == 0`, so it is reported as "only 0 of 3 trials ran" and not as a pass. `Counter` returns 0 for an unseen task and does not add keys, so the function does not change anything it reads.
- **Only tasks that were stable are held to pass^k.** A task at 2 of 3 in the baseline was never reliable, so demanding 3 of 3 would fail on noise. That is a team design choice (lesson 3.10), and the cost is that a flaky task can slide further without a per-task alarm. The total gate still sees large drops.
- **It names the task.** A total can stay inside tolerance while one task collapses and another rises (the lab's step 11, line 3).
- **`pass_rate_interval` refuses an empty run.** With no records there is no rate. Raising a clear error is better than a division error. A gate that calls it should treat the error as a failure to measure.
- **The interval is exact, not 1.96 x SEM.** The lesson says the normal approximation is weak with a handful of tasks, so use the exact method from `binomtest`. For 6 of 6 the lower bound is about 0.54: the data alone cannot rule out a true pass rate of around 55 percent. For 0 of 6 the upper bound is about 0.46. These values come from the exact formulas: `0.025 ** (1/6)` and `1 - 0.025 ** (1/6)`. The field names `.low` and `.high` are confirmed by the SciPy `binomtest` page's example output (resources fact 35); printing the object once is still a good habit.
- **`None` costs are left out and counted,** never turned into zero (mistake 9). The caller decides what to do with the count. A cost over the ratio is a regression signal against the baseline, not a bill.
- **Error subtypes are problems on their own,** even when a record says `passed`. `no_result` is the learner's own marker for a trial where no result message arrived (a connection or process failure), so the gate does not mistake missing data for success.
- **Cached records are rejected.** A cache hit replays an old result. It would hide the very regression the gate is for (mistake 17). Rejecting `from_cache` in the gate is a second line of defence behind keeping the cache switched off in CI.
- **`tolerance_from_runs` returns the largest drop, never below 0.** That is the lesson's rule "just beyond the normal drop" in code. It gives you the smallest tolerance with no false blocks in these runs, not a guarantee for the next run. Ten runs is itself a small sample. And a tolerance that big also lets a real regression of that size through. Say both.
- **`match_batch` works on sets of IDs.** It does not depend on order, because the lesson did not confirm that batch results come back in input order. Anything not `succeeded` (`errored`, `canceled`, `expired`) and anything missing from the results counts as not graded, never as a pass. `valid_custom_id` follows the documented pattern.
- **Known gaps:** no shape checks on records (a missing `task_id` raises `KeyError`), and the thresholds are team choices.

### `.github/workflows/eval-drift.yml`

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
        with:
          python-version: '3.12'
      - run: pip install claude-agent-sdk
      - name: Run harness on the sample
        timeout-minutes: 10
        run: python harness.py
      - uses: actions/upload-artifact@v7
        with:
          name: eval-drift-${{ github.run_id }}
          path: results.json
          if-no-files-found: error
          retention-days: 30
      - name: Gate against baseline
        run: python gate_v2.py
```

**Reasoning for each decision**

- **`schedule` runs on the latest commit on the default branch,** so this watches `main`, not a pull request. The shortest interval is 5 minutes. Weekly is a cost choice. Runs can be delayed under load. In a public repository the workflow is disabled after 60 days with no repository activity, so check the Actions tab now and then.
- **It spends money with nobody pushing,** so it has the job limit (30 minutes, not the 360 default), the step limit and the Console limit behind it.
- **The artifact name contains `github.run_id`,** so each run keeps its own file and you can compare the last few. The `retention-days: 30` is inside the 1 to 90 range. The `run_id` expression is from general practice, not from the brief.
- **The gate comes last and has no `continue-on-error`.** A red scheduled run is the alarm that the same code now scores differently. The upload comes before the gate so the evidence is kept.
- **It cannot tell a provider change from a grader change.** Both look like "the score moved". Use a pinned model ID and a pinned judge ID so that a move has fewer possible causes.
- **No `pull_request` trigger.** This workflow is not a merge gate.

### Part E reference answers

Yours may differ. Check that you named the trade-off.

1. **Judge drift.** Pin the judge model ID (model IDs are pinned snapshots). Keep the judge prompt in the repository, so an edit is a reviewed change that needs a baseline refresh. Keep a small human-labelled calibration set (for example 20 cases), run it in a nightly job and track agreement. If agreement drops, freeze the gate until the judge is recalibrated. For the blocking PR gate, use deterministic code graders where you can: they cost nothing and cannot drift. The agreement metric (percent, or kappa) is a suggestion. The Anthropic page only says to calibrate.
2. **Eval saturation.** "Eval saturation occurs when an agent passes all of the solvable tasks, leaving no room for improvement." The gate still catches backsliding, so it is not useless, but it no longer measures progress, and a suite nobody reviews rots. Name an owner, graduate capability tasks into the regression suite on purpose, and review the sample. Also check that the tasks are not so easy that a real regression would still pass.
3. **Refreshing in the same pull request.** No: the gate would compare the new prompt with a baseline made from it, and so check nothing. If scores moved, that is the thing to review. Use a separate `workflow_dispatch` refresh workflow that regenerates `baseline.json` on `main` (recording model ID, task-set hash, harness commit, date and number of trials), opens a pull request with the diff table, and needs a reviewer. The agent-changing pull request never edits the baseline.
4. **15 of 15.** You can say the observed pass rate is 100 percent and that the exact 95 percent interval is wide. It does not rule out a true pass rate of something like 80 percent (the exact lower bound for 15 of 15 is `0.025 ** (1/15)`, about 0.78, by hand). Trials of the same task are not independent, so treating 15 trials as 15 separate questions makes you too confident (clustering, the post's second recommendation). Resampling within a question reduces variance (third). Comparing before and after on the same tasks is paired, which removes the variance from question difficulty (fourth). Power analysis tells you how many observations you need to see a drop of a given size (fifth), and that number may be more than you can afford.
5. **What it cannot catch** (a sample answer): regressions on tasks outside the sample; a grader that is wrong; a change that shifts the model and harness together (you cannot tell which); drops smaller than the tolerance; provider-side changes between runs (only the scheduled run sees those); quality aspects that no grader checks; and cost figures that are estimates and not billing data.
