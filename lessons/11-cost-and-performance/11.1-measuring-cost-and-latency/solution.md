Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 11.1 Worked reference answers

Both answers are learning prototypes. Prices are those read on 2026-11-25 (lesson section 3.4); re-read them before relying on them.

---

## Part 1 — Exercise: `task_report.py`

```python
import json
import math
import statistics

PRICES_READ = "2026-11-25"  # the date these prices were read. Re-check before use.
PRICES = {  # USD per million tokens. Each model: a list of (max prompt tokens, row).
    "claude-sonnet-5-5": [
        (None, {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00}),
    ],
    "claude-haiku-5-5": [
        (100_000, {"input": 0.10, "write_5m": 0.125, "read": 0.01, "output": 0.50}),
        (None,    {"input": 0.50, "write_5m": 0.625, "read": 0.05, "output": 2.50}),
    ],
}


def _price_row(model, usage):
    if model not in PRICES:
        raise ValueError(f"no prices for model {model!r}; add a row and a read date")
    prompt_tokens = ((usage.input_tokens or 0)
                     + (usage.cache_creation_input_tokens or 0)
                     + (usage.cache_read_input_tokens or 0))
    for limit, row in PRICES[model]:
        if limit is None or prompt_tokens <= limit:
            return row


def cost_usd(model, usage):
    row = _price_row(model, usage)
    total = ((usage.input_tokens or 0) * row["input"]
             + (usage.cache_creation_input_tokens or 0) * row["write_5m"]
             + (usage.cache_read_input_tokens or 0) * row["read"]
             + (usage.output_tokens or 0) * row["output"])
    return total / 1_000_000


def run_tools(run_tool, content):
    results = []
    for block in content:
        if block.type == "tool_use":
            try:
                out = json.dumps(run_tool(block.name, block.input))
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": out})
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
    return results


def _row(task_id, trial, step, model, response, model_s, tool_s):
    u = response.usage
    return {
        "task_id": task_id, "trial": trial, "step": step, "model": model,
        "input": u.input_tokens or 0,
        "cache_write": u.cache_creation_input_tokens or 0,
        "cache_read": u.cache_read_input_tokens or 0,
        "output": u.output_tokens or 0,
        "cost_usd": cost_usd(model, u),
        "model_s": model_s, "tool_s": tool_s,
        "stop_reason": response.stop_reason,
    }


def run_task(client, run_tool, clock, task_id, trial, prompt, model, tools, max_turns=5):
    messages = [{"role": "user", "content": prompt}]
    rows = []
    for step in range(1, max_turns + 1):
        t0 = clock()
        response = client.messages.create(
            model=model, max_tokens=1024, tools=tools, messages=messages
        )
        model_s = clock() - t0

        tool_s, results = 0.0, []
        if response.stop_reason == "tool_use":
            t1 = clock()
            results = run_tools(run_tool, response.content)
            tool_s = clock() - t1

        rows.append(_row(task_id, trial, step, model, response, model_s, tool_s))
        if response.stop_reason != "tool_use":
            break
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    return rows


def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)]


def summarise(rows):
    total_in = sum(r["input"] + r["cache_write"] + r["cache_read"] for r in rows)
    reads = sum(r["cache_read"] for r in rows)
    return {
        "task_id": rows[0]["task_id"], "steps": len(rows),
        "cost_usd": sum(r["cost_usd"] for r in rows),
        "seconds": sum(r["model_s"] + r["tool_s"] for r in rows),
        "model_seconds": sum(r["model_s"] for r in rows),
        "tool_seconds": sum(r["tool_s"] for r in rows),
        "cache_read_share": reads / total_in if total_in else 0.0,
        "finished": rows[-1]["stop_reason"] == "end_turn",
    }


def task_stats(summaries):
    by_task = {}
    for s in summaries:
        by_task.setdefault(s["task_id"], []).append(s)
    out = {}
    for task_id, group in by_task.items():
        costs = [s["cost_usd"] for s in group]
        secs = [s["seconds"] for s in group]
        out[task_id] = {
            "trials": len(group),
            "finished": sum(1 for s in group if s["finished"]),
            "cost_median": statistics.median(costs), "cost_p95": p95(costs),
            "seconds_median": statistics.median(secs), "seconds_p95": p95(secs),
        }
    return out


def format_report(runs):
    lines = ["task | trial | step | input | write | read | output | cost USD | model s | tool s | stop"]
    for rows in runs:
        for r in rows:
            lines.append(" | ".join(str(x) for x in (
                r["task_id"], r["trial"], r["step"], r["input"], r["cache_write"],
                r["cache_read"], r["output"], f"{r['cost_usd']:.6f}",
                f"{r['model_s']:.2f}", f"{r['tool_s']:.2f}", r["stop_reason"])))
    for task_id, st in task_stats([summarise(r) for r in runs]).items():
        lines.append(
            f"{task_id}: {st['trials']} trials, {st['finished']} finished, "
            f"cost median ${st['cost_median']:.6f} p95 ${st['cost_p95']:.6f}, "
            f"latency median {st['seconds_median']:.2f}s p95 {st['seconds_p95']:.2f}s")
    return "\n".join(lines)


def save_report(path, model, task_set, runs):
    with open(path, "w") as f:
        json.dump({"model": model, "prices_read": PRICES_READ,
                   "task_set": task_set, "runs": runs}, f, indent=2)


def dedupe_steps(messages):
    seen, rows = set(), []
    for m in messages:
        if getattr(m, "parent_tool_use_id", None) is not None:
            continue                      # subagent message: not a main-loop step
        if m.message_id in seen:
            continue
        seen.add(m.message_id)
        u = m.usage or {}
        rows.append({"step": len(rows) + 1,
                     "input": u.get("input_tokens", 0),
                     "cache_write": u.get("cache_creation_input_tokens", 0),
                     "cache_read": u.get("cache_read_input_tokens", 0)})
    return rows


def sum_known_costs(costs):
    known = [c for c in costs if c is not None]
    return sum(known), len(costs) - len(known)
```

