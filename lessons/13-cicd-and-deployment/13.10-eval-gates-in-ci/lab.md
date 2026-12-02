Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.10 Guided lab — an evaluation gate, one step at a time

**What you build:** a gate (`gate.py`) that compares a 9.3 harness run with a stored `baseline.json`, a unit test for it, and a workflow file that runs both. Then you plant a regression and watch the gate block it.

**Time:** about 90 minutes for steps 0 to 10, plus about 60 to 75 minutes for steps 11 to 16, plus about 15 minutes for step 16b. Step 17 (optional) is extra.

**Code quality:** learning prototype, not production.

> **COST WARNING.** Steps 1 to 4, step 10 and the added steps 11 to 16 and 16b cost nothing: they use fake data, stand-ins for the API and no model calls. Steps 5 to 8 run the 9.3 harness, which calls a paid model. Each harness run is 2 tasks x 3 trials = 6 agent runs. The content team did not measure token use or check current prices, so we cannot give you a real figure. The made-up arithmetic in `lesson.md` section 5 (Sample 3) gives a few cents or less per run on Haiku 5.5, but replace it with your own numbers (step 4). You will make about 3 to 5 harness runs in the whole lab. The optional step 9 adds 3 more. Set the Console spend limit in step 0 before you run anything paid. If you only want the free parts, do steps 0 (without the key), 1 to 4, 10, and 11 to 16 and 16b (step 11 also needs `pip install scipy`; step 16b needs `pip install statsmodels numpy`), and skip the rest.

> **APPROVAL NOTE.** Everything in steps 0 to 16 stays on your machine. Step 17 (optional) pushes code, creates a repository secret and turns on a required check. Each of those leaves your workspace. Do not do any of them until you have said an explicit yes to yourself, per action.

---

## Step 0 — Setup

**Do this**

1. Check Python is 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder inside this topic folder, and a virtual environment (topic 1.1).

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install pytest claude-agent-sdk
   ```

   The `claude-agent-sdk` package was version 0.2.189 when the brief was written. It is a 0.x version, so check the PyPI page if the install fails. You only need it for the paid steps.

3. **Set a spend limit first (paid steps only).** In the Anthropic Console, open Spend limits and set a small monthly limit, below your tier cap. Choose an amount you would not mind losing. The exact screen text was not verified, so follow the current docs linked from resources.md (rate limits page). Optionally, use a separate workspace and key for this lab.

4. **Set the key in your shell, not in a file** (topic 1.6). Skip this if you do the free steps only.

   ```bash
   export ANTHROPIC_API_KEY=...   # type your key here in the terminal only
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

   Do not paste the key into any file in this folder.

**You should see:** Python 3.10 or higher, `pip` finishing without errors, and `key set` (or `key MISSING` if you chose the free route).

**Why:** the SDK reads `ANTHROPIC_API_KEY` from the process environment. The Console limit is layer 5 of the spend limits in lesson section 3.7: the only one outside your code, so it is the real hard stop.

---

## Step 1 — Write the gate

**Do this.** Create `gate.py` in `work/`. Type it, do not paste, and read each line as you go.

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

**You should see:** nothing yet. Do not run it.

**Why:** `check` is a plain function with no file access, so you can test it in step 2 with no model calls. `main` does the file reading, printing and exit. `sys.exit("...")` with a string prints it to stderr and exits with code 1.

---

## Step 2 — Test the gate with fake records (zero cost)

**Do this.** Create `test_gate.py` next to `gate.py`:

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

Run it:

```bash
pytest -v
```

**You should see:** `4 passed`.

**Why:** the four tests cover the four behaviours you care about. An unchanged agent passes. One flaky trial is inside the tolerance of 1 (baseline 6, now 5, drop 1, not more than 1). A regression (6 down to 3, drop 3) is blocked. A run with only 4 records of the 6 expected is blocked, because a run that could not measure everything must not pass.

**Try one thing.** Change `TOLERANCE = 1` to `TOLERANCE = 0` and run `pytest -v`. Which test fails, and why? Put it back to 1.

You should see `test_one_flaky_trial_is_tolerated` fail. With tolerance 0 the gate treats noise as a regression, which is the false block of lesson mistake 3.

