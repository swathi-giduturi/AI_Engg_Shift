# 13.10 Exercise — a stricter gate and its pipeline, from a blank file

**Time:** about 90 minutes for Parts A and B, plus about 60 for the parts added 2026-11 (C, D and E). **Cost:** none. Everything here uses synthetic data and no model calls, and nothing is pushed. Part C needs `pip install scipy`.

**Code quality:** learning prototype.

You will write, from blank files, a second gate that does more than the lab gate, plus the workflow that runs it. In the lab you copied a simple gate. Here you design the rules.

## Goal

Write `gate_v2.py` with a pure function `evaluate(...)` and a `main(...)` that reads two files, prints a table, writes the job summary and exits non-zero on a problem. Then write `.github/workflows/eval-gate-v2.yml` for it.

## Data shapes

`baseline.json`:

```json
{
  "meta": {"model": "claude-haiku-5-5", "task_set_version": "1",
           "date": "2026-11-26", "trials_per_task": 3, "cost_usd": 0.010},
  "tasks": {"order-number": 3, "status": 3}
}
```

`results.json` (written by the 9.3 harness as in lesson Sample 1):

```json
{
  "meta": {"model": "claude-haiku-5-5", "trials_per_task": 3, "tasks": 2,
           "spent_known_usd": 0.011, "unknown_cost_trials": 0},
  "records": [
    {"task_id": "order-number", "trial": 0, "passed": true, "subtype": "success",
     "error": null, "latency_s": 1.2, "cost_usd": 0.0018}
  ]
}
```

## Requirements

**Part A — `gate_v2.py`**

1. `evaluate(baseline, results, per_task_tolerance=1, total_tolerance=2, max_cost_factor=2.0)` takes the two dictionaries (already loaded) and returns a list of problem strings. An empty list means pass. It must not read files, print or exit.
2. It reports a problem in each of these cases. Use the quoted word in the problem text, in any letter case, so the checker can find it:
   - the run's `meta.model` differs from the baseline's model: `model`
   - fewer records than `trials_per_task` times the number of baseline tasks: `incomplete`
   - a baseline task has no records at all: `missing`, with the task ID
   - one task's passed count fell by more than `per_task_tolerance`: the task ID
   - the total passed count over all baseline tasks fell by more than `total_tolerance`: `total`
   - `meta.unknown_cost_trials` is above 0: `unknown cost`
   - `meta.spent_known_usd` is above `baseline meta.cost_usd` times `max_cost_factor`: `cost`
   - any record's `error` text contains `You have reached your specified API usage limits` (organisation limit), `You have reached your specified workspace API usage limits` (workspace limit) or `enforced_spend_limit_reached`: `spend limit`, with words saying this is not a regression
3. `main(baseline_path="baseline.json", results_path="results.json")` loads the files, calls `evaluate`, prints a Markdown table with one row per baseline task (task, baseline passed, now passed), and appends the same table to the file named in the `GITHUB_STEP_SUMMARY` environment variable if it is set. The summary is written whether the gate passes or fails. On any problem it ends with `sys.exit(...)` and a message that lists every problem. On pass it prints a line and returns.
4. A file that is missing or not valid JSON must also end in a non-zero exit with a clear message. It must not pass silently, and it must not print a raw traceback only.
5. The `if __name__ == "__main__":` guard calls `main()`.

**Part B — the workflow**

Write `.github/workflows/eval-gate-v2.yml`. The agent code is under `src/agent/`, the harness is `harness.py`, and the files are `gate_v2.py`, `baseline.json` and `test_gate_v2.py`. It must:

1. Run on every pull request, with **no `paths:` filter on the trigger** (corrected 2026-11: a required check on a path-skipped workflow stays Pending and blocks the merge). Also allow a manual run.
2. Cancel an older run of the same workflow on the same ref when a new push arrives.
3. Have a cheap `changes` job that works out whether `src/agent/`, `harness.py`, `gate_v2.py`, `baseline.json` or `test_gate_v2.py` changed and publishes `run_eval` as a job output.
4. Have two more jobs with names that are not `test` (your 13.2 job uses that name): a cheap unit-test job and a paid eval job. The eval job cannot start unless the unit-test job passes, and it skips itself with a job-level `if` when `run_eval` is not `'true'` (a manual run should still go ahead).
5. Pass the API key to the eval job only, from a repository secret, and write no key value anywhere.
6. Limit the harness step to 10 minutes, and the whole eval job to a smaller limit than the default.
7. Keep `results.json` for 3 days, and keep it even if the gate then fails, without any extra condition. If the file was never written, the upload must fail.
8. Run `python gate_v2.py` as a step with no setting that lets a failure pass.
9. Not use `pull_request_target`.