(There is no `time` import. The real clock is only ever passed in by the caller, as `time.perf_counter`.)

### Reasoning for each decision

- **Client, tool runner and clock are arguments.** This is the one design choice that makes the whole file testable for free. If `run_task` created the client or called `time.perf_counter()` itself, every check would need a paid call and real waiting, and exact second values could not be asserted. The lesson's Part 3 uses globals because it is a teaching sketch. A reporter you want to trust and change needs seams.
- **Price rows are chosen per call, from the prompt length.** The lesson says Haiku 5.5 is priced by each request's prompt length, counting all input tokens including cache reads and writes, and that each request is priced on its own. So the choice is inside `cost_usd`, called once per step, never once per task. The boundary check (`<=`) follows "up to 100,000 tokens" (check 1f).
- **Unknown model raises.** A missing price row silently priced as zero is worse than a crash, because the report would look fine and be wrong. The error text says what to do.
- **`or 0` on every usage field.** The cache fields can be `None` on a response that used no caching. Without it, the sum raises on a `NoneType`.
- **Three input columns stay separate.** Adding them early would hide the cache share. `cache_read_share` is derived from the three columns, not from `input` alone. `input_tokens` is not the total input.
- **The row is appended before the `break`.** Otherwise the final answer step, which is often a large share of the output tokens, is lost (checks 2a, 4c).
- **One clock around all the tool work of a step.** A step with two parallel tool calls has one `tool_s`. Per-tool timing would be a finer design, but the lesson's step is "one model call plus the tool executions that follow", and check 2f asserts the sum.
- **Failed tool time is counted.** The `try` / `except` is inside `run_tools`, so the clock is stopped after it in every case. Time spent on a failure is still time the user waited.
- **A tool error becomes an `is_error` result, and the loop continues.** The model may recover. The turn cap bounds the total.
- **`finished` is only true for `end_turn`.** Both a capped run (last stop reason `tool_use`) and a truncated one (`max_tokens`) are kept and marked not finished. They cost money and drive the worst-case numbers.
- **`task_stats` shows the trial count and finished count.** A median or p95 over 3 trials is weak. The reader should see how few there are.
- **`save_report` takes the model and task set, but reads the prices date from the module.** The date belongs to the table, so it cannot drift away from it. Without model, prices date and task-set version a later comparison is meaningless.
- **`dedupe_steps` skips messages with `parent_tool_use_id` set, before it dedupes.** The result's usage counts only the main loop, so subagent messages in the step table would mix into main-loop rows (lesson Part 6, lab Step 10). `getattr` with a default keeps it working on a message that lacks the field (check 7d).
- **`dedupe_steps` returns no output tokens.** Per step on the Agent SDK, `output_tokens` is a placeholder, and the true figure is on the result message. A row that carried it would invite the wrong sum.
- **`sum_known_costs` counts unknowns.** `total_cost_usd` can be `None`. Treating it as zero makes a total that looks too low and hides the fact.

### Alternatives and trade-offs