---

## Step 3 — Run the gate as a program, and read the exit code (zero cost)

**Do this.** You need a `baseline.json` and a `results.json`. Create `baseline.json` by hand:

```json
{
  "meta": {"model": "claude-haiku-5-5", "task_set_version": "1",
           "date": "2026-11-26", "trials_per_task": 3},
  "tasks": {"order-number": 3, "status": 3}
}
```

Create `make_stub.py`, which writes a fake `results.json`:

```python
import json
import sys

plant = len(sys.argv) > 1 and sys.argv[1] == "plant"
records = []
for task_id in ("order-number", "status"):
    for trial in range(3):
        passed = not (plant and task_id == "order-number")
        records.append({"task_id": task_id, "trial": trial, "passed": passed,
                        "subtype": "success", "error": None,
                        "latency_s": 1.0, "cost_usd": 0.001})
out = {"meta": {"model": "claude-haiku-5-5", "trials_per_task": 3, "tasks": 2,
                "spent_known_usd": 0.006, "unknown_cost_trials": 0},
       "records": records}
json.dump(out, open("results.json", "w"), indent=2)
```

Run the clean case, then the planted case:

```bash
python make_stub.py
python gate.py
echo $?

python make_stub.py plant
python gate.py
echo $?
```

**You should see:** for the clean case, the table with `order-number | 3 | 3` and `status | 3 | 3`, then `Eval gate passed.` and `0`. For the planted case, the table with `order-number | 3 | 0`, then `EVAL GATE FAILED: passed trials fell by 3 (tolerance 1)` and `1`.

**Why:** the runner decides pass or fail from the exit code. `0` is success. Any non-zero number is failure. In CI the step would now be red. `$?` is the exit code of the last command in your shell.

---

## Step 4 — Work out the cost before the first paid run

**Do this.** No code. In your notes, write the arithmetic for your own case, using the prices in `lesson.md` Sample 3 (Haiku 5.5 from $0.10 input and $0.50 output per million tokens, prompts up to 100,000 tokens). For the token counts, use the made-up figures of 10,000 input and 1,000 output per trial for now. Then write the answers to these three questions:

1. Cost per trial, per run (6 trials) and per 10 pushes to one pull request.
2. How many of those 10 pushes would make no model call if 4 of them only changed docs (the `changes` job and the `if` condition in step 10 do this)? How many would the concurrency group cancel if you pushed twice within a minute?
3. What `TOTAL_BUDGET_USD` would you set? It should be comfortably above one run's estimate and far below what you would accept losing.

**You should see:** per trial $0.0015, per run $0.009, per 10 pushes $0.09, all hypothetical. Docs-only pushes cost nothing. A cancelled run is also not paid for to completion.

**Why:** the figures are invented, but the habit is the point: estimate first, then run, then replace the estimate with the number the harness prints in step 5. Remember that `total_cost_usd` is only a client-side estimate, so even your measured figure is not billing data.

---

## Step 5 — Make `harness.py` save its results (paid)

**Do this.** Copy your 9.3 `harness.py` into `work/`. If you do not have one, skip to step 10 and use only the free route; the fallback is the stub from step 3.

Make these edits:

1. At the top, add `import json` and `from pathlib import Path` with the other imports (skip any your 9.3 file already has).
2. In `run_agent`, change `model="sonnet"` to `model="claude-haiku-5-5"`.
3. For this lab, lower the caps: `max_budget_usd=0.10` and `TOTAL_BUDGET_USD = 0.50`. These are lab choices, not rules.
4. In `main()`, right after `report(records)`, add:

