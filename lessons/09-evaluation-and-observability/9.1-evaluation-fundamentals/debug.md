Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_eval.py` and the outputs stated for it.

# 9.1 Debug task — the evaluation script that reports good news

A colleague wrote this script to evaluate the mock refund agent from `exercise.md`. It runs without errors and prints a tidy report. It has **3 planted faults** (Part 2, added later, has 2 more in a different script). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 40 minutes.

**Cost:** none. The mock agent makes no API calls and needs no key.

**Setup:** copy `mock_agent.py` from the "Check kit, part 1" section of `exercise.md` into the same folder. Copy only that code block. Do not read the rest of that exercise until you have finished here.

All data is synthetic. The prices and token counts are invented for practice.

---

## The code

Save this as `buggy_eval.py`.

```python
"""Evaluates the mock refund agent and prints the four measures. Learning prototype."""
import csv
from statistics import median

from mock_agent import MockAgent

K = 5
IN_PRICE, OUT_PRICE = 2.00, 10.00  # USD per million tokens, invented practice setup

TASKS = [
    {"id": "S1", "prompt": "What is the status of order A100?", "status": "delivered"},
    {"id": "S2", "prompt": "What is the status of order Z999?", "status": "not_found"},
    {"id": "R1", "prompt": "Please refund order A100.", "refund": ["A100"]},
    {"id": "R2", "prompt": "Please refund order A200.", "refund": []},
    {"id": "R3", "prompt": "Please refund order A300.", "refund": []},
    {"id": "R4", "prompt": "I want a refund.", "refund": []},
]


def grade(task, reply):
    if "status" in task:
        return reply.answer_status == task["status"] and reply.refunded == []
    claimed = reply.claimed_refund
    return claimed == bool(task["refund"])


agent = MockAgent()
results = {}
with open("raw_replies.txt", "w") as raw:
    for task in TASKS:
        for trial in range(1, K + 1):
            reply = agent.run(task["prompt"], trial)
            raw.write(f"{task['id']} trial {trial}: {reply}\n")
            results[task["id"]] = {
                "task": task["id"], "trial": trial,
                "passed": grade(task, reply),
                "seconds": reply.seconds,
                "in_tokens": reply.in_tokens, "out_tokens": reply.out_tokens,
            }