- A `Usage` dataclass with defaults would remove the repeated `or 0`. It adds a type for little gain at this size.
- A step could carry a per-tool timing list. That would help find one slow tool, at the cost of a larger row. The lesson's report is per step.
- A 1-hour cache write is priced higher than a 5-minute one. This code prices all writes as 5-minute, and says so. It is wrong for any agent that uses the 1-hour cache.

---

## Part 2 — Debug task: three faults

### Fault 1 — the last step is lost (lesson mistake 10)

**Where:** `run_trial`. The `rows.append(...)` is inside the `if stop_reason == "tool_use":` branch, and the loop `break`s on any other stop reason, so a step that ends the task is never recorded.

**Why the symptoms:** trials 0 and 1 end on `end_turn`, so they lose their last row (3 calls, 2 rows). Trial 2 ends on the turn cap with two `tool_use` steps, so it is intact, which is why the damage is uneven. The last row of trials 0 and 1 is then a `tool_use` row, so `summarise` sees `finished` as false for all three trials, hence `0 finished`. The cost and seconds of the final answer step are missing too.

**Fix:** append the row before the break, whatever the stop reason, as in the lesson's Part 3.

### Fault 2 — cache tokens are not priced (lesson mistake 3)

**Where:** `cost_of`. It prices only `input_tokens` and `output_tokens`. `input_tokens` is not the total input; the cache write and cache read tokens are separate fields with their own prices.

**Why the symptoms:** every step with cache tokens is under-priced. On step 1 of trial 0, the cache write of 900 tokens at $2.50 per million is $0.002250 and is missing, so the script prints $0.001200 where the truth is $0.003450. The report looks cheap, and a baseline built on it would make an optimisation look like a smaller saving than it is, or make the cached agent look cheaper than it is.

**Fix:** the `cost_of` from the lesson:

```python
def cost_of(usage, prices):
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (
        usage.input_tokens * prices["input"]
        + written * prices["write_5m"]
        + read * prices["read"]
        + usage.output_tokens * prices["output"]
    )
    return total / 1_000_000
```

### Fault 3 — one clock for the whole step (lesson mistake 9)

**Where:** `run_trial`. A single `t0` starts before the model call and the difference is read after the tools. The result goes into the `model_s` argument, and `tool_s` is hard-coded to `0.0`.

**Why the symptoms:** the "tool s" column is 0.00 on every row, and "model s" on a tool-use step contains the tool time (2.2 instead of 2.0 on step 1 of trial 0). The totals per task do not change, since the two columns are added, which is why this fault is easy to miss. The report cannot say whether the model or the tools are slow.

**Fix:** two separate clocks.

### The fixed `run_trial`

```python
def run_trial(task_id, trial, steps):
    rows = []
    for n, (usage, stop_reason, model_delay, tool_delay) in enumerate(steps, start=1):
        t0 = clock.now()
        clock.advance(model_delay)            # stands in for the model call
        model_s = clock.now() - t0

        tool_s = 0.0
        if stop_reason == "tool_use":
            t1 = clock.now()
            clock.advance(tool_delay)         # stands in for running the tools
            tool_s = clock.now() - t1

        rows.append(step_row(task_id, trial, n, usage, model_s, tool_s, stop_reason))
        if stop_reason != "tool_use":
            break
    return rows
```

### Expected output after all three fixes

The summary line is:

```text
standup: 3 trials, 2 finished, cost median $0.005630 p95 $0.006740, latency median 5.70s p95 6.40s
```

Trial 0 has 3 rows costing $0.003450, $0.000790 and $0.001190 (total $0.005430), with tool seconds 0.20, 0.10 and 0.00. Trial 1 has 3 rows costing $0.003450, $0.000890 and $0.001290 (total $0.005630), which is the median. If your numbers differ by a rounding digit only, that is formatting. If a whole step differs, re-check that fault.

### How to find faults like these without the answer key

- Work one step by hand and compare it to one printed row. That alone catches fault 2.
- Compare the number of rows with the number of model calls for each trial. That catches fault 1.
- Look for a column that is constant everywhere (all zero). That is a sign that something is not being measured. That catches fault 3.
- Fault 3 does not show up in the cost or latency totals at all. Fault 2 shows up in cost only. Fault 1 changes both totals, but only a row count tells you why. A report needs all three kinds of check.

---

## Part 3 — Exercise Part B: `deep_report.py` (added 2026-11, deepening)

Learning prototype. Prices are those in lesson 3.4 (read 2026-11-25) and 3.8 (fast mode, read 2026-11-27).