```python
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

**You should see:** nothing yet. Check that `main()` still ends with `report(records)` followed by your new lines, and that `asyncio.run(main())` is still at the bottom of the file.

**Why:** a pinned full model ID means every run tests the same thing, and the baseline can record it. `trials_per_task` and `tasks` let you see what a complete run should hold. `unknown_cost_trials` keeps a `None` cost visible, because an unknown cost is not a free one.

---

## Step 6 — First paid run: look at it before you trust it

**Do this.**

```bash
python harness.py
```

Then look at the file:

```bash
python -c "import json; d=json.load(open('results.json')); print(d['meta']); print(len(d['records']), 'records')"
```

**You should see:** one line per trial such as `order-number 0 True success`, the report from 9.3, and then the `meta` dictionary and `6 records`. How many trials passed depends on your agent, and the content team has not run it, so write down what you actually see. If any failed, look at the `subtype` and `error` of that record before going on.

**Why:** a baseline must come from a run you checked. If the first trial or the grader is wrong, you would be gating every change against a wrong target. If you see `HTTP 400` or `usage limits` in an `error`, you hit your own spend limit (lesson mistake 11). Raise it on purpose or stop here.

**Write down:** the total cost the report printed. Compare it with your step 4 estimate.

---

## Step 7 — Make the baseline, and run the gate on real results

**Do this.** Only if step 6 showed 3 of 3 passing for each task, your `baseline.json` from step 3 is already right. If a task passed fewer than 3 times, edit its number in `baseline.json` to what a good run showed, and say in your notes why. Then:

```bash
python gate.py
echo $?
```

**You should see:** the table with matching numbers, `Eval gate passed.` and `0`.

**Why:** this is "no false block": the unchanged agent against the baseline made from it. In real work `baseline.json` is committed, so changing it is a reviewed change, and you would never regenerate it in the same pull request that changes the agent (lesson mistake 12).

---

## Step 8 — Plant a regression and watch the gate block it (paid)

**Do this.** In `harness.py`, change the expected value of the first task from `"A-1042"` to `"A-9999"`. Run the harness, then the gate:

```bash
python harness.py
python gate.py
echo $?
```

**You should see:** the `order-number` trials all print `False`. The gate shows `order-number | 3 | 0`, then `EVAL GATE FAILED: passed trials fell by 3 (tolerance 1)` and `1`.

**Why:** the grader now disagrees with the correct answer, which looks to the gate exactly like an agent that stopped answering correctly. A drop of 3 is bigger than the tolerance of 1, so the exit code is 1. In CI that exit code turns the step red.

**Then revert** `"A-9999"` to `"A-1042"`.

---

## Step 9 (optional, paid) — Measure the noise

**Do this.** Run the unchanged harness three more times, and after each run, run the gate and write down the total passed trials (the sum of the "now passed" column).

```bash
python harness.py && python gate.py
```

**You should see:** totals that depend on your agent, so record what you actually see for each run. We did not run it and cannot predict the numbers. A small drop between runs of an unchanged agent is the noise the tolerance is for.

**Why:** the Anthropic article says agent results vary between runs, and it gives no threshold. The only way to choose a tolerance is to watch your own unchanged agent. Three runs are a very small sample, so keep the tolerance of 1 and write down that it is a guess. If you saw a drop of 2 on an unchanged agent, your tolerance is too tight.

---

## Step 10 — Write the workflow file and review it (no push)

**Do this.** Create `.github/workflows/eval-gate.yml` inside `work/` (you do not push it). Check the action versions against your 13.2 workflow, because the tags below were not re-checked.

```yaml
name: Eval gate

on:
  pull_request:          # no `paths:` on purpose (corrected 2026-11, see lesson 3.5 and 4b)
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
          fetch-depth: 0
      - id: diff
        run: |
          if git diff --name-only "origin/${{ github.base_ref }}...HEAD" \
             | grep -E '^(agent/|harness\.py|gate\.py|baseline\.json)'; then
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

Now answer these in your notes, pointing at a line of the file for each:

1. Which lines make a docs-only change cost nothing?
2. Which lines stop a stale run being paid for after a new push?
3. Which line means a failing unit test makes no model call?
4. Which lines kill a hung harness step, and a hung job?
5. Where does the API key come from, and is it written anywhere in the file?
6. Why is the upload step before the gate step?
7. Why is there no `continue-on-error`?
8. If you remove only the required check from the repository settings, what happens when the gate exits 1?
9. *(added 2026-11, deepening)* Why is there no `paths:` under `pull_request`, and what does the `|| github.event_name == 'workflow_dispatch'` part add?

