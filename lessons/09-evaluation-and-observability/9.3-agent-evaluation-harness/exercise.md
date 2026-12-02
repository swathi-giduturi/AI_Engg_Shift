# 9.3 Solo exercise — a harness that saves its results, against a mock agent

**Time:** about 90 minutes for Part A, plus about 60 to 90 minutes for Part B (added 2026-11, deepening). Finish and check Part A first.

**Cost:** none. This exercise is fully offline. It uses a mock agent that you copy below, so no model is called and no key is needed. Do not use the real Agent SDK here.

**Code quality:** learning prototype.

## The goal

Write an evaluation harness from a blank file. It runs a mock agent many times, saves one record per trial to a file on disk, and prints a report of accuracy, reliability, latency and cost. It must survive crashes, limits and unknown costs, and it must stop when a total budget is used up. Then you write a short note on what a framework would add.

This is different from the lab in three ways. The agent is a mock whose behaviour you control. The task set is yours. And the harness must keep its records in a file and rebuild the report from that file.

## Setup

1. Make a folder `ex/` and a virtual environment (topic 1.1). Python 3.10 or later. No packages to install.
2. Save this as `ex/mock_agent.py`. Do not edit it. It stands in for the Agent SDK. `FakeResult` stands in for `ResultMessage`, and `fake_query` stands in for `query()`: an async generator that yields a result, and for error cases raises after yielding, as the real one does.

```python
import asyncio
import random
from dataclasses import dataclass
from pathlib import Path


@dataclass
class FakeResult:
    subtype: str
    duration_ms: int
    num_turns: int
    total_cost_usd: float | None = None
    result: str | None = None


LEAKS = []              # a trial that finds files left by an earlier trial is recorded here
_rng = random.Random(7)


async def fake_query(task, workdir):
    delay = _rng.uniform(0.01, 0.05)
    await asyncio.sleep(delay)
    leftover = Path(workdir, "leftover.txt")
    if leftover.exists():
        LEAKS.append(task["id"])
    leftover.write_text("left behind")
    roll = _rng.random()
    if roll < task.get("p_crash", 0.0):
        raise ConnectionError("connection reset")           # no result message at all
    if _rng.random() < task.get("p_limit", 0.0):
        yield FakeResult("error_max_turns", int(delay * 1000), 5, 0.04, None)
        raise RuntimeError("Reached maximum number of turns")
    cost = None if _rng.random() < 0.2 else round(_rng.uniform(0.01, 0.03), 4)
    right = _rng.random() < task.get("p_correct", 1.0)
    answer = task["expected"] if right else "wrong answer"
    yield FakeResult("success", int(delay * 1000), 2, cost, answer)
```

## Requirements

Write `ex/harness_ex.py` from a blank file. It must:

1. **Task set.** Define at least these five tasks, each a dictionary with `id`, `prompt`, `files` (a dict of file name to text), `expected`, plus the mock's control keys. Use your own prompts and expected answers (for example unit conversions).

   | Task id | Mock control keys | What it should show |
   |---|---|---|
   | `always` | `p_correct: 1.0` | passes every trial |
   | `coin` | `p_correct: 0.5` | passes about half |
   | `never` | `p_correct: 0.0` | answers wrongly every time, with a finished run |
   | `hits-limit` | `p_limit: 1.0` | every trial ends in `error_max_turns` |
   | `flaky-net` | `p_crash: 0.5` | about half the trials crash with no result |

2. **Trials.** Run each task `TRIALS` times, with `TRIALS` between 3 and 5.
3. **One door.** Write `run_agent(task, workdir)` as the only function that touches `fake_query` and `FakeResult`. It must catch every exception and return `(final, error)`. It never prints and never grades.
4. **Clean folder per trial.** Every trial gets a fresh temporary folder with the task's files written into it. At the end of a run, `mock_agent.LEAKS` must be empty.
5. **A code grader.** Write `grade(output, expected)`. It must handle `None`.
6. **Check `subtype` before grading.** Grade only when a result exists and its `subtype` is `success`.
7. **One record per trial, always.** Fields: task id, trial index, passed, subtype (use your own label `no_result` when no result arrived), error text, wall-clock latency from your own clock, `duration_ms`, cost, `num_turns`. A trial that crashed or hit a limit is still a record.
8. **Save to disk.** Append every record to `results.jsonl` (one JSON object per line) as soon as the trial finishes, not at the end. Overwrite the file at the start of each run.
9. **Total budget.** A constant `TOTAL_BUDGET_USD`, checked before every trial. An unknown cost must not count as zero in this check. Pick and justify a safe assumption in a comment.
10. **Report built from the file.** A function that reads `results.jsonl` and prints:
    - accuracy as `passes/n` plus the percentage;
    - per task: passes out of trials, whether all passed, whether any passed;
    - reliability as the number of tasks that passed every trial out of all tasks;
    - latency as median and p95;
    - cost: total of the known costs, the number of trials with unknown cost, and the known cost per task;
    - a count of trials per `subtype` label;
    - a warning line for any task with 0 passes. The warning must say to check the task and the grader first.
