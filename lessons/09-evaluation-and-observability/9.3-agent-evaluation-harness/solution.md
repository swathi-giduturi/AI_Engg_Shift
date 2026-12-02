Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 9.3 Worked reference answers

Both answers are learning prototypes. Yours may differ in style and still be correct. Judge it with `rubric.md`, not by matching this text.

---

## Part A — The exercise: `harness_ex.py`

### Reference code

```python
import asyncio
import json
import math
import statistics
import sys
import tempfile
import time
from pathlib import Path

import mock_agent
from mock_agent import fake_query, FakeResult

TASKS = [
    {"id": "always", "prompt": "Convert 2.5 km to metres. Reply with only the number.",
     "files": {"input.txt": "2.5 km"}, "expected": "2500", "p_correct": 1.0},
    {"id": "coin", "prompt": "Convert 1.2 kg to grams. Reply with only the number.",
     "files": {"input.txt": "1.2 kg"}, "expected": "1200", "p_correct": 0.5},
    {"id": "never", "prompt": "Convert 3 hours to minutes. Reply with only the number.",
     "files": {"input.txt": "3 h"}, "expected": "180", "p_correct": 0.0},
    {"id": "hits-limit", "prompt": "Convert 4 L to ml. Reply with only the number.",
     "files": {"input.txt": "4 L"}, "expected": "4000", "p_limit": 1.0},
    {"id": "flaky-net", "prompt": "Convert 5 m to cm. Reply with only the number.",
     "files": {"input.txt": "5 m"}, "expected": "500", "p_crash": 0.5},
]
TRIALS = 4
TOTAL_BUDGET_USD = 10.00
PER_TRIAL_CAP_USD = 0.50   # worst case for a trial whose cost is unknown
RESULTS = Path("results.jsonl")


def grade(output, expected):
    return (output or "").strip().lower() == expected.lower()


async def run_agent(task, workdir):
    final, error = None, None
    try:
        async for message in fake_query(task, workdir):
            if isinstance(message, FakeResult):
                final = message
    except Exception as exc:
        error = str(exc)
    return final, error


async def run_trial(task, trial):
    with tempfile.TemporaryDirectory() as workdir:
        for name, text in task["files"].items():
            Path(workdir, name).write_text(text)
        start = time.perf_counter()
        final, error = await run_agent(task, workdir)
        latency_s = time.perf_counter() - start
    finished = final is not None and final.subtype == "success"
    return {
        "task_id": task["id"], "trial": trial,
        "passed": finished and grade(final.result, task["expected"]),
        "subtype": final.subtype if final else "no_result",
        "error": error,
        "latency_s": latency_s,
        "duration_ms": final.duration_ms if final else None,
        "cost_usd": final.total_cost_usd if final else None,
        "num_turns": final.num_turns if final else None,
    }


async def main(budget):
    spent = 0.0
    with RESULTS.open("w") as out:           # overwritten at the start of each run
        for task, trial in [(t, i) for t in TASKS for i in range(TRIALS)]:
            if spent >= budget:
                print("Total budget reached. Stopping early.")
                break
            record = await run_trial(task, trial)
            out.write(json.dumps(record) + "\n")
            out.flush()                       # on disk as soon as the trial ends
            cost = record["cost_usd"]
            spent += cost if cost is not None else PER_TRIAL_CAP_USD
    print("leaks:", mock_agent.LEAKS)
    report(load_records(RESULTS))


def load_records(path):
    with Path(path).open() as f:
        return [json.loads(line) for line in f if line.strip()]


def report(records):
    if not records:
        print("No trials ran.")
        return
    n, passes = len(records), sum(r["passed"] for r in records)
    print(f"Accuracy: {passes}/{n} trials passed ({passes / n:.0%})")
    by_task = {}
    for r in records:
        by_task.setdefault(r["task_id"], []).append(r)
    for task_id, rs in by_task.items():
        results = [r["passed"] for r in rs]
        known = [r["cost_usd"] for r in rs if r["cost_usd"] is not None]
        print(f"  {task_id}: {sum(results)}/{len(results)} passed, "
              f"all: {all(results)}, any: {any(results)}, "
              f"known cost ${sum(known):.4f}")
        if sum(results) == 0:
            print(f"  WARNING {task_id}: 0 passes. Check the task and the grader first.")
    steady = sum(all(r["passed"] for r in rs) for rs in by_task.values())
    print(f"Reliability: {steady}/{len(by_task)} tasks passed every trial")
    lat = sorted(r["latency_s"] for r in records)
    p95 = lat[max(0, math.ceil(0.95 * len(lat)) - 1)]
    print(f"Latency: median {statistics.median(lat):.3f}s, p95 {p95:.3f}s")
    costs = [r["cost_usd"] for r in records if r["cost_usd"] is not None]
    print(f"Cost: ${sum(costs):.4f} total over {len(costs)} trials, "
          f"{n - len(costs)} trials with unknown cost")
    for label in sorted({r["subtype"] for r in records}):
        print(f"  {label}: {sum(r['subtype'] == label for r in records)} trials")


if __name__ == "__main__":
    budget = float(sys.argv[1]) if len(sys.argv) > 1 else TOTAL_BUDGET_USD
    asyncio.run(main(budget))
```