**You should see:** answers 1 the `changes` job and the `if:` line on `eval` (a job skipped by a condition reports Success, so no model call is made); 2 the `concurrency` block with `cancel-in-progress: true`; 3 `needs: [changes, unit-tests]`; 4 `timeout-minutes: 15` on the harness step and `timeout-minutes: 30` on the job; 5 the repository secret, through `${{ secrets.ANTHROPIC_API_KEY }}`, and no, the value is not in the file; 6 the results are kept whether or not the gate then fails; 7 on the gate step it would stop the failure from failing the job, so the planted regression would pass; 8 the check goes red but the merge is not blocked; 9 a workflow skipped by `paths` leaves its checks Pending, and a required check that is Pending blocks the merge; on a manual run `github.base_ref` is empty, so the `changes` diff would find nothing and skip the eval. The extra condition lets a manual run go ahead. The `github.event_name` part is the content team's addition, from general practice and not from the brief, so test it.

**Why:** the block is two parts: a non-zero exit plus a required check. Each cost control in the file is one of the five layers in lesson section 3.7. Layer 2 is `TOTAL_BUDGET_USD` in the harness, layer 5 is the Console limit. (This step was corrected 2026-11: the first version used a `paths` filter, which is unsafe with a required check.)

---

## Step 11 — Per-task strict check and an exact interval (added 2026-11, deepening) (zero cost)

**Do this.** In your venv run `pip install scipy` (the package name comes from the SciPy docs domain; the docs page did not show the install command). Create `gate_stats.py` (lesson Sample 5). Type it:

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

Now `demo_stats.py`, next to `gate.py`:

```python
from gate import check
from gate_stats import check_strict, pass_rate_interval
from scipy.stats import binomtest


def recs(**passed):  # recs(a=1, b=3): passes out of 3 trials for each task
    return [{"task_id": t, "passed": i < n} for t, n in passed.items() for i in range(3)]


BASE = {"meta": {"trials_per_task": 3}, "tasks": {"a": 3, "b": 2}}

print("1:", check_strict(BASE, recs(a=3, b=2)))
print("2:", check_strict(BASE, recs(a=2, b=2)))
problems, _ = check(BASE, recs(a=1, b=3))
print("3 total gate:", problems)
print("3 strict gate:", check_strict(BASE, recs(a=1, b=3)))
print("4:", check_strict(BASE, recs(a=3)))
print("5:", pass_rate_interval(recs(a=3, b=3)))
print(binomtest(6, 6).proportion_ci(confidence_level=0.95, method="exact"))
```

Run `python demo_stats.py`.

**You should see (lines 1 to 4 traced by hand, line 5 and the last line approximate):**

```text
1: []
2: ['a: was 3/3, now 2/3']
3 total gate: []
3 strict gate: ['a: was 3/3, now 1/3']
4: ['b: only 0 of 3 trials ran']
5: (1.0, 0.54..., 1.0)
ConfidenceInterval(low=0.54..., high=1.0)
```

The lower bound for 6 of 6 is about 0.54. (By hand: for k = n the exact lower bound is 0.025 to the power 1/6, which is 0.5407.) The exact digits and the printed form depend on your SciPy version.

**Why:**

- Line 2: `b` was 2 of 3 in the baseline, so it was never stable and is not held to 3 of 3. Task `a` was 3 of 3 and must stay there. This is pass^k, the strict view (lesson 3.8).
- Line 3 is the point of the step. Task `a` collapsed from 3 to 1 while `b` rose from 2 to 3. The total fell by only 1, inside tolerance, so the total gate passes. The per-task gate catches it (lesson 3.10).
- Line 4: a task with no records is caught by `trials < k`. This is the same failure as the early-stop case in step 2.
- Last line: with 6 passes out of 6 trials you can only say the true pass rate is probably above about 0.54. Say that in the report. The `.low` and `.high` names are confirmed by the SciPy page's example output (`ConfidenceInterval(low=..., high=1.0)`, resources fact 35). Still print `ci` once to see the object yourself.
- `pass_rate_interval([])` has no trials to work from. Guard `n == 0` before calling it in real use (the exercise asks for this). What SciPy does with `n = 0` was not checked.

---

## Step 12 — Cost and failure-to-measure checks, with a stand-in for the SDK (added 2026-11, deepening) (zero cost)

