Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 11.4 Solutions

Compare decisions, not wording. Your code can differ and still be right if it passes `check_compare.py` and meets the rubric.

---

## Part 1 — Exercise: `compare.py`

### Reference answer (learning prototype)

```python
import argparse
import json
import sys
from collections import defaultdict

PRICE_IN = 2.00    # USD per million input tokens (lesson figure; re-check the pricing page)
PRICE_OUT = 10.00  # USD per million output tokens
MIN_GAIN = 3           # fewer extra passed trials than this is too small to trust
COST_LIMIT_PCT = 20.0  # a cost rise above this reverts the change


def load(path):
    """Return a list of trial records. Raise ValueError with a one-line message."""
    try:
        with open(path) as f:
            records = [json.loads(line) for line in f if line.strip()]
    except OSError as e:
        raise ValueError(f"cannot read {path}: {e.strerror}")
    except json.JSONDecodeError:
        raise ValueError(f"{path} is not valid JSON lines")
    if not records:
        raise ValueError(f"{path} has no trials")
    return records


def trials_per_task(records):
    counts = defaultdict(int)
    for r in records:
        counts[r["task_id"]] += 1
    return dict(counts)


def summarise(records):
    n = len(records)
    per_task_passed = defaultdict(int)
    for r in records:
        per_task_passed[r["task_id"]] += 1 if r["passed"] else 0
    counts = trials_per_task(records)
    api_errors = sum(1 for r in records if r["status"] == "api_error")
    finished = n - api_errors
    finished_passed = sum(1 for r in records if r["passed"] and r["status"] != "api_error")
    cost = sum(r["input_tokens"] * PRICE_IN + r["output_tokens"] * PRICE_OUT
               for r in records) / 1_000_000
    return {
        "n": n,
        "passed": sum(per_task_passed.values()),
        "finished": finished,
        "finished_passed": finished_passed,
        "per_task_passed": dict(per_task_passed),
        "tasks_all": sum(1 for t, c in counts.items() if per_task_passed[t] == c),
        "api_errors": api_errors,
        "tool_errors": sum(r["tool_errors"] for r in records),
        "invalid": sum(r["invalid_input_errors"] for r in records),
        "cost_per_trial": cost / n,
        "seconds": sum(r["seconds"] for r in records) / n,
    }


def decide(before, after):
    """Return (verdict, reason, regressed_task_ids, cost_pct). Pure function: no files."""
    gain = after["passed"] - before["passed"]
    regressed = sorted(t for t, c in before["per_task_passed"].items()
                       if after["per_task_passed"][t] < c)
    if before["cost_per_trial"] > 0:
        cost_pct = 100 * (after["cost_per_trial"] - before["cost_per_trial"]) / before["cost_per_trial"]
    else:
        cost_pct = 0.0
    if cost_pct > COST_LIMIT_PCT:
        return "REVERT", f"cost per trial rose {cost_pct:.1f}%, above the {COST_LIMIT_PCT}% limit", regressed, cost_pct
    if gain <= 0:
        return "REVERT", "passed trials did not rise", regressed, cost_pct
    if gain < MIN_GAIN:
        return "REVIEW", f"gain of {gain} is below {MIN_GAIN}: repeat the run", regressed, cost_pct
    if regressed:
        return "REVIEW", "the total rose but some tasks got worse: " + ", ".join(regressed), regressed, cost_pct
    return "KEEP", f"{gain} more trials passed and cost is within the limit", regressed, cost_pct


def pct(a, b):
    return f"{100 * a / b:.1f}%" if b else "n/a"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("before")
    ap.add_argument("after")
    ap.add_argument("--hypothesis", default="(not given)")
    ap.add_argument("--change", default="(not given)")
    args = ap.parse_args()

    try:
        rb, ra = load(args.before), load(args.after)
    except ValueError as e:
        print("NOT COMPARABLE:", e)
        sys.exit(3)
    if trials_per_task(rb) != trials_per_task(ra):
        print("NOT COMPARABLE: the two runs do not have the same tasks and trial counts")
        sys.exit(3)

    b, a = summarise(rb), summarise(ra)
    verdict, reason, regressed, cost_pct = decide(b, a)

    print(f"trials passed: {b['passed']} -> {a['passed']}")
    print(f"pass rate (all trials): {pct(b['passed'], b['n'])} -> {pct(a['passed'], a['n'])}")
    print(f"pass rate (finished trials): {pct(b['finished_passed'], b['finished'])} -> "
          f"{pct(a['finished_passed'], a['finished'])}")
    print(f"tasks passing all trials: {b['tasks_all']} -> {a['tasks_all']}")
    print(f"api errors: {b['api_errors']} -> {a['api_errors']}")
    print(f"tool errors: {b['tool_errors']} -> {a['tool_errors']}")
    print(f"invalid-input errors: {b['invalid']} -> {a['invalid']}")
    print(f"mean cost per trial: ${b['cost_per_trial']:.5f} -> ${a['cost_per_trial']:.5f} ({cost_pct:+.1f}%)")
    print(f"mean seconds per trial: {b['seconds']:.2f} -> {a['seconds']:.2f}")

    counts = trials_per_task(rb)
    for t in sorted(counts):
        x, y = b["per_task_passed"][t], a["per_task_passed"][t]
        if x != y:
            print(f"{t}: {x}/{counts[t]} -> {y}/{counts[t]}" + ("  REGRESSION" if y < x else ""))

    print(f"verdict: {verdict}")
    print("because:", reason)
    print()
    print(f"hypothesis : {args.hypothesis}")
    print(f"change     : {args.change}")
    print(f"pass rate  : {pct(b['passed'], b['n'])} -> {pct(a['passed'], a['n'])}   "
          f"all-trials tasks: {b['tasks_all']} -> {a['tasks_all']}")
    print(f"cost/trial : ${b['cost_per_trial']:.5f} -> ${a['cost_per_trial']:.5f} ({cost_pct:+.1f}%)")
    print(f"decision   : {verdict}")
    sys.exit({"KEEP": 0, "REVERT": 1, "REVIEW": 2}[verdict])


if __name__ == "__main__":
    main()
```

