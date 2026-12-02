Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 9.3 Guided lab — build the evaluation harness, one part at a time

**What you build:** the lesson's `harness.py`, grown from a single agent run into a harness that runs two tasks three times each and prints accuracy, reliability, latency and cost. Then you break it on purpose, fix the weak budget guard, and compare it with Inspect on paper.

**Time:** about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 1, 4, 5, 7, 8 and 9 call the model through the Agent SDK, and every call is billed. The whole lab is about 25 to 30 very short agent runs: each reads a 3-line file and answers in one word. Every run is capped at `max_turns=5` and `max_budget_usd=0.50`, and the whole run at `TOTAL_BUDGET_USD = 2.00`. The content team did not confirm any price, so we cannot give a figure. Expect a small total, but check the pricing page and your account's usage page before you start. Steps 2, 6 and 10 are free (no model call). The exercise and the debug task are fully offline and free. Steps 11 to 21 (added 2026-11, deepening) use a scripted fake agent, need no key and cost nothing, except the optional paid Inspect run at the end of step 21, which is clearly marked.

---

## Step 0 — Setup

**Do this**

1. Check Python. The Agent SDK needs 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK. resources.md records version 0.2.189. It is a 0.x release and changes often.

   ```bash
   pip install claude-agent-sdk
   ```

4. Set `ANTHROPIC_API_KEY` in your shell, as in topic 1.6. Do not write the key into any file. The SDK does not load `.env` files, so it must be in the process environment.

5. Check it is visible, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** Python 3.10 or higher, an install with no errors, and `key set`.

**Why:** the harness calls the agent through the SDK, and the SDK reads the key from the environment. No file in this lab needs it.

---

## Step 1 — One real run: see what a harness gets for free

**Do this.** Create `probe.py`:

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def main():
    options = ClaudeAgentOptions(model="sonnet", max_turns=3, max_budget_usd=0.50)
    async for message in query(prompt="Reply with only the word: ready", options=options):
        if isinstance(message, ResultMessage):
            print("subtype:", message.subtype)
            print("result:", message.result)
            print("duration_ms:", message.duration_ms)
            print("duration_api_ms:", message.duration_api_ms)
            print("num_turns:", message.num_turns)
            print("total_cost_usd:", message.total_cost_usd)


asyncio.run(main())
```

```bash
python probe.py
```

**You should see:** `subtype: success`, a `result` that contains the word `ready`, `num_turns` of 1 or close to it, and a small `total_cost_usd` (or `None`).

**Why:** the `ResultMessage` already carries the per-run numbers a harness records: `subtype`, `duration_ms`, `num_turns`, `total_cost_usd` and more. The harness does not need to compute cost itself. `total_cost_usd` can be `None`, which means unknown. Write down `duration_ms` now. In step 6 you compare it with your own clock. The sources for this topic (resources.md) do not say exactly what `duration_ms` includes.

---

## Step 2 — The task set and the grader (free)

**Do this.** Create `harness.py` with Part 1 of the lesson:

```python
import asyncio
import math
import statistics
import tempfile
import time
from pathlib import Path

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

TASKS = [
    {
        "id": "order-number",
        "prompt": "Read notes.txt. Reply with only the order number, nothing else.",
        "files": {"notes.txt": "Customer: R. Iyer\nOrder number: A-1042\nStatus: shipped\n"},
        "expected": "A-1042",
    },
    {
        "id": "status",
        "prompt": "Read notes.txt. Reply with only the order status, one word.",
        "files": {"notes.txt": "Customer: R. Iyer\nOrder number: A-1042\nStatus: shipped\n"},
        "expected": "shipped",
    },
]
TRIALS = 3               # trials per task
TOTAL_BUDGET_USD = 2.00  # stop the whole run at this spend


def grade(output, expected):
    return (output or "").strip().lower() == expected.lower()
```

Test the grader with no model at all. Paste the `grade` function into a Python shell (`python3`), then try these `(output, expected)` cases.
```python
cases = [
    ("A-1042", "A-1042"),
    ("  a-1042\n", "A-1042"),
    ("The order number is A-1042", "A-1042"),
    (None, "A-1042"),
    ("A-1042.", "A-1042"),
]
```

**Predict first:** which of the five return `True`?

**You should see (when you run each case):** `True`, `True`, `False`, `False`, `False`.

**Why:** the grader is an exact match after trimming spaces and ignoring case. A full sentence fails. `None` fails without crashing, because of `(output or "")`. A trailing full stop fails. Remember this last case: in step 5 it explains a failure that is the grader's fault, not the agent's.

---

## Step 3 — `run_agent`, the only door to the agent

**Do this.** Append Part 2 to `harness.py`:

```python
async def run_agent(task, workdir):
    options = ClaudeAgentOptions(
        model="sonnet",
        allowed_tools=["Read", "Glob", "Grep"],  # pre-approved (6.1)
        permission_mode="dontAsk",               # everything else is denied (6.1)
        setting_sources=[],                      # no settings files (6.1)
        cwd=workdir,                             # the trial's own folder
        max_turns=5,
        max_budget_usd=0.50,
    )
    final, error = None, None
    try:
        async for message in query(prompt=task["prompt"], options=options):
            if isinstance(message, ResultMessage):
                final = message
    except Exception as exc:
        # query() raises after yielding an error result; connection or
        # process failures yield no result message at all
        error = str(exc)
    return final, error
