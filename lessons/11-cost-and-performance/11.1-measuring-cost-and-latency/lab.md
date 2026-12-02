Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 11.1 Guided lab — a cost and latency report for the calendar agent

**What you build:** the lesson's cost report, one part at a time, on the calendar agent from 2.2. You end with a per-step table, a per-task roll-up with median and p95, a saved `baseline_report.json`, a time-to-first-token reading, and the same kind of numbers from the Agent SDK.

**Time:** about 90 minutes.

**Code quality:** learning prototype, not production.

**Cost, read this first.** Steps 1, 4, 5, 7, 8 and 10 call the model and cost money. Each is a few short requests with a small prompt and `max_tokens` of at most 1024. The whole lab is roughly 25 to 40 requests with Sonnet 5.5 (step 1: 1, step 4: 2 to 4, step 5: 12 to 24, step 7: a few, step 8: 2, step 10: up to 3 turns; the later steps are free), so expect cents, not dollars. The content team did not check your account's prices, so look at the pricing page linked in resources.md first and watch your usage page. Steps 2, 3, 6 and 9 are free (no API call). Step 2 needs no key and no network. From the point where `cost_report.py` imports `calendar_tools`, importing it needs `ANTHROPIC_API_KEY` set, so keep the key set for step 9 and for any step that imports `cost_report` after that. Step 10 runs the Agent SDK, which can use more tokens than a single request, so it has a budget cap.

---

## Step 0 — Setup

**Do this**

1. Check Python (the `anthropic` and `claude-agent-sdk` packages need 3.10 or later).

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1).

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install anthropic claude-agent-sdk
   ```

3. Set `ANTHROPIC_API_KEY` in your shell, as in topic 1.6. Never write the key into a file or into code.

4. Confirm it is visible without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

5. Make `calendar_tools.py`. Copy from your 2.2 script only the definitions of `client`, `tools`, `run_tool` and `MAX_TURNS`. Do not copy the part that runs the agent. This file must do nothing when imported.

**You should see:** Python 3.10 or higher, a clean install, `key set`, and `python -c "import calendar_tools"` printing nothing.

**Why:** later steps import these four names. The lesson says its Parts 1 to 4 build on your 2.2 script.

**Model ID.** The lab uses `claude-sonnet-5-5`. If the API says the model is unknown, take a current ID from the docs and change `MODEL`.

---

## Step 1 — Look at one real `usage` object

**Do this.** Run this in a file `peek.py`.

```python
import anthropic

client = anthropic.Anthropic()
r = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=100,
    messages=[{"role": "user", "content": "Say hello in five words."}],
)
print(r.usage)
print(r.stop_reason)
```

**You should see:** a `usage` object that lists `input_tokens` and `output_tokens`, and very likely the two cache fields (`cache_creation_input_tokens`, `cache_read_input_tokens`), probably 0 or `None` here. `stop_reason` is `end_turn`.

**Why:** the resources.md brief did not confirm the `response.usage` field list on an API reference page, and says to print it once before relying on attribute names. If a field name differs in your SDK version, fix the code in the next steps to match what you see. Note down the four numbers. You use them in step 3.

---

## Step 2 — The cost function, tested with no API call (free)

**Do this.** Make `cost_report.py` and start it with Part 1 of the lesson.

```python
from types import SimpleNamespace

PRICES_READ = "2026-11-25"  # the date these prices were read. Re-check before use.
PRICES = {  # USD per million tokens
    "claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
    "claude-opus-5-5":   {"input": 4.00, "write_5m": 5.00, "read": 0.20, "output": 20.00},
}
MODEL = "claude-sonnet-5-5"

def cost_of(usage, prices):
    """Cost in USD of one call. Treats every cache write as a 5-minute write."""
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (
        usage.input_tokens * prices["input"]
        + written * prices["write_5m"]
        + read * prices["read"]
        + usage.output_tokens * prices["output"]
    )
    return total / 1_000_000

# Test 1: 40,000 cache-read tokens on Opus 5.5 = 40,000 x $0.20 / 1M = $0.008.
fake = SimpleNamespace(input_tokens=0, cache_creation_input_tokens=0,
                       cache_read_input_tokens=40_000, output_tokens=0)
assert abs(cost_of(fake, PRICES["claude-opus-5-5"]) - 0.008) < 1e-9

# Test 2: step 1 of the made-up table in lesson section 3.6 = $0.002000.
fake = SimpleNamespace(input_tokens=700, cache_creation_input_tokens=0,
                       cache_read_input_tokens=0, output_tokens=60)
