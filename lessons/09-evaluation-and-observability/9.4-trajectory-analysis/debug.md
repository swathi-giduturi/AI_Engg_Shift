Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `make_debug_data.py`, `buggy_report.py` and the outputs stated for them.

# 9.4 Debug task — the trajectory report that lies

A colleague wrote a small report tool for recorded trajectories and says it is finished. It runs without errors and prints plausible numbers. It has **3 planted faults**. (Added 2026-11: Part C at the end of this file adds one more, in a separate script. Added 2026-11, deepening: Part D adds two more, in another separate script.)

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 40 minutes.

**Cost:** none. No API call, no API key, standard library only. All data is synthetic.

---

## Step 1 — Make the data

Save as `make_debug_data.py` and run `python make_debug_data.py`. It writes a `data/` folder with 5 runs and a `grades.json` that stands in for your 9.3 grader. The tool names and all content are invented.

```python
import json, os

def run(name, calls, cost):
    rows = []
    for n, (tool, inp, err) in enumerate(calls, start=1):
        cid = f"{name}-{n}"
        rows.append({"kind": "call", "step": n, "id": cid, "tool": tool, "input": inp})
        rows.append({"kind": "result", "id": cid, "is_error": err, "content": "..."})
    rows.append({"kind": "summary", "subtype": "success", "num_turns": len(calls) + 1,
                 "cost_usd": cost, "usage": {"input_tokens": 1000, "output_tokens": 100}})
    with open(f"data/{name}.jsonl", "w") as f:
        for r in rows:
            f.write(json.dumps(r) + "\n")

os.makedirs("data", exist_ok=True)
S = ("search", {"q": "login"}, False)
R = ("read", {"file": "a.py"}, False)
T = ("run_test", {"name": "test_login"}, False)
BAD = ("run_test", {"name": "test_logn"}, True)

run("a1", [S, R, T], 0.010)
run("a2", [S, S, R, T], 0.020)          # one repeated search, outcome is fine
run("a3", [S, BAD, S, R], 0.030)        # goes wrong at step 2, outcome fails
run("a4", [S, R, T], None)              # cost unknown
run("a5", [S, R, T], 0.040)
with open("data/grades.json", "w") as f:
    json.dump({"a1.jsonl": True, "a2.jsonl": True, "a3.jsonl": False,
               "a4.jsonl": True, "a5.jsonl": True}, f)
print("wrote data/")
```

## Step 2 — The code

Save as `buggy_report.py`.

```python
"""Trajectory report. Learning prototype."""
import glob, json, os, sys

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f]

def repeats(calls):
    return [cur["step"] for prev, cur in zip(calls, calls[1:])
            if prev["tool"] == cur["tool"] and prev["input"] == cur["input"]]

def first_wrong_step(calls, errors):
    bad = [c["step"] for c in calls if c["id"] in errors]
    return calls[-1]["step"] if bad else None

def stats(folder):
    with open(os.path.join(folder, "grades.json")) as f:
        grades = json.load(f)
    out = []
    for path in sorted(glob.glob(os.path.join(folder, "*.jsonl"))):
        name = os.path.basename(path)
        rows = load(path)
        calls = [r for r in rows if r["kind"] == "call"]
        errors = {r["id"] for r in rows if r["kind"] == "result" and r["is_error"]}
        summary = next((r for r in rows if r["kind"] == "summary"), None)
        found = repeats(calls)
        out.append({
            "name": name,
            "passed": grades[name] and not found,
            "cost": (summary or {}).get("cost_usd") or 0,
            "wrong": first_wrong_step(calls, errors),
        })
    return out

if __name__ == "__main__":
    s = stats(sys.argv[1])
    print(f"passed {sum(1 for r in s if r['passed'])}/{len(s)}")
    print(f"mean cost {sum(r['cost'] for r in s) / len(s):.4f}  (over {len(s)} runs)")
    for r in s:
        if not r["passed"]:
            print(f"{r['name']}: first wrong step {r['wrong']}")
```

## Step 3 — Run it

```bash
python buggy_report.py data
```

With the code as given you see:

```text
passed 3/5
mean cost 0.0200  (over 5 runs)
a2.jsonl: first wrong step None
a3.jsonl: first wrong step 4
```

---

## The symptoms

**Symptom 1.** You know from `grades.json` that four of the five runs reached the right outcome, but the report says 3 of 5 passed. The run it also lists as failed, `a2.jsonl`, has a correct outcome. Its only oddity is that one step looks like the one before it.

**Symptom 2.** The five runs have costs of 0.010, 0.020, 0.030, unknown and 0.040. A teammate adds up the four known costs, divides by four, and gets a figure that does not match the report's mean.

**Symptom 3.** Reading `a3.jsonl` by hand, you see that the run first went wrong at step 2. The report says the first wrong step is 4. Your hand reading says 2.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line responsible. Do this before you change any code.
2. Fix the three faults. Change as little as you can.
3. Run `python buggy_report.py data` again.

**When all three are fixed, you should see:** `passed 4/5`, a mean cost of `0.0250`, and a first wrong step of `2` for `a3.jsonl`. `a2.jsonl` should no longer be listed as failed. Your cost line should also say how many runs had an unknown cost and were left out (the exact wording is yours).

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

