Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 11 starter: plumbing, synthetic data and fallbacks

Everything here is synthetic. No file here holds a secret. The key comes only from the `ANTHROPIC_API_KEY` environment variable.

Part A is plumbing you copy at setup. Parts B to I are fallbacks and templates. Use one only if you are stuck or your earlier work is not usable.

All code is a learning prototype, not production code. None of it was run by the content team.

| Part | Replaces | Use when |
|---|---|---|
| A | Nothing. Plumbing. | Always, at setup |
| B | The Lab 6 agent | Your Lab 6 agent is not usable |
| C | The Lab 9 task set, grader and recorder | Your Lab 9 kit is not usable |
| D | Your 11.1 measuring code | You are stuck on milestone 2 |
| E | Your Lab 9 / 9.3 harness | Your harness is not usable |
| F | Your 11.1 / 11.3 report and compare code | You are stuck on milestone 2 or 8 |
| G | The real agent, with no cost | You want to build the plumbing for free |
| H | Templates for the pass rule, log and report | Milestones 1, 3 and 8 |
| I | Your 11.2, 11.3 and 11.4 code | You did not keep it |

---

## Part A. Plumbing (copy at setup)

### `ledger.py`: your spending stop

Adapted from the Lab 6 starter (`../../06-agent-sdk/module-lab/starter.md`, Part A). The variable name and the default are this lab's own.

```python
import json
import os
import pathlib
import time

LEDGER = pathlib.Path(__file__).parent / "spend.jsonl"
LIMIT = float(os.environ.get("LAB11_BUDGET_USD", "12"))


def total():
    if not LEDGER.exists():
        return 0.0
    return sum(json.loads(line)["cost"] for line in LEDGER.read_text().splitlines() if line.strip())


def check():
    spent = total()
    if spent >= LIMIT:
        raise SystemExit(f"Lab budget reached: ${spent:.4f} of ${LIMIT:.2f} (estimates). Stop and review.")


def record(label, cost):
    with open(LEDGER, "a") as f:
        f.write(json.dumps({"time": time.time(), "label": label, "cost": cost}) + "\n")
    print(f"[{label}] cost ${cost:.4f} (estimate). Lab total ${total():.4f} of ${LIMIT:.2f}")
```

### `prices.py`: dated prices and the cost function

This is the 11.1 `cost_of` idea (`../11.1-measuring-cost-and-latency/lesson.md`, section 5, Part 1), written for token counts so it works on `model_usage` numbers. Prices are USD per million tokens, from `../11.1-measuring-cost-and-latency/resources.md`, fact 6. They were read on 2026-11-25. Re-check them.

```python
PRICES_READ = "2026-11-25"  # the date these prices were read. Re-check before use.

PRICES = {  # USD per million tokens
    "claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
    "claude-opus-5-5":   {"input": 4.00, "write_5m": 5.00, "read": 0.20, "output": 20.00},
    # Haiku 5.5, prompt up to 100,000 tokens
    "claude-haiku-5-5":  {"input": 0.10, "write_5m": 0.125, "read": 0.01, "output": 0.50},
}
# Haiku 5.5, prompt over 100,000 tokens. Each request is priced on its own prompt length.
HAIKU_55_LONG = {"input": 0.50, "write_5m": 0.625, "read": 0.05, "output": 2.50}


def pick_prices(model, prompt_tokens=0):
    """Pass the prompt length of ONE request. Run totals would wrongly trigger the long tier."""
    if model == "claude-haiku-5-5" and prompt_tokens > 100_000:
        return HAIKU_55_LONG
    return PRICES[model]


def cost_of_counts(model, input_tokens, cache_write, cache_read, output_tokens, prompt_tokens=0):
    """Cost in USD. Treats every cache write as a 5-minute write (as 11.1 does)."""
    p = pick_prices(model, prompt_tokens)
    total = (input_tokens * p["input"] + cache_write * p["write_5m"]
             + cache_read * p["read"] + output_tokens * p["output"])
    return total / 1_000_000


def own_cost(model_usage):
    """Whole-run cost from ResultMessage.model_usage. Returns None if any model is unknown."""
    if not model_usage:
        return None
    total = 0.0
    for key, mu in model_usage.items():
        model = key if key in PRICES else mu.get("canonicalModel")
        if model not in PRICES:
            return None   # unknown is not zero
        total += cost_of_counts(
            model,
            mu.get("inputTokens", 0), mu.get("cacheCreationInputTokens", 0),
            mu.get("cacheReadInputTokens", 0), mu.get("outputTokens", 0),
        )
    return total
```