## Constraints

- Python standard library only for `gate_v2.py`. `pytest` is allowed for your own tests.
- No real secret in any file. No network calls. No model calls.
- Do not copy the lab's `gate.py` and edit it. Start from an empty file.
- Keep `evaluate` pure, so it can be tested with plain dictionaries.

## How to check it works

Save this as `check_gate_v2.py` next to your files, and run `pytest check_gate_v2.py -v`. It is a checker, not a solution: it uses your `evaluate` and `main`.

```python
import copy
import json

import pytest

from gate_v2 import evaluate, main

BASE = {"meta": {"model": "claude-haiku-5-5", "task_set_version": "1",
                 "date": "2026-11-26", "trials_per_task": 3, "cost_usd": 0.010},
        "tasks": {"order-number": 3, "status": 3}}


def make_results(order=3, status=3, model="claude-haiku-5-5", cost=0.010,
                 unknown=0, error=None):
    rows = [("order-number", i < order) for i in range(3)]
    rows += [("status", i < status) for i in range(3)]
    records = [{"task_id": t, "trial": i % 3, "passed": p, "subtype": "success",
                "error": error, "latency_s": 1.0, "cost_usd": 0.001}
               for i, (t, p) in enumerate(rows)]
    meta = {"model": model, "trials_per_task": 3, "tasks": 2,
            "spent_known_usd": cost, "unknown_cost_trials": unknown}
    return {"meta": meta, "records": records}


def text(problems):
    return " | ".join(problems).lower()


def test_unchanged_passes():
    assert evaluate(BASE, make_results()) == []


def test_one_flaky_trial_tolerated():
    assert evaluate(BASE, make_results(order=2)) == []


def test_two_small_drops_within_total():
    assert evaluate(BASE, make_results(order=2, status=2)) == []


def test_single_task_regression_names_the_task():
    assert "order-number" in text(evaluate(BASE, make_results(order=0)))


def test_total_drop_blocks():
    r = make_results(order=2, status=2)
    assert "total" in text(evaluate(BASE, r, total_tolerance=1))


def test_incomplete_run():
    r = make_results()
    r["records"] = r["records"][:4]
    assert "incomplete" in text(evaluate(BASE, r))


def test_missing_task():
    r = make_results()
    r["records"] = r["records"][:3]
    t = text(evaluate(BASE, r))
    assert "missing" in t and "status" in t


def test_model_mismatch():
    assert "model" in text(evaluate(BASE, make_results(model="claude-sonnet-5-5")))


def test_cost_within_factor_passes():
    assert evaluate(BASE, make_results(cost=0.019)) == []


def test_cost_over_factor_blocks():
    assert "cost" in text(evaluate(BASE, make_results(cost=0.05)))


def test_unknown_cost_blocks():
    assert "unknown cost" in text(evaluate(BASE, make_results(unknown=2)))


def test_spend_limit_is_named():
    err = "Error code: 400 - You have reached your specified API usage limits"
    assert "spend limit" in text(evaluate(BASE, make_results(order=0, status=0, error=err)))


def test_workspace_spend_limit_is_named():
    err = "Error code: 400 - You have reached your specified workspace API usage limits"
    assert "spend limit" in text(evaluate(BASE, make_results(order=0, status=0, error=err)))


def test_inputs_not_changed():
    b, r = copy.deepcopy(BASE), make_results(order=0)
    r_copy = copy.deepcopy(r)
    evaluate(b, r)
    assert b == BASE and r == r_copy


def write(tmp_path, results):
    (tmp_path / "baseline.json").write_text(json.dumps(BASE))
    (tmp_path / "results.json").write_text(json.dumps(results))


def test_main_passes(tmp_path, monkeypatch, capsys):
    write(tmp_path, make_results())
    monkeypatch.delenv("GITHUB_STEP_SUMMARY", raising=False)
    main(str(tmp_path / "baseline.json"), str(tmp_path / "results.json"))
    assert "order-number" in capsys.readouterr().out


def test_main_blocks_and_writes_summary(tmp_path, monkeypatch):
    write(tmp_path, make_results(order=0))
    summary = tmp_path / "summary.md"
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(summary))
    with pytest.raises(SystemExit) as exc:
        main(str(tmp_path / "baseline.json"), str(tmp_path / "results.json"))
    assert exc.value.code not in (None, 0)
    assert "| order-number |" in summary.read_text()


def test_main_missing_file_fails(tmp_path, monkeypatch):
    monkeypatch.delenv("GITHUB_STEP_SUMMARY", raising=False)
    (tmp_path / "baseline.json").write_text(json.dumps(BASE))
    with pytest.raises(SystemExit) as exc:
        main(str(tmp_path / "baseline.json"), str(tmp_path / "nope.json"))
    assert exc.value.code not in (None, 0)


def test_main_bad_json_fails(tmp_path, monkeypatch):
    monkeypatch.delenv("GITHUB_STEP_SUMMARY", raising=False)
    (tmp_path / "baseline.json").write_text(json.dumps(BASE))
    (tmp_path / "results.json").write_text("{not json")
    with pytest.raises(SystemExit) as exc:
        main(str(tmp_path / "baseline.json"), str(tmp_path / "results.json"))
    assert exc.value.code not in (None, 0)
```