```

Nothing to run yet.

**Why:** all knowledge of the agent sits in this one function. It never prints and never grades. The `except` is inside it, so a failed run comes back as data. Note the three possible outcomes: a result and no error (finished), a result and an error (an error subtype), or no result and an error (connection or process failure).

The Python reference types `cwd` as `str | Path | None`, so passing the folder path as a string is valid. Step 4 still checks, as proof, that the agent really used the folder.

---

## Step 4 — One trial in a clean folder, and prove the agent used it

**Do this.** Append Part 3's `run_trial`:

```python
async def run_trial(task, trial):
    with tempfile.TemporaryDirectory() as workdir:  # clean folder per trial
        for name, text in task["files"].items():
            Path(workdir, name).write_text(text)
        start = time.perf_counter()
        final, error = await run_agent(task, workdir)
        latency_s = time.perf_counter() - start
    ok = final is not None and final.subtype == "success"
    return {
        "task_id": task["id"], "trial": trial,
        "passed": ok and grade(final.result, task["expected"]),
        "subtype": final.subtype if final else "no_result",
        "error": error,
        "latency_s": latency_s,
        "duration_ms": final.duration_ms if final else None,
        "cost_usd": final.total_cost_usd if final else None,
        "num_turns": final.num_turns if final else None,
    }
```

Add a temporary test at the bottom of the file:

```python
if __name__ == "__main__":
    print(asyncio.run(run_trial(TASKS[0], 0)))
```

Run it.

```bash
python harness.py
```

**You should see:** one dictionary. Most likely `passed: True`, `subtype: 'success'`, `num_turns` of 2 or more (one turn to read the file, one to answer), a `latency_s` of a few seconds, and a cost.

**Now prove the folder is really used.** Change the file text in `TASKS[0]` to `Order number: B-7777` (leave `expected` as `A-1042`) and run again.

**You should see:** `passed: False` with `subtype: 'success'`.

**Why:** the model cannot guess `A-1042`. So in the first run it must have read `notes.txt` from the temporary folder, which confirms that `cwd=workdir` worked. In the second run the agent answered correctly (`B-7777`) and the grader said no, because the grader and the file disagree. That is a broken task, not a broken agent. Change the text back to `A-1042` before moving on.

Note `subtype` stays `success` when the answer is wrong. `success` means the loop finished, not that the answer was right.

---

## Step 5 — The loops, the report and the first full run

**Do this.** Delete the temporary test at the bottom. Append `main` and `report` from the lesson (Parts 3 and 4). Finish with a guarded entry point:

```python
async def main():
    records, spent = [], 0.0
    for task, trial in [(t, i) for t in TASKS for i in range(TRIALS)]:
        if spent >= TOTAL_BUDGET_USD:
            print("Total budget reached. Stopping early.")
            break
        record = await run_trial(task, trial)
        records.append(record)
        spent += record["cost_usd"] or 0.0
        print(record["task_id"], record["trial"], record["passed"], record["subtype"])
    report(records)


def report(records):
    if not records:
        print("No trials ran.")
        return
    n, passes = len(records), sum(r["passed"] for r in records)
    print(f"Accuracy: {passes}/{n} trials passed ({passes / n:.0%})")
    by_task = {}
    for r in records:
        by_task.setdefault(r["task_id"], []).append(r["passed"])
    for task_id, results in by_task.items():
        print(f"  {task_id}: {sum(results)}/{len(results)} passed, "
              f"all: {all(results)}, at least one: {any(results)}")
    steady = sum(all(results) for results in by_task.values())
    print(f"Reliability: {steady}/{len(by_task)} tasks passed every trial")
    lat = sorted(r["latency_s"] for r in records)
    p95 = lat[max(0, math.ceil(0.95 * len(lat)) - 1)]
    print(f"Latency: median {statistics.median(lat):.1f}s, p95 {p95:.1f}s")
    costs = [r["cost_usd"] for r in records if r["cost_usd"] is not None]
    print(f"Cost: ${sum(costs):.4f} total over {len(costs)} trials, "
          f"{n - len(costs)} trials with unknown cost")
    for label in sorted({r["subtype"] for r in records}):
        print(f"  {label}: {sum(r['subtype'] == label for r in records)} trials")


if __name__ == "__main__":
    asyncio.run(main())
```

(The lesson ends with a bare `asyncio.run(main())`. The `if __name__` guard is the same thing, except that other files can now import `grade` and `report` without starting a run.)

```bash
python harness.py
```

**You should see:** six progress lines, then a report with `Accuracy: 6/6 trials passed (100%)` if all goes well, `Reliability: 2/2 tasks passed every trial`, a latency line, a cost line with `0 trials with unknown cost` (or some unknown if the SDK returned `None`), and `success: 6 trials`.

**If something failed, read the `subtype` lines first.** A `success` trial that failed means the answer text did not match. The common case is an answer like `A-1042.` with a full stop, or `Shipped!`. That is a grader problem. Fix the prompt or loosen the grader. A trial with `error_max_turns` or `no_result` means the agent never finished.

**Why:** accuracy is passes over all trials, with counts. Reliability is the share of tasks that passed every trial. The latency line uses median and p95, so one slow trial does not hide in an average. With 6 trials the p95 is simply the slowest trial.

---

## Step 6 — Check your numbers by hand (free)

**Do this.** Create `check_report.py`. It feeds hand-made records to `report` with no model call.

```python
from harness import report

def rec(task_id, trial, passed, subtype="success", latency=2.0, cost=0.01):
    return {"task_id": task_id, "trial": trial, "passed": passed,
            "subtype": subtype, "error": None, "latency_s": latency,
            "duration_ms": 1000, "cost_usd": cost, "num_turns": 2}