Limits left in on purpose: every cache write is priced as a 5-minute write. Haiku 5.5 run totals use the lower tier, so check that no single request passed 100,000 input tokens. The camelCase key names come from `../11.1-measuring-cost-and-latency/resources.md`, fact 21. Whether a `model_usage` entry supports `.get(...)` and what its outer key looks like were not confirmed in the topics. Print one before you trust this.

### `tests_free.py`: checks that cost nothing

```python
import prices

# 40,000 cache-read tokens on Opus 5.5 = 40,000 x $0.20 / 1M = $0.008 (11.1, Part 1)
assert abs(prices.cost_of_counts("claude-opus-5-5", 0, 0, 40_000, 0) - 0.008) < 1e-9
# Step 1 of the made-up table in 11.1 section 3.6 = $0.002
assert abs(prices.cost_of_counts("claude-sonnet-5-5", 700, 0, 0, 60) - 0.002) < 1e-9
# 11.2 worked example: 2,000 in and 300 out
assert abs(prices.cost_of_counts("claude-sonnet-5-5", 2000, 0, 0, 300) - 0.007) < 1e-9
assert abs(prices.cost_of_counts("claude-haiku-5-5", 2000, 0, 0, 300) - 0.00035) < 1e-9
# Haiku long tier: 200,000 tokens in one request at $0.50 per MTok = $0.10
assert abs(prices.cost_of_counts("claude-haiku-5-5", 200_000, 0, 0, 0, prompt_tokens=200_000) - 0.10) < 1e-9

# own_cost: known model, then an unknown model gives None (not zero)
known = {"claude-sonnet-5-5": {"inputTokens": 700, "outputTokens": 60,
                               "cacheReadInputTokens": 0, "cacheCreationInputTokens": 0}}
assert abs(prices.own_cost(known) - 0.002) < 1e-9
assert prices.own_cost({"some-future-model": {"inputTokens": 1}}) is None
assert prices.own_cost(None) is None

try:
    import report_tools
except ImportError:
    report_tools = None
if report_tools is not None:
    runs = [
        {"task_id": "T1", "trial": 0, "wall_s": 10.0, "subtype": "success", "cost_usd": 0.01, "passed": True},
        {"task_id": "T1", "trial": 1, "wall_s": 12.0, "subtype": "success", "cost_usd": 0.02, "passed": False},
        {"task_id": "T2", "trial": 0, "wall_s": 20.0, "subtype": "error_max_turns", "cost_usd": None, "passed": False},
    ]
    s = report_tools.summary({"runs": runs})
    assert s["runs"] == 3 and s["passed"] == 1
    assert s["unknown_cost"] == 1 and s["not_success"] == 1
    assert abs(s["cost_total"] - 0.03) < 1e-9
    assert s["tasks_all_trials_passed"] == 0
    assert report_tools.p95([1, 2, 3]) == 3     # with 3 values, p95 is the largest

print("All free tests passed")
```

Run it with `python tests_free.py`. It makes no model call.

---

## Part B. Fallback for the Lab 6 agent

Use one of these, in this order.

1. **Your own Lab 6 single agent.** Put it behind one door, `run_agent(task, workdir)`. Lab 9 describes the door in `../../09-evaluation-and-observability/module-lab/README.md` and `starter.md`.
2. **The Lab 9 stand-in agent.** `../../09-evaluation-and-observability/module-lab/starter.md`, Part S2, is a small support-triage agent with two in-process tools. It is a stand-in for the Lab 6 agent and it already has a door. Copy it as `agent_under_test.py`. It plants two things on purpose: a `search_kb` tool that ignores its query and returns all 40 articles, and a vague description. Whether the agent wastes calls on it is for your baseline to show.
3. **The bare Lab 6 single agent.** `../../06-agent-sdk/module-lab/starter.md`, Part C.