For Part B, save this as `check_workflow.py` and run `python check_workflow.py`. It only does plain text checks, so also read your file against the requirements yourself.

```python
from pathlib import Path

text = Path(".github/workflows/eval-gate-v2.yml").read_text()
checks = {
    "pull_request trigger": "pull_request:" in text,
    "no paths filter on the trigger": "paths:" not in text,
    "manual trigger": "workflow_dispatch" in text,
    "concurrency cancel": "cancel-in-progress: true" in text,
    "changes job publishes output": "GITHUB_OUTPUT" in text and "outputs.run_eval" in text,
    "eval job skipped by if": "if: needs." in text and "run_eval == 'true'" in text,
    "job timeout and step timeout": text.count("timeout-minutes:") >= 2,
    "needs": "needs:" in text,
    "secret by reference": "${{ secrets." in text,
    "no key literal": "sk-ant" not in text,
    "step timeout 10": "timeout-minutes: 10" in text,
    "retention 3": "retention-days: 3" in text,
    "upload fails if missing": "if-no-files-found: error" in text,
    "no continue-on-error": "continue-on-error" not in text,
    "no pull_request_target": "pull_request_target" not in text,
    "job name not test": "\n  test:" not in text,
    "upload before gate": ("upload-artifact" in text and "python gate_v2.py" in text
                           and text.index("upload-artifact") < text.index("python gate_v2.py")),
}
for name, ok in checks.items():
    print("PASS" if ok else "FAIL", name)
```

Done means: every test passes, every line says `PASS`, and you can answer "what stops this pipeline spending money on a broken change?" by pointing at lines in your file.

## Part C — statistics, failure to measure and batch matching (added 2026-11, deepening)

Write `gate_extra.py` from an empty file. Standard library plus `scipy` (for `scipy.stats.binomtest`). No file reads, no printing, no exit, no network, no model calls. Use the same record shape as above, plus an optional `from_cache` key. The baseline for this part is:

```json
{"meta": {"trials_per_task": 3, "mean_cost_usd": 0.001},
 "tasks": {"a": 3, "b": 2}}
```

Write these five functions.

1. `strict_problems(baseline, records)` returns a list of problem strings (the pass^k view of lesson 3.8 and 3.10). For each baseline task, in baseline order:
   - if the task has fewer than `trials_per_task` records, report a problem with the task ID and the word `trials`;
   - otherwise, if the baseline value equals `trials_per_task` (the task was stable) and the task passed fewer trials than that, report a problem with the task ID;
   - a task that was already below `trials_per_task` in the baseline is not held to the strict rule.