assert abs(cost_of(fake, PRICES[MODEL]) - 0.002) < 1e-9
print("cost_of tests passed")
```

Run it: `python cost_report.py`.

**You should see:** `cost_of tests passed`. If an assert fails, you get an `AssertionError` with the line.

**Why:** every number in the report rests on this function, so you test it before you spend any money. `SimpleNamespace` stands in for a real `usage` object. Also note what the function does not do: it prices every cache write as a 5-minute write, and it has no Haiku 5.5 row because Haiku 5.5 is priced by each request's prompt length.

---

## Step 3 — Check `cost_of` against a real call by hand (free)

**Do this.** Add to the bottom of `peek.py` a line that imports `cost_of` and `PRICES`. Easier: in a Python shell, build a `SimpleNamespace` from the four numbers you noted in step 1 and call `cost_of`. Then work the same sum out on paper: tokens times price per million, divided by 1,000,000.

**You should see:** your paper answer and `cost_of` agree to the last printed digit. For a tiny call the cost is a very small fraction of a cent.

**Why:** a function you tested only on made-up numbers has never met a real `usage`. This is the first time attribute names, `None` handling and arithmetic all meet. It is also your reminder that the figure is an estimate that depends on the price table you typed.

---

## Step 4 — The instrumented loop: one task, one trial

**Do this.** Add Parts 2 and 3 of the lesson to `cost_report.py`, and import your 2.2 names at the top.

```python
import json
import time
from calendar_tools import client, tools, run_tool, MAX_TURNS

def run_tools(content):
    """The tool part of the 2.2 loop: one tool_result per tool_use block."""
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

def step_row(task_id, trial, step, response, model_s, tool_s):
    u = response.usage
    return {
        "task_id": task_id, "trial": trial, "step": step, "model": MODEL,
        "input": u.input_tokens,
        "cache_write": u.cache_creation_input_tokens or 0,
        "cache_read": u.cache_read_input_tokens or 0,
        "output": u.output_tokens,
        "cost_usd": cost_of(u, PRICES[MODEL]),
        "model_s": model_s, "tool_s": tool_s,
        "stop_reason": response.stop_reason,
    }

def run_task(task_id, trial, prompt):
    messages = [{"role": "user", "content": prompt}]
    rows = []
    for step in range(1, MAX_TURNS + 1):
        t0 = time.perf_counter()
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tools, messages=messages
        )
        model_s = time.perf_counter() - t0

        tool_s, tool_results = 0.0, []
        if response.stop_reason == "tool_use":
            t1 = time.perf_counter()
            tool_results = run_tools(response.content)
            tool_s = time.perf_counter() - t1

        rows.append(step_row(task_id, trial, step, response, model_s, tool_s))
        if response.stop_reason != "tool_use":
            break
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})
    return rows

if __name__ == "__main__":
    rows = run_task("standup", 0, "Today is 2026-11-25. Add a 15-minute standup at 9am "
                                  "tomorrow unless I have a clash.")
    for r in rows:
        print(r)
```

File layout: keep Part 1 (`cost_of` and its asserts) at the top. Put the imports, `run_tools`, `step_row` and `run_task` below it. Put the `if __name__` block at the bottom. Run `python cost_report.py`.

**You should see:** `cost_of tests passed`, then one dictionary per step. Typically 2 to 4 rows. Check these things.

- The last row has `stop_reason` of `end_turn`. Earlier rows have `tool_use`.
- `cache_write` and `cache_read` are 0 on every row, because this loop sends no `cache_control`.
- `tool_s` is close to zero, because your 2.2 tools are stubs that return at once.
- `model_s` is the largest time on every row.
- `input` is probably larger on later rows than on earlier ones. The lesson says this is a common observation and not a documented fact, so check it against your own numbers.

**Why:** one clock sits around the model call and a separate one around the tools, so the report can say where the seconds go. The row is appended before the `break`, so the final answer step is counted.

---

## Step 5 — Roll up, report and save the baseline

**Do this.** Delete the step 4 `if __name__` block. Add the code below after `run_task`, ending with a new `if __name__` block at the bottom of the file.

```python
import math
import statistics

def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)]

def summarise(rows):
    return {"task_id": rows[0]["task_id"], "steps": len(rows),
            "cost_usd": sum(r["cost_usd"] for r in rows),
            "seconds": sum(r["model_s"] + r["tool_s"] for r in rows),
            "finished": rows[-1]["stop_reason"] == "end_turn"}