### Why each decision

- **`decide` is a pure function.** It takes two summaries and returns a verdict. You can test the rules with no files, and the rules are in one place. This matches the constraint to keep loading, summarising and deciding apart.
- **The rule order matters.** Cost is checked first: an improvement that costs too much is a cost surprise, so it is reverted, not kept. "No gain" comes next. Then "too small to trust" and "some task got worse" both give `REVIEW`, because neither proves the change is good or bad. Only a clear gain, no regressions and acceptable cost gives `KEEP`. In scenario C the total rose by 4 but T01 fell from 3 to 1: an average hides that, and per-task comparison does not.
- **Comparability is a gate.** The lesson says to freeze the task set, the trial count and the grader. A comparison between runs of different shape is meaningless, so the script refuses it with exit code 3 and prints no table. A missing or empty file takes the same path, with one clear line and no traceback.
- **Cost comes from tokens and constants.** The cost of a run follows from `usage` and the price table, so the script recomputes it. A stored `cost_usd` would carry whatever prices were true when the run was made. The prices are named constants at the top, because they change.
- **Two pass rates.** "All trials" counts a trial lost to an API error as a failure. "Finished trials" counts only trials that produced a result. If a retry change moves the first and not the second, that proves it fixed failed calls and not wrong answers. In scenario G, the finished rate is 100% before and after, while the all-trials rate goes from 90% to 100%. That is the reliability-only signature the lesson describes.
- **`MIN_GAIN = 3` is our choice.** The lesson says a difference of a few points on few trials may be noise but gives no threshold. Treat 3 trials of 30 as a rough working value, and replace it with the noise you measured in lab step 8.
- **The log row is printed by the tool.** The lesson's experiment log has one row per change with hypothesis, change, before and after, and decision. Printing it removes the excuse for skipping the log.
- **Exit codes.** A script that returns 0 for KEEP and non-zero otherwise can sit in a shell script or a CI job later.

### Gaps this answer still has (honest list)

- It reports the mean of seconds, not the median or p95 that 11.1 uses. One slow trial can move a mean.
- It does not show confidence intervals. With 30 trials it can only warn through `MIN_GAIN`.
- It does not check that the grader was the same for both runs, because the run file does not record a grader version. You must keep that discipline by hand, or add a `grader_version` field to the records.

---

## Part 2 — Debug task: three faults

### Fault 1 — the spend-cap error is caught as an ordinary rate limit

**Where:** in `run_trial`, `except RateLimitError:`.

**Why it breaks:** `EnforcedSpendLimitReachedError` is a kind of `RateLimitError`. The broad handler catches it first, so the trial is recorded as a "fallback" and the run goes on. Every remaining trial hits the same cap and fails the same way. Nothing is printed. That 429 has no `retry-after` and keeps failing, so the correct behaviour is to stop the whole run and say so. (Lesson 3.6, common mistakes 7 and 8.)

**Fix:** add a more specific handler above the broad one, and stop the run in `main`.

```python
        except EnforcedSpendLimitReachedError:
            raise  # retrying will not help: stop the whole run
        except RateLimitError:
            return {"mode": mode, "status": "fallback", "calls": model.calls}
```

```python
def main():
    results = []
    for mode in MODES:
        try:
            results.append(run_trial(mode))
        except EnforcedSpendLimitReachedError as e:
            print("Monthly spend cap reached:", e, "- stopping the run.")
            break
```