**Do this.** Create `gate_cost.py` (lesson Sample 6, with one team addition marked in the comment):

```python
BAD_SUBTYPES = {"error_during_execution", "error_max_turns",
                "error_max_budget_usd", "error_max_structured_output_retries",
                "no_result"}  # no_result: our own marker for a trial with no result message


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

Then `demo_cost.py`. The `fake_query` function is a stand-in for the SDK's `query()`: the lesson says a single-shot `query()` yields an error result and then raises (lesson 3.11). The real SDK is not called, and the error text is invented.

```python
import asyncio

from gate_cost import check_cost

BASE = {"meta": {"mean_cost_usd": 0.001}}


def rec(task, cost=0.001, subtype="success"):
    return {"task_id": task, "passed": True, "cost_usd": cost, "subtype": subtype}


clean = [rec("a")] * 6
print(check_cost(BASE, clean))

mixed = [rec("a"), rec("a"), rec("a"), rec("a"), rec("a", cost=0.004),
         rec("b", cost=None, subtype="error_max_turns")]
print(check_cost(BASE, mixed))


async def fake_query():  # stand-in: yields a result, then raises
    yield {"subtype": "error_max_turns", "total_cost_usd": 0.002}
    raise RuntimeError("stand-in: max turns reached")


async def run_trial_safe(task_id):
    record = {"task_id": task_id, "passed": False, "subtype": "no_result",
              "cost_usd": None, "error": None}
    try:
        async for msg in fake_query():
            record["subtype"] = msg["subtype"]
            record["cost_usd"] = msg["total_cost_usd"]
    except Exception as exc:
        record["error"] = str(exc)
    return record


print(asyncio.run(run_trial_safe("status")))
```

Run `python demo_cost.py`.

**You should see:**

```text
([], 0)
(['mean cost per trial 0.0016 above 0.0013', "1 trial(s) ended in an error subtype: ['b']"], 1)
{'task_id': 'status', 'passed': False, 'subtype': 'error_max_turns', 'cost_usd': 0.002, 'error': 'stand-in: max turns reached'}
```

**Why:**

- Second line: five trials have a known cost, `0.001` four times and `0.004` once, so the mean is `0.008 / 5 = 0.0016`. The limit is `0.001 x 1.3 = 0.0013`. The `None` cost is left out of the mean and counted (the `1` at the end). Unknown is not free (lesson mistake 9).
- The trial that ended with `error_max_turns` is a problem on its own, even though the fake record says `passed: True`. A trial that did not finish did not measure anything.
- The last line: the `try` keeps the result that was yielded before the raise, and the record is still written. If the loop had failed before any result (a connection failure), the record would keep the `no_result` marker and `check_cost` would flag it. Without the `try`, the exception would kill the whole harness and the gate would see an incomplete file (lesson mistake 16).
- Cost here is a regression signal against a ratio, not a bill. `total_cost_usd` is "not authoritative billing data".

---

## Step 13 — Measure the tolerance from repeated runs, with synthetic numbers (added 2026-11, deepening) (zero cost)

**Do this.** The lesson's method (3.9): run the unchanged agent N times and look at the spread. You will do the arithmetic on ten synthetic run totals, so no model is called. In a real project these would come from ten harness runs (that costs money; work it out with step 4 first). Create `tolerance_demo.py`:

```python
runs = [6, 6, 5, 6, 6, 4, 6, 5, 6, 6]   # synthetic: total passed trials of 10 unchanged runs
baseline_total = 6

drops = [baseline_total - r for r in runs]
print("drops:", sorted(drops))
print("max drop:", max(drops))
for tol in (0, 1, 2):
    false_blocks = sum(d > tol for d in drops)
    print(f"tolerance {tol}: {false_blocks} false blocks in {len(runs)} runs")