def report(runs):
    print("task | trial | step | input | write | read | output | cost USD | model s | tool s | stop")
    for rows in runs:
        for r in rows:
            print(r["task_id"], r["trial"], r["step"], r["input"], r["cache_write"],
                  r["cache_read"], r["output"], f"{r['cost_usd']:.6f}",
                  f"{r['model_s']:.2f}", f"{r['tool_s']:.2f}", r["stop_reason"], sep=" | ")
    by_task = {}
    for s in map(summarise, runs):
        by_task.setdefault(s["task_id"], []).append(s)
    for task_id, group in by_task.items():
        costs = [s["cost_usd"] for s in group]
        secs = [s["seconds"] for s in group]
        done = sum(s["finished"] for s in group)
        print(f"{task_id}: {len(group)} trials, {done} finished, "
              f"cost median ${statistics.median(costs):.6f} p95 ${p95(costs):.6f}, "
              f"latency median {statistics.median(secs):.2f}s p95 {p95(secs):.2f}s")

TASK_SET = "calendar-v1"
TASKS = [
    {"id": "standup", "prompt": "Today is 2026-11-25. Add a 15-minute standup at 9am "
                                "tomorrow unless I have a clash."},
    {"id": "list", "prompt": "Today is 2026-11-25. What meetings do I have tomorrow?"},
]
TRIALS = 3

if __name__ == "__main__":
    runs = [run_task(t["id"], i, t["prompt"]) for t in TASKS for i in range(TRIALS)]
    report(runs)
    with open("baseline_report.json", "w") as f:
        json.dump({"model": MODEL, "prices_read": PRICES_READ, "task_set": TASK_SET,
                   "runs": runs}, f, indent=2)
```

Run it. This is 6 trials, roughly 12 to 24 model requests.

**You should see:** a table with one line per step for all 6 trials, then two summary lines, one for `standup` and one for `list`. Each shows `3 trials`, a finished count, a median and a p95 for cost and for latency. A file `baseline_report.json` appears. Open it and find `model`, `prices_read`, `task_set` and the step rows.

**Why:** this is the three levels from lesson section 3.6. With 3 trials the p95 is just the largest value, so the trial count is printed beside it. Under lesson 3.15, read this p95 as the max and label it with n: the team rule is to report p50 and max below 20 runs, and p95 only from 50 or more runs. The file is your baseline. Later topics (11.2, 11.3, Lab 11) compare against it. The model ID, prices date and task-set version in it are what make a later comparison meaningful.

---

## Step 6 — Read your own report (free)

**Do this.** Without running anything, answer these from your step 5 output, in writing.

1. For one `standup` trial, how does `input` change from step to step? Does it match the pattern the lesson told you to look for?
2. Which is bigger for the whole task, model seconds or tool seconds? Would that change if your tools called a slow real API?
3. Which task is more expensive at the median? Which has the larger gap between median and p95?
4. Did any trial end without `end_turn`? If so, was it left in the report?

**You should see:** answers you can point to in the table. There are no fixed right numbers. The lesson gives no typical figures, so your measurements are the only reference.

**Why:** a report is only useful if you can read a decision from it. If you cannot say where the time and money go, the breakdown has not done its job.

---

## Step 7 — Break it on purpose: a truncated step

**Do this.** In `run_task`, change `max_tokens=1024` to `max_tokens=20` and run only the `list` task for 2 trials. Easiest is to temporarily set `TASKS` to just that task and `TRIALS = 2`. Run it. Then set `max_tokens` back to 1024.

**You should see:** at least one row with `stop_reason` of `max_tokens`. That step is fast and cheap, with a small `output` count near 20. The summary line shows fewer trials finished.

**Why:** the lesson says a step cut off at the hard cap looks fast and cheap and is also wrong. This is why every row carries its stop reason, and why latency must be read with it. It also shows that an unfinished run stays in the report, because `finished` is false and the row is still counted.

---

## Step 8 — Time to first token with streaming

**Do this.** Make `ttft.py`. It needs `client` and `MODEL`.

```python
import time
from cost_report import MODEL, cost_of, PRICES
from calendar_tools import client, tools

t0 = time.perf_counter()
ttft = None
with client.messages.stream(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Explain what a calendar clash is, in 5 sentences."}],
    model=MODEL,
) as stream:
    for text in stream.text_stream:
        if ttft is None:
            ttft = time.perf_counter() - t0   # first text has arrived
    message = stream.get_final_message()
total_s = time.perf_counter() - t0

