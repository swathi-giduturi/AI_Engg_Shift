# 9.3 Debug task — a harness that looks fine and reports good news

**Time:** about 30 to 45 minutes. **Cost:** none. The agent is a fake defined inside the file, so no model is called and no key is needed.

## The situation

A teammate wrote this harness and says: "All tests pass, accuracy is 100%, and the cost is low." The code runs and the report looks tidy. But the teammate's numbers do not match what a hand count of the fake agent's behaviour would give. The harness has **four faults** (the fourth was added 2026-11, deepening). Each one is a mistake the lesson warns about.

Save the file as `debug_harness.py` and run `python debug_harness.py` (Python 3.10 or later, no installs).

```python
import asyncio
import math
import statistics
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path


@dataclass
class FakeResult:
    subtype: str
    duration_ms: int
    num_turns: int
    total_cost_usd: float | None = None
    result: str | None = None


CALLS = {}


async def fake_query(task, workdir):
    leftover = Path(workdir, "leftover.txt")
    contaminated = leftover.exists()
    leftover.write_text("x")
    kind = task["kind"]
    await asyncio.sleep(0.01)
    if kind == "crash":
        raise ConnectionError("connection reset")
    if kind == "limit":
        yield FakeResult("error_max_turns", 900, 5, 0.04, None)
        raise RuntimeError("Reached maximum number of turns")
    if kind == "nocost":
        yield FakeResult("success", 800, 2, None, task["expected"])
        return
    if kind == "writer":
        CALLS["writer"] = CALLS.get("writer", 0) + 1
        if CALLS["writer"] % 2 == 1:
            Path(workdir, "out.txt").write_text("DONE")
        yield FakeResult("success", 600, 2, 0.02, "DONE")
        return
    answer = task["expected"]
    if kind == "hard" and not contaminated:
        answer = "wrong"
    yield FakeResult("success", 500, 2, 0.02, answer)


TASKS = [
    {"id": "easy", "kind": "easy", "prompt": "p", "files": {"a.txt": "1"}, "expected": "42"},
    {"id": "hard", "kind": "hard", "prompt": "p", "files": {"a.txt": "1"}, "expected": "42"},
    {"id": "limit", "kind": "limit", "prompt": "p", "files": {"a.txt": "1"}, "expected": "42"},
    {"id": "crash", "kind": "crash", "prompt": "p", "files": {"a.txt": "1"}, "expected": "42"},
    {"id": "nocost", "kind": "nocost", "prompt": "p", "files": {"a.txt": "1"}, "expected": "42"},
    {"id": "writer", "kind": "writer", "prompt": "Create out.txt containing DONE.",
     "files": {}, "expected": "DONE"},
]
TRIALS = 3
TOTAL_BUDGET_USD = 2.00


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


async def run_trial(task, trial, workdir):
    for name, text in task["files"].items():
        Path(workdir, name).write_text(text)
    start = time.perf_counter()
    final, error = await run_agent(task, workdir)
    latency_s = time.perf_counter() - start
    if final is None or final.subtype != "success":
        return None
    return {
        "task_id": task["id"], "trial": trial,
        "passed": grade(final.result, task["expected"]),
        "subtype": final.subtype,
        "error": error,
        "latency_s": latency_s,
        "cost_usd": final.total_cost_usd,
    }


async def main():
    records, spent = [], 0.0
    with tempfile.TemporaryDirectory() as workdir:
        for task, trial in [(t, i) for t in TASKS for i in range(TRIALS)]:
            if spent >= TOTAL_BUDGET_USD:
                print("Total budget reached. Stopping early.")
                break
            record = await run_trial(task, trial, workdir)
            if record is None:
                continue
            records.append(record)
            spent += record["cost_usd"] or 0.0
            print(record["task_id"], record["trial"], record["passed"])
    report(records)


def report(records):
    n = len(records)
    passes = sum(r["passed"] for r in records)
    print(f"Accuracy: {passes}/{n} trials passed ({passes / n:.0%})")
    by_task = {}
    for r in records:
        by_task.setdefault(r["task_id"], []).append(r["passed"])
    for task_id, results in by_task.items():
        print(f"  {task_id}: {sum(results)}/{len(results)} passed")
    steady = sum(all(results) for results in by_task.values())
    print(f"Reliability: {steady}/{len(by_task)} tasks passed every trial")
    lat = sorted(r["latency_s"] for r in records)
    p95 = lat[max(0, math.ceil(0.95 * len(lat)) - 1)]
    print(f"Latency: median {statistics.median(lat):.3f}s, p95 {p95:.3f}s")
    costs = [r["cost_usd"] or 0.0 for r in records]
    print(f"Cost: ${sum(costs):.2f} total over {len(costs)} trials "
          f"({n - len(costs)} unknown)")


asyncio.run(main())
```

## What the fake agent does (so you can reason by hand)

| Task | Fake agent behaviour |
|---|---|
| `easy` | Finishes with the right answer. Cost 0.02. |
| `hard` | Finishes. Gives the right answer only if the working folder already holds a file left by an earlier run. Otherwise answers wrongly. Cost 0.02. |
| `limit` | Yields an `error_max_turns` result (cost 0.04), then raises. |
| `crash` | Raises a connection error and yields no result. |
| `nocost` | Finishes with the right answer, but the cost is unknown (`None`). |
| `writer` | Told to create `out.txt` containing `DONE`. On every call it finishes and says `DONE`, cost 0.02. It really writes `out.txt` only on its 1st, 3rd, 5th... call (counting calls to this task), and writes nothing on the 2nd, 4th... call. |

Each task runs 3 times, so a correct harness has 18 trials.

## Symptoms

Run the file and observe these. Nothing here says where the fault is.

1. **The report counts too few trials, and accuracy looks perfect.** The report prints 12 trials and 100% accuracy. Six tasks times three trials is 18. The `limit` and `crash` tasks do not appear anywhere in the report, even though you know they cannot succeed.
2. **The task `hard` passes every trial, which it should not.** Move the `hard` entry to the top of `TASKS` and run again. Its first trial now fails and its later trials pass. A task's result depends on what ran before it.
3. **The cost line does not match a hand check.** The cost line says `0 unknown`, but when you inspect the trials by hand, some of them report no cost.
4. **The `writer` task looks perfect, but is it?** The report shows `writer` passing every trial. The task was to create `out.txt`. Look at the `writer` row of the table above. Once you have fixed whatever you found for symptoms 1 to 3, check by hand which `writer` trials really left the file in their working folder, and compare that with what the report says. (Do this check last. It depends on the other fixes.)

## Your job

1. Find the four faults and fix them with the smallest changes you can.
2. For each one, write one sentence naming the lesson's mistake it matches.
3. After your fixes, check your result by hand. Work out from the table above what a correct run should print: how many trials, how many passes, which tasks pass every trial, how many costs are unknown, and the cost total of the known ones. Then run the file and compare.
4. Fix the faults one at a time and re-run after each, so you can see which symptom each fix removes.

Do not rewrite the file. Do not open `solution.md` until you have tried.