```python
import math
import statistics

PRICES_READ_V2 = "2026-11-27"  # standard rows read 2026-11-25, fast row 2026-11-27. Re-check.
PRICES_V2 = {  # USD per million tokens, keyed by (model, speed)
    ("claude-sonnet-5-5", "standard"): {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
    ("claude-opus-5-5", "standard"):   {"input": 4.00, "write_5m": 5.00, "read": 0.20, "output": 20.00},
    # Fast mode: cache prices are not stated in the lesson, so the row has none on purpose.
    ("claude-opus-5-5", "fast"):       {"input": 8.00, "output": 40.00},
}
SEARCH_USD_EACH = 10 / 1000   # $10 per 1,000 web searches


def _searches(usage):
    tool = getattr(usage, "server_tool_use", None)
    return (getattr(tool, "web_search_requests", 0) or 0) if tool else 0


def cost_usd_v2(model, usage):
    speed = getattr(usage, "speed", None) or "standard"
    row = PRICES_V2.get((model, speed))
    if row is None:
        raise ValueError(f"no price row for {model!r} at speed {speed!r}; add one and a read date")
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    if (written or read) and "read" not in row:
        raise ValueError(f"no cache prices for {model!r} at speed {speed!r}")
    total = ((usage.input_tokens or 0) * row["input"]
             + written * row.get("write_5m", 0)
             + read * row.get("read", 0)
             + (usage.output_tokens or 0) * row["output"])   # thinking is already inside
    return total / 1_000_000 + _searches(usage) * SEARCH_USD_EACH


def preflight(count_tokens, model, messages, budget_usd):
    est = count_tokens(model=model, messages=messages)
    row = PRICES_V2.get((model, "standard"))
    if row is None:
        raise ValueError(f"no standard price row for {model!r}")
    est_usd = est * row["input"] / 1_000_000    # upper bound: cannot see cache reads
    return est, est_usd, est_usd <= budget_usd


def cost_per_success(summaries):
    if not summaries:
        raise ValueError("no runs")
    total = sum(s["cost_usd"] + s.get("search_usd", 0.0) for s in summaries)
    passed = sum(1 for s in summaries if s.get("passed"))
    return {"n": len(summaries), "passed": passed,
            "per_attempt": total / len(summaries),
            "per_success": total / passed if passed else None}


def group_cost(rows, key):
    out = {}
    for r in rows:
        k = r.get(key) or "untagged"
        out[k] = out.get(k, 0.0) + r["cost_usd"]
    return out


def token_gap(own, theirs):
    return {m: own.get(m, 0) - theirs.get(m, 0) for m in sorted(set(own) | set(theirs))}


def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)]


def percentile_report(values):
    if not values:
        raise ValueError("no values")
    n = len(values)
    return {"n": n, "p50": statistics.median(values),
            "p95": p95(values) if n >= 50 else None, "max": max(values)}


def ttft_report(steps):
    per_step = [s["first_delta"] - s["sent"] for s in steps]
    last = steps[-1]
    visible = None if last.get("first_text") is None else last["first_text"] - steps[0]["sent"]
    return per_step, visible


def retry_split(tasks):
    return {"n_429": sum(len(t["waits"]) for t in tasks),
            "with_wait": [sum(t["waits"]) + t["call_s"] for t in tasks],
            "without_wait": [t["call_s"] for t in tasks]}
```

### Reasoning for each decision