print("TTFT s:", ttft, "| total s:", total_s)
print("usage:", message.usage.input_tokens, message.usage.output_tokens)
print("cost:", cost_of(message.usage, PRICES[MODEL]))
```

Because `cost_report.py` is guarded by `if __name__`, importing it does not re-run the agent. (Its step 2 asserts do run on import, which is fine.)

Run it. Then make a second run that adds `tools=tools` to the `stream(...)` call and uses this prompt: `Today is 2026-11-25. What meetings do I have tomorrow?`

**You should see:** run 1 prints a TTFT that is smaller than the total time. The usage numbers come from `get_final_message()`, and `cost_of` works on them unchanged. For run 2, one of two things happens: either TTFT is a number, or it stays `None`. Both are findings.

**Why:** without streaming you can only time a whole call. With streaming you also get TTFT, which matters most when a person watches the output arrive. The lesson's note that a tool-only response may give no text, so TTFT would stay `None`, is the content team's assumption and is not from the docs. Your run 2 is the check. Write down what you saw. If it stays `None`, TTFT needs a different trigger inside an agent loop.

---

## Step 9 — The report code on recorded numbers, no API call (free)

**Do this.** Make `offline.py`. It imports `cost_report`, which imports `calendar_tools`, which creates the client, so `ANTHROPIC_API_KEY` must be set, but no request is sent.

```python
from types import SimpleNamespace as NS
from cost_report import PRICES, MODEL, cost_of, report

def row(task, trial, step, i, w, r, o, ms, ts, stop):
    u = NS(input_tokens=i, cache_creation_input_tokens=w,
           cache_read_input_tokens=r, output_tokens=o)
    return {"task_id": task, "trial": trial, "step": step, "model": MODEL,
            "input": i, "cache_write": w, "cache_read": r, "output": o,
            "cost_usd": cost_of(u, PRICES[MODEL]),
            "model_s": ms, "tool_s": ts, "stop_reason": stop}

runs = [
    [row("t", 0, 1, 700, 0, 0, 60, 1.2, 0.3, "tool_use"),
     row("t", 0, 2, 820, 0, 0, 80, 1.5, 0.2, "tool_use"),
     row("t", 0, 3, 960, 0, 0, 50, 1.0, 0.0, "end_turn")],
    [row("t", 1, 1, 700, 0, 0, 60, 1.2, 0.3, "tool_use"),
     row("t", 1, 2, 820, 0, 0, 1024, 3.0, 0.0, "max_tokens")],
]
report(runs)
```

`report()` prints the step rows and one summary line per task. It does not print a per-trial total. To see one, add this line at the end of the file and run again.

```python
from cost_report import summarise
print(summarise(runs[0]))
```

**You should see:** the extra `print(summarise(runs[0]))` line shows trial 0 with `cost_usd` about 0.00686 and `seconds` about 4.2 (the three step rows added up, the made-up table in lesson section 3.6). The summary line from `report` is `2 trials, 1 finished, cost median $0.010370 p95 $0.013880`. It is not $0.006860: that is the cost of trial 0 alone. The two trials cost $0.006860 and $0.013880, and the median of two values is their mean. The second trial is in the report and counted as not finished.

**Why:** you can test all the report logic with recorded numbers and pay nothing. This is how you would test a change to the report without a new batch of calls.

---

## Step 10 — The same idea on the Agent SDK (Route B)

**Cost warning.** The SDK runs its own loop and can use more tokens than the single requests above. This step keeps a budget cap. The cap is an estimate, so the real spend can pass it a little. Run it once.

**Do this.** Make `sdk_measure.py` in your `work/` folder. Use the lesson's Part 6, passing options like those in your 9.3 `run_agent`. The lesson's prompt is "Summarize this project", which would make the agent read your folder, including `.venv`. This lab uses a short question instead, to keep the run small.

```python
import asyncio
import time
from types import SimpleNamespace as NS
from claude_agent_sdk import query, AssistantMessage, ResultMessage, ClaudeAgentOptions

async def measure(prompt, options=None):
    steps, seen, final = [], set(), None
    start = time.perf_counter()
    try:
        async for message in query(prompt=prompt, options=options):
            if (isinstance(message, AssistantMessage)
                    and message.parent_tool_use_id is None     # main loop only (lesson Part 6)
                    and message.message_id not in seen):
                seen.add(message.message_id)          # one row per message ID
                u = message.usage or {}
                steps.append({"step": len(steps) + 1,
                              "input": u.get("input_tokens", 0),
                              "cache_write": u.get("cache_creation_input_tokens", 0),
                              "cache_read": u.get("cache_read_input_tokens", 0),
                              "seen_at_s": time.perf_counter() - start})
            elif isinstance(message, ResultMessage):
                final = message
    except Exception as error:
        print(f"Session ended with an error: {error}")
    return steps, final, time.perf_counter() - start

options = ClaudeAgentOptions(max_turns=3, max_budget_usd=0.25)
steps, final, wall_s = asyncio.run(
    measure("In two sentences, what is a calendar clash?", options)
)
for s in steps:
    print(s)