The stand-in has the model written into its options. Make the model ID one config value now. A one-line edit in `build_options`, as an example of the idea:

```python
import os
MODEL = os.environ.get("LAB11_MODEL", "claude-sonnet-5-5")   # one place to change
# in build_options: use model=MODEL instead of the hard-coded value
```

You may keep the stand-in's `max_turns=8` and `max_budget_usd=0.25`. Those caps come from the Lab 9 stand-in.

If you use the stand-in, tool names in the recorder follow its server name, `support`: `mcp__support__lookup_order` and `mcp__support__search_kb`. Check that on your first run.

---

## Part C. Fallback for the Lab 9 kit

Your Lab 9 kit gave you a task set, a code grader and a recorder. If it is not usable, copy these from `../../09-evaluation-and-observability/module-lab/starter.md`:

- **Task set:** Part S4, `tasks_fallback.py`. Save it as `tasks.py` here. It has 8 tasks. Each has an `id`, a `ticket`, an `order_id`, an `expected` category, and written pass criteria.
- **Grader:** Part S6, `graders.py`. You need `parse_reply` and `grade_category`. The category must match the expected one exactly. This is the code grader. (It is the docs' exact-match grader: `../11.2-model-selection/resources.md`, reference code C.)
- **Recorder:** the recorder is built into S2's `run_agent`, if you want transcripts on disk. S7 reads them.

Keep the model judge out of the optimisation loop unless you need it. It adds calls and cost on every run. (This is the lab's own advice.) The optional batch change in milestone 5 uses the judge on purpose.

The S4 set is small. With 8 tasks x 3 trials, one trial is about 4 points. Plan your pass rule on whole trials.

---

## Part D. Fallback for the 11.1 measuring code: `measured_run.py`

This is `../11.1-measuring-cost-and-latency/lesson.md`, Part 6, turned into a function that returns one row. It deduplicates steps by `message_id`. It guards a missing ID. It keeps every field even when the run fails.

```python
import time

from claude_agent_sdk import query, AssistantMessage, ResultMessage

import prices


async def measured_run(task, trial, prompt, options, variant):
    steps, seen, missing_ids, final, error = [], set(), 0, None, None
    start = time.perf_counter()
    try:
        async for message in query(prompt=prompt, options=options):
            if isinstance(message, AssistantMessage):
                mid = message.message_id
                if mid is not None and mid in seen:
                    continue                      # same turn, same usage: count once
                if mid is None:
                    missing_ids += 1              # cannot deduplicate: count and warn
                else:
                    seen.add(mid)
                u = message.usage or {}
                steps.append({
                    "step": len(steps) + 1,
                    "input": u.get("input_tokens", 0),
                    "cache_write": u.get("cache_creation_input_tokens", 0),
                    "cache_read": u.get("cache_read_input_tokens", 0),
                    "seen_at_s": round(time.perf_counter() - start, 2),
                })                                # no output tokens: a placeholder per step
            elif isinstance(message, ResultMessage):
                final = message
    except Exception as exc:
        # query() raises after an error result; connection or process failures give no result
        error = str(exc)
    row = {"variant": variant, "task_id": task["id"], "trial": trial,
           "wall_s": time.perf_counter() - start, "error": error,
           "steps": steps, "missing_ids": missing_ids}
    if final is None:
        row.update(subtype="no_result", is_error=True, num_turns=None, cost_usd=None,
                   own_cost_usd=None, usage=None, model_usage=None,
                   duration_ms=None, duration_api_ms=None, final_text="")
    else:
        mu = final.model_usage or {}
        row.update(subtype=final.subtype, is_error=final.is_error, num_turns=final.num_turns,
                   cost_usd=final.total_cost_usd,       # None means unknown, not zero
                   own_cost_usd=prices.own_cost(mu),
                   usage=final.usage, model_usage=mu,
                   duration_ms=final.duration_ms, duration_api_ms=final.duration_api_ms,
                   final_text=final.result or "")
    return row
```

Open questions to check on your first run (they are in the 11.1 "not verified" list, `../11.1-measuring-cost-and-latency/lesson.md`, section 10):

- That `AssistantMessage` imports from `claude_agent_sdk` by that name and that `usage` is never `None`.
- Whether `message_id` is ever `None`. Look at `missing_ids` in the rows.
- What `duration_ms` and `duration_api_ms` include. Print them next to `wall_s` and do not assume.

---

## Part E. Fallback for the harness: `run_variant.py`

It runs every task for every trial, grades each run with the code grader, and saves one file. Set the variant name and the model in the environment. The environment names are this lab's own.

```python
import asyncio
import json
import os
import pathlib
import tempfile

import ledger
import prices
from graders import parse_reply, grade_category
from tasks import TASKS

VARIANT = os.environ.get("LAB11_VARIANT", "baseline_a")
MODEL = os.environ.get("LAB11_MODEL", "claude-sonnet-5-5")
TRIALS = int(os.environ.get("LAB11_TRIALS", "3"))
TASK_SET = "triage-v1"
MOCK = os.environ.get("LAB11_MOCK") == "1"

if MOCK:
    from mock_measure import measured_run
else:
    from agent_under_test import build_options, build_prompt
    from measured_run import measured_run


async def main():
    rows = []
    for task in TASKS:
        for trial in range(TRIALS):
            ledger.check()
            with tempfile.TemporaryDirectory() as workdir:
                options = None if MOCK else build_options(workdir)
                prompt = task["ticket"] if MOCK else build_prompt(task)
                row = await measured_run(task, trial, prompt, options, VARIANT)
            category, _ = parse_reply(row["final_text"])
            row["passed"] = bool(grade_category(category, task["expected"]))
            ledger.record(f"{VARIANT}/{task['id']}/{trial}", row["cost_usd"] or 0)
            rows.append(row)
    pathlib.Path("results").mkdir(exist_ok=True)
    meta = {"variant": VARIANT, "model": MODEL, "prices_read": prices.PRICES_READ,
            "task_set": TASK_SET, "trials": TRIALS, "mock": MOCK}
    with open(f"results/{VARIANT}.json", "w") as f:
        json.dump({**meta, "runs": rows}, f, indent=2, default=str)
    print("saved", f"results/{VARIANT}.json", "runs:", len(rows))


if __name__ == "__main__":
    asyncio.run(main())
```

Notes:

- Tasks run one after another. That keeps trials independent of a shared limit, and keeps the numbers readable. A limit shared by parallel trials makes them not independent. (`../11.4-accuracy-and-reliability/resources.md`, fact 7.)
- `row["cost_usd"] or 0` is only for the spend ledger, which must never miss money. The row itself keeps `None`.
- The model in the metadata is what you set in `LAB11_MODEL`. Your agent must really read that variable. If it does not, the file will lie. Check `model_usage` in the rows.
- It does not catch a failure in `measured_run`. That function already catches errors from `query()`.

---

## Part F. Fallback for report and compare code: `report_tools.py`

From `../11.1-measuring-cost-and-latency/lesson.md`, Part 4, and `../11.3-token-and-latency-optimisation/lesson.md`, Part 4. Changed: unknown costs are counted apart, failed runs stay in, and the pass rate is reported.

```python
import json
import math
import statistics


def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)]


def load(path):
    with open(path) as f:
        return json.load(f)


def summary(data, ids=None):
    runs = [r for r in data["runs"] if ids is None or r["task_id"] in ids]
    costs = [r["cost_usd"] for r in runs if r["cost_usd"] is not None]
    secs = [r["wall_s"] for r in runs]
    by_task = {}
    for r in runs:
        by_task.setdefault(r["task_id"], []).append(bool(r["passed"]))
    return {
        "runs": len(runs),
        "passed": sum(bool(r["passed"]) for r in runs),
        "tasks": len(by_task),
        "tasks_all_trials_passed": sum(all(v) for v in by_task.values()),
        "not_success": sum(r["subtype"] != "success" for r in runs),
        "unknown_cost": len(runs) - len(costs),
        "cost_total": sum(costs),
        "cost_median": statistics.median(costs) if costs else None,
        "cost_p95": p95(costs) if costs else None,
        "secs_median": statistics.median(secs) if secs else None,
        "secs_p95": p95(secs) if secs else None,
    }


def pct(before, after):
    if before in (None, 0) or after is None:
        return "n/a"
    return f"{(after - before) / before:+.0%}"


def show(name, s):
    print(f"{name}: {s['passed']}/{s['runs']} passed, {s['tasks_all_trials_passed']}/{s['tasks']} tasks "
          f"all trials | not success {s['not_success']} | unknown cost {s['unknown_cost']} | "
          f"cost median {s['cost_median']} p95 {s['cost_p95']} total {s['cost_total']:.4f} | "
          f"latency median {s['secs_median']} p95 {s['secs_p95']}")


def compare(before_path, after_path, ids=None, allow_model_change=False):
    b, a = load(before_path), load(after_path)
    assert b["task_set"] == a["task_set"], "different task sets"
    assert b["trials"] == a["trials"], "different trial counts"
    if not allow_model_change:
        assert b["model"] == a["model"], "different models"
    sb, sa = summary(b, ids), summary(a, ids)
    show(b["variant"], sb)
    show(a["variant"], sa)
    print("change: cost median", pct(sb["cost_median"], sa["cost_median"]),
          "| latency median", pct(sb["secs_median"], sa["secs_median"]),
          "| passed", sa["passed"] - sb["passed"], "trials")


def cross_check(data):
    """Your own cost against total_cost_usd, run by run. A gap is a finding."""
    for r in data["runs"]:
        a, b = r["cost_usd"], r["own_cost_usd"]
        gap = "unknown" if a is None or b is None else f"{(b - a) / a:+.1%}" if a else "n/a"
        print(r["task_id"], r["trial"], "sdk", a, "own", b, "gap", gap)


def step_table(data, task_id, trial):
    for r in data["runs"]:
        if r["task_id"] == task_id and r["trial"] == trial:
            print("step | input | cache write | cache read | seen at s")
            for s in r["steps"]:
                print(s["step"], s["input"], s["cache_write"], s["cache_read"], s["seen_at_s"], sep=" | ")
            print("steps with missing message_id:", r["missing_ids"])
```

Use `summary(data, ids)` with the tuning ids to see tuning results, and with the held-out ids in milestone 7 only.

---

## Part G. Offline mock (no model calls, no cost)

Set `LAB11_MOCK=1`. This replaces `measured_run` with a stand-in that makes up usage numbers. It lets you build and test the harness, the report and the compare code for free. **The numbers are fake. They say nothing about Claude.** Do not put a mock result in your report.

Save as `mock_measure.py`.

```python
import os
import random

import prices

RNG = random.Random(42)


async def measured_run(task, trial, prompt, options, variant):
    scale = 0.5 if "trim" in variant else 1.0          # fake effect, so compare shows a change
    steps, tin = [], 0
    for n in range(1, RNG.choice([2, 3, 4]) + 1):
        inp = int((800 + 300 * n) * scale)
        tin += inp
        steps.append({"step": n, "input": inp, "cache_write": 0, "cache_read": 0, "seen_at_s": n * 1.5})
    out = 200
    model = os.environ.get("LAB11_MODEL", "claude-sonnet-5-5")
    mu = {model: {"inputTokens": tin, "outputTokens": out,
                  "cacheReadInputTokens": 0, "cacheCreationInputTokens": 0}}
    cost = prices.own_cost(mu)
    answer = task["expected"] if RNG.random() < 0.8 else "other"
    return {"variant": variant, "task_id": task["id"], "trial": trial,
            "wall_s": 5 + RNG.random() * 5, "error": None, "steps": steps, "missing_ids": 0,
            "subtype": "success", "is_error": False, "num_turns": len(steps),
            "cost_usd": cost, "own_cost_usd": cost, "usage": {"input_tokens": tin, "output_tokens": out},
            "model_usage": mu, "duration_ms": 5000, "duration_api_ms": 4000,
            "final_text": f"category: {answer}\nreason: mock"}
```

With the mock on, `run_variant.py` never imports the SDK path. It still needs `tasks.py` and `graders.py` from Part C. The mock's `cost_usd` equals its own cost, so the cross-check shows a gap of zero. A real run will not.

---

## Part H. Templates

### `PASS_RULE.md` (write it before any measured run)

```text
Pass rule for Lab 11. Written on <date>, before any measured run.

Task set: <name and version>      Trials per task: <n>      Held-out tasks: <ids> because <reason>
Fixed in every experiment: prompt, tools, task set, grader, trials, turn cap, <effort if you can set it>

A change is kept only if ALL are true:
- Accuracy: at least <k> of <runs> trials pass (the baseline is <b>). One trial is <x> points.
- Cost: median cost per run is at most <$> (or at least <y>% lower than baseline).
- Latency: median at most <s> seconds and p95 at most <s> seconds.
- Failed runs: no more than <n> runs end with a subtype other than success.
- Noise: a difference smaller than <z> (the gap between baseline_a and baseline_b) is called "no change".

If the rule is borderline: run more trials. Do not change the rule.
```

### `LOG.md` (one row per change, hypothesis written before the change)

```text
Change <n>: <short name>            Family: <A model | B tokens or latency | C accuracy or reliability>
Evidence from baseline : <what you saw, with the file and row>
Hypothesis             : <a sentence that can be proved wrong>
The one change         : <exactly what changed, and the old value for rollback>
Expect to move         : <numbers>              Revert if: <number>
Mechanism evidence     : <API field or count that shows the change ran>
Result                 : pass <a> -> <b> | all-trials tasks <a> -> <b> | cost median <a> -> <b> | latency median <a> -> <b> / p95 <a> -> <b>
Cost-surprise check    : <input tokens per step, retries, cache reads>
Decision               : <keep | revert | re-check> because <the rule>
```

### `REPORT.md` skeleton

```text
# Optimisation report: <agent name>, <date>

Setup: agent <...>, model IDs <...>, SDK version <...>, task set <...>, trials <...>, prices read <date>.

| Variant | Runs | Pass | All-trials tasks | Cost median | Cost p95 | Latency median | Latency p95 | Unknown cost | Not success | Mechanism evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| baseline_a | | | | | | | | | | - |
| baseline_b | | | | | | | | | | - |
| change 1 | | | | | | | | | | |
| change 2 | | | | | | | | | | |
| change 3 | | | | | | | | | | |
| combined | | | | | | | | | | |

Per change: hypothesis, change, result, decision, rollback.
Cost-surprise check. Noise (a vs b). Held-out result. Not measured, and why. Estimated spend (estimate, not a bill). Next step.
```

Every cell comes from a file in `results/`. A cell you did not measure says "not measured".

---

## Part I. Fallbacks for the 11.2, 11.3 and 11.4 code

You do not need your old exercise code to do this lab. If you want a reference, each lesson has a short worked example.

- **11.2:** a model swap with effort held fixed, a pass rule, an exact-match grader, and a cost comparison. `../11.2-model-selection/lesson.md`, section 5, Parts 1 and 2.
- **11.3:** a cache switch, a cache check, a parallel run of read-only tools, a before-and-after compare, and a batch script. `../11.3-token-and-latency-optimisation/lesson.md`, section 5, Parts 1 to 6. These use the raw `anthropic` API loop from 2.2. If you do not have one, the 11.3 resources suggest a tiny two-tool loop with a long fixed system prompt and 10 fixed questions. (`../11.3-token-and-latency-optimisation/resources.md`, section 7.) Build that only if you want to try caching, parallel work or batch outside the Agent SDK route.
- **11.4:** a tool description rewrite, an error handler with a counted fallback, and a cap on tool errors. `../11.4-accuracy-and-reliability/lesson.md`, section 5, Steps 3 and 5. The 11.4 lab has a small planted-fault kit if you want to practise first: `../11.4-accuracy-and-reliability/lab.md`.

The raw-API routes need `pip install anthropic`. The 11.3 batch code also needs your own judge or question list.