### Fault 2 — the fallback hides the failure rate

**Where:** in `main`, `done = [r for r in results if r["status"] == "done"]` and the pass-rate print.

**Why it breaks:** trials that took the fallback path are removed before the rate is computed, so the denominator is only the trials that went well. A run where more than half of the trials never finished reports 100%. The harness shows no count of how often the fallback ran. (Lesson 3.7, common mistake 11.)

**Fix:** count every outcome and report the fallback separately, next to the pass rate over all trials.

```python
    done = [r for r in results if r["status"] == "done"]
    passed = sum(1 for r in done if r["passed"])
    fallbacks = sum(1 for r in results if r["status"] == "fallback")
    capped = sum(1 for r in results if r["status"] not in ("done", "fallback"))
    print(f"trials run: {len(results)}  finished: {len(done)}  "
          f"fallbacks: {fallbacks}  stopped by a cap: {capped}")
    print(f"pass rate (all trials): {passed}/{len(results)} = {100 * passed / len(results):.0f}%")
    print(f"pass rate (finished trials): {passed}/{len(done)}")
    print("total model calls:", sum(r["calls"] for r in results))
```

### Fault 3 — no cap on tool-level retries

**Where:** in `run_trial`. The loop is bounded only by `MAX_TURNS = 40`, which is too high to limit cost in practice, and nothing counts error results.

**Why it breaks:** after each `is_error` result the model may call the tool again. The `bad_id` model repeats the same bad call. Each repeat is a full model call with the whole conversation as input, so one stuck trial costs 40 calls. The tool's message `Error: invalid input` also tells the model nothing to act on. (Lesson 3.6, 3.8, common mistake 10.)

**Fix:** cap error results per trial and stop with a status that says so.

```python
MAX_TOOL_ERRORS = 3

def run_trial(mode):
    model = FakeModel(mode)
    tool_errors = 0
    ...
        text, is_error = run_tool(resp["name"], resp["input"])
        if is_error:
            tool_errors += 1
        messages.append({"role": "assistant", "content": resp})
        messages.append({"role": "user", "content": [
            {"type": "tool_result", "tool_use_id": resp["id"],
             "content": text, "is_error": is_error}]})
        if tool_errors >= MAX_TOOL_ERRORS:
            return {"mode": mode, "status": "tool_errors", "calls": model.calls}
```

A second improvement, which is a separate experiment: make the error message actionable, for example by saying the expected format. Do not do both in one step.

### Expected output after the three fixes

```text
Monthly spend cap reached: monthly spend cap reached - stopping the run.
trials run: 8  finished: 5  fallbacks: 2  stopped by a cap: 1
pass rate (all trials): 5/8 = 62%
pass rate (finished trials): 5/5
total model calls: 15
```

How the numbers come about: 5 "ok" trials use 2 calls each (10), 2 "network" trials use 1 each (2), the "bad_id" trial now stops after 3 calls (3). That is 15 calls in 8 trials. The first "spend_cap" trial raises, so the run stops and that call is not in any result. If your wording of the lines differs, that is fine. The facts must be there: how many trials ran, how many finished, how many fell back, how many were capped, the rate over all trials, and the cap message.

### Why this set of faults

They are the three that look "fine" on a dashboard: a green rate, a quiet log and a bill that grows. The first and third are about cost, because a retry that cannot succeed still costs money. The second is about measurement, because a fallback that is not counted turns a failure into a success on paper.

---

## Part 3 — Exercise Part B: `ladder.py` (added 2026-11, deepening)

### Reference answer (learning prototype, our own code, not run)

```python
import time
from collections import Counter


class Transient(Exception):
    """A failure worth trying elsewhere: connection error, 429 with retry-after, 5xx, 529."""


class SpendCap(Exception):
    """The monthly spend-cap 429. Retrying or falling back will not help."""


class Breaker:
    def __init__(self, threshold, open_s, now):
        self.threshold, self.open_s, self.now = threshold, open_s, now
        self.failures = 0
        self.opened_at = None

    def allow(self):
        if self.opened_at is None:
            return True                                    # closed
        return self.now() - self.opened_at >= self.open_s   # half-open once the timer ends

    def record(self, ok):
        if ok:
            self.failures = 0
            self.opened_at = None                          # close and reset
            return
        self.failures += 1
        if self.opened_at is not None or self.failures >= self.threshold:
            self.opened_at = self.now()                    # open, or re-open and restart the timer


class Ladder:
    def __init__(self, models, threshold=3, open_s=30.0, now=time.monotonic):
        self.models = models
        self.breakers = {name: Breaker(threshold, open_s, now) for name, _ in models}
        self.counts = Counter()
        self.requests = 0

    def ask(self, request):
        self.requests += 1
        for name, fn in self.models:
            if not self.breakers[name].allow():
                self.counts["skipped_" + name] += 1
                continue
            try:
                resp = fn(request)
            except Transient:
                self.breakers[name].record(False)
                self.counts["failed_" + name] += 1
                continue
            # SpendCap and every other exception are not caught: they propagate.
            self.breakers[name].record(True)          # the call worked, even if it was a refusal
            if resp.get("stop_reason") == "refusal":
                self.counts["refusal_" + name] += 1
                continue
            self.counts["served_" + name] += 1
            return {"served_by": name, "response": resp}
        self.counts["gave_up"] += 1
        return {"served_by": None, "response": None}

    def report(self):
        n = self.requests
        first = self.counts["served_" + self.models[0][0]]
        fallback = sum(self.counts["served_" + name] for name, _ in self.models[1:])
        rate = f"{100 * fallback / n:.1f}%" if n else "n/a"
        return "\n".join([
            f"requests: {n}",
            f"served by first rung: {first}",
            f"served by a fallback: {fallback}",
            f"gave up: {self.counts['gave_up']}",
            f"fallback rate: {rate}",
        ])
```