records = [
    rec("A", 0, True), rec("A", 1, True), rec("A", 2, True),
    rec("B", 0, True), rec("B", 1, False), rec("B", 2, False, subtype="error_max_turns", cost=None),
]
report(records)
```

**Predict first:** the accuracy line, the reliability line, how many unknown costs, and the subtype lines.

**You should see:**

- `Accuracy: 4/6 trials passed (67%)`
- `A: 3/3 passed, all: True, at least one: True` and `B: 1/3 passed, all: False, at least one: True`
- `Reliability: 1/2 tasks passed every trial`
- a cost line with `1 trials with unknown cost`
- `error_max_turns: 1 trials` and `success: 5 trials`

**Why:** this is exactly the "4 of 6" case from the lesson's explain-it-back section. Task B shows the difference between the two ways of counting: "at least one passed" is the pass@k event, and "all passed" is the pass^k event. Also compare your wall-clock figures from step 5 with the `duration_ms` you wrote down in step 1. They are two different clocks, so do not expect them to match. Record how far apart they are.

---

## Step 7 — Break it on purpose: a trial that hits a limit

**Do this.** In `run_agent`, change `max_turns=5` to `max_turns=1`. Run `python harness.py`.

**You should see:** the harness does not crash. Most likely every trial shows `False error_max_turns`, because reading a file and then answering needs more than one turn. (This is not guaranteed. If some trials still pass, the agent answered in one turn.) The report still prints, with `Accuracy: 0/6` and `error_max_turns: 6 trials`. Cost lines still carry real numbers.

**Why:** a single-shot `query()` yields the error result and then raises. Your `try` / `except` in `run_agent` caught the raise, and the failure became a record. A failed run is a result, not a crash. Look at the `error` field of one record: it holds the exception text.

**Now ask the lesson's question.** Is 0 out of 6 here an incapable agent? No. The agent was given a limit too small for the task. Remember the rule: a 0% pass rate across many trials usually means a broken task or setup. Change `max_turns` back to 5.

---

## Step 8 — Break it on purpose: a wrong grader

**Do this.** In `TASKS[1]`, change `"expected": "shipped"` to `"expected": "delivered"`. Run `python harness.py`.

**You should see:** task `status` fails all 3 trials with `subtype` `success`. The report says `Reliability: 1/2`. Accuracy is `3/6 (50%)`.

**Why:** the agent answered `shipped`, which is what the file says. The task's expected answer was wrong. Every trial of this task fails, and every one is `success`. That combination (all failed, none errored) points at the task or grader. This is the lesson's rule for reading results. Always read one trial's output by eye before trusting a pass rate. Change the value back to `shipped`.

---

## Step 9 — Fix the weak budget guard, and test the early stop

The lesson left one weakness in on purpose. In `main`, `spent += record["cost_usd"] or 0.0` adds nothing when the cost is `None`. A run where every cost is unknown would never stop.

**Do this.**

1. Add a constant near the top: `PER_TRIAL_CAP_USD = 0.50` (the same number as `max_budget_usd` in `run_agent`).
2. Change the line in `main` to:

   ```python
   cost = record["cost_usd"]
   spent += cost if cost is not None else PER_TRIAL_CAP_USD
   ```

3. Set `TOTAL_BUDGET_USD = 0.001` and run `python harness.py`.

**You should see:** one trial runs, then `Total budget reached. Stopping early.`, then a report over a single trial.

4. Set `TOTAL_BUDGET_USD` back to `2.00`.

**Why:** an unknown cost is not zero. For the stop check we assume the worst a trial can cost under its own cap. The report still shows those trials as unknown, so the two numbers do not get mixed up. Note the report after the early stop says `1 trials`. It does not pretend the other five ran. The budget is also approximate: the lesson reminds us that `max_budget_usd` is a client-side estimate that can pass its value.

---

## Step 10 — Your harness against Inspect, on paper (free)

**Do this.** Without looking at the lesson, fill in the right-hand column.

| In `harness.py` you wrote | In Inspect |
|---|---|
| `TASKS`, a list of dictionaries | ? |
| `run_agent` | ? |
| `grade` | ? |
| `TRIALS = 3` | ? |
| the `all(...)` and `any(...)` lines in `report` | ? |
| the sequential loop | ? |
| the `records` list, lost at exit | ? |
| `tempfile.TemporaryDirectory()` | ? |

Then check yourself against section 5 (Part 5) of the lesson.

**You should end with:** a Dataset of samples with `input` and `target`; a Solver; a Scorer; `--epochs`; `--epochs-reducer`; `--max-connections` (and `--max-samples`); eval logs in `./logs`, browsed with `inspect view`; and sandboxing (Docker and others).

**Why:** a framework gives you named, built-in versions of the pieces you wrote, plus ones you do not have: a viewer, parallelism, sandboxes. Now answer in two sentences: which one of these would you miss most if the task set had 500 tasks and four teammates?

**Optional, not required.** The lesson's Inspect example needs Python 3.11 or later and `pip install inspect-ai`. Its sample command uses a non-Anthropic provider. For Claude the model string is `anthropic/<model-name>` (see lesson Part 5 warnings and Part 10), and the command runs a whole dataset of billed calls unless you pass `--limit`. Do not run it without `--limit`. Step 21 below has the careful version. Not running it loses nothing for this topic's outcome.

---

## Steps 11 to 21 — concurrency, infra failures, state grading, resume, run comparison (added 2026-11, deepening)

These steps practise lesson sections 3.8 to 3.11 and section 5, Parts 6 to 10. They are **offline and free**. A scripted fake agent stands in for the SDK, so every expected output below is exact unless the step says "about". You need Python 3.10 or later and no packages. You do not need the key. Work in the same `work/` folder, with the venv active.

The fake agent's behaviour is a table, so you can predict every result by hand. Learning prototype, not production.

---

## Step 11 — Create the offline support module `deep_lib.py`

**Do this.** Save this as `deep_lib.py`. It has no entry point. Read it before you move on: it is the lesson's Parts 6, 7 and 9 joined to a fake agent.

```python
# deep_lib.py - offline support code for steps 11 to 21. No SDK, no key, no cost.
import asyncio
import hashlib
import json
import random
import tempfile
import time
from dataclasses import dataclass
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path

