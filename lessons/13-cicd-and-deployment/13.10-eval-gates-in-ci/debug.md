# 13.10 Debug task — a gate that never blocks

**Time:** about 30 minutes. **Cost:** none. Nothing here calls a model or needs a push.

A teammate built an eval gate by following this lesson. It "works": the pipeline is usually green and the code looks like the lab code. It has **4 faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from the lesson. Find them, fix them, and prove each fix.

## The files

Put these in an empty folder.

`gate.py`

```python
import json
import os
import sys
from collections import Counter

TOLERANCE = 1


def check(baseline, records, tolerance=TOLERANCE):
    seen = {r["task_id"] for r in records}
    expected = baseline["meta"]["trials_per_task"] * len(seen)
    passes = Counter()
    for r in records:
        passes[r["task_id"]] += bool(r["passed"])
    problems = []
    if len(records) < expected:
        problems.append(f"incomplete run: {len(records)} of {expected} trials")
    base_total = sum(v for t, v in baseline["tasks"].items() if t in seen)
    drop = base_total - sum(passes.values())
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

`test_gate.py`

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


def test_run_stopped_after_first_task_blocks():
    problems, _ = check(BASE, fake(3, 3)[:3])
    assert problems
```

`baseline.json`

```json
{
  "meta": {"model": "claude-haiku-5-5", "task_set_version": "1",
           "date": "2026-11-26", "trials_per_task": 3},
  "tasks": {"order-number": 3, "status": 3}
}
```

`.github/workflows/eval-gate.yml`

```yaml
name: Eval gate

on:
  pull_request:
    paths: ["agent/**", "harness.py", "gate.py", "baseline.json"]
  workflow_dispatch:

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: pip install pytest && pytest

  eval:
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
        continue-on-error: true
        run: python gate.py
```

Install pytest in a venv (`pip install pytest`) and run `pytest -v` in the folder. The workflow file cannot be run here, so you reason about it, or run it later in a practice repository after you approve each push.

## Symptoms

Only symptoms are listed. The faults are not.

1. **The planted regression is not blocked on the pipeline.** A pull request changes a grader so that every `order-number` trial fails. In the run, the "Gate against baseline" step shows a red cross and the message `EVAL GATE FAILED: ...`, but the job and the pull request check show green. The Merge button works, even with the eval check marked required.
2. **A broken import still costs money.** A pull request has a typo that makes the unit tests fail. The `unit-tests` job is red. The `eval` job also starts, runs the harness, and the usage page of the Anthropic Console shows new calls for that run.
3. **A run the budget cut short passes.** The harness hit the total budget after the first task, so `results.json` holds only the 3 `order-number` trials, and all three passed. The gate prints `Eval gate passed.` and exits 0. None of the `status` trials was run. Add the last test in `test_gate.py` (it is already in the file) and run `pytest`: it fails.
4. **(added 2026-11, deepening) A docs-only pull request cannot be merged, and nothing failed.** A pull request changes only `README.md`. No check is red. The `eval` check, which is marked required, shows "Waiting for status to be reported", and the Merge button is blocked. For this pull request the workflow does not appear to have started at all.

## Your job

1. Run `pytest -v`. Which test fails? That is a pointer for symptom 3.
2. For each of the 4 symptoms: name the fault, say which line or lines cause it, fix it, and say how you would prove the fix.
3. After your fixes, `pytest -v` must show every test passing, and you should be able to say, from reading the workflow, what happens for symptoms 1, 2 and 4.
4. The file already has a test where the second task (`status`) is missing. Write the mirror case, where the first task (`order-number`) is missing and all the `status` trials are present, and say why the existing `test_incomplete_run_blocks` did not catch the bug.

Do not look at `solution.md` until you have written down your four fault names.