### Why each decision

- **The breaker is its own class and takes `now` as an argument.** A breaker is only safe if you have tested its open state, and the AWS article warns that this is hard. A fake clock makes the open, half-open and closed paths testable in microseconds, with no `sleep`. (Lesson 3.7b.)
- **Skipping an open rung costs nothing.** In S1 the primary fails three times, then is skipped three times, then gets one half-open trial: 4 calls instead of 7. Each saved call is a timeout you did not wait for. That answers question (a): 3 calls saved.
- **A refusal records a breaker success.** A refusal is an HTTP 200 and the model was reachable. If it counted as a failure, a run of policy refusals would open the breaker and skip a healthy model, which is the wrong signal. In S3 the primary is called all 5 times. (Answer to (b).) The refusal is counted on its own line instead, so it stays visible. (Lesson 3.7.)
- **Only `Transient` is caught.** `SpendCap` propagates because falling back cannot fix a cap: the next rung would hit it too, and retrying "fails until access resumes". A `ValueError` propagates because a fallback that hides a bug turns a crash into a quiet wrong result. This is the same rule as the lab kit's 400/401/403 re-raise.
- **The report counts fallbacks by `served_` keys of later rungs**, not as `requests - first - gave_up`. The subtraction would count a request that ended in an exception as a fallback. Dividing by all requests keeps the denominator honest. (Answer to (c): the fallback rate, always shown next to the first-rung count and the give-up count, because "answered" alone hides a primary that fails every time.)
- **Give up with an explicit result.** `{"served_by": None, ...}` forces the caller to handle the last rung (a human handoff or an honest "I could not do this") instead of getting an exception or a fake answer. The handoff rung has no official source; it is a design choice.

### Gaps this answer still has (honest list)

- The failure count is consecutive failures and never decays by time. The Azure page's counter is time-based and resets periodically.
- Half-open lets every caller through until one result is recorded, instead of "a limited number of requests".
- No retry budget and no jitter: the ladder moves to the next rung at once. That is fine for a fallback, but add a budget if you retry the same rung.
- It does not look at `usage.iterations` or `stop_details.category`, which the refusals page offers for deeper fallback metrics.
- It is not thread-safe.

---

## Part 4 — Debug task Part B: the idempotency key (added 2026-11, deepening)

### Fault 4 — the key is made inside the retry loop

**Where:** in `run_with_retry`, the line `key = str(uuid.uuid4())` inside the `for` loop.

**Why it breaks:** the store works, but it only helps when the same key comes back. Each attempt makes a new key, so on the retry `key in SEEN` is false, the write runs again and the table gets a second row. The first attempt had already saved the row and lost only the reply. A key must be made once per tool call, before the retry loop, and reused on every retry; the tool then returns the stored first result. (Lesson 3.6b, common mistake 16. The pattern is Stripe's, not Anthropic's.)

**Fix:** move the line out of the loop.

```python
def run_with_retry(item, attempts=3):
    key = str(uuid.uuid4())   # once per tool call, reused on every retry
    for attempt in range(attempts):
        try:
            return create_order(item, key, lose_reply=(attempt == 0))
        except TransientError:
            continue
    raise TransientError("gave up")
```

**Expected output after the fix:**

```text
result: created book
rows: ['book']
```

The first attempt saves the row and stores the result under the key, then loses the reply. The second attempt finds the key and returns `created book` without writing again.

**What is still unfixed (a separate decision):** the idempotent tool protects your own write. It says nothing about the Messages API, for which no idempotency key was found in the opened docs. A real implementation would also compare parameters when a key is reused and prune old keys, as Stripe does. The same retry loop would still be unsafe around a write tool that has no store at all.