print("wall-clock s:", wall_s)
if final is not None:
    print(final.subtype, final.num_turns, final.duration_ms, final.duration_api_ms)
    print("total_cost_usd (estimate, None = unknown):", final.total_cost_usd)
    print("output tokens:", (final.usage or {}).get("output_tokens"))
    for model, mu in (final.model_usage or {}).items():
        print(model, mu.get("inputTokens"), mu.get("outputTokens"),
              mu.get("costUSD"), mu.get("costBasis"))
        # cross-check with your own price table, if it knows this model
        if model in PRICES_LOCAL:
            u = NS(input_tokens=mu.get("inputTokens") or 0,
                   cache_creation_input_tokens=mu.get("cacheCreationInputTokens") or 0,
                   cache_read_input_tokens=mu.get("cacheReadInputTokens") or 0,
                   output_tokens=mu.get("outputTokens") or 0)
            print("my estimate:", cost_of(u, PRICES_LOCAL[model]))
```

Add these two lines near the top, so the cross-check works.

```python
from cost_report import cost_of, PRICES
PRICES_LOCAL = PRICES
```

Run it.

**You should see:** a few step rows with `input` and cache numbers (the SDK uses caching automatically, so the cache columns are probably not zero), your wall-clock time, then the result fields. `total_cost_usd` is a number or `None`. If the printed model name is not a key in your `PRICES`, the cross-check line is skipped. That is fine, and it is also why the cross-check is team advice and not a rule. If both numbers print, they may differ.

**Why:** the lesson's table says Route B gives accurate per-step input and cache tokens but no per-step output count or cost. A difference between your estimate and `costUSD` is a finding to explain (different price table, a model your table lacks, rules the client cannot model), not a bug. Look at `costBasis`: `unknown` means do not trust that figure. The lesson does not define `duration_ms` and `duration_api_ms`, so use the 3.15 method. The Python reference and the cost-tracking page give no definition of either field (apart from a note about waiting for background subagents). Run once with a deliberately slow tool (for example a tool that sleeps 3 seconds), compare both fields with your own `wall_s`, and label both "undefined in the docs" until then. Do not assume.

**Subagent filter.** The cost-tracking page's per-step example counts only main-loop messages and skips assistant messages that have a `parent_tool_use_id` (subagent messages). The result's `usage` counts only the main loop, so if you let subagent rows into the step table they will mix into the main-loop rows. The code above already has the filter in its `if` (`message.parent_tool_use_id is None`), the same condition as lesson Part 6. This run starts no subagents, so the filter changes nothing here, but it is in place before you ever enable them. If you want to record subagent messages, send them to a separate subagent column instead of dropping them.

The field `AssistantMessage.parent_tool_use_id: str | None = None` is listed on the Python reference. Only the filter test is a translation: the cost-tracking page's example is TypeScript (`!message.parent_tool_use_id`), and `is None` is the Python version of it. Optional defensive variant, if your installed SDK version lacks the field: replace the test with `getattr(message, "parent_tool_use_id", None) is None`.

---

## Step 11 — Wrap up

**Do this.** In a notes file, write:

1. The one place most of the time went in your agent, and the one place most of the money went (input, output or cache).
2. One number in your report you do not yet trust, and why.
3. Where `baseline_report.json` is saved, and what model, prices date and task-set version it carries.

Keep the folder. Later topics compare against that file.

---

## Steps 12 to 18 — the deepening material (added 2026-11, deepening)

These steps practise lesson sections 3.8 to 3.15 on mock data. **Steps 12 to 17 are free: no API call, no key, no network.** Each is a standalone file, so none of them imports `cost_report.py` or `calendar_tools.py`. Step 18 only rereads output you already have. All numbers below are made-up or recorded stand-ins, not measurements, and the attribute paths for `thinking_tokens` and `server_tool_use` are the lesson's guesses (see 3.9 and 3.13; `usage.speed` is documented in the fast-mode Python sample), so the mocks build objects with those same names. Prices are the ones in lesson 3.4 and 3.8 (read 2026-11-25 and 2026-11-27).

## Step 12 — Price by speed, keep thinking as a column, add search charges (added 2026-11, deepening)

**Do this.** Make `d1_price.py`.

```python
from types import SimpleNamespace as NS

PRICES_BY_SPEED = {   # USD per million tokens, Opus 5.5
    "standard": {"input": 4.00, "output": 20.00},
    "fast":     {"input": 8.00, "output": 40.00},
}

def extra_columns(response):
    """Lesson Part 7. usage.speed is documented (fast-mode Python sample: "fast" or "standard").
    The thinking_tokens and server_tool_use paths are guesses: print usage on a real response first."""
    u = response.usage
    details = getattr(u, "output_tokens_details", None)
    thinking = getattr(details, "thinking_tokens", None) if details else None
    tool = getattr(u, "server_tool_use", None)
    searches = (getattr(tool, "web_search_requests", 0) or 0) if tool else 0
    return {"thinking_tokens": thinking, "speed": getattr(u, "speed", None),
            "web_searches": searches, "search_usd": searches * 10 / 1000}