TRIALS = 3
TOTAL_BUDGET_USD = 2.00
PER_TRIAL_CAP_USD = 0.50   # worst case charged for a trial whose cost is unknown
MAX_RETRIES = 2            # harness-level retries, for infra errors only
STATE = {"inflight": 0, "peak": 0, "calls": 0}


class AbortRun(Exception):
    pass


@dataclass
class Fake:                # stands in for ResultMessage
    subtype: str
    num_turns: int
    total_cost_usd: float | None
    result: str | None


def check_summary(workdir):                       # outcome: the file, not the message
    f = Path(workdir, "summary.txt")
    return f.exists() and f.read_text().strip() == "DONE"


TASKS = [
    {"id": "a", "prompt": "p1", "files": {"n.txt": "1"}, "expected": "1"},
    {"id": "b", "prompt": "p2", "files": {"n.txt": "2"}, "expected": "2"},
    {"id": "c", "prompt": "p3", "files": {"n.txt": "3"}, "expected": "3"},
    {"id": "w", "prompt": "Create summary.txt containing DONE", "files": {},
     "expected": "DONE", "check_state": check_summary},
]

# What the fake agent does on each attempt of each (task, trial). One list per trial;
# each attempt takes the first step off the list.
SCRIPT = {
    ("a", 0): ["pass"], ("a", 1): ["infra", "pass"], ("a", 2): ["pass"],
    ("b", 0): ["pass"], ("b", 1): ["wrong"],         ("b", 2): ["limit"],
    ("c", 0): ["wrong"], ("c", 1): ["wrong"],        ("c", 2): ["wrong"],
    ("w", 0): ["pass"], ("w", 1): ["claim"],         ("w", 2): ["pass"],
}


async def fake_run_agent(task, workdir):          # same door as run_agent: (final, error)
    step = task["script"].pop(0)
    STATE["calls"] += 1
    STATE["inflight"] += 1
    STATE["peak"] = max(STATE["peak"], STATE["inflight"])
    await asyncio.sleep(0.05)
    STATE["inflight"] -= 1
    if step == "infra":
        return None, "529 overloaded_error"       # no result message at all
    if step == "spend":
        return None, "429 SPEND_CAP"              # our stand-in marker, see step 14
    if step == "limit":
        return Fake("error_max_turns", 5, 0.04, None), "Reached maximum number of turns"
    if step == "pass" and task["id"] == "w":
        Path(workdir, "summary.txt").write_text("DONE\n")   # really does the work
    result = task["expected"] if step in ("pass", "claim") else "nope"
    return Fake("success", 2, 0.02, result), None  # "claim" says DONE but writes nothing


def state_grader(task, final, workdir):
    return task["check_state"](workdir) if "check_state" in task else True


def message_grader(task, final, workdir):
    return (final.result or "").strip().lower() == task["expected"].lower()


GRADERS = [("state", state_grader), ("message", message_grader)]   # cheap/outcome first
MESSAGE_ONLY = [("message", message_grader)]


def run_graders(task, final, workdir, graders):
    results = {}
    for name, fn in graders:
        results[name] = bool(fn(task, final, workdir))
        if not results[name]:
            break                                  # skip the costlier ones
    return results


def is_infra(final):
    return final is None or final.subtype == "error_during_execution"


def label(record):
    if record["subtype"] == "success":
        return "pass" if record["passed"] else "fail"
    if record["subtype"] in ("error_max_turns", "error_max_budget_usd",
                             "error_max_structured_output_retries"):
        return "limit"                  # the agent ran and could not finish: never rerun
    # only "no_result" and (our assumption) "error_during_execution" are infra errors
    return "infra_error"


def make_record(task, trial, final, error, latency_s, graded, attempts):
    ok = final is not None and final.subtype == "success"
    return {
        "task_id": task["id"], "trial": trial,
        "passed": ok and all(graded.values()), "graders": graded,
        "subtype": final.subtype if final else "no_result",
        "error": error, "latency_s": round(latency_s, 3),
        "cost_usd": final.total_cost_usd if final else None,
        "num_turns": final.num_turns if final else None,
        "attempts": attempts,
    }


def append_record(path, record):
    record["label"] = label(record)
    with open(path, "a") as f:
        f.write(json.dumps(record) + "\n")         # one JSON line per trial


def load_latest(path):                             # last line per (task, trial) wins
    latest = {}
    if Path(path).exists():
        for line in Path(path).read_text().splitlines():
            r = json.loads(line)
            latest[(r["task_id"], r["trial"])] = r
    return latest


def finished(path):                                # pairs to skip on restart
    return {k for k, r in load_latest(path).items() if r["label"] != "infra_error"}


def fresh(path):
    Path(path).parent.mkdir(exist_ok=True)
    Path(path).unlink(missing_ok=True)


async def one_attempt(sem, spent, task, graders):
    with tempfile.TemporaryDirectory() as workdir:     # a new folder for EVERY attempt
        for name, text in task["files"].items():
            Path(workdir, name).write_text(text)
        async with sem:                                # only the agent call waits here
            if spent["usd"] >= TOTAL_BUDGET_USD:
                return None                            # budget gone: do not run
            start = time.perf_counter()
            final, error = await fake_run_agent(task, workdir)
            latency_s = time.perf_counter() - start
        if error and "SPEND_CAP" in error:
            raise AbortRun(error)
        graded = {}
        if final is not None and final.subtype == "success":
            graded = run_graders(task, final, workdir, graders)   # before the folder goes
    return final, error, graded, latency_s


