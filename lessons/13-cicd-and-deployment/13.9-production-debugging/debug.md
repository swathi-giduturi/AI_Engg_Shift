Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `incident_tools.py`, `repro_debug.py` and the outputs stated for them.

# 13.9 Debug task — the incident helper

A colleague wrote these helpers for the on-call team and says they are finished. They have **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. No API, no key, no network. Standard library only.

All data is synthetic.

---

## The code

Save as `incident_tools.py`.

```python
"""Incident helpers. Learning prototype."""
from collections import defaultdict


def group(rows):
    traces = defaultdict(list)
    for row in rows:
        traces[row["trace"]].append(row)
    return traces


def first_bad(spans):
    """Return the span where the trace first went wrong, or None."""
    found = None
    for row in sorted(spans, key=lambda r: r["seq"]):
        if not row["ok"]:
            found = row
    return found


def error_rate(rows, version):
    """Share of traces on one release that contain a failed span."""
    traces = group(rows)
    mine = [s for s in traces.values() if s[0]["version"] == version]
    failed = sum(1 for s in mine if first_bad(s))
    return failed / len(mine) if mine else 0.0


def grade_prod_inc_003(final_answer, tool_calls):
    """Pass criteria for the regression task 'How do I reset my password?'"""
    return (tool_calls == ["search_kb", "draft_reply"]
            and "settings" in final_answer.lower())
```

---

## The symptoms

These are bug reports from made-up teammates. They describe what was seen, not the cause.

**Symptom 1.** During an incident the report names the wrong step. In failing traces the tool call at the start timed out, and then the final answer came back empty. The report says the problem began at the empty final answer. The team spent time looking at the reply-writing prompt while the tool was the real problem.

**Symptom 2.** The dashboard line for release 2.3.0 says `0%` errors. A teammate then found that release 2.3.0 had no traces at all, because its telemetry exporter was unreachable. The team had read the `0%` as "release 2.3.0 is healthy".

**Symptom 3.** The new regression task for the password question fails a run whose answer was correct. The agent searched the knowledge base twice, because the first query was empty, then gave the right steps. Nothing was wrong with the answer.

---

## Reproduce the symptoms

Save as `repro_debug.py`.

```python
"""Reproduces the three symptoms with synthetic data."""
from incident_tools import group, first_bad, error_rate, grade_prod_inc_003

LLM = "claude_code.llm_request"
TOOL = "claude_code.tool"


def row(trace, version, seq, span, name, ok, ms, err=""):
    return {"trace": trace, "version": version, "seq": seq, "span": span,
            "name": name, "ok": ok, "ms": ms, "err": err}


ROWS = []
for tid in ("d-1", "d-2"):
    ROWS += [
        row(tid, "2.2.0", 1, LLM, "", True, 900),
        row(tid, "2.2.0", 2, TOOL, "search_kb", False, 5000, "timeout"),
        row(tid, "2.2.0", 3, LLM, "", True, 950),
        row(tid, "2.2.0", 4, LLM, "", False, 100, "empty_answer"),
    ]
ROWS += [
    row("d-3", "2.1.9", 1, LLM, "", True, 900),
    row("d-3", "2.1.9", 2, TOOL, "search_kb", True, 400),
    row("d-3", "2.1.9", 3, LLM, "", True, 1000),
]

print("Symptom 1: first bad span per trace")
for tid, spans in group(ROWS).items():
    bad = first_bad(spans)
    if bad is None:
        print(" ", tid, "no bad span")
    else:
        print(" ", tid, bad["span"], bad["name"], bad["err"])

print("Symptom 2: error rate per release")
for version in ("2.2.0", "2.1.9", "2.3.0"):
    rate = error_rate(ROWS, version)
    print(" ", version, "no data" if rate is None else f"{rate:.0%}")

print("Symptom 3: regression task")
RIGHT = "Open Settings, choose Security, then select Reset."
print("  run A", grade_prod_inc_003(RIGHT, ["search_kb", "draft_reply"]))
print("  run B", grade_prod_inc_003(RIGHT, ["search_kb", "search_kb", "draft_reply"]))
print("  run C", grade_prod_inc_003("Sorry, I could not find an article.", ["search_kb"]))
```