11. **Run it twice.** First with a large budget so everything runs. Then with a budget small enough to stop early. The second run must print that it stopped early, and its report must count only the trials that ran.
12. **A closing note.** In `ex/NOTE.md`, write 6 to 10 lines: name three things a framework such as Inspect would add to your harness, two costs of adopting it, and one situation where you would keep your own harness.

## Constraints

- Standard library only, plus `mock_agent.py`.
- No real API key, and none in any file.
- Part A only: do not run trials at the same time. Run them one after another. (Part B, added below, is where you add concurrency.)
- Do not edit `mock_agent.py`.
- Do not hard-code the expected counts of the report. They must come from the records.
- Keep `run_agent` free of printing and grading.

## How to check it works

Run `python harness_ex.py` with the large budget, then check each line.

1. `results.jsonl` has exactly tasks times `TRIALS` lines (for example 5 x 4 = 20), and every line parses as JSON.
2. `always` passed every trial. `never` passed none, and every one of its records has subtype `success`. `hits-limit` passed none, and every record is `error_max_turns`. `flaky-net` has some `no_result` records, and in those the cost is `null` and the error text is `connection reset`.
3. The `never` task triggers your zero-pass warning. Ask yourself why the warning is right to say "check the task and the grader" here, and what the real cause is in this mock.
4. The subtype counts add up to the number of records.
5. Recompute the following with a few lines of your own, straight from the file, and compare with the report: the number of passes, the known cost total, the count of `null` costs. If they differ, trust the file and find the bug.
6. With `LEAKS`: print `mock_agent.LEAKS` at the end of the run. It must be `[]`. Then deliberately break isolation (create the temporary folder once, outside the loop) and run again. `LEAKS` must now fill up. Restore the fix.
7. The small-budget run stops early with a message, and the report's trial count is smaller than before. Show with a one-line calculation why an unknown cost under your assumption could not let the run overspend by much.
8. Change the order of the tasks. The results per task may differ in counts (the mock's random numbers are shared), but the shape must not: `always` still passes all, `never` none.
9. Read your `NOTE.md` aloud. Each of the three additions must be something your harness lacks today.

Then do Part B, and grade yourself with `rubric.md`. Open `solution.md` only after you have tried the exercise and the debug task.

---

## Part B — concurrency, infra errors, resume, state grading, run comparison (added 2026-11, deepening)

**Cost:** none. Same mock, no key, standard library only. This part practises lesson sections 3.8 to 3.11 and section 5, Parts 6 to 9. Write it as new files so Part A stays intact: `harness_b.py` (you may import your own Part A code) and `compare_ex.py`.

### Goal

Extend your harness so that it runs trials at the same time, tells infrastructure failures from agent failures, can be stopped and resumed, grades an outcome and not just a message, and can compare two runs.

### Requirements for `harness_b.py`

1. **Concurrency.** Run trials with `asyncio.gather` and an `asyncio.Semaphore(N)`, where `N` is a command-line argument. Only the agent call may sit inside the semaphore. Every attempt still gets its own fresh temporary folder.
2. **Labels.** Give every record a `label`: `pass`, `fail`, `limit` or `infra_error`. In this mock, a run with no result at all is an infra error. A run that finished or hit a turn limit is not.
3. **Retry infra errors only.** Retry a trial that ended as an infra error, at most `MAX_RETRIES = 2` times, with a short jittered backoff. Never retry `fail` or `limit`. Store the number of retries as `attempts` in the record.
4. **Resume.** Write one JSON line per finished trial to `results_b.jsonl`, as in Part A. Add two command-line options: `--stop-after K` (stop the run after K planned trials, to simulate an interruption) and `--resume` (do not overwrite the file; skip every `(task_id, trial)` pair already finished; rerun the pairs whose last record is an infra error). When reading the file, the last line for a pair wins.
5. **Budget with concurrency.** Check the total budget when a trial gets its slot, not when the jobs are created. Charge an unknown cost at the per-trial cap, as in Part A.
6. **Report.** Reuse your Part A report, and add: the count of each label, accuracy over non-infra trials printed next to the infra-error count, how many trials needed a retry, and for each task a `pass_k` estimate for `k = 2` as `C(correct, 2) / C(total, 2)` (skip tasks with fewer than 2 non-infra trials).

### Requirements for the outcome-grading part (in `harness_b.py` or a separate file)

7. **A lying agent.** Write your own second mock in your file (do not edit `mock_agent.py`): `lying_agent(task, workdir)` returns `(final, error)` like your `run_agent`. On even trial numbers it writes `summary.txt` containing `DONE` into the folder. On odd trial numbers it writes nothing. In every case it returns a successful result whose text is `DONE`.
8. **Two graders.** A message grader (the result text equals `DONE`) and a state grader (`summary.txt` exists and holds `DONE`). Write `run_graders` so that it runs the state grader first and stops at the first failure, and stores each grader's answer by name. Grade inside the temporary folder's `with` block.
9. Run 4 trials of the lying agent. Print the accuracy under message-only grading and under state-first grading.

### Requirements for `compare_ex.py`

10. A function `compare(path_a, path_b)` that reads two results files (ignore `infra_error` records), aligns tasks by id, prints one `moved:` line for each task whose pass rate differs, then the number of tasks compared, the mean per-task difference (B minus A), and its standard error (sample standard deviation of the differences divided by the square root of the number of tasks). If the absolute mean is below two standard errors, print an `Inconclusive` line.
11. A helper that writes a fake results file from a table of passes per task (4 trials each), so that you can test `compare` without running any agent.

### Constraints

- Standard library only, plus `mock_agent.py`. No key in any file. Do not edit `mock_agent.py`.
- Do not hard-code expected counts in the report.
- Keep `run_agent` the only function that touches `fake_query`.
- Do not stop the run on a plain `fail` or a `limit`.

### How to check Part B works

1. **Concurrency.** Run with `N = 1` and then `N = 4`. Both write 20 records, and `mock_agent.LEAKS` is `[]` both times. The `N = 4` run is clearly faster. Because the mock draws random numbers in a shared order, the counts for `coin` and `flaky-net` may differ between the two runs, but the shape must not: `always` passes every trial, and `never` and `hits-limit` pass none.
2. **Labels.** `never` records have label `fail`. `hits-limit` records have label `limit`. Only `flaky-net` can have `infra_error`. The label counts add up to the number of distinct trials.
3. **Retries.** Every `never` and `hits-limit` record has `attempts` equal to 0. Some `flaky-net` records have `attempts` above 0. Print `mock_agent.LEAKS` again: if it is no longer `[]`, think about which folder a retry used.
4. **Resume.** Run `python harness_b.py 4 --stop-after 18` (the planned order is task by task, so the last two of the 18 are the first two `flaky-net` trials), look at the file, then run `python harness_b.py 4 --resume`. The second run executes only the trials that were missing, plus any infra-error trial from the first run. The final report covers 20 distinct trials. Count the lines of the file and the distinct pairs: they differ exactly by the number of infra-error trials that were rerun.
5. **Budget.** Set the budget small and run with `N = 1`, then `N = 4`. Explain in one sentence why the `N = 4` run may overshoot by more trials.
6. **Spend-cap rule.** In a comment, say what your harness should do if a trial's error text said a spend cap was reached, and why it must not be retried. (You do not need a mock for this.)
7. **Outcome grading.** Message-only accuracy is 4/4. State-first accuracy is 2/4. Move the grading call after the `with` block and watch the state grader fail every time. Put it back.
8. **Compare.** Write two fake runs from these tables (passes out of 4 trials per task) and run `compare`:

   | Task | t1 | t2 | t3 | t4 | t5 | t6 |
   |---|---|---|---|---|---|---|
   | Run A | 4 | 3 | 2 | 2 | 1 | 0 |
   | Run B | 4 | 3 | 3 | 1 | 2 | 1 |

   Work out by hand first what you expect: which tasks moved, the mean difference, the standard error, and whether it is inconclusive. Then compare with your output.
9. **`pass_k`.** A task with 4 trials and 3 correct gives `pass_k` for `k = 2` of 0.50. With `k = 4` the formula gives 0. Check your helper against both.

### Closing note (add to `NOTE.md`)

Add 4 to 6 lines under the heading `Part B`. For each of these four Part B features (concurrency, retry of infra errors, resume, `pass_k`), name what Inspect offers in its place: a flag, a function or a feature named in the lesson. Then name one thing no framework would have given you in this part. Finally, say which one feature of Part B you would keep writing yourself even if you adopted a framework, and why.

Then grade Part B with the Part B items in `rubric.md`.