```

Run it, then write down which tolerance you would choose and what it costs you.

**You should see:**

```text
drops: [0, 0, 0, 0, 0, 0, 0, 1, 1, 2]
max drop: 2
tolerance 0: 3 false blocks in 10 runs
tolerance 1: 1 false blocks in 10 runs
tolerance 2: 0 false blocks in 10 runs
```

**Why:** the lesson's rule is "set the tolerance just beyond the normal drop", which here is 2. But then a real regression of 2 passed trials hides inside the tolerance. That is the trade-off of lesson 3.9: a loose tolerance hides small real regressions, a tight one trains people to ignore the gate. Ten runs is itself a small sample. Another run might show a drop of 3. The Anthropic article gives no threshold method, so the number is yours, and you write the measured value and the date next to `TOLERANCE`. Re-measure after any model, prompt or task change.

---

## Step 14 — A harness-level cache, used only to test the gate (added 2026-11, deepening) (zero cost) (Experimental)

**Do this.** Create `cache_demo.py` with the lesson's Sample 8 code and a demo at the bottom. The code is the team's own design, since nothing official was found.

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


calls = 0


def run():  # stand-in for a paid trial
    global calls
    calls += 1
    return {"task_id": "status", "passed": True, "cost_usd": 0.002}


key = cache_key("status", 0, "claude-haiku-5-5", "You are an order assistant.", [])
r1 = cached_trial(key, run)
r2 = cached_trial(key, run)
print(calls, r1, r2)

key2 = cache_key("status", 0, "claude-haiku-5-5", "You are an order assistant. Be brief.", [])
cached_trial(key2, run)
print(calls)
```

Run it with `python cache_demo.py`, then remove the cache folder with `rm -rf .eval_cache`.

**You should see:**

```text
1 {'task_id': 'status', 'passed': True, 'cost_usd': 0.002} {'task_id': 'status', 'passed': True, 'cost_usd': 0.0, 'from_cache': True}
2
```

**Why:** the first call runs the stand-in (`calls` becomes 1) and stores the record. The second finds the file, returns it with cost 0 and `from_cache: True`, and does not run again. Changing the system prompt changes the key, so the third call runs again (`calls` is 2). A real change is never replayed.

**Now the safety rule.** A cache hit must never reach the real gate. It would replay the old good result and hide the regression the gate exists to catch (lesson mistake 17). Open `gate_cost.py` and add this at the top of `check_cost`, after `problems = []`:

```python
    if any(r.get("from_cache") for r in records):
        problems.append("cached records present: this is not a real run")
```

Check it by calling `check_cost(BASE, [{"task_id": "a", "passed": True, "cost_usd": 0.0, "subtype": "success", "from_cache": True}])`. You should get one problem, and `unknown` of `0`. In CI, also keep the cache switched off for the eval job.

---

## Step 15 — Match batch results by `custom_id`, with stand-in objects (added 2026-11, deepening) (zero cost)

**Do this.** The Batch API suits single-call graders in a nightly run, not the blocking PR gate (lesson Sample 9). You will not call it. You will build objects that have the same two fields the lesson uses, `custom_id` and `result.type`, and practise the matching rule. Create `batch_demo.py`:

```python
import re
from types import SimpleNamespace as NS


def res(custom_id, result_type):  # stand-in for one line of batch results
    return NS(custom_id=custom_id, result=NS(type=result_type))


# the results arrive in a different order from the requests, on purpose
results = [res("status-1", "succeeded"), res("order-number-0", "expired"),
           res("order-number-1", "succeeded"), res("status-0", "canceled")]

expected = {f"{t}-{i}" for t in ("order-number", "status") for i in range(2)}
graded = {r.custom_id for r in results if r.result.type == "succeeded"}

print("graded:", sorted(graded))
print("not graded:", sorted(expected - graded))
print(bool(re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", "order-number-0")))
print(bool(re.fullmatch(r"[a-zA-Z0-9_-]{1,64}", "order number 0")))
```

**You should see:**

```text
graded: ['order-number-1', 'status-1']
not graded: ['order-number-0', 'status-0']
True
False
```

**Why:** the results are matched by `custom_id`, never by position (the lesson did not read whether results come back in order, so do not assume it). `expired` and `canceled` give no grade, and a gate counts them as not measured, never as passes. A missing ID would also fall into `not graded`. The last two lines test the documented `custom_id` pattern `^[a-zA-Z0-9_-]{1,64}$`: a space is not allowed. The real call shapes (`client.messages.batches.create`, `retrieve`, `results`, polling until `processing_status == "ended"`) are in lesson Sample 9. Running them is paid, so they are not part of this lab. Batches "might go slightly over the spend limit configured in the Claude Console for your Workspace", so the Console limit is softer there.