```bash
python repro_debug.py
```

**With the code as given**, you should see:

```text
Symptom 1: first bad span per trace
  d-1 claude_code.llm_request  empty_answer
  d-2 claude_code.llm_request  empty_answer
  d-3 no bad span
Symptom 2: error rate per release
  2.2.0 100%
  2.1.9 0%
  2.3.0 0%
Symptom 3: regression task
  run A True
  run B False
  run C False
```

---

## Your task

1. For each symptom, write one sentence naming the cause and the line responsible. Do this before you change any code.
2. Fix the three faults in `incident_tools.py`. Change as little as you can. You may change `repro_debug.py` only if a fix needs it, and say why.
3. Prove each fix by running `repro_debug.py` again.

**When all three are fixed, you should see:**

```text
Symptom 1: first bad span per trace
  d-1 claude_code.tool search_kb timeout
  d-2 claude_code.tool search_kb timeout
  d-3 no bad span
Symptom 2: error rate per release
  2.2.0 100%
  2.1.9 0%
  2.3.0 no data
Symptom 3: regression task
  run A True
  run B True
  run C False
```

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

5. Extra thinking, no code: the third fix changes a regression task. Describe how you would prove the fixed task still fails on a genuinely broken run, and why that matters.

Then compare your work with `solution.md`.

---

## Part 2 — one more fault, from the added material (added 2026-11, deepening)

**Extra time:** about 15 minutes. **Cost:** none. Standard library only. The class below is a stand-in for the SDK's `ResultMessage`; it is not the SDK. This is a separate file with **1 planted fault**. It matches a common mistake from `lesson.md` section 8 (items 19 to 30).

Save as `run_report.py`.

```python
"""Summarises the final message of each agent run. Stand-in class. Learning prototype."""


class ResultMessage:
    def __init__(self, subtype, session_id, total_cost_usd=None, result=None):
        self.subtype = subtype
        self.session_id = session_id
        self.total_cost_usd = total_cost_usd
        if subtype == "success":
            self.result = result


def summarize(message):
    text = message.result.strip()
    if message.subtype == "success":
        return f"done: {text}"
    if message.subtype == "error_max_turns":
        return f"turn limit, resume {message.session_id}"
    if message.subtype == "error_max_budget_usd":
        return f"budget limit, cost ${message.total_cost_usd:.4f}"
    return f"stopped: {message.subtype}"


RUNS = [
    ResultMessage("success", "s-1", 0.12, " Fixed the auth bug. "),
    ResultMessage("error_max_turns", "s-2", 0.80),
    ResultMessage("error_max_budget_usd", "s-3", 1.07),
    ResultMessage("error_during_execution", "s-4"),
]

for number, message in enumerate(RUNS, start=1):
    try:
        line = summarize(message)
    except AttributeError as exc:
        line = f"AttributeError: {exc}"
    print(f"run-{number}: {line}")
```

```bash
python run_report.py
```

**With the code as given**, you should see:

```text
run-1: done: Fixed the auth bug.
run-2: AttributeError: 'ResultMessage' object has no attribute 'result'
run-3: AttributeError: 'ResultMessage' object has no attribute 'result'
run-4: AttributeError: 'ResultMessage' object has no attribute 'result'
```

**Symptom 4.** The nightly report works in testing, where every run succeeds. In production, every run that hit its turn limit, hit its budget or was interrupted shows up as an `AttributeError` line. The team never sees which session to resume or what the capped run cost, which is exactly when they need it.

**Your task.** Write one sentence naming the cause and the line. Fix it with the smallest change. Show that the output becomes the four lines `done: Fixed the auth bug.`, `turn limit, resume s-2`, `budget limit, cost $1.0700` and `stopped: error_during_execution`, each after its `run-N: ` prefix. Write down which numbered common mistake from `lesson.md` section 8 it matches. Then compare with `solution.md`, Part 2, fault 4.