2. `pass_rate_interval(records)` returns `(rate, low, high)`: the pass rate and the exact 95 percent bounds from `binomtest(...).proportion_ci(...)`. With no records it raises `ValueError`. Print the interval object once while you build it, to see its real field names (the lesson confirms `.low` and `.high` from the SciPy page; print the object once to see it yourself).
3. `cost_and_measure_problems(baseline, records, max_ratio=1.3)` returns `(problems, unknown_count)`:
   - a problem containing `cost` when the mean of the known costs is above `baseline mean_cost_usd` times `max_ratio`; a cost of `None` is left out of the mean and counted in `unknown_count`, never treated as zero;
   - a problem containing `subtype` when any record's `subtype` is `error_during_execution`, `error_max_turns`, `error_max_budget_usd`, `error_max_structured_output_retries` or `no_result` (your own marker for a trial that produced no result message);
   - a problem containing `cache` when any record has a true `from_cache`.
4. `tolerance_from_runs(totals, baseline_total)` takes the total passed trials of N runs of the unchanged agent and returns the smallest whole-number tolerance that would have caused no false block in those runs (never below 0). With an empty list it raises `ValueError`.
5. `match_batch(expected_ids, results)` takes the IDs you sent and a list of batch result objects, each with `.custom_id` and `.result.type`. It returns two sorted lists: IDs graded (type `succeeded`) and IDs not graded (everything else, including IDs missing from the results). It must not depend on the order of `results`. Also write `valid_custom_id(s)` that returns `True` only for the documented pattern `^[a-zA-Z0-9_-]{1,64}$`.

Save this as `check_gate_extra.py` and run `pytest check_gate_extra.py -v`. It is a checker, not a solution.

```python
import copy
from types import SimpleNamespace as NS

import pytest

from gate_extra import (cost_and_measure_problems, match_batch, pass_rate_interval,
                        strict_problems, tolerance_from_runs, valid_custom_id)

BASE = {"meta": {"trials_per_task": 3, "mean_cost_usd": 0.001},
        "tasks": {"a": 3, "b": 2}}


def recs(**passed):
    return [{"task_id": t, "passed": i < n, "cost_usd": 0.001, "subtype": "success"}
            for t, n in passed.items() for i in range(3)]


def rec(task, cost=0.001, subtype="success", **extra):
    r = {"task_id": task, "passed": True, "cost_usd": cost, "subtype": subtype}
    r.update(extra)
    return r


def text(problems):
    return " | ".join(problems).lower()


def test_strict_clean():
    assert strict_problems(BASE, recs(a=3, b=2)) == []


def test_strict_names_the_collapsed_task_even_when_total_rises():
    assert "a" in strict_problems(BASE, recs(a=1, b=3))[0].lower()


def test_strict_one_trial_drop_on_stable_task_blocks():
    assert strict_problems(BASE, recs(a=2, b=2))


def test_strict_flaky_baseline_task_not_held():
    assert strict_problems(BASE, recs(a=3, b=0)) == []


def test_strict_missing_trials():
    t = text(strict_problems(BASE, recs(a=3)))
    assert "b" in t and "trials" in t


def test_interval_all_passed():
    rate, low, high = pass_rate_interval(recs(a=3, b=3))
    assert rate == pytest.approx(1.0)
    assert 0.53 < low < 0.55
    assert high == pytest.approx(1.0)


def test_interval_none_passed():
    rate, low, high = pass_rate_interval(recs(a=0, b=0))
    assert rate == 0
    assert low == pytest.approx(0.0)
    assert 0.45 < high < 0.47


def test_interval_empty_raises():
    with pytest.raises(ValueError):
        pass_rate_interval([])


def test_cost_clean():
    assert cost_and_measure_problems(BASE, [rec("a")] * 6) == ([], 0)


def test_cost_unknown_is_counted_not_zero():
    problems, unknown = cost_and_measure_problems(BASE, [rec("a"), rec("a", cost=None)])
    assert problems == [] and unknown == 1


def test_cost_over_ratio():
    problems, _ = cost_and_measure_problems(BASE, [rec("a", cost=0.002)] * 3)
    assert "cost" in text(problems)


def test_error_subtype_is_a_problem():
    for subtype in ("error_max_turns", "error_max_budget_usd", "no_result"):
        problems, _ = cost_and_measure_problems(BASE, [rec("a", subtype=subtype)])
        assert "subtype" in text(problems)


def test_cached_records_rejected():
    problems, _ = cost_and_measure_problems(BASE, [rec("a", cost=0.0, from_cache=True)])
    assert "cache" in text(problems)


def test_inputs_not_changed():
    base, records = copy.deepcopy(BASE), recs(a=1, b=3)
    records_copy = copy.deepcopy(records)
    strict_problems(base, records)
    cost_and_measure_problems(base, records)
    assert base == BASE and records == records_copy


def test_tolerance_from_runs():
    assert tolerance_from_runs([6, 6, 5, 6, 6, 4, 6, 5, 6, 6], 6) == 2
    assert tolerance_from_runs([6, 6, 7], 6) == 0
    with pytest.raises(ValueError):
        tolerance_from_runs([], 6)


def res(custom_id, result_type):
    return NS(custom_id=custom_id, result=NS(type=result_type))


def test_match_batch_ignores_order_and_counts_missing():
    expected = ["order-number-0", "order-number-1", "status-0", "status-1"]
    results = [res("status-1", "succeeded"), res("order-number-0", "expired"),
               res("order-number-1", "succeeded"), res("status-0", "canceled")]
    assert match_batch(expected, results) == (["order-number-1", "status-1"],
                                              ["order-number-0", "status-0"])
    assert match_batch(expected, results[:2]) == (["status-1"],
                                                  ["order-number-0", "order-number-1", "status-0"])


def test_match_batch_errored_is_not_graded():
    assert match_batch(["x"], [res("x", "errored")]) == ([], ["x"])


def test_valid_custom_id():
    assert valid_custom_id("order-number-0")
    assert not valid_custom_id("order number 0")
    assert not valid_custom_id("")
    assert not valid_custom_id("a" * 65)
    assert valid_custom_id("a" * 64)
```