async def run_trial_limited(sem, spent, task, trial, graders, path):
    task = dict(task, script=list(SCRIPT[(task["id"], trial)]))
    for attempt in range(MAX_RETRIES + 1):
        out = await one_attempt(sem, spent, task, graders)
        if out is None:
            return None
        final, error, graded, latency_s = out
        if not is_infra(final) or attempt == MAX_RETRIES:
            break
        await asyncio.sleep(0.01 * 2 ** attempt + random.uniform(0, 0.01))  # jittered backoff
    record = make_record(task, trial, final, error, latency_s, graded, attempt)
    cost = record["cost_usd"]
    spent["usd"] += cost if cost is not None else PER_TRIAL_CAP_USD
    append_record(path, record)
    return record


async def run_all(path, n, graders, limit_jobs=None):
    done = finished(path)
    sem, spent = asyncio.Semaphore(n), {"usd": 0.0}
    pairs = [(t, i) for t in TASKS for i in range(TRIALS) if (t["id"], i) not in done]
    if limit_jobs is not None:
        pairs = pairs[:limit_jobs]
    jobs = [run_trial_limited(sem, spent, t, i, graders, path) for t, i in pairs]
    return [r for r in await asyncio.gather(*jobs) if r is not None]


def summarize(path):
    recs = list(load_latest(path).values())
    labels = {}
    for r in recs:
        labels[r["label"]] = labels.get(r["label"], 0) + 1
    graded = [r for r in recs if r["label"] != "infra_error"]
    passes = sum(r["passed"] for r in graded)
    print("labels:", dict(sorted(labels.items())))
    print(f"accuracy over non-infra trials: {passes}/{len(graded)}; "
          f"infra errors: {labels.get('infra_error', 0)}")
    print("trials that needed a retry:", sum(r["attempts"] > 0 for r in recs))


def dataset_hash(tasks):
    clean = [{k: v for k, v in t.items() if k != "check_state"} for t in tasks]
    return hashlib.sha256(json.dumps(clean, sort_keys=True).encode()).hexdigest()


def write_run_meta(path, n):
    try:
        sdk = version("claude-agent-sdk")
    except PackageNotFoundError:
        sdk = "not installed"
    meta = {
        "started": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "model_alias": "sonnet", "max_turns": 5, "max_budget_usd": 0.50,
        "trials": TRIALS, "concurrency": n,
        "dataset_sha256": dataset_hash(TASKS), "claude_agent_sdk": sdk,
    }
    Path(path).parent.mkdir(exist_ok=True)
    Path(path).write_text(json.dumps(meta, indent=2))
```

Check that it loads and that you can predict the job count.

```bash
python -c "import deep_lib as l; print(len(l.TASKS) * l.TRIALS)"
```

**You should see:** `12` and nothing else (no error).

**Why:** `SCRIPT` is the fake agent's whole behaviour. Task `a` passes, but its trial 1 first fails with an infrastructure error (no result at all), then passes on the retry. Task `b` passes, answers wrongly, then hits the turn limit. Task `c` answers wrongly every time. Task `w` must create a file: trial 1 only claims it did. Note three things you will meet again. Each attempt gets its own folder (`one_attempt`), because a retry in the same folder could see files left by the failed attempt. Grading runs before the folder is deleted. And `dataset_hash` drops the `check_state` function, because a function cannot be turned into JSON (step 18).

---

## Step 12 — Run trials at the same time, with a semaphore

**Do this.** Save `step12.py` and run it.

```python
import asyncio
import time
import deep_lib as lib


async def timed(n, path):
    lib.fresh(path)
    lib.STATE.update(inflight=0, peak=0, calls=0)
    start = time.perf_counter()
    recs = await lib.run_all(path, n, lib.GRADERS)
    return len(recs), time.perf_counter() - start


for n in (1, 4):
    path = f"runs/n{n}.jsonl"
    count, secs = asyncio.run(timed(n, path))
    print(f"N={n}: {count} trials, agent calls {lib.STATE['calls']}, "
          f"peak in flight {lib.STATE['peak']}, about {secs:.1f}s")

a = {k: r["label"] for k, r in lib.load_latest("runs/n1.jsonl").items()}
b = {k: r["label"] for k, r in lib.load_latest("runs/n4.jsonl").items()}
print("same labels:", a == b)
```

```bash
python step12.py
```

**Predict first:** how many agent calls for 12 trials, given that one trial needs a retry? What is the most that can be in flight when N is 1, and when N is 4?

**You should see:**

```text
N=1: 12 trials, agent calls 13, peak in flight 1, about 0.7s
N=4: 12 trials, agent calls 13, peak in flight 4, about 0.2s
same labels: True
```

The two times are approximate (0.65 to 0.8 s and 0.15 to 0.3 s on a normal machine). Everything else is exact. Open `runs/n4.jsonl`: the order of the lines may differ from `runs/n1.jsonl`, because lines are written as trials finish.

**Why:** a semaphore is a counter. `async with sem:` blocks when it is at zero, so at most `N` agent calls run at once, and `peak in flight` proves it. The labels are the same for any `N`, because each trial has its own folder and its own script, so finish order does not change any result. This is the section 4 flow ("results stored by key; finish order does not matter"). Without a folder per trial, concurrency would create the correlated failures of lesson section 3.5. Appending to the file from many jobs is safe here because the writes happen in one thread with no `await` between opening and writing. Real SDK trials would also be limited by rate limits: start N at 3 to 5 and lower it if you see 429 errors.

---

## Step 13 — Separate infrastructure failures from agent failures

**Do this.** Save `step13.py` and run it.

```python
import asyncio
import deep_lib as lib

