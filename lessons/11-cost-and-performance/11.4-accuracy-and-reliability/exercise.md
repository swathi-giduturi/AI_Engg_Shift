# 11.4 Solo exercise — build the experiment comparer

**Time:** 60 to 90 minutes.

**Code quality:** learning prototype.

**Cost:** none. This exercise makes no API calls. It uses synthetic run files that a check script builds for you.

## Goal

Write `compare.py` from a blank file. It takes two run files (a "before" run and an "after" run, in the JSON-lines format of the lab's `runs/*.jsonl`) and decides whether a change should be kept, reverted or reviewed. It puts accuracy, reliability, cost and latency in one table. This is the "compare and decide" half of the method in the lesson, as a tool.

## Input format

Each line of a run file is one trial, as one JSON object. These fields are the ones you need:

| Field | Meaning |
|---|---|
| `task_id` | for example `"T01"` |
| `trial` | 0, 1, 2 |
| `status` | `"done"`, `"api_error"`, `"tool_errors"`, `"turn_limit"` or another string |
| `passed` | true or false |
| `tool_errors` | number of error results in the trial |
| `invalid_input_errors` | number of those that were invalid-input errors |
| `input_tokens`, `output_tokens` | totals for the trial |
| `seconds` | wall-clock time for the trial |

Other fields may be present. Ignore them.

## Command line

```bash
python compare.py before.jsonl after.jsonl [--hypothesis "text"] [--change "text"]
```

## Requirements

1. **Comparable only.** Both files must contain the same task IDs, and each task must have the same number of trials in both. If not, print a line that starts with `NOT COMPARABLE` and the reason, and exit with code 3. Print no table.
2. **Prices at the top of the file** as two named constants: input $2.00 and output $10.00 per million tokens (the lesson's Sonnet 5.5 figures; re-check them on the pricing page). Compute cost from the token fields. Do not hard-code a cost per trial.
3. **Print these lines, exactly in this form** (the numbers are examples), one pair of values per line, `before -> after`:

   ```text
   trials passed: 18 -> 27
   pass rate (all trials): 60.0% -> 90.0%
   pass rate (finished trials): 64.3% -> 90.0%
   tasks passing all trials: 5 -> 8
   api errors: 2 -> 0
   tool errors: 20 -> 6
   invalid-input errors: 14 -> 2
   mean cost per trial: $0.01600 -> $0.01648 (+3.0%)
   mean seconds per trial: 4.00 -> 4.00
   ```

   "Finished trials" are the trials whose status is not `api_error`. Pass rate for finished trials counts only those. If no trial finished, print `n/a` for that value.

   The `api errors` line is also your fallback count: trials the kit recorded as "could not complete". It must stay on its own line and must never be folded into the pass rate.
4. **Per-task changes.** After those lines, print one line for every task whose number of passed trials changed, in the form `T06: 2/3 -> 3/3`. Add the word `REGRESSION` at the end of the line if the number went down.
5. **Verdict.** Print `verdict: KEEP`, `verdict: REVERT` or `verdict: REVIEW`, chosen by these rules, checked in this order. Put the thresholds in named constants (`MIN_GAIN = 3`, `COST_LIMIT_PCT = 20.0`):
   1. Mean cost per trial rose by more than `COST_LIMIT_PCT` percent: `REVERT`.
   2. Passed trials rose by 0 or fewer: `REVERT`.
   3. Passed trials rose by fewer than `MIN_GAIN` (too small to trust), or any task regressed: `REVIEW`.
   4. Otherwise: `KEEP`.

   Print one line after the verdict that says why, in words.
6. **Exit code:** `KEEP` is 0, `REVERT` is 1, `REVIEW` is 2.
7. **Log row.** After the verdict, print a block in this form. Use `(not given)` if the option was not passed:

   ```text
   hypothesis : <the --hypothesis text>
   change     : <the --change text>
   pass rate  : <before>% -> <after>%   all-trials tasks: <before> -> <after>
   cost/trial : $<before> -> $<after> (<percent>)
   decision   : <KEEP, REVERT or REVIEW>
   ```

## Constraints

- Python 3.10 or later, standard library only. No API calls, no network.
- Start from a blank file. Do not copy the lab's `cmd_report`; the point is to write the comparison yourself.
- Bad input must not crash with a traceback: a missing file or an empty file prints one clear line and exits with code 3.
- Keep loading, summarising and deciding in separate functions, so that you can test the decision without files.

## How to check it works

1. Save this as `check_compare.py` in the same folder as `compare.py`. It builds synthetic run files in a temporary folder, runs your script as a separate process and checks the verdict, the exit code and some of the lines. It is free to run.

```python
import json
import os
import re
import subprocess
import sys
import tempfile

TASKS = [f"T{i:02d}" for i in range(1, 11)]
BASE = {"T01": 3, "T02": 3, "T03": 3, "T04": 3, "T05": 3, "T06": 2, "T07": 2,
        "T08": 0, "T09": 0, "T10": 0}  # 19 trials passed of 30


def make_run(path, passes, api_errors=(), in_tok=6000, out_tok=400, drop=()):
    with open(path, "w") as f:
        for t in TASKS:
            if t in drop:
                continue
            for k in range(3):
                err = (t, k) in api_errors
                rec = {"task_id": t, "trial": k,
                       "status": "api_error" if err else "done",
                       "passed": (not err) and k < passes.get(t, 0),
                       "tool_errors": 0, "invalid_input_errors": 0,
                       "input_tokens": in_tok, "output_tokens": out_tok, "seconds": 4.0}
                f.write(json.dumps(rec) + "\n")


def run(before, after, *extra):
    p = subprocess.run([sys.executable, "compare.py", before, after, *extra],
                       capture_output=True, text=True)
    return p.returncode, p.stdout


failures = 0


def check(name, ok, detail=""):
    global failures
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  " + detail))
    if not ok:
        failures += 1


with tempfile.TemporaryDirectory() as d:
    def p(name):
        return os.path.join(d, name + ".jsonl")

    make_run(p("base"), BASE)

    # A: gain of 5, no regression, cost +3%
    make_run(p("a"), {**BASE, "T06": 3, "T07": 3, "T08": 3}, in_tok=6240)
    code, out = run(p("base"), p("a"), "--hypothesis", "H-text", "--change", "C-text")
    check("A exit code 0 (KEEP)", code == 0, f"got {code}")
    check("A verdict KEEP", "verdict: KEEP" in out, out)
    check("A trials passed 19 -> 24", "trials passed: 19 -> 24" in out, out)
    m = re.search(r"mean cost per trial: .*\(([+-][\d.]+)%\)", out)
    check("A cost change near +3.0%", bool(m) and abs(float(m.group(1)) - 3.0) < 0.2, out)
    check("A hypothesis line", "hypothesis : H-text" in out, out)
    check("A change line", "change     : C-text" in out, out)
    check("A per-task line", "T08: 0/3 -> 3/3" in out, out)

    # B: same gain, cost far too high
    make_run(p("b"), {**BASE, "T06": 3, "T07": 3, "T08": 3}, in_tok=12000)
    code, out = run(p("base"), p("b"))
    check("B REVERT because of cost, exit 1", code == 1 and "verdict: REVERT" in out, f"{code} {out}")

    # C: bigger gain but T01 got worse
    make_run(p("c"), {**BASE, "T01": 1, "T08": 3, "T09": 3})
    code, out = run(p("base"), p("c"))
    check("C REVIEW because of a regression, exit 2", code == 2 and "verdict: REVIEW" in out, f"{code} {out}")
    check("C regression marked", re.search(r"T01: 3/3 -> 1/3\s+REGRESSION", out) is not None, out)

    # D: gain of 1 is inside the noise
    make_run(p("d"), {**BASE, "T06": 3})
    code, out = run(p("base"), p("d"))
    check("D REVIEW because the gain is small, exit 2", code == 2, f"{code} {out}")

    # E: no change at all
    code, out = run(p("base"), p("base"))
    check("E REVERT because there is no gain, exit 1", code == 1, f"{code} {out}")

    # F: different task sets
    make_run(p("f"), BASE, drop=("T10",))
    code, out = run(p("base"), p("f"))
    check("F NOT COMPARABLE, exit 3", code == 3 and "NOT COMPARABLE" in out and "verdict" not in out, f"{code} {out}")

    # G: reliability only. Before: 3 trials lost to API errors. After: none.
    all3 = {t: 3 for t in TASKS}
    make_run(p("g_before"), all3, api_errors={("T01", 0), ("T01", 1), ("T01", 2)})
    make_run(p("g_after"), all3)
    code, out = run(p("g_before"), p("g_after"))
    m = re.search(r"api errors: (\d+) -> (\d+)", out)
    check("G api errors 3 -> 0", bool(m) and m.groups() == ("3", "0"), out)
    check("G finished-trial rate is 100.0% before", "pass rate (finished trials): 100.0% ->" in out, out)
    check("G KEEP, exit 0", code == 0, f"{code} {out}")

    # H: missing file
    code, out = run(p("nope"), p("base"))
    check("H missing file exits 3 without a traceback", code == 3 and "Traceback" not in out, f"{code} {out}")

print("ALL CHECKS PASSED" if failures == 0 else f"{failures} CHECK(S) FAILED")
sys.exit(1 if failures else 0)
```

   Run `python compare.py` through it with `python check_compare.py`. Every line should start with `PASS`.

   Note: a traceback goes to stderr, so check H only looks at stdout. Also confirm by hand that a missing file prints one clear line and no traceback on your screen.

2. Then use your own lab results. Run:

   ```bash
   python compare.py work/runs/baseline.jsonl work/runs/fix1.jsonl --hypothesis "order_id format missing from description" --change "rewrote get_order_status description"
   ```

   Check that the numbers match the two `report` outputs from the lab. If the lab's `cost_usd` and your computed cost differ, find out why: they should agree if your prices match the lab's constants.

3. Compare `baseline.jsonl` with `fix1_repeat.jsonl` and with `badmodel.jsonl`. The second one must be reported as NOT COMPARABLE.

## Part B — build a guarded fallback ladder (added 2026-11, deepening)

**Time:** 45 to 60 minutes. **Cost:** none. No API calls: the "models" are plain Python functions that you pass in.

### Goal

Write `ladder.py` from a blank file. It holds a fallback ladder with one circuit breaker per rung and a count for every outcome. It is the "when the main path fails" half of the lesson (sections 3.6b and 3.7b) as a small library. Do not copy the lab's `demo_ladder`: that one is hard-wired to two names, has no class and does not report a fallback rate.

### Interface

```python
from ladder import Ladder, Transient, SpendCap

lad = Ladder([("primary", fn_a), ("backup", fn_b)], threshold=3, open_s=30.0, now=clock_fn)
out = lad.ask("some request")   # {"served_by": "backup", "response": {...}} or {"served_by": None, "response": None}
lad.counts                       # a collections.Counter
print(lad.report())              # five lines, below
```

Each model is a function that takes the request and returns a response dict, or raises `Transient`. `Transient` and `SpendCap` are exception classes your module defines. `now` is a function that returns the current time in seconds (it defaults to `time.monotonic`); the checks pass a fake clock.

### Requirements

1. **Order.** Try the rungs in the order given. Return at the first rung that serves.
2. **One breaker per rung**, with these rules. It counts consecutive failures. At `threshold` failures it opens and records the time. While open, the rung is skipped without being called. When `open_s` seconds have passed it lets one trial call through (half-open). A successful call closes it and resets the count. A failed trial re-opens it and restarts the timer.
3. **Failures.** If a model raises `Transient`, record a breaker failure and go to the next rung. If it raises `SpendCap`, let it propagate at once: no more rungs, no more calls. Any other exception must also propagate (a bug is not hidden by a fallback).
4. **Refusals are not exceptions.** If a model returns a dict whose `stop_reason` is `"refusal"`, discard it and go to the next rung. A refusal is a call that worked, so it must not count as a breaker failure.
5. **Counts.** `counts` holds these keys, only when the event happens: `served_<name>`, `skipped_<name>`, `failed_<name>`, `refusal_<name>` and `gave_up`.
6. **Give up honestly.** If every rung is skipped, fails or refuses, return `{"served_by": None, "response": None}` and count `gave_up`.
7. **Report.** `report()` returns exactly these five lines, joined by newlines (numbers are examples). The fallback rate is the requests served by any rung after the first, divided by all requests, with one decimal; `n/a` if there were no requests. Requests that gave up are not fallbacks.

   ```text
   requests: 7
   served by first rung: 0
   served by a fallback: 7
   gave up: 0
   fallback rate: 100.0%
   ```

### Constraints

- Python 3.10 or later, standard library only. Start from a blank file.
- No `time.sleep` anywhere. The ladder never waits: it skips or moves on.
- Keep the breaker as its own class, so you can test it without the ladder.

### How to check it works

Save this as `check_ladder.py` next to `ladder.py` and run `python check_ladder.py`. Every line should start with `PASS`.

```python
import sys
from collections import Counter

from ladder import Ladder, SpendCap, Transient


class Clock:
    def __init__(self):
        self.t = 0.0

    def now(self):
        return self.t


OK = {"stop_reason": "end_turn", "text": "ok"}
REFUSAL = {"stop_reason": "refusal"}
failures = 0


def check(name, ok, detail=""):
    global failures
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else "  " + str(detail)))
    if not ok:
        failures += 1


def always_fail(calls, key):
    def fn(request):
        calls[key] += 1
        raise Transient()
    return fn


def always(resp, calls, key):
    def fn(request):
        calls[key] += 1
        return resp
    return fn


def fail_then_ok(n, calls, key):
    def fn(request):
        calls[key] += 1
        if calls[key] <= n:
            raise Transient()
        return OK
    return fn


# S1: the primary always fails; the breaker opens and then half-opens
clock, calls = Clock(), Counter()
lad = Ladder([("primary", always_fail(calls, "primary")), ("backup", always(OK, calls, "backup"))],
             threshold=3, open_s=30.0, now=clock.now)
for _ in range(6):
    lad.ask("q")
clock.t = 30.0
out = lad.ask("q")
check("S1 served by backup", out["served_by"] == "backup" and out["response"] == OK, out)
check("S1 primary called 4 times", calls["primary"] == 4, dict(calls))
check("S1 counts", lad.counts["failed_primary"] == 4 and lad.counts["skipped_primary"] == 3
      and lad.counts["served_backup"] == 7, dict(lad.counts))
check("S1 report", lad.report().splitlines() == [
    "requests: 7", "served by first rung: 0", "served by a fallback: 7",
    "gave up: 0", "fallback rate: 100.0%"], lad.report())

# S2: the primary recovers; a successful half-open trial closes the breaker
clock, calls = Clock(), Counter()
lad = Ladder([("primary", fail_then_ok(3, calls, "primary")), ("backup", always(OK, calls, "backup"))],
             threshold=3, open_s=30.0, now=clock.now)
for _ in range(4):
    lad.ask("q")
clock.t = 30.0
lad.ask("q")
lad.ask("q")
check("S2 counts", lad.counts["failed_primary"] == 3 and lad.counts["skipped_primary"] == 1
      and lad.counts["served_backup"] == 4 and lad.counts["served_primary"] == 2, dict(lad.counts))
check("S2 primary called 5 times", calls["primary"] == 5, dict(calls))
check("S2 report", lad.report().splitlines() == [
    "requests: 6", "served by first rung: 2", "served by a fallback: 4",
    "gave up: 0", "fallback rate: 66.7%"], lad.report())

# S3: refusals are not breaker failures
clock, calls = Clock(), Counter()
lad = Ladder([("primary", always(REFUSAL, calls, "primary")), ("backup", always(OK, calls, "backup"))],
             threshold=3, open_s=30.0, now=clock.now)
for _ in range(5):
    lad.ask("q")
check("S3 refusals counted", lad.counts["refusal_primary"] == 5 and lad.counts["served_backup"] == 5,
      dict(lad.counts))
check("S3 breaker never opened", calls["primary"] == 5 and lad.counts["skipped_primary"] == 0, dict(calls))

# S4: the spend cap stops everything
clock, calls = Clock(), Counter()


def capped(request):
    calls["primary"] += 1
    raise SpendCap()


lad = Ladder([("primary", capped), ("backup", always(OK, calls, "backup"))], now=clock.now)
try:
    lad.ask("q")
    stopped = False
except SpendCap:
    stopped = True
check("S4 SpendCap propagates", stopped, "no exception")
check("S4 backup never called", calls["backup"] == 0, dict(calls))

# S5: every rung fails
clock, calls = Clock(), Counter()
lad = Ladder([("primary", always_fail(calls, "primary")), ("backup", always_fail(calls, "backup"))],
             now=clock.now)
out = lad.ask("q")
check("S5 gives up honestly", out == {"served_by": None, "response": None}, out)
check("S5 report", lad.report().splitlines() == [
    "requests: 1", "served by first rung: 0", "served by a fallback: 0",
    "gave up: 1", "fallback rate: 0.0%"], lad.report())

# S6: a bug is not hidden
def buggy(request):
    raise ValueError("bug")


lad = Ladder([("primary", buggy), ("backup", always(OK, Counter(), "backup"))], now=Clock().now)
try:
    lad.ask("q")
    raised = False
except ValueError:
    raised = True
check("S6 other exceptions propagate", raised, "swallowed")

# S7: empty report
lad = Ladder([("primary", buggy)], now=Clock().now)
check("S7 empty report", lad.report().splitlines() == [
    "requests: 0", "served by first rung: 0", "served by a fallback: 0",
    "gave up: 0", "fallback rate: n/a"], lad.report())

print("ALL CHECKS PASSED" if failures == 0 else f"{failures} CHECK(S) FAILED")
sys.exit(1 if failures else 0)
```

After the checks pass, answer in writing: (a) in S1, how many calls did the breaker save compared with no breaker? (b) why must a refusal not count as a breaker failure? (c) which one number would you put on a dashboard so the fallback cannot hide the primary's failure rate?

## Done when

- `check_compare.py` ends with `ALL CHECKS PASSED`.
- Your lab comparison shows numbers that match the two reports.
- `check_ladder.py` ends with `ALL CHECKS PASSED` and you have written the three answers to Part B.
- You have graded yourself with `rubric.md`, and only then opened `solution.md`.