## Part D — a scheduled drift workflow (added 2026-11, deepening)

Write `.github/workflows/eval-drift.yml`. It must:

1. Run on a weekly `schedule` with a `cron` value you choose, and also allow a manual run. It must not have a `pull_request` trigger.
2. Have one job with a job-level `timeout-minutes: 30`, and a harness step limited to `timeout-minutes: 10`.
3. Pass the API key from a repository secret, with no key value anywhere.
4. Upload `results.json` with a name that is different for every run (use the run ID), kept 30 days, failing the upload if the file is missing.
5. End with `python gate_v2.py` and no setting that lets a failure pass, so a red scheduled run is the drift alarm.

Save this as `check_drift.py` and run `python check_drift.py`. Text checks only, so read your file against the list as well.

```python
from pathlib import Path

text = Path(".github/workflows/eval-drift.yml").read_text()
checks = {
    "schedule and cron": "schedule:" in text and "cron:" in text,
    "manual trigger": "workflow_dispatch" in text,
    "no pull_request trigger": "pull_request" not in text,
    "job timeout 30": "timeout-minutes: 30" in text,
    "step timeout 10": "timeout-minutes: 10" in text,
    "secret by reference": "${{ secrets." in text,
    "no key literal": "sk-ant" not in text,
    "run id in artifact name": "github.run_id" in text,
    "retention 30": "retention-days: 30" in text,
    "upload fails if missing": "if-no-files-found: error" in text,
    "no continue-on-error": "continue-on-error" not in text,
    "gate last": text.rstrip().endswith("python gate_v2.py"),
}
for name, ok in checks.items():
    print("PASS" if ok else "FAIL", name)
```

## Part E — written answers (added 2026-11, deepening)

Write two or three sentences for each, in your own words. No code. Grade them against `rubric.md`.

1. You have a judge model as a grader. List the four things you would do so that the judge cannot silently change your scores, and say which grader type you would use for the blocking PR gate.
2. Your gate has stayed green for six months and the agent passes every task. Name the problem (lesson 3.14), say what it does and does not mean for the gate, and say what you would do.
3. A teammate wants to refresh `baseline.json` in the same pull request that changes the prompt "because the scores moved". Say what you would answer and describe the process you would use instead.
4. Three trials of 5 tasks, 15 trials, all passed. Say what you can and cannot claim about the true pass rate, and which statistical recommendations from Anthropic's post apply.
5. Write down, in a list, what your full gate (Parts A to D) still cannot catch.

Done for the added parts means: every test in `check_gate_extra.py` passes, both text checkers print `PASS` on every line, and your written answers name the trade-offs and not only the rules.

## Stretch (optional)

- Add a latency check that compares the run's median latency with a baseline value, and say in a comment why you chose the factor.
- Write the problem list as `::error title=Eval gate::...` annotations as well as the summary.

## Before you read solution.md

Grade yourself with `rubric.md` first.