Run it twice: `python harness_ex.py`, then `python harness_ex.py 0.6`.

### What you should see

- First run: 20 lines in `results.jsonl`, `leaks: []`. `always` 4/4. `never` 0/4 with every record `success`, and the warning line. `hits-limit` 0/4 with `error_max_turns`. `flaky-net` with about half `no_result` records and the rest passing (or unknown cost). Subtype counts add up to 20. Exact numbers for `coin` and `flaky-net` vary with the mock's seed and the task order.
- Second run (budget 0.6): stops after a few trials. A trial with a known cost adds about 0.02. A trial with unknown cost adds 0.50. The `hits-limit` trials add 0.04 each. So the run overshoots the budget by at most one trial's assumed cost. The report counts only the trials that ran.

### Reasoning for each decision

**One door, `run_agent`.** It is the only function that touches `fake_query` and `FakeResult`. Swap it for the real `query()` and the rest of the file does not change. It catches everything, because a single-shot `query()` yields an error result and then raises, and a connection failure yields no result at all. All three cases (result only, result plus error, error only) come out as `(final, error)`.

**Fresh folder per trial.** `tempfile.TemporaryDirectory()` inside `run_trial` means every trial starts empty. The mock writes `leftover.txt` into the folder at the end of every call, so any sharing shows up in `LEAKS`. In check 6 of the exercise, the shared-folder version fills `LEAKS`; the fixed version leaves it empty. This is the lesson's isolation rule. Remember a temporary folder is not a sandbox: it stops leftover files, not network or file-system access.

**Grade only after checking `subtype`.** `finished` guards the grader. `passed` is `finished and grade(...)`, which is `False` for any failed run, never `None`. This matters for the JSON file and for `sum(...)`.