Then compare your work with `solution.md`.

---

## Part C — a router score that cannot be right (added 2026-11)

**Cost:** none. No API call, no file, standard library only. The data is inside the script and is invented.

**Time:** about 15 minutes.

A colleague wrote a small router eval and says it is finished. It has **1 planted fault**. Save as `buggy_router.py`:

```python
"""Router eval. Learning prototype."""
CASES = [
    # (expected_tool, expected_args, first call the agent made; None = no tool called)
    ("lookup_ticket", {"id": "T-1"}, ("lookup_ticket", {"id": "T-1"})),
    ("lookup_ticket", {"id": "T-2"}, ("lookup_ticket", {"id": "T-2-X"})),
    ("post_reply", {"id": "T-3"}, ("lookup_ticket", {"id": "T-3"})),
    ("list_tickets", {"status": "open"}, ("list_tickets", {"status": "open"})),
    (None, {}, None),
    (None, {}, ("list_tickets", {"status": "open"})),
]

def score(cases):
    tool_ok = arg_ok = 0
    for expected_tool, expected_args, first in cases:
        chosen = first[0] if first else None
        args = first[1] if first else {}
        if chosen == expected_tool:
            tool_ok += 1
        if all(args.get(k) == v for k, v in expected_args.items()):
            arg_ok += 1
    return tool_ok, arg_ok

tool_ok, arg_ok = score(CASES)
print(f"selection {tool_ok}/{len(CASES)}  arguments {arg_ok}/{len(CASES)}")
```

```bash
python buggy_router.py
```

You see:

```text
selection 4/6  arguments 5/6
```

**Symptom 4.** The report says arguments 5/6, which is higher than selection 4/6. A teammate reading the report concludes that arguments are the strong side and the tool descriptions are the problem.

**Your task.** Write one sentence naming the cause and the line responsible, then fix it with as little change as you can. **When fixed, you should see:** selection `4/6` unchanged, and arguments `2/3`. Write down which numbered common mistake from `lesson.md` section 8 it matches. Then compare with `solution.md`.

---

## Part D — a tree report and a verdict that cannot both be right (added 2026-11, deepening)

**Cost:** none. No API call, no file, standard library only. The data is inside the script and is invented.

**Time:** about 20 minutes.

A colleague wrote a small report for a subagent run and for a before-and-after comparison, and says it is finished. It has **2 planted faults**. The rows come from an older SDK version. Save as `buggy_tree.py`:

```python
"""Tree and verdict report. Learning prototype."""
import math
from collections import defaultdict

ROWS = [  # (parent, tool, input, id); parent None = the main agent
    (None, "Task", {"subagent_type": "code-reviewer", "prompt": "Review a.py"}, "T1"),
    ("T1", "Grep", {"pattern": "TODO"}, "c1"),
    ("T1", "Read", {"file_path": "a.py"}, "c2"),
    (None, "Read", {"file_path": "README.md"}, "c3"),
]
BEFORE = [0.4, 0.6, 0.2, 0.8, 0.4, 0.6]   # one pass rate per task, averaged over the repeats
AFTER = [0.8, 0.6, 0.2, 0.8, 0.8, 0.4]

def build_spawns(rows):
    return {cid: inp.get("subagent_type")
            for _, tool, inp, cid in rows if tool == "Agent"}

def per_agent(rows, spawns):
    counts = defaultdict(int)
    for parent, _, _, _ in rows:
        who = "main" if parent is None else spawns.get(parent, "unknown")
        counts[who] += 1
    return dict(counts)

def paired_ci(before, after):
    d = [a - b for b, a in zip(before, after)]
    n = len(d)
    mean = sum(d) / n
    var = sum((x - mean) ** 2 for x in d) / (n - 1)
    se = math.sqrt(var / n)
    return mean, mean - 1.96 * se, mean + 1.96 * se

def verdict(mean, low, high):
    return "improved" if mean > 0 else "worse"

print(per_agent(ROWS, build_spawns(ROWS)))
mean, low, high = paired_ci(BEFORE, AFTER)
print(f"mean change {mean:+.2f}, 95% CI [{low:+.2f}, {high:+.2f}]")
print(verdict(mean, low, high))
```

```bash
python buggy_tree.py
```

You see:

```text
{'main': 2, 'unknown': 2}
mean change +0.10, 95% CI [-0.10, +0.30]
improved
```

**Symptom 5.** The two steps that ran inside the code reviewer subagent are listed under `unknown`, although the data contains the call that started it. A teammate reads the report and concludes the recorder is losing the subagent's identity.

**Symptom 6.** A teammate pastes the last line, `improved`, into a status update. The line above it shows an interval that runs from below zero to above zero.

**Your task.** For each symptom write one sentence naming the cause and the line responsible. Fix both with as little change as you can. **When fixed, you should see:** the first line `{'main': 2, 'code-reviewer': 2}`, the second line unchanged, and a last line that does not say the change improved (the exact wording is yours). Write down which numbered common mistake from `lesson.md` section 8 each fault matches. Then compare with `solution.md`.
