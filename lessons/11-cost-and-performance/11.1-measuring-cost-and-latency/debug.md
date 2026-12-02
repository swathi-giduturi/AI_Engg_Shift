Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers debug_report.py and the outputs stated for it.

# 11.1 Debug task — a report that looks right and is not

**Cost:** free. The script uses recorded token counts and a fake clock. No API call, no key.

## The situation

A teammate wrote a cost and latency reporter for the calendar agent and says it works. It prints a table and a summary without errors. You are about to use its numbers as a baseline for 11.2, so you check it against a hand calculation first. The numbers do not match.

Save the code as `debug_report.py` and run `python debug_report.py`. Do not read the lesson's code while you hunt; use the symptoms.

```python
import math
import statistics
from types import SimpleNamespace as NS

PRICES_READ = "2026-11-25"
MODEL = "claude-sonnet-5-5"
PRICES = {  # USD per million tokens
    MODEL: {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
}


class Clock:
    """A fake clock, so the run is repeatable. advance() stands in for waiting."""
    def __init__(self):
        self.t = 0.0
    def now(self):
        return self.t
    def advance(self, s):
        self.t += s


clock = Clock()


def u(i, w, r, o):
    return NS(input_tokens=i, cache_creation_input_tokens=w,
              cache_read_input_tokens=r, output_tokens=o)


# Recorded steps: (usage, stop_reason, model_delay_s, tool_delay_s)
RECORDED = {
    "standup": [
        [(u(100, 900, 0, 100), "tool_use", 2.0, 0.2),
         (u(100, 0, 900, 50), "tool_use", 1.0, 0.1),
         (u(150, 0, 900, 80), "end_turn", 1.5, 0.0)],
        [(u(100, 900, 0, 100), "tool_use", 2.4, 0.2),
         (u(100, 0, 900, 60), "tool_use", 1.2, 0.1),
         (u(150, 0, 900, 90), "end_turn", 1.8, 0.0)],
        [(u(100, 900, 0, 200), "tool_use", 3.0, 0.2),
         (u(100, 0, 900, 200), "tool_use", 3.0, 0.2)],   # ran out of turns
    ],
}


def cost_of(usage, prices):
    """Cost in USD of one call."""
    total = (
        usage.input_tokens * prices["input"]
        + usage.output_tokens * prices["output"]
    )
    return total / 1_000_000


def step_row(task_id, trial, step, usage, model_s, tool_s, stop_reason):
    return {
        "task_id": task_id, "trial": trial, "step": step, "model": MODEL,
        "input": usage.input_tokens,
        "cache_write": usage.cache_creation_input_tokens or 0,
        "cache_read": usage.cache_read_input_tokens or 0,
        "output": usage.output_tokens,
        "cost_usd": cost_of(usage, PRICES[MODEL]),
        "model_s": model_s, "tool_s": tool_s, "stop_reason": stop_reason,
    }


def run_trial(task_id, trial, steps):
    rows = []
    for n, (usage, stop_reason, model_delay, tool_delay) in enumerate(steps, start=1):
        t0 = clock.now()
        clock.advance(model_delay)            # stands in for the model call
        if stop_reason == "tool_use":
            clock.advance(tool_delay)         # stands in for running the tools
            step_s = clock.now() - t0
            rows.append(step_row(task_id, trial, n, usage, step_s, 0.0, stop_reason))
        if stop_reason != "tool_use":
            break
    return rows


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


if __name__ == "__main__":
    runs = [run_trial("standup", i, steps) for i, steps in enumerate(RECORDED["standup"])]
    report(runs)
```

## Symptoms

Your hand calculation, with Sonnet 5.5 prices ($2 input, $2.50 cache write, $0.10 cache read, $10 output, per million tokens) gives these true values for the three recorded trials:

| Trial | Steps | Cost | Seconds | Finished |
|---|---|---|---|---|
| 0 | 3 | $0.005430 | 4.8 | yes |
| 1 | 3 | $0.005630 | 5.7 | yes |
| 2 | 2 | $0.006740 | 6.4 | no (ran out of turns) |

Across the three trials the true cost median is $0.005630 and p95 is $0.006740. The true latency median is 5.70 s and p95 is 6.40 s.

The script's output disagrees with that in three separate ways.

1. **The step counts and the finished count are wrong.** Trials 0 and 1 each show fewer rows than the 3 model calls they made. The summary line says `0 finished`, although two trials ended normally.
2. **The costs are too low, and the gap is biggest on the steps that wrote or read the cache.** Every step cost is below your hand figure, even for a step whose rows you add up by eye. The cached steps are the furthest off.
3. **The "tool s" column is 0.00 on every row.** A colleague asks whether the model or the tools take the time, and this report cannot say. The recorded data has a tool delay of 0.1 to 0.2 seconds on the tool-use steps, but no row shows it, and the "model s" figure on those rows is larger than the model delay alone.

## Your task

1. Run the script and compare each symptom with your own arithmetic. Work out at least one step cost by hand.
2. Find the line behind each symptom. Each symptom has its own cause.
3. Fix only what is wrong. Do not restructure the file.
4. Re-run and confirm the output matches the true table above, to six decimals for cost and two for seconds. The summary line should say `3 trials, 2 finished`.
5. In two sentences per fault, write what the fault was and how the report would have misled you if you had used it as a baseline.

Check your answers against `solution.md` only after you have fixed all three.

---

## Part 2 — a thinking-enabled task (added 2026-11, deepening)

**Cost:** free. Recorded numbers, no API call, no key.

### The situation

The same teammate adds a thinking-enabled task to the report. The three recorded steps below are one task on Sonnet 5.5. The script runs without errors. You work the first step out by hand and the cost does not match. Save the code as `debug_thinking.py` and run `python debug_thinking.py`.

```python
from types import SimpleNamespace as NS

MODEL = "claude-sonnet-5-5"
PRICES = {MODEL: {"input": 2.00, "output": 10.00}}   # USD per million tokens

RECORDED = [   # usage of the three steps of one task
    NS(input_tokens=1200, output_tokens=900, output_tokens_details=NS(thinking_tokens=700)),
    NS(input_tokens=1500, output_tokens=120, output_tokens_details=NS(thinking_tokens=0)),
    NS(input_tokens=1700, output_tokens=200, output_tokens_details=None),
]


def step_cost(u):
    details = u.output_tokens_details
    thinking = details.thinking_tokens if details else 0
    out = u.output_tokens + thinking
    row = PRICES[MODEL]
    return (u.input_tokens * row["input"] + out * row["output"]) / 1_000_000


for n, u in enumerate(RECORDED, start=1):
    print(n, u.input_tokens, u.output_tokens, f"{step_cost(u):.6f}")
print(f"task total: ${sum(step_cost(u) for u in RECORDED):.6f}")
```

### Symptoms

Your hand calculation, at $2 per million input tokens and $10 per million output tokens, gives $0.011400 for step 1, $0.004200 for step 2, $0.005400 for step 3, and $0.021000 for the task. The script prints a task total that is higher than that, and only one of the three steps is wrong. The wrong step is the one with the most reasoning in it. The output column the script prints for that step is correct, yet the cost on the same line is not the cost of that many output tokens. The report would make the thinking task look about a third dearer than it is.

### Your task

1. Run it and work step 1 out by hand.
2. Find the line behind the symptom. Fix only that.
3. Re-run and confirm the three step costs and the total to six decimals.
4. In two sentences, write what the fault was and what the docs say about the field involved.

Check your answer against `solution.md` only after you have fixed it.