path = "runs/main.jsonl"
lib.fresh(path)
asyncio.run(lib.run_all(path, 4, lib.GRADERS))
print("--- with retries (MAX_RETRIES = 2)")
lib.summarize(path)

lib.MAX_RETRIES = 0
lib.fresh(path)
asyncio.run(lib.run_all(path, 4, lib.GRADERS))
print("--- retries off (MAX_RETRIES = 0)")
lib.summarize(path)
```

**Predict first:** with retries off, which trial changes label, and what does it become?

**You should see:**

```text
--- with retries (MAX_RETRIES = 2)
labels: {'fail': 5, 'limit': 1, 'pass': 6}
accuracy over non-infra trials: 6/12; infra errors: 0
trials that needed a retry: 1
--- retries off (MAX_RETRIES = 0)
labels: {'fail': 5, 'infra_error': 1, 'limit': 1, 'pass': 5}
accuracy over non-infra trials: 5/11; infra errors: 1
trials that needed a retry: 0
```

**Why:** the only change is trial 1 of task `a`. With a retry it passes. Without one, it ends with no result at all, which gets the label `infra_error` and leaves the accuracy count (5 of 11, not 5 of 12). The infra count is printed next to the accuracy, so nobody reads 5/11 without knowing a trial was set aside (lesson section 3.9). The `limit` trial (task `b`, trial 2) stays in the accuracy count: that is the design choice this lab makes, and the lesson says to state it. The plain `fail` trials (`b` trial 1, task `c`) are never retried: a retry-until-pass loop would inflate accuracy (lesson mistake 14). Setting `lib.MAX_RETRIES = 0` only lasts for this script, because each script starts a new Python process.

---

## Step 14 — A spend-cap error must abort, not retry

**Do this.** Save `step14.py` and run it.

```python
import asyncio
import deep_lib as lib


async def main():
    lib.fresh("runs/abort.jsonl")
    lib.STATE.update(inflight=0, peak=0, calls=0)
    lib.SCRIPT[("a", 0)] = ["spend", "pass"]      # the 2nd step is a retry that must never happen
    sem, spent = asyncio.Semaphore(1), {"usd": 0.0}
    try:
        await lib.run_trial_limited(sem, spent, lib.TASKS[0], 0, lib.GRADERS, "runs/abort.jsonl")
    except lib.AbortRun as exc:
        print("run aborted:", exc)
    print("agent calls made:", lib.STATE["calls"])


asyncio.run(main())
```

**You should see:**

```text
run aborted: 429 SPEND_CAP
agent calls made: 1
```

**Why:** the lesson (section 3.9) says a tier spend-cap 429 "has no `retry-after` header and keeps failing until access resumes", so retrying wastes time and hides a stop condition. The marker `SPEND_CAP` is **our own stand-in** for this fake agent. On the Messages API, the real spend-cap 429 adds `"details": { "error_code": "enforced_spend_limit_reached" }` inside the `error` object (confirmed on the API errors page: the code is in `error.details.error_code`), so a real harness, with `err` set to `body['error']`, checks `err.get('details', {}).get('error_code') == 'enforced_spend_limit_reached'`. How the Agent SDK hands the body to your harness is not confirmed, so check what your code actually receives. This is Messages API only: other APIs, such as Claude Managed Agents, do not add the code, and the page says not to match on the message text there. In a real run, aborting also means cancelling every other job that is still waiting. This step shows the raise, not the cancelling.

---

## Step 15 — The total budget with concurrent trials

**Do this.** Save `step15.py` and run it.

```python
import asyncio
import deep_lib as lib

lib.TOTAL_BUDGET_USD = 0.05
for n in (1, 4):
    path = f"runs/budget{n}.jsonl"
    lib.fresh(path)
    recs = asyncio.run(lib.run_all(path, n, lib.GRADERS))
    print(f"N={n}: ran {len(recs)} of {len(lib.TASKS) * lib.TRIALS} trials")
```

**You should see:** `N=1: ran 3 of 12 trials`. For N=4 you should see a number of at least 4 (most likely 4).

**Why:** each fake trial costs 0.02, so the budget of 0.05 is passed after three trials, and with `N=1` the check (made when a job gets its slot) stops the rest. With `N=4`, four jobs are already inside the semaphore when the first cost is known, and they are not stopped. So the budget can be passed by up to `N` trials, as the lesson says for Part 6. The check is as approximate as `max_budget_usd`. Also note a subtle point: the retried trial `a`/1 has to queue again for a slot, and finds the budget gone, so it is dropped without a record. A real harness should record such a trial as unfinished. This is a known limit of the prototype.

---

## Step 16 — Grade the outcome, not the message

**Do this.** Save `step16.py` and run it.

```python
import asyncio
import deep_lib as lib

for name, graders in (("state then message", lib.GRADERS), ("message only", lib.MESSAGE_ONLY)):
    path = "runs/graders.jsonl"
    lib.fresh(path)
    asyncio.run(lib.run_all(path, 4, graders))
    r = lib.load_latest(path)[("w", 1)]
    print(f"{name}: task w trial 1 passed={r['passed']} graders={r['graders']}")
    lib.summarize(path)