---

## Step 16 — See what the `changes` job decides, and review a drift workflow (added 2026-11, deepening) (zero cost, no push)

**Part A. Simulate the `changes` job's filter in your shell.** The job pipes the list of changed files into `grep -E`. Feed it two fake lists:

```bash
printf 'docs/readme.md\n' | grep -E '^(agent/|harness\.py|gate\.py|baseline\.json)'; echo "exit: $?"
printf 'docs/readme.md\nagent/tools.py\n' | grep -E '^(agent/|harness\.py|gate\.py|baseline\.json)'; echo "exit: $?"
```

**You should see:**

```text
exit: 1
agent/tools.py
exit: 0
```

**Why:** no match gives grep exit code 1, so the job's `if` takes the `else` branch and writes `run_eval=false`. A match gives 0 and `run_eval=true`. The `eval` job then runs or is skipped. This is only the filter. The `$GITHUB_OUTPUT` file, the job `outputs:` map and `fetch-depth: 0` are from general practice, not from the brief, and only GitHub can test them (step 17). Note that the dots are escaped in the pattern (`harness\.py`). An unescaped dot would also match other characters.

**Part B. Write and review the drift workflow.** A per-PR gate runs only when someone pushes, so it cannot see the same code scoring differently over time (lesson 3.13). Create `.github/workflows/eval-drift.yml` inside `work/` (do not push it):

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

Answer in your notes:

1. Which line makes this spend money with nobody pushing?
2. Which line bounds a hung run?
3. On which branch does a scheduled workflow run?
4. What happens to it in a public repository with no activity for 60 days?
5. Why is the artifact name built with `github.run_id`?
6. Why is this a bad choice for the PR gate?

**You should see:** 1 the `schedule` and `cron` lines; 2 `timeout-minutes: 30` (the default would be 360); 3 the latest commit on the default branch; 4 it is automatically disabled, so check the Actions tab now and then; 5 each run keeps its own file so you can compare the last few runs (a team choice, the expression is from general practice); 6 it does not run on a pull request, so it cannot block one. It watches `main` over time.

**Why:** also keep a refresh process in mind (lesson Sample 7c, design only): a person starts a separate workflow, a reviewer approves, and the agent-changing pull request never edits `baseline.json`. The unusual part of this workflow is that it will cost money weekly. The Console limit still applies.

---

## Step 16b — Run the bootstrap and sample-size snippets (added 2026-11, deepening) (zero cost)

**Do this.** Lesson section 3.9b has two snippets that no earlier step runs. Install the two extra packages in your venv (no model call, no key):

```bash
pip install statsmodels numpy
```

Create `stats_demo.py`:

```python
import numpy as np
from scipy.stats import bootstrap
from statsmodels.stats.proportion import proportion_effectsize
from statsmodels.stats.power import NormalIndPower

per_task_rate = np.array([1.0, 1.0, 0.67, 1.0, 0.33])  # hypothetical
res = bootstrap((per_task_rate,), np.mean, confidence_level=0.95,
                rng=np.random.default_rng(0))
print(res.confidence_interval)

es = proportion_effectsize(0.95, 0.80)
n = NormalIndPower().solve_power(effect_size=es, alpha=0.05, power=0.8)
print(es, n)
```

Run `python stats_demo.py`.

**You should see (approximate; the interval depends on your SciPy version and may come with a warning):**

```text
ConfidenceInterval(low=<some number>, high=<some number>)
0.476... 34.6...
```

**Why:**

- The second line is the check against the hand figures in the lesson: effect size about 0.476, and n about 34.6 per group, which rounds up to 35 trials per group. If you get something far off, recheck the order of the two proportions and the `alpha` and `power` arguments.
- The first line's bounds are not hand-computed and no expected digits are given: only the `ConfidenceInterval(low=..., high=...)` form is documented. With 5 tasks the bootstrap interval is a rough guide only (lesson 3.9b). If your SciPy rejects the default `'BCa'` spelling, the page also lists `'bca'`; pass `method="percentile"` as another option. If you see `DegenerateDataWarning`, that is the all-identical-values case the SciPy page describes.
- The 35 trials treat baseline and candidate as independent groups. Tasks are clustered, so the real need is larger. A 5-task, 3-trial gate has only 15 trials.