- **The price key is `(model, speed)`.** Fast mode is the same model at a different price, and `usage.speed` says which one a call used. A key on the model alone prices every fast step at the standard price, which is half of the real figure for the same tokens (lesson mistake 18). A missing `speed` means standard, because a plain response may not carry the field.
- **The fast row has no cache prices, and cache tokens on it raise.** The lesson says caching multipliers stack on top of the fast price, but gives no cache figures for fast mode. Guessing a number would put an unverified price in a report. Raising is the honest answer, and the error says what is missing. Falling back from fast to standard also loses the cache (requests at different speeds do not share cached prefixes), so a cached agent that uses fast mode needs its own measurement.
- **Thinking is never read.** `thinking_tokens` is a breakdown inside `output_tokens`, "for observability", and `output_tokens` is the authoritative billed total. Adding the two double-counts the reasoning (lesson mistake 15). The code does not touch `output_tokens_details`, so nothing can add it by accident.
- **Search is a separate charge.** `$10 per 1,000 searches` is added on top of the token cost, from `server_tool_use.web_search_requests`. A token-only function misses it (mistake 21). `_searches` uses `getattr` at both levels and tests the value, because the field may be absent or `None`, and its attribute path is not confirmed in the docs. A failed search is not billed, so the count must come from billed searches. This code does not inspect result blocks, and says so here.
- **`preflight` takes the counter as a function and passes the same model to it and to the price lookup.** `count_tokens` uses the tokenizer of the model you pass, so a count for one model cannot price another (mistake 17, check B2c). The result is called an upper bound in a comment, because counting does not use prompt caching. It cannot price a request with server tools, which the real endpoint rejects. A function argument also makes the gate testable with no client.
- **`cost_per_success` keeps failed runs in the total.** A failed run is money spent. Leaving it out understates the cost of a success. It returns `n` and `passed` so the reader sees the sample size, and `None` for zero passes, since a division by zero is not a cost.
- **`group_cost` falls back to `"untagged"`.** The docs list no tenant or feature dimension, so the tags are written by your own loop, and some rows will lack one. Hiding them would lose money from the split. A visible `untagged` bucket shows how far the tagging is complete.
- **`token_gap` is signed.** A negative number means the provider counted more than your log. First check that the call was filtered to your agent's key or workspace (other org traffic), then whether the window is still filling, and only then look for calls missing from your log. A positive one can mean a fresh window or a different key. The code does not claim a cause, because the lesson gives these causes as team advice.
- **`percentile_report` returns `None` for p95 under 50 runs.** The threshold is the team's own arithmetic (3.15), not an official rule. Returning `None` forces the reader to see the gap, which is better than a number that looks exact. It still gives `p50`, `max` and `n`.
- **`ttft_report` uses two different start points.** Per-step TTFT starts at that step's `sent`. The "visible" number starts at the first step's `sent`, and ends at the first text of the last step. A user waits through the tool steps, so the two numbers differ a lot. If the last step has no text, the answer is `None`, not zero. Both are team definitions.
- **`retry_split` keeps the wait out of the call time.** Under load, latency is the call plus the `retry-after` waits. Reporting one number hides the cause. Two lists let you say "the model took 2 seconds, the limiter added the rest".

### Alternatives and trade-offs

- A `Usage` dataclass would remove the `getattr` calls. For fields whose names are unconfirmed, `getattr` with a default is the safer choice until you have printed a real `usage`.
- `retry_split` could take the 429 count from an error log instead of the list of waits. The lists are simpler to test.
- A real `preflight` would call `client.messages.count_tokens(...)`. That call is free but has its own rate limit, so a gate on every step of a busy agent needs a limit of its own.

---

## Part 4 — Debug task Part 2: thinking tokens added twice (added 2026-11, deepening)

### The fault (lesson mistake 15)

**Where:** `step_cost`. It computes `out = u.output_tokens + thinking`. `thinking_tokens` is already inside `output_tokens`, so the reasoning is billed twice in the report.

**Why the symptoms:** only step 1 has non-zero thinking (700), so only step 1 is wrong. Step 2 has `thinking_tokens` of 0 and step 3 has `output_tokens_details` of `None`, so the extra term is 0 for both. Step 1 is priced on 900 + 700 = 1,600 output tokens instead of 900, which adds 700 x $10 / 1M = $0.007. The printed "output" column shows 900, which is right, so the line looks consistent until you do the sum by hand. The task total comes out as $0.028000 instead of $0.021000, about a third too high. The docs say that `output_tokens` "remains the inclusive, authoritative total used for billing", that `thinking_tokens` is always less than or equal to it, and that it is for observability only. The Agent SDK's `ModelUsage.thinkingTokens` is likewise "already counted in `outputTokens`".

**How the report would have misled you:** a thinking task would look dearer than it is, so you might drop thinking or lower the effort to save money that was never being spent. Or a later comparison against a non-thinking run would show a false gap.

**Fix:** price from `output_tokens` only, and keep the thinking figure as a column if you want it.

```python
def step_cost(u):
    row = PRICES[MODEL]
    return (u.input_tokens * row["input"] + u.output_tokens * row["output"]) / 1_000_000
```

### Expected output after the fix

```text
1 1200 900 0.011400
2 1500 120 0.004200
3 1700 200 0.005400
task total: $0.021000
```

### How to find this without the answer key

Work the most expensive step by hand from `output_tokens` alone. If the printed cost is higher than `output_tokens x output price + input cost`, something else has been added to the output side. Then ask whether the extra field is a breakdown (already inside the total) or a separate charge. `thinking_tokens` is a breakdown. Web searches are a separate charge.