def simple_cost(u):
    """Tokens only, no cache fields, to keep this step short."""
    row = PRICES_BY_SPEED[getattr(u, "speed", None) or "standard"]
    return (u.input_tokens * row["input"] + u.output_tokens * row["output"]) / 1_000_000

def mock(i, o, speed=None, thinking=None, searches=None):
    return NS(usage=NS(
        input_tokens=i, output_tokens=o, speed=speed,
        output_tokens_details=NS(thinking_tokens=thinking) if thinking is not None else None,
        server_tool_use=NS(web_search_requests=searches) if searches is not None else None))

A = mock(1000, 500, "standard", thinking=400)   # a thinking step
B = mock(1000, 500, "fast")                     # same tokens at fast speed
C = mock(2000, 100, searches=3)                 # three web searches
for name, r in (("A", A), ("B", B), ("C", C)):
    c = extra_columns(r)
    print(name, c["speed"], f"token cost {simple_cost(r.usage):.6f}",
          "thinking", c["thinking_tokens"], "searches", c["web_searches"],
          f"search usd {c['search_usd']:.3f}")

u = A.usage
wrong = (u.input_tokens * 4 + (u.output_tokens + u.output_tokens_details.thinking_tokens) * 20) / 1_000_000
print(f"wrong (output + thinking): {wrong:.6f}")
```

Run it: `python d1_price.py`.

**You should see:**

```text
A standard token cost 0.014000 thinking 400 searches 0 search usd 0.000
B fast token cost 0.028000 thinking None searches 0 search usd 0.000
C None token cost 0.010000 thinking None searches 3 search usd 0.030
wrong (output + thinking): 0.022000
```

**Why:** B has the same tokens as A and costs twice as much, because fast mode is priced at $8 and $40 against $4 and $20 per MTok (3.8). A cost function with one price row prices B wrong, which is why `speed` goes into the price key and into every step row. A's 400 thinking tokens are already inside its 500 `output_tokens`, so the cost is $0.014000. Adding them (the `wrong` line, $0.022000) is lesson mistake 15. C shows that web search adds $0.03 that a token-only function misses (3.13). The step does not say that fast mode lowers TTFT, because it does not: the gain is in output tokens per second.

## Step 13 — A pre-flight budget gate on a fake counter (added 2026-11, deepening)

**Do this.** Make `d2_preflight.py`.

```python
from types import SimpleNamespace as NS

class FakeCounter:
    """Stands in for the Anthropic client. Real counts differ per model (3.10)."""
    def __init__(self, table):
        self.table = table
        self.messages = self
    def count_tokens(self, model, messages, **kw):
        return NS(input_tokens=self.table[model])

def preflight(client, model, messages, input_price, budget_usd):
    est = client.messages.count_tokens(model=model, messages=messages).input_tokens
    est_usd = est * input_price / 1_000_000    # cannot see cache reads
    return est, est_usd, est_usd <= budget_usd

client = FakeCounter({"claude-sonnet-5-5": 50_000, "claude-opus-5-5": 65_000})
msgs = [{"role": "user", "content": "(a long prompt)"}]
for model, price in (("claude-sonnet-5-5", 2.00), ("claude-opus-5-5", 4.00)):
    est, usd, ok = preflight(client, model, msgs, price, budget_usd=0.05)
    print(f"{model}: estimate {est} tokens, ${usd:.6f}, within budget 0.05: {ok}")