---

## Step 17 (optional) — Run it in a real repository

**Stop and decide.** This step sends code to GitHub and a secret to GitHub. Say yes or no to each action below. If any answer is no, stop here. You have already met every skill the lesson teaches.

Do these in a repository you do not mind using for practice. Use a pull request from a branch in the same repository, not from a fork.

1. **Approve: push.** Commit `harness.py`, `gate.py`, `test_gate.py`, `baseline.json`, and the workflow file. Do not commit `.venv/`, `results.json` or any `.env` file.
2. **Approve: create a secret.** Settings, Secrets and variables, Actions, New repository secret, named `ANTHROPIC_API_KEY`. Or run `gh secret set ANTHROPIC_API_KEY` and type the value at the prompt. Use a key from a workspace with its own spend limit.
3. **No false block.** Open a pull request that changes a file under `agent/` (or another file the `changes` job matches), without changing behaviour. `changes` and `unit-tests` should run, then `eval`, and all go green. Open the run's summary page: the gate table should be there.
   **(added 2026-11, deepening) Docs-only pull request.** Open a second pull request that changes only a docs file. `eval` should show as skipped but green, and a required `eval` check must not sit at "Waiting for status to be reported". If it does, check that the trigger has no `paths:`. If `changes` fails at the diff step, check `fetch-depth: 0` and the step log.
4. **Planted regression.** Push the `A-9999` change. `unit-tests` passes, `eval` goes red at the gate step, and the artifact `eval-results` is still there.
5. **Approve: turn on the required checks.** In branch protection, turn on "Require status checks to pass before merging" and add both the `unit-tests` check and the `eval` check. Reason: the troubleshooting page says a job that depends on a failed job "is skipped and may not block merging", so requiring only `eval` could let a failing `unit-tests` run through. (Alternative: require one `gate-status` job with `needs: [unit-tests, eval]` and `if: always()`; the `always()` fix is documented, the `gate-status` name and script are the content team's design, see resources.md 7b.) Check that the Merge button is blocked on the red pull request.
   **Extra check: failing unit test.** On a throwaway branch, push a change that makes a unit test in `test_gate.py` fail (with your approval for the push). `unit-tests` goes red and `eval` is skipped. Confirm the Merge button is still blocked. If it is not, your required checks are wrong. Revert the change afterwards.
6. **Revert** the change, push, and see it go green. Then delete the secret, or leave it, as you choose.

**You should see:** red, then blocked, then green after the revert. If the first run fails before the harness starts, read the error: it may be an action version or the `grep` path list in the `changes` job not matching your layout.

**Why:** this is the whole outcome of the lesson, with the spend limit in place.

---

## Finish

1. Leave the virtual environment with `deactivate`.
2. Answer the six "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] `pytest` passing four gate tests with no model calls.
- [ ] `gate.py` exiting with `0` on a clean run and `1` on a planted regression.
- [ ] A one-trial drop tolerated and a three-trial drop blocked.
- [ ] A `results.json` with `meta` and six records from a real run.
- [ ] Your own cost figure next to your step 4 estimate.
- [ ] The workflow file reviewed against the nine questions.
- [ ] (added 2026-11, deepening) A per-task strict check catching a collapse that the total gate missed (step 11).
- [ ] An error-subtype trial and a `None` cost shown as problems, not passes (step 12).
- [ ] A tolerance chosen from ten synthetic runs, with its cost written down (step 13).
- [ ] A cache hit rejected by the gate (step 14), and batch results matched by `custom_id` (step 15).
- [ ] The docs-only filter simulated and the drift workflow reviewed (step 16).
- [ ] The bootstrap and sample-size snippets run, and the effect size (about 0.476) and n (about 35) checked against the hand figures (step 16b).
- [ ] (Optional) A red check turned into a blocked merge, with your approval at each push.