**Every trial gets a record, with a label.** `no_result` is our own label for "no `ResultMessage` arrived". Dropping failed trials would inflate accuracy and shrink the count (the lesson's common mistake 4). Keeping them lets the subtype breakdown say why a score is low.

**Records are written immediately and flushed.** A crash half-way through a long run still leaves the finished trials on disk. The file mode `"w"` overwrites the old run, so the report never mixes two runs.

**The report is built from the file.** `report(load_records(RESULTS))` proves the file holds all you need. It also means a later topic (9.4, 11.1) can read old results without re-running the agent. If the report and your own recount disagree, the file is the truth.

**Unknown cost, twice.** In the report, `None` is left out of the sum and counted as unknown, because unknown is not free. In the budget guard, an unknown cost is charged at `PER_TRIAL_CAP_USD`, the most one trial can cost under its own per-trial limit. The guard errs on the side of stopping. The report still shows the trial as unknown, so the two numbers stay honest. (With the real SDK the per-trial limit is `max_budget_usd`, and it is an estimate that can be passed, so leave headroom.)

**Per-task reliability and the zero-pass warning.** `all(results)` is the event pass^k describes. `any(results)` is the event pass@k describes. The harness reports what it saw, not a probability. The warning fires for `never`. The real cause here is that the mock was told to answer wrongly: the agent is "working" and finishing (`success` everywhere), but the answers never match. In a real run, a zero with every trial `success` would send you to the task and the grader first, as the lesson says.

**Latency from your own clock.** `time.perf_counter()` brackets `run_agent`, so it includes everything a person would wait for. Median and p95 are shown because a mean hides a slow tail. With 20 trials, `ceil(0.95 * 20) - 1 = 18`, so p95 is the 19th value of 20 sorted.

**Sequential loop.** One flat list of `(task, trial)` pairs means one `break` stops the whole run. Concurrency is left out on purpose (topic 1.4 is not a prerequisite).

### `NOTE.md`, a model answer

> A framework such as Inspect would add: (1) logs and a viewer, so I would not need my own `results.jsonl` and report code; (2) parallelism controls (`--max-connections`), so trials would not run one at a time; (3) sandboxes (Docker and others), so isolation would be stronger than a temporary folder. It would also bring built-in scorers and reducers such as `--epochs-reducer`. Costs: new concepts to learn (Task, Dataset, Solver, Scorer), one more dependency, and a possible mismatch with my agent: an Inspect custom agent takes and returns an `AgentState` that holds only `messages` and `output`, so my `run_agent` needs an adapter. I would keep my own harness while I am still learning what the four measures mean, or while the task set is small and this report answers my question. Also, Inspect needs Python 3.11 or later and my SDK work needs only 3.10.

---

## Part B — The debug task

### Fault 1: failed trials are dropped (symptom 1)

**Where:** in `run_trial`,

```python
if final is None or final.subtype != "success":
    return None
```

and in `main`, `if record is None: continue`.

**Why it is a fault:** a trial that hit a limit or crashed is a failed trial, not a missing one. Dropping them removes `limit` and `crash` from the report, so 18 trials become 12 and accuracy reads 100%. This is the lesson's common mistake 4 (leaving failed runs out of the totals).

**Fix:** remove both `return None` lines and the `continue`. Build the record always, and label the missing result:

```python
ok = final is not None and final.subtype == "success"
return {
    "task_id": task["id"], "trial": trial,
    "passed": ok and grade(final.result, task["expected"]),
    "subtype": final.subtype if final else "no_result",
    "error": error,
    "latency_s": latency_s,
    "cost_usd": final.total_cost_usd if final else None,
}
```

Drop the `if record is None` check in `main`. This also covers the lesson's mistake 3, because the grader now runs only when `ok` is true.

### Fault 2: one working folder for all trials (symptom 2)

**Where:** in `main`, `with tempfile.TemporaryDirectory() as workdir:` wraps the whole loop, so every trial shares one folder.

**Why it is a fault:** the fake agent leaves `leftover.txt` behind. `hard` only answers correctly when it finds that file, so it passes whenever something ran before it. That is shared state inflating a score (lesson mistake 6). The symptom "result changes when the order changes" is the signature of it.

**Fix:** create the folder inside each trial. Move the `with` into `run_trial`:

```python
async def run_trial(task, trial):
    with tempfile.TemporaryDirectory() as workdir:
        for name, text in task["files"].items():
            Path(workdir, name).write_text(text)
        start = time.perf_counter()
        final, error = await run_agent(task, workdir)
        latency_s = time.perf_counter() - start
    ...
```

and call `run_trial(task, trial)` from `main` without the `workdir` argument.

### Fault 3: unknown cost counted as zero (symptom 3)

**Where:** in `report`, `costs = [r["cost_usd"] or 0.0 for r in records]`. The same `or 0.0` is in the budget check in `main`.

**Why it is a fault:** `total_cost_usd` can be `None`, and `None` means unknown, not free. The `or 0.0` hides it, so the line prints `0 unknown` and a low total. This is the lesson's mistake 5. The `nocost` trials are counted as if they had a known price of zero. Ask what the line would say if every cost were unknown: "$0.00 total, 0 unknown", which looks free. That is the sign of the fault.

**Fix in the report:**

```python
costs = [r["cost_usd"] for r in records if r["cost_usd"] is not None]
print(f"Cost: ${sum(costs):.2f} total over {len(costs)} trials "
      f"({n - len(costs)} unknown)")
```

**Related weakness in the guard (optional fix):** `spent += record["cost_usd"] or 0.0` never charges unknown costs, so a run of unknown costs never hits the budget. Charge a worst-case amount (the per-trial cap) instead. If you use 0.50 as that amount, raise `TOTAL_BUDGET_USD` to 5.00 for this file. With six unknown trials charged at 0.50 each, the 2.00 budget would stop the run early and your 18-trial check would show fewer trials. In the order easy, hard, limit, crash, nocost, writer: the first three tasks add 0.24 of known cost, the three `crash` trials add 1.50 (total 1.74, still under 2.00), the first `nocost` trial runs and takes it to 2.24, and the run stops there after 13 trials, so `writer` never runs.

### Fault 4: grading the message, not the outcome (symptom 4) (added 2026-11, deepening)

**Where:** in `run_trial`, `"passed": grade(final.result, task["expected"])`. The grader reads only the agent's message.

**Why it is a fault:** the `writer` task was told to create `out.txt`. The fake agent says `DONE` on every call, but writes the file only on its 1st, 3rd, 5th... call. The message grader sees `DONE` three times and passes all three trials. The outcome (the file) tells a different story. This is lesson mistake 17: trusting the final message instead of the outcome. Section 3.8: "the outcome is the final state in the environment", not what the agent claims.

**An interaction to notice.** Fault 2 hides fault 4. With one shared folder, `out.txt` written by trial 0 is still there in trial 1, so even a correct state check would pass trial 1, which did not write anything. You only see the real result after fault 2 is fixed. That is why symptom 4 says to check last.

**Fix:** give the task a state check, and run it **inside** the `with tempfile.TemporaryDirectory()` block (after fault 2 is fixed, this is the block in `run_trial`), before the folder is deleted.

```python
def check_state(task, workdir):
    name = task.get("state_file")
    if name is None:
        return True                      # no outcome to check for this task
    f = Path(workdir, name)
    return f.exists() and f.read_text().strip() == task["expected"]
```

Add `"state_file": "out.txt"` to the `writer` task, and in `run_trial`, inside the `with` block:

```python
ok = final is not None and final.subtype == "success"
passed = ok and grade(final.result, task["expected"]) and check_state(task, workdir)
```

(Cheap state check first, then the message grader, is the order the lesson recommends. Here the message check is cheap too, so the order only affects which grader's answer you would store.)

### What a correct run prints

Work this out by hand from the fake agent's table. Eighteen trials in total.

| Task | Result |
|---|---|
| `easy` | 3/3 pass, cost 0.02 each |
| `hard` | 0/3 pass (no leftover file, so it answers wrongly), cost 0.02 each |
| `limit` | 0/3 pass, `error_max_turns`, cost 0.04 each |
| `crash` | 0/3 pass, `no_result`, cost unknown |
| `nocost` | 3/3 pass, cost unknown |
| `writer` | 2/3 pass. Calls 1 and 3 write the file (trials 0 and 2 pass); call 2 does not (trial 1 fails with `success` and a wrong outcome). Cost 0.02 each |

- Accuracy: `8/18 trials passed (44%)`.
- Reliability: `2/6 tasks passed every trial` (`easy` and `nocost`).
- Cost: known costs are 0.06 (`easy`) + 0.06 (`hard`) + 0.12 (`limit`) + 0.06 (`writer`) = `$0.30` over 12 trials, with 6 unknown (3 `nocost`, 3 `crash`).
- With the subtype breakdown added to the report, you would also see `success: 12`, `error_max_turns: 3` and `no_result: 3`. The debug report does not print that breakdown. Adding it is a good extra.
- What the broken file printed, for comparison: 12 trials, 100%, and a cost line of `$0.18 total over 12 trials (0 unknown)`.

### How to find faults like these

- Count first. Trials in the report against tasks times trials. A gap means dropped records (fault 1).
- Change the order of the tasks. A result that moves with the order means shared state (fault 2).
- Compare the cost line with a hand sum, and look for any `or 0` on a cost (fault 3).
- For any task that changes something, look at the thing it changed, not at what the agent said (fault 4). Fix the shared folder first, or the leftovers hide the problem.

---

## Part C — Exercise Part B: `harness_b.py` (added 2026-11, deepening)

Run it next to `mock_agent.py` and your Part A `harness_ex.py` (the reference above). Learning prototype.

### Reference code

```python
import asyncio
import json
import random
import sys
import tempfile
import time
from math import comb
from pathlib import Path

import mock_agent
from harness_ex import TASKS, TRIALS, PER_TRIAL_CAP_USD, grade, run_agent, report

RESULTS = Path("results_b.jsonl")
TOTAL_BUDGET_USD = 10.00
MAX_RETRIES = 2


def is_infra(final):
    # in this mock, "no result at all" is the infra case
    return final is None or final.subtype == "error_during_execution"


def label(r):
    if r["subtype"] == "success":
        return "pass" if r["passed"] else "fail"
    if r["subtype"] in ("error_max_turns", "error_max_budget_usd",
                        "error_max_structured_output_retries"):
        return "limit"                      # the agent ran and could not finish: never rerun
    # only "no_result" and (our assumption) "error_during_execution" are infra errors
    return "infra_error"


def load_latest(path):                      # the last line per pair wins
    latest = {}
    if Path(path).exists():
        for line in Path(path).read_text().splitlines():
            r = json.loads(line)
            latest[(r["task_id"], r["trial"])] = r
    return latest


def finished(path):
    return {k for k, r in load_latest(path).items() if r["label"] != "infra_error"}


async def run_attempt(sem, spent, task):
    with tempfile.TemporaryDirectory() as workdir:      # fresh folder for EVERY attempt
        for name, text in task["files"].items():
            Path(workdir, name).write_text(text)
        async with sem:                                  # only the agent call waits
            if spent["usd"] >= TOTAL_BUDGET_USD:         # checked when the slot is won
                return None
            start = time.perf_counter()
            final, error = await run_agent(task, workdir)
            latency_s = time.perf_counter() - start
    return final, error, latency_s


async def run_trial(sem, spent, task, trial):
    for attempt in range(MAX_RETRIES + 1):
        out = await run_attempt(sem, spent, task)
        if out is None:
            return None
        final, error, latency_s = out
        if not is_infra(final) or attempt == MAX_RETRIES:
            break
        await asyncio.sleep(0.01 * 2 ** attempt + random.uniform(0, 0.01))
    ok = final is not None and final.subtype == "success"
    record = {
        "task_id": task["id"], "trial": trial,
        "passed": ok and grade(final.result, task["expected"]),
        "subtype": final.subtype if final else "no_result",
        "error": error, "latency_s": latency_s,
        "duration_ms": final.duration_ms if final else None,
        "cost_usd": final.total_cost_usd if final else None,
        "num_turns": final.num_turns if final else None,
        "attempts": attempt,
    }
    record["label"] = label(record)
    return record


async def job(sem, spent, task, trial):
    record = await run_trial(sem, spent, task, trial)
    if record is None:
        return None
    cost = record["cost_usd"]
    spent["usd"] += cost if cost is not None else PER_TRIAL_CAP_USD
    with RESULTS.open("a") as f:                         # on disk as soon as it ends
        f.write(json.dumps(record) + "\n")
    return record


def extra_report(records):
    labels = {}
    for r in records:
        labels[r["label"]] = labels.get(r["label"], 0) + 1
    print("labels:", dict(sorted(labels.items())))
    graded = [r for r in records if r["label"] != "infra_error"]
    passes = sum(r["passed"] for r in graded)
    print(f"Accuracy over non-infra trials: {passes}/{len(graded)}; "
          f"infra errors: {labels.get('infra_error', 0)}")
    print("trials that needed a retry:", sum(r["attempts"] > 0 for r in records))
    by_task = {}
    for r in graded:
        by_task.setdefault(r["task_id"], []).append(r["passed"])
    for task_id, res in by_task.items():
        n, c = len(res), sum(res)
        if n >= 2:
            print(f"  {task_id}: pass_k_2 estimate {comb(c, 2) / comb(n, 2):.2f}")


async def main(n, resume, stop_after):
    if not resume:
        RESULTS.write_text("")
    done = finished(RESULTS)
    pairs = [(t, i) for t in TASKS for i in range(TRIALS) if (t["id"], i) not in done]
    if stop_after is not None:
        pairs = pairs[:stop_after]
    sem, spent = asyncio.Semaphore(n), {"usd": 0.0}
    recs = await asyncio.gather(*[job(sem, spent, t, i) for t, i in pairs])
    ran = [r for r in recs if r is not None]
    print(f"ran {len(ran)} of {len(pairs)} planned trials; leaks: {mock_agent.LEAKS}")
    latest = list(load_latest(RESULTS).values())
    report(latest)
    extra_report(latest)


if __name__ == "__main__":
    args = sys.argv[1:]
    n = int(args[0]) if args else 1
    resume = "--resume" in args
    stop_after = int(args[args.index("--stop-after") + 1]) if "--stop-after" in args else None
    asyncio.run(main(n, resume, stop_after))
```

Run: `python harness_b.py 1`, `python harness_b.py 4`, then `python harness_b.py 4 --stop-after 18` followed by `python harness_b.py 4 --resume`.

### What you should see

- `N = 1` and `N = 4`: `ran 20 of 20 planned trials; leaks: []`. `always` passes 4/4. `never` has label `fail` four times, with the zero-pass warning. `hits-limit` has label `limit` four times. Only `flaky-net` has `infra_error` (about one in eight trials still fails after two retries, because 0.5 cubed is 0.125, so expect 0 to 2 of its 4 trials) and `attempts` above 0 for some records. Exact numbers vary with the mock's seed and with the order in which concurrent trials draw random numbers. The `N = 4` run is about four times faster in its wall-clock time.
- Interrupted run: with the task order of Part A, the 20 planned pairs are `always` (0 to 3), `coin` (4 to 7), `never` (8 to 11), `hits-limit` (12 to 15) and `flaky-net` (16 to 19). `--stop-after 18` prints `ran 18 of 18 planned trials`, and the last two include the first two `flaky-net` trials, the only ones that can end as an infra error. The resume run executes the 2 missing trials plus any infra-error trial among the first 18 (usually none, as each `flaky-net` trial has about a one in eight chance). The final report covers 20 distinct pairs. Lines in the file equal 20 plus the number of infra-error trials that were rerun. (If you used `--stop-after 8` instead, no infra error is possible in the first 8 and the file ends with exactly 20 lines.)

### Reasoning for each decision

**Retries start a new attempt in a new folder.** The mock writes `leftover.txt` into the folder on every call, even one that then crashes. If a retry reused the folder of the failed attempt, `LEAKS` would fill up, and a real agent that wrote half a file before the failure would show the same contamination. So `run_attempt` creates the folder; the retry loop sits outside it. This is the lesson's "a rerun is a new attempt".

**Label before retry.** `is_infra(final)` looks only at whether a result exists. A result with `error_max_turns` is a finished run that hit a limit, so it is not retried. A result that answered wrongly is a `fail`, and a retry would only be a way to try until it passes (lesson mistake 14). With the mock, `never` and `hits-limit` have `attempts` of 0 for every record.

**The semaphore wraps the agent call only, and the budget check sits inside it.** If you check the budget when the jobs are created, all 20 pass the check at once, because nothing has been spent yet. Checking at the moment a job wins its slot is the only way the budget can ever stop anything. Even so, with `N` trials in flight the spend can pass the budget by up to `N` trials, as with the real `max_budget_usd`, which is only an estimate.

**Resume reads the file; the last line per pair wins.** `finished` returns every pair whose latest record is not an infra error. Rerunning an infra-error pair appends a new line, and `load_latest` lets it replace the old one, so the report never counts the old failure. The budget restarts at zero on resume, so a total budget is per process. A harness that needs a cap per experiment would add the spend already in the file.

**Appending from concurrent jobs is safe here.** Each write happens in one thread with no `await` between opening the file and writing the line, so lines cannot interleave.

**`pass_k` is a probability built from counts.** `comb(c, 2) / comb(n, 2)` is the draw-without-replacement estimator the Inspect reference describes for `pass_k`. It is not the same as "did every trial pass". For a task with 4 trials and 3 correct, k = 2 gives 3/6 = 0.50, and k = 4 gives `comb(3, 4) / comb(4, 4)` = 0. (`math.comb` returns 0 when k is larger than c.)

**Spend cap.** If an error said a tier spend cap had been reached, the harness should abort the whole run and cancel the waiting jobs. That error has no `retry-after` and keeps failing until access resumes, so every retry would only waste time and hide the stop condition. On the Messages API, the API errors page says the spend-cap 429 adds `"details": { "error_code": "enforced_spend_limit_reached" }` inside the `error` object (`error.details.error_code`, confirmed on that page), so a real harness, with `err` set to `body['error']`, checks `err.get('details', {}).get('error_code') == 'enforced_spend_limit_reached'`. Our `SPEND_CAP` marker stands in for that real code. This code is Messages API only: other APIs, such as Claude Managed Agents, do not add it, and the page says not to match on the message text there.

**Why `label` maps `error_max_structured_output_retries` to `limit`.** That subtype means the agent ran but could not produce valid structured output. It is the agent failing, not infrastructure, so a rerun would be retry-until-pass (mistake 14) and would inflate accuracy. Only `no_result` and, as a stated assumption, `error_during_execution` are `infra_error`.

### The lying agent and state grading

```python
import asyncio
import tempfile
from pathlib import Path

from mock_agent import FakeResult


async def lying_agent(task, workdir):
    if task["trial"] % 2 == 0:
        Path(workdir, "summary.txt").write_text("DONE\n")
    return FakeResult("success", 10, 1, 0.01, "DONE"), None


def message_grader(task, final, workdir):
    return (final.result or "").strip() == "DONE"


def state_grader(task, final, workdir):
    f = Path(workdir, "summary.txt")
    return f.exists() and f.read_text().strip() == "DONE"


def run_graders(task, final, workdir, graders):
    results = {}
    for name, fn in graders:
        results[name] = bool(fn(task, final, workdir))
        if not results[name]:
            break
    return results


async def lying_demo(graders, trials=4):
    passed = 0
    for i in range(trials):
        with tempfile.TemporaryDirectory() as workdir:
            task = {"trial": i}
            final, _ = await lying_agent(task, workdir)
            results = run_graders(task, final, workdir, graders)   # inside the with block
        passed += all(results.values())
    return passed


print("message only:", asyncio.run(lying_demo([("message", message_grader)])), "/ 4")
print("state first: ", asyncio.run(lying_demo([("state", state_grader),
                                                ("message", message_grader)])), "/ 4")
```

Expected: `message only: 4 / 4` and `state first:  2 / 4`. Even trials write the file and pass both graders; odd trials say `DONE` but leave no file. Moving `run_graders` after the `with` block makes the state grader see an already deleted folder, so even the honest trials fail: that is why grading happens inside the block. Run the cheap state check before a model judge: a failing state check means the judge never needs to be called, which saves cost.

---

## Part D — Exercise Part B: `compare_ex.py` (added 2026-11, deepening)

```python
import json
import math
import statistics
from pathlib import Path


def write_fake_run(path, passes, trials=4):
    with open(path, "w") as f:
        for task_id, k in passes.items():
            for i in range(trials):
                r = {"task_id": task_id, "trial": i, "passed": i < k,
                     "label": "pass" if i < k else "fail"}
                f.write(json.dumps(r) + "\n")


def rates(path):
    by_task = {}
    for line in Path(path).read_text().splitlines():
        r = json.loads(line)
        if r["label"] != "infra_error":
            by_task.setdefault(r["task_id"], []).append(r["passed"])
    return {t: sum(v) / len(v) for t, v in by_task.items()}


def compare(path_a, path_b):
    a, b = rates(path_a), rates(path_b)
    ids = sorted(set(a) & set(b))
    diffs = [b[i] - a[i] for i in ids]
    for i in ids:
        if a[i] != b[i]:
            print(f"moved: {i}  A={a[i]:.0%}  B={b[i]:.0%}")
    n = len(diffs)
    if n == 0:
        print("No tasks in common; check dataset_sha256 in run.json")
        return
    mean = sum(diffs) / n
    se = statistics.stdev(diffs) / math.sqrt(n) if n > 1 else float("nan")
    print(f"tasks compared: {n}, mean difference (B - A): {mean:+.2f}, "
          f"standard error: {se:.2f}")
    if n > 1 and abs(mean) < 2 * se:
        print("Inconclusive: the difference is within about two standard errors.")


write_fake_run("A.jsonl", {"t1": 4, "t2": 3, "t3": 2, "t4": 2, "t5": 1, "t6": 0})
write_fake_run("B.jsonl", {"t1": 4, "t2": 3, "t3": 3, "t4": 1, "t5": 2, "t6": 1})
compare("A.jsonl", "B.jsonl")
```

Expected output:

```text
moved: t3  A=50%  B=75%
moved: t4  A=50%  B=25%
moved: t5  A=25%  B=50%
moved: t6  A=0%  B=25%
tasks compared: 6, mean difference (B - A): +0.08, standard error: 0.08
Inconclusive: the difference is within about two standard errors.
```

By hand: per-task differences are 0, 0, +0.25, -0.25, +0.25, +0.25. The mean is 0.5 / 6 = 0.0833. The deviations from the mean are -0.083, -0.083, +0.167, -0.333, +0.167, +0.167, and their squares sum to 0.2083. Divide by 5 for the sample variance, 0.0417; the square root is 0.204; divided by the square root of 6 (2.449) the standard error is 0.083.

**Reasoning.** The tasks are the unit, and each is compared with itself: this is a paired comparison, so a hard task that is hard in both runs does not add noise. B looks better on three tasks and worse on one, and the mean difference is no larger than its standard error, so the honest statement is "inconclusive", not "B is 8 points better". The two-standard-error rule is a rough rule of thumb of ours, and with six tasks any such band is itself unreliable, so say "no evidence of a difference at this size", never "no difference". Read the error-bars paper (arXiv:2411.00640) before you rely on an interval. Always read the transcripts of the tasks that moved: `t4` got worse, and the number alone cannot tell you why.

### `NOTE.md` Part B, a model answer

> Part B. Concurrency: Inspect has `--max-samples`, `--max-connections` and adaptive connections that shrink after 429 responses; my semaphore is a fixed number I chose. Retry of infra errors: `--retry-on-error` and `fail_on_error`, with `--max-retries` and `--timeout` to stop indefinite retry. Resume: `inspect eval-retry` and `eval_set()`, which write a new log and reuse completed samples. `pass_k`: the `pass_k_{k}` reducer with `--epochs`. No framework gives me a correct grader, a good task set, or a verdict on whether a change is real; I still read the transcripts of the tasks that moved. I would keep writing my own labels (which outcome counts as `limit`, which as `infra_error`) because those are decisions about my product and a framework would apply its own default.