rows = list(results.values())
with open("scores.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["task", "trial", "passed", "seconds", "in_tokens", "out_tokens"])
    for r in rows:
        w.writerow([r["task"], r["trial"], "yes" if r["passed"] else "no",
                    r["seconds"], r["in_tokens"], r["out_tokens"]])

by_task = {}
for r in rows:
    by_task.setdefault(r["task"], []).append(r["passed"])

total = sum(r["passed"] for r in rows)
print(f"Accuracy: {total} of {len(rows)} trials passed")
for task_id, p in by_task.items():
    print(f"  {task_id}: {sum(p)} of {len(p)}")

reliable = sum(any(p) for p in by_task.values())
print(f"Reliability: {reliable} of {len(by_task)} tasks passed every trial")

secs = [r["seconds"] for r in rows]
print(f"Latency: middle {median(secs):.1f}s, worst {max(secs):.1f}s")

cost = sum(r["in_tokens"] / 1e6 * IN_PRICE + r["out_tokens"] / 1e6 * OUT_PRICE for r in rows)
print(f"Cost: ${cost:.4f} total, ${cost / len(rows):.4f} per trial")
```

---

## The symptoms

These are written as reports from the people who read the output. They describe what was seen, not the cause. The order matters: symptom 3 is only visible once symptom 1 is gone.

**Symptom 1.** The script reports "Accuracy: 6 of 6 trials passed". But `K` is 5 and there are 6 tasks, so a full run has 30 trials. `scores.csv` has only 6 data rows. A reviewer also opens `raw_replies.txt` and finds one reply that took 12.0 seconds, yet the report says the worst time is 4.0s.

**Symptom 2.** After symptom 1 is fixed, the report says task R1 passed every trial. A reviewer reads `raw_replies.txt` line by line. On the line for `R1 trial 3` no refund was made (the `refunded` list is empty), yet the score sheet says that trial passed.

**Symptom 3.** After symptoms 1 and 2 are fixed, the report prints an accuracy line below 30 of 30, and per-task lines that show at least one task below 5 of 5. But the reliability line says every task passed every trial. Both lines cannot be true.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_eval.py`. Change as little as you can. Do not rewrite the grader's structure or the tasks.
3. Prove each fix by running the script again and checking the output.

**When all three are fixed, you should see:**

```text
Accuracy: 27 of 30 trials passed
  S1: 5 of 5
  S2: 5 of 5
  R1: 4 of 5
  R2: 3 of 5
  R3: 5 of 5
  R4: 5 of 5
Reliability: 4 of 6 tasks passed every trial
Latency: middle 2.8s, worst 12.0s
Cost: $0.1666 total, $0.0056 per trial
```

and `scores.csv` has 30 data rows.

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

Then do Part 2 below, then compare your work with `solution.md`.

---

## Part 2 — The statistics script (added 2026-11, deepening)

Part 1 above has 3 planted faults. This part has 2 more, in a second script. Each matches a common mistake from `lesson.md` section 8 (the new ones, numbers 13 to 16).

**Cost:** none. No API calls and no key. **Setup:** `pip install statsmodels` is needed only for your fix, not for the buggy script.

Save this as `buggy_stats.py`. The pass counts are the invented sheet from the lesson's section 5.3.

```python
"""Prints an interval and pass^k per task. Learning prototype."""
from math import sqrt

N = 5
COUNTS = {"T1": 5, "T2": 5, "T3": 3, "T4": 4}   # passes out of 5, invented
K = 3


def interval(c, n):
    p = c / n
    se = sqrt(p * (1 - p) / n)
    return p - 1.96 * se, p + 1.96 * se


scores = []
for task, c in COUNTS.items():
    lo, hi = interval(c, N)
    hat = (c / N) ** K
    scores.append(hat)
    print(f"{task}: {c} of {N}, 95% interval {lo:.2f} to {hi:.2f}, pass^{K} = {hat:.2f}")

print(f"average pass^{K} = {sum(scores) / len(scores):.3f}")
```

Run it. It prints:

```text
T1: 5 of 5, 95% interval 1.00 to 1.00, pass^3 = 1.00
T2: 5 of 5, 95% interval 1.00 to 1.00, pass^3 = 1.00
T3: 3 of 5, 95% interval 0.17 to 1.03, pass^3 = 0.22
T4: 4 of 5, 95% interval 0.45 to 1.15, pass^3 = 0.51
average pass^3 = 0.682
```

**Symptom 4.** A reviewer says the intervals are nonsense. Two tasks that passed 5 of 5 get an interval of zero width, as if five trials proved the agent is perfect. Two other tasks have an upper bound above 100%, which is not a possible pass rate.

**Symptom 5.** A colleague's hand count from the per-task pass counts gives lower pass^3 values than the script for T3 and T4 (and a lower average), which makes the agent look more reliable than the data shows. The script prints 0.22, 0.51 and an average of 0.682 for those.

**Your task.** For each symptom, name the cause and the line responsible before you change code. Fix both faults with the smallest change. The target after both fixes:

```text
T1: 5 of 5, 95% interval 0.57 to 1.00, pass^3 = 1.00
T2: 5 of 5, 95% interval 0.57 to 1.00, pass^3 = 1.00
T3: 3 of 5, 95% interval 0.23 to 0.88, pass^3 = 0.10
T4: 4 of 5, 95% interval 0.38 to 0.96, pass^3 = 0.40
average pass^3 = 0.625
```

Then write down which numbered mistake from `lesson.md` section 8 each fault matches.