# After a real call that hit the cache: 10,000 uncached + 40,000 cache-read tokens.
actual = (10_000 * 2.00 + 40_000 * 0.10) / 1_000_000
print(f"sonnet actual ${actual:.6f} | estimate $0.100000 | estimate is an upper bound: {0.1 >= actual}")
```

Run it.

**You should see:**

```text
claude-sonnet-5-5: estimate 50000 tokens, $0.100000, within budget 0.05: False
claude-opus-5-5: estimate 65000 tokens, $0.260000, within budget 0.05: False
sonnet actual $0.024000 | estimate $0.100000 | estimate is an upper bound: True
```

**Why:** the gate refuses before an expensive call is sent. The two models get two different counts for the same prompt, because `count_tokens` uses the tokenizer of the `model` you pass, so the count is made once per model (the 65,000 and 50,000 are invented to show this, not real figures). The last line is the point of "upper bound": counting does not use prompt caching, so for a cached prompt the real cost is far below the estimate. The output side is still unknown until the call returns. In real code the fake is replaced by `anthropic.Anthropic()`, which uses a key from the environment. Never print or store that key.

## Step 14 — Unit economics and attribution tags (added 2026-11, deepening)

**Do this.** Make `d3_unit.py`.

```python
RUNS = [   # one row per run; tags are written by your own loop (3.11)
    {"tenant": "acme", "feature": "booking", "cost_usd": 0.010, "passed": True},
    {"tenant": "acme", "feature": "booking", "cost_usd": 0.012, "passed": False},
    {"tenant": "beta", "feature": "booking", "cost_usd": 0.020, "passed": True},
    {"tenant": "beta", "feature": "search",  "cost_usd": 0.030, "passed": False},
    {"tenant": "acme", "feature": "search",  "cost_usd": 0.008, "passed": True},
]
total = sum(r["cost_usd"] for r in RUNS)
passed = sum(r["passed"] for r in RUNS)
print(f"runs {len(RUNS)}, passed {passed}")
print(f"cost per attempt ${total / len(RUNS):.6f}")
print(f"cost per successful task ${total / passed:.6f}")
for key in ("tenant", "feature"):
    by = {}
    for r in RUNS:
        by[r[key]] = by.get(r[key], 0) + r["cost_usd"]
    print(key, {k: round(v, 6) for k, v in sorted(by.items())})
only_passing = sum(r["cost_usd"] for r in RUNS if r["passed"])
print(f"wrong, failed runs left out: ${only_passing / passed:.6f}")
```

Run it.

**You should see:**

```text
runs 5, passed 3
cost per attempt $0.016000
cost per successful task $0.026667
tenant {'acme': 0.03, 'beta': 0.05}
feature {'booking': 0.042, 'search': 0.038}
wrong, failed runs left out: $0.012667
```

**Why:** failed runs cost money, so they stay in the numerator. Leaving them out (the last line) makes each success look about half as expensive as it is. The two spend splits come from your own tags, because the docs list no per-tenant or per-feature dimension (3.11). The trial count (5) belongs in any real report next to these numbers.

## Step 15 — Reconcile token totals on recorded numbers (added 2026-11, deepening)

**Do this.** Make `d4_reconcile.py`. The "anthropic" numbers are typed in, standing in for an Analytics API result.

```python
own = {"claude-sonnet-5-5": 123456, "claude-opus-5-5": 1000}   # from your step rows
theirs = {"claude-sonnet-5-5": 130000}                          # stand-in for the API
for model in sorted(set(own) | set(theirs)):
    mine, billed = own.get(model, 0), theirs.get(model, 0)
    print(f"{model}: own {mine} | anthropic {billed} | gap {mine - billed}")
```

Run it.

**You should see:**

```text
claude-opus-5-5: own 1000 | anthropic 0 | gap 1000
claude-sonnet-5-5: own 123456 | anthropic 130000 | gap -6544
```

**Why:** you compare tokens first because they are counts. A negative gap means Anthropic saw more than your log did. The first cause to rule out is other traffic in the same org: other keys, users or products (the Analytics API counts Claude Code, chats and Cowork where those apply, and with no filter it sums the whole organization). That is why the live run filters to your agent's own `api_key_ids` or `workspace_ids`. Only then suspect calls missing from your log (subagents, retries, failed calls). A positive gap on one model, as for Opus here, can mean the window was too fresh (the Analytics API page says its data typically refreshes within 4 hours and can take up to 24 hours, and values can change later), or the calls ran under a different key or organization. Those readings are team advice, not documented causes. Equal tokens with different dollars would point to your price table.

**Optional, needs an Admin-capable key and a Console organization.** Run lesson Part 8 in place of the typed numbers. Put the Admin-capable key in the environment variable `ANTHROPIC_ADMIN_KEY` (for example `export ANTHROPIC_ADMIN_KEY=...` typed in your shell, never in a file) and make the client read that variable, not `ANTHROPIC_API_KEY`: `anthropic.Anthropic(api_key=os.environ["ANTHROPIC_ADMIN_KEY"])`. Your agent's own workspace key is rejected by this endpoint ("Workspace API keys don't work", per resources.md). Never print or commit the key. If the lesson's Part 8 still creates the client with `anthropic.Anthropic()`, change that line yourself. Set `AGENT_KEY_ID` to your agent's own key ID so the call is filtered to it (without it you total the whole org). If your org uses code execution, expect a row with `model` null; Part 8 labels it `(no model: code execution)`, and the unlabelled version would crash on `sorted` with a `TypeError`. Use a window that ended at least 24 hours ago, no longer than 31 days, and check that `data_refreshed_at` is later than the window end. Expect values to change later. Check the row count too: the SDK fetches further pages as you read the results, and `limit` sets only the page size. If you have only an individual Console account, skip this.

## Step 16 — Latency under load, on a toy limiter (added 2026-11, deepening)

**Do this.** Make `d5_load.py`. This is **a toy model in virtual time**, not Anthropic's real limiter. It follows one fact from the docs: a rate of 60 requests per minute might be enforced as 1 request per second (3.14). Every task starts at time 0, the toy lets one request through per second, and a rejected task waits the `retry-after` and then succeeds.

```python
import statistics