```

**Predict first:** trial 1 of task `w` says "DONE" but writes no file. Which setup passes it?

**You should see:**

```text
state then message: task w trial 1 passed=False graders={'state': False}
labels: {'fail': 5, 'limit': 1, 'pass': 6}
accuracy over non-infra trials: 6/12; infra errors: 0
trials that needed a retry: 1
message only: task w trial 1 passed=True graders={'message': True}
labels: {'fail': 4, 'limit': 1, 'pass': 7}
accuracy over non-infra trials: 7/12; infra errors: 0
trials that needed a retry: 1
```

**Why:** the message grader reads what the agent says, and the agent says "DONE". The state grader looks at the folder, and `summary.txt` is not there. Message-only grading gave 7/12, which is one trial too good. That is lesson mistake 17. The `graders` dict keeps each grader's answer under its name, and `run_graders` stops at the first failure, so the message grader never ran in the first setup (only `state` is in the dict). Because the per-grader results are stored, you could change "all must pass" to a weighted rule later without running any agent again. Grading happens inside `one_attempt`, before the temporary folder is deleted: move it after the `with` block and the state check would fail every time.

---

## Step 17 — Resume an interrupted run

**Do this.** Save `step17.py` and run it.

```python
import asyncio
from pathlib import Path
import deep_lib as lib

path = "runs/resume.jsonl"
lib.fresh(path)

lib.SCRIPT[("b", 1)] = ["infra", "infra", "infra"]   # this trial fails with infra errors every time
first = asyncio.run(lib.run_all(path, 2, lib.GRADERS, limit_jobs=5))   # "interrupted" after 5 trials
print("first run:", len(first), "trials; finished pairs:", len(lib.finished(path)))

lib.SCRIPT[("b", 1)] = ["wrong"]                      # the outage is over
second = asyncio.run(lib.run_all(path, 2, lib.GRADERS))
print("second run executed", len(second), "trials")
print("lines in file:", len(Path(path).read_text().splitlines()),
      "| distinct pairs:", len(lib.load_latest(path)))
lib.summarize(path)
```

**Predict first:** after the first run, how many pairs count as finished? How many trials will the second run execute?

**You should see:**

```text
first run: 5 trials; finished pairs: 4
second run executed 8 trials
lines in file: 13 | distinct pairs: 12
labels: {'fail': 5, 'limit': 1, 'pass': 6}
accuracy over non-infra trials: 6/12; infra errors: 0
trials that needed a retry: 1
```

**Why:** the first run wrote 5 lines. One of them (`b`/1) is an `infra_error`, so only 4 pairs are finished. The second run skips those 4 and executes the other 8: the 7 trials that never ran, plus the infra-error one, as a new attempt. The file now has 13 lines for 12 pairs, because the new line for `b`/1 replaces the old one when `load_latest` reads the file (last line wins). The final summary equals the uninterrupted run of step 13. This is the idea behind Inspect's `inspect eval-retry`, which resumes an interrupted task, writes a new log instead of overwriting the old, and can reuse completed samples. One weakness to remember: the second run starts its spend count at zero, so the total budget is per process, not per experiment.

---

## Step 18 — Record what a run was, so two runs can be compared

**Do this.** Save `step18.py` and run it.

```python
import json
from pathlib import Path
import deep_lib as lib

try:
    json.dumps(lib.TASKS)
except TypeError as exc:
    print("naive dump fails:", exc)

h1 = lib.dataset_hash(lib.TASKS)
lib.TASKS[0]["prompt"] = "a different prompt"
h2 = lib.dataset_hash(lib.TASKS)
print("hash length:", len(h1), "| changes when a task changes:", h1 != h2)

lib.write_run_meta("runs/run.json", 4)
print(sorted(json.loads(Path("runs/run.json").read_text())))
```

**You should see:**

```text
naive dump fails: Object of type function is not JSON serializable
hash length: 64 | changes when a task changes: True
['claude_agent_sdk', 'concurrency', 'dataset_sha256', 'max_budget_usd', 'max_turns', 'model_alias', 'started', 'trials']
```

**Why:** the first line is a real trap. A task that carries a `check_state` function cannot go into `json.dumps`, so the lesson's `write_run_meta` would crash as soon as you add a state-graded task. `dataset_hash` leaves the function out. (The function's source is part of what defines the task. A fuller harness would hash the grader's source or version too.) The hash changes when any task changes, so you can tell later that two runs used different task sets. `claude_agent_sdk` says `not installed` if you did not install it in this venv. Model outputs are not deterministic, so "reproducible" means that the same inputs are recorded and the runs are comparable, not that the results are identical. Also worth recording, but not done here: the harness git commit, a hash of the system prompt and the resolved model ID.

---

## Step 19 — Compare two runs, task by task

**Do this.** Save `step19.py` and run it. It builds three fake runs from pass counts (4 trials per task) and applies the lesson's Part 8 `compare`.

```python
import math
import json
import statistics
from pathlib import Path
import deep_lib as lib


def write_fake_run(path, passes, trials=4):
    lib.fresh(path)
    for task_id, k in passes.items():
        for i in range(trials):
            lib.append_record(path, {"task_id": task_id, "trial": i,
                                     "passed": i < k, "subtype": "success"})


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