CALL_S = 2.0   # time of one model call, made up

def simulate(n):
    waits = [float(i) for i in range(n)]       # task i gets slot i, so it waits i seconds
    n429 = sum(1 for w in waits if w > 0)      # every task that had to wait got one 429
    with_wait = [w + CALL_S for w in waits]
    without = [CALL_S] * n
    return n429, with_wait, without

for n in (1, 5, 20):
    n429, w, wo = simulate(n)
    print(f"n={n}: 429s={n429}, latency median with wait {statistics.median(w):.2f}s, "
          f"without {statistics.median(wo):.2f}s, max with wait {max(w):.2f}s")
```

Run it.

**You should see:**

```text
n=1: 429s=0, latency median with wait 2.00s, without 2.00s, max with wait 2.00s
n=5: 429s=4, latency median with wait 4.00s, without 2.00s, max with wait 6.00s
n=20: 429s=19, latency median with wait 11.50s, without 2.00s, max with wait 21.00s
```

**Why:** the model call took 2.00 seconds every time, yet the latency a user sees grows with concurrency. A report with one latency number hides the 429 count and the retry wait. Report both columns. A live version uses an `asyncio` semaphore with N of 1, 5 and 20 on a cheap model, and records the `retry-after` header value on each 429. If you test fast mode, count 529 errors in their own column next to 429s: the fast-mode page says a request over its rate limits, ramp limits or capacity returns a `429` or `529`. Keep N low and raise it by at most one step per minute, because ramp limits can give a 429 while you are under the stated limits (3.14). The docs give no latency-against-load numbers, so the figures above are teaching numbers only.

## Step 17 — How many runs for a p95, and TTFT inside a tool loop (added 2026-11, deepening)

**Do this.** Make `d6_p95_ttft.py`.

```python
import math
import statistics

def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)]

for n in (5, 20, 50):
    vals = list(range(1, n + 1))
    print(f"n={n} p50={statistics.median(vals):g} p95={p95(vals):g} max={max(vals):g}")

# One tool-loop task, recorded as clock readings in seconds from the task start.
steps = [
    {"sent": 0.0, "first_delta": 0.8, "first_text": None},   # a tool call, no text
    {"sent": 2.5, "first_delta": 3.1, "first_text": 3.1},    # the final answer
]
for i, s in enumerate(steps, start=1):
    print(f"step {i} TTFT {s['first_delta'] - s['sent']:.2f}s")
print(f"time to first visible token of the task: {steps[-1]['first_text'] - steps[0]['sent']:.2f}s")
```

Run it.

**You should see:**

```text
n=5 p50=3 p95=5 max=5
n=20 p50=10.5 p95=19 max=20
n=50 p50=25.5 p95=48 max=50
step 1 TTFT 0.80s
step 2 TTFT 0.60s
time to first visible token of the task: 3.10s
```

**Why:** at n=5 the p95 is the maximum. At n=20 it is the second-largest value, so one bad run still moves it. The "50 or more runs" advice is the team's own arithmetic, not an official rule, and it is why the lesson says to write n beside every percentile. The last three lines show that per-step TTFT (0.80 and 0.60) is small while the user waited 3.10 seconds before any text appeared, because step 1 was a tool call with no text. Both numbers are team definitions (3.15).

## Step 18 — Read your earlier output again (added 2026-11, deepening)

**Do this.** No new run needed. Look at what you already printed.

1. In your Step 1 output, look for `output_tokens_details`, `speed` and `server_tool_use` in the printed `usage`. Write down which are present and their exact names. On a plain call they may be absent or `None`. That is a finding, and it is why `extra_columns` uses `getattr` with a default.
2. In your Step 10 output, put `wall_s`, `duration_ms` and `duration_api_ms` in one row of your notes. Label the last two "undefined in the docs". Do not compute a "tool time" from them.
3. Add three lines to your Step 11 notes: your cost per attempt, whether you can compute a cost per success (you need the 9.3 grader for a `passed` flag), and the n beside every percentile in your report.

**You should see:** a short list of field names you confirmed or could not confirm, one row of three numbers with honest labels, and three extra lines in your notes.

**Why:** the lesson lists these paths and fields as unverified. This is where you verify them, or record that you could not.