write_fake_run("runs/A.jsonl", {"t1": 4, "t2": 2, "t3": 1, "t4": 3, "t5": 0})
write_fake_run("runs/B.jsonl", {"t1": 4, "t2": 3, "t3": 2, "t4": 3, "t5": 1})
write_fake_run("runs/C.jsonl", {"t1": 4, "t2": 3, "t3": 1, "t4": 2, "t5": 1})
print("A vs B"); compare("runs/A.jsonl", "runs/B.jsonl")
print("A vs C"); compare("runs/A.jsonl", "runs/C.jsonl")
```

**Predict first:** B is better than A on three tasks and never worse. C is better on two tasks and worse on one. Which comparison do you trust more?

**You should see:**

```text
A vs B
moved: t2  A=50%  B=75%
moved: t3  A=25%  B=50%
moved: t5  A=0%  B=25%
tasks compared: 5, mean difference (B - A): +0.15, standard error: 0.06
A vs C
moved: t2  A=50%  B=75%
moved: t4  A=75%  B=50%
moved: t5  A=0%  B=25%
tasks compared: 5, mean difference (B - A): +0.05, standard error: 0.09
Inconclusive: the difference is within about two standard errors.
```

(In the second block, "B" means the second file you passed, which is `C.jsonl`.)

**Why:** the comparison is **paired**: each task is compared with itself, and the tasks are the unit. The mean of the per-task differences is the headline; the standard error is the standard deviation of the differences divided by the square root of the number of tasks (the standard textbook method, our own code, not read from a source here). A vs B has a mean of +0.15 and a standard error of 0.06, so the difference is more than two standard errors, and the script does not call it inconclusive. A vs C has a small mean and a large standard error, so it is inconclusive. Two cautions. First, the two-standard-error rule is a rough rule of thumb of ours, not a source's threshold. Second, with only 5 tasks the normal-style band is itself unreliable, so "not flagged" is not "proven". Read the error-bars paper (arXiv:2411.00640) before you rely on any interval. Always read the transcripts of the tasks that moved.

---

## Step 20 — Inspect's `pass_k` by hand

**Do this.** Save `step20.py` and run it.

```python
from math import comb


def pass_k_est(n, c, k):
    """C(c, k) / C(n, k): n epochs, c correct, k draws without replacement."""
    if not 1 <= k <= n:
        raise ValueError("k must be between 1 and n")
    return comb(c, k) / comb(n, k)


for n, c, k in [(3, 2, 1), (3, 2, 2), (3, 2, 3), (3, 3, 3), (5, 4, 2), (5, 4, 3), (5, 5, 5)]:
    print(f"epochs={n} correct={c} k={k}: {pass_k_est(n, c, k):.3f}")
```

**Predict first:** work out the first three rows on paper with the formula.

**You should see:**

```text
epochs=3 correct=2 k=1: 0.667
epochs=3 correct=2 k=2: 0.333
epochs=3 correct=2 k=3: 0.000
epochs=3 correct=3 k=3: 1.000
epochs=5 correct=4 k=2: 0.600
epochs=5 correct=4 k=3: 0.400
epochs=5 correct=5 k=5: 1.000
```

**Why:** the Inspect reference page describes `pass_k` as the draw-without-replacement estimator `C(correct, k) / C(total, k)`, so this is the lesson's section 3.11 worked example, in code. With 2 correct out of 3, asking that all 3 succeed gives 0, and asking that a random pair succeeds gives 1/3. When `k` equals the number of epochs, the number is simply "did every epoch pass?", which is your `all(...)` line in `report`. For smaller `k`, you get a smoothed probability instead of a yes or no. The page's exact `pass_at` formula and the `pass_k` signature were not seen, so this step does not implement `pass_at`. Do not use this function for `k` above the number of epochs: `C(n, k)` is zero and the guard raises first.

---

## Step 21 — Frameworks, on paper, and one careful Inspect run

**Part A: on paper, free.** Read lesson section 7 ("Sandboxing in Inspect" and "Other frameworks"). Then answer in two or three lines each, without looking back:

1. Your harness's temporary folder against `Task(..., sandbox="docker")`: name two things the sandbox gives that the folder does not. (The lesson says each sample gets its own sandbox instance, and that you add `network_mode: none` yourself in a custom Compose file unless the task needs a network.)
2. You must compare two prompts across three providers in CI, and your team already writes pytest. Which of Inspect, promptfoo and DeepEval would you look at first for each need, and why? State that this is your reading of their pages and not a ranking.
3. Name one thing that no framework gives you. (Expected: a correct grader, a good task set, or an answer to "is this change real?". You still read the transcripts.)

**You should end with:** (1) a separate environment per sample, with network and resource limits you set, instead of only clean files; (2) promptfoo for a YAML-configured prompt and provider comparison in CI, DeepEval for pytest-style tests, Inspect for agent evaluation with sandboxes and epochs, each as a first place to look, not a verdict; (3) the grader, the tasks and the judgement.

**Part B: optional, paid, needs Python 3.11 or later.** Do this only if you want to see the same measures in a framework. It calls a model for every sample, and the lesson did not confirm any price. Set a small `--limit`. The scorer in `simpleqa.py` is a model grader, so the number of billed calls is more than the number of samples. In a Python 3.11 or later environment:

```bash
pip install inspect-ai anthropic
export ANTHROPIC_API_KEY=...        # type it in your shell; never in a file
inspect eval --help                  # check the exact flags first
inspect eval simpleqa.py --model anthropic/claude-sonnet-5-5 --limit 5 --epochs 3 --epochs-reducer pass_k_3
inspect view
```

Each flag is documented singly in the Inspect pages. **The combined command was not run and its exact combined syntax is not confirmed**, and `claude-sonnet-5-5` is the example name from the docs, so check that it is current. `simpleqa.py` is the file from lesson Part 5. Then write down what `inspect view` shows that your harness does not, and what your harness reports that Inspect's summary does not (hint: you chose how to label limits and infra errors). The sources for this topic (resources.md) did not name a latency field in the logs.

**Why:** the point is the comparison, not the number. A framework gives named, built-in versions of epochs, reducers, parallelism, retries and logs. You still choose the task, the grader and the reading of the result.

---

## What you should keep

Keep `harness.py` and `deep_lib.py`. Topic 9.4 (trajectory analysis), 11.1 (cost and latency per task) and Project 2's proof milestone reuse it.
