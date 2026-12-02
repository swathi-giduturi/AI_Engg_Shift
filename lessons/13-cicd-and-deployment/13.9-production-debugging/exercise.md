# 13.9 Solo exercise — build the diagnosis tool, then close an incident

Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `ex_kit.py`, `check_exercise.py` and the outputs stated for them.

You will write a trace analyser from a blank file, use it to diagnose a failure you have not seen before, and leave behind a runbook entry, an incident review and a regression task. The lab used a tool timeout. This failure is different.

**Time:** about 2 to 3 hours.

**Cost:** none. Everything runs offline on synthetic data. No API key is needed.

**Do not open `solution.md` until you have graded yourself with `rubric.md`.**

---

## The situation

An order-support agent is deployed. Release 3.2.0 went out at 13:00. The error-rate alert fired shortly after. You have the recorded traces in the same line-per-span format as the lab: one JSON object per line with `trace`, `version`, `time`, `seq`, `span`, `name`, `ok`, `ms` and `err`. All data is synthetic. Rows from the same trace share one `time` (a zero-padded `HH:MM` string).

Release notes for 3.2.0 (made up):

```text
Release 3.2.0
- The agent now forces the lookup_order tool on every request, so that it
  always checks the order before answering.
- Bumped the logging library.
```

---

## Setup

Use a fresh folder and the Python 3.10+ virtual environment from the lab. Save the two files below. They are your check kit. Read them only as far as you need: `ex_kit.py` builds the trace file, and `check_exercise.py` tests your work.

`ex_kit.py`:

```python
"""ex_kit.py - synthetic traces and a mock agent for the 13.9 exercise."""
import json

LLM = "claude_code.llm_request"
TOOL = "claude_code.tool"


def _time(minutes):
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def _add(rows, trace, version, minutes, spans):
    for seq, (span, name, ok, ms, err) in enumerate(spans, start=1):
        rows.append({"trace": trace, "version": version, "time": _time(minutes),
                     "seq": seq, "span": span, "name": name,
                     "ok": ok, "ms": ms, "err": err})


def build_rows():
    rows = []
    base = 12 * 60 + 45
    for i in range(20):
        _add(rows, f"x-ok{i:02d}", "3.1.4", base + i, [
            (LLM, "", True, 900, ""),
            (TOOL, "lookup_order", True, 300, ""),
            (LLM, "", True, 1200, ""),
        ])
    for i, m in enumerate([12 * 60 + 41, 12 * 60 + 42, 12 * 60 + 43]):
        _add(rows, f"x-rl{i:02d}", "3.1.4", m,
             [(LLM, "", False, 3000, "rate_limit_error")])
    for j in range(14):
        _add(rows, f"x-bad{j:02d}", "3.2.0", 13 * 60 + j,
             [(LLM, "", False, 120, "invalid_request_error")])
    return rows


def write(path="ex_traces.jsonl"):
    with open(path, "w") as f:
        for row in build_rows():
            f.write(json.dumps(row) + "\n")


def answer(question, version):
    """Mock agent. No model, no cost."""
    if version == "3.2.0":
        return "Sorry, something went wrong. Please try again later."
    if "A100" in question:
        return "Order A100 is delivered and cost 40.00."
    return "I could not find that order."


if __name__ == "__main__":
    write()
    print("wrote ex_traces.jsonl")
```

`check_exercise.py`:

```python
"""check_exercise.py - checks diagnose.py and prod-inc-002.json."""
import json
import os
import tempfile

import ex_kit

LLM = ex_kit.LLM
BAD400 = (LLM, "", "invalid_request_error")
BAD429 = (LLM, "", "rate_limit_error")
ok_all = []


def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    ok_all.append(bool(ok))


try:
    import diagnose
except Exception as exc:
    raise SystemExit(f"FAIL cannot import diagnose.py: {exc!r}")

rows = ex_kit.build_rows()

with tempfile.TemporaryDirectory() as d:
    p = os.path.join(d, "t.jsonl")
    good = {"trace": "t-1", "version": "1", "seq": 1, "span": LLM,
            "name": "", "ok": True, "ms": 5}
    with open(p, "w") as f:
        f.write(json.dumps(good) + "\n")
        f.write("{not json\n")
        f.write("\n")
        f.write(json.dumps({"trace": "t-2"}) + "\n")
        f.write(json.dumps(dict(good, trace="t-3")) + "\n")
    loaded, skipped = diagnose.load_rows(p)
    check("load_rows keeps 2 good rows and counts 2 bad lines", len(loaded) == 2 and skipped == 2)

rep = diagnose.analyse(rows)
check("by_version", rep["by_version"] == {
    "3.1.4": {"traces": 23, "failed": 3},
    "3.2.0": {"traces": 14, "failed": 14}})
check("first_bad counts", rep["first_bad"] == {BAD400: 14, BAD429: 3})
check("one_release_keys", rep["one_release_keys"] == {BAD400: "3.2.0", BAD429: "3.1.4"})
check("top_key_median_ms is (failing, passing) = (120, 1050)",
      rep["top_key_median_ms"] is not None
      and tuple(rep["top_key_median_ms"]) == (120, 1050))

check("filter_window(None, None) keeps every row",
      len(diagnose.filter_window(rows, None, None)) == len(rows))
win = diagnose.filter_window(rows, "13:00", "13:13")
rep2 = diagnose.analyse(win)
check("window 13:00-13:13 by_version", rep2["by_version"] == {
    "3.1.4": {"traces": 5, "failed": 0},
    "3.2.0": {"traces": 14, "failed": 14}})

empty = diagnose.analyse([])
check("analyse([]) does not crash and returns empty results",
      empty["by_version"] == {} and empty["first_bad"] == {}
      and empty["top_key_median_ms"] is None)

# The evaluation task
try:
    task = json.load(open("prod-inc-002.json"))
except Exception as exc:
    task = None
    check(f"prod-inc-002.json loads ({exc!r})", False)

if task is not None:
    allowed = {"id", "source", "set", "input", "setup",
               "must_contain", "must_not_contain", "trials"}
    check("task has exactly the allowed fields", set(task) == allowed)
    check("task set is 'regression'", task.get("set") == "regression")
    check("task trials >= 3", isinstance(task.get("trials"), int) and task["trials"] >= 3)
    check("task input mentions the synthetic order A100", "A100" in task.get("input", ""))
    text = json.dumps(task)
    check("no '@' or 'sk-' in the task text", "@" not in text and "sk-" not in text)
    must = task.get("must_contain", [])
    must_not = task.get("must_not_contain", [])

    def grade(out):
        return (bool(must) and all(s in out for s in must)
                and not any(s in out for s in must_not))

    n = task.get("trials", 0) if isinstance(task.get("trials"), int) else 0
    broken = [grade(ex_kit.answer(task.get("input", ""), "3.2.0")) for _ in range(n)]
    fixed = [grade(ex_kit.answer(task.get("input", ""), "3.2.1")) for _ in range(n)]
    old = [grade(ex_kit.answer(task.get("input", ""), "3.1.4")) for _ in range(n)]
    check("task FAILS on broken 3.2.0 in every trial", n > 0 and not any(broken))
    check("task PASSES on fixed 3.2.1 in every trial", n > 0 and all(fixed))
    check("task PASSES on old 3.1.4 in every trial", n > 0 and all(old))

print("\nAll checks passed." if all(ok_all) else "\nSome checks failed.")
```

Generate the trace file: `python ex_kit.py`.

---

## Part A — write `diagnose.py` from a blank file

This is the main coding task. Do not copy the lab's `first_bad.py`. Write a module that others can import.

**Required functions** (the check kit calls these by name):

| Function | Behaviour |
|---|---|
| `load_rows(path)` | Return `(rows, skipped)`. Read one JSON object per line. Ignore blank lines. Count and skip any line that is not valid JSON, is not an object, or lacks any of `trace`, `version`, `seq`, `span`, `name`, `ok`, `ms`. |
| `filter_window(rows, start, end)` | Return the rows whose `time` is between `start` and `end` inclusive, as `"HH:MM"` strings. `None` means no limit on that side. Both `None` returns all rows. A row with no `time` is dropped when either limit is given. |
| `analyse(rows)` | Return a dict with the four keys below. |

`analyse` returns:

- `"by_version"`: `{version: {"traces": n, "failed": n}}`. A trace counts as failed if any span has `ok` false.
- `"first_bad"`: `{(span, name, err): count}`. For every failing trace, take its **earliest** failed span (order by `seq`) and count its key. Use `""` when `err` is missing.
- `"one_release_keys"`: `{key: version}` for every first-bad key that appears on exactly one version.
- `"top_key_median_ms"`: take the most common first-bad key. Return `(failing_median, passing_median)`. The first is the median `ms` of that key's first-bad spans. The second is the median `ms` of every span with the same `span` and `name`, taken only from traces that have no failed span at all. If no first-bad key exists, return `None`. If there are no passing spans of that kind, the second value is `None`.

**Command line.** When run as a script:

```bash
python diagnose.py ex_traces.jsonl
python diagnose.py ex_traces.jsonl --from 13:00 --to 13:13
```

it must print a readable report with these four parts: traces per release with the failure rate as a percentage, the counted first-bad spans, the keys that appear on only one release, and the median comparison. It must also report how many lines were skipped, if any. A missing file must print one clear message to standard error and exit with code 2, not a traceback.

**Constraints**

- Standard library only.
- Importing `diagnose` must not run the report. Put the script part under `if __name__ == "__main__":`.
- The analysis functions must not print and must not read files. Only `load_rows` reads, and only `main` prints.
- Choose the first bad span by `seq`, not by file order, and not by the last failure.
- No secret or real data appears anywhere.

---

## Part B — diagnose, in `notes-inc-002.md`

Use your tool on `ex_traces.jsonl`. Write notes in the order of the diagnosis loop. Each item is one to three lines.

1. **Symptom** and the time of the alert.
2. **Triage** you would do first, and what you would save before doing it.
3. **Scope:** failure rate per release. Run the tool once on the full file and once with `--from 13:00 --to 13:13`. Say what the window changes about what you can conclude.
4. **First bad span:** which span, how long it takes, and what the error type is.
5. **What, why, where.**
6. **Two hypotheses.** One must be a cause outside your release. One must be about the release.
7. **A test** with mutually exclusive outcomes. Write what each result would mean before you read the result. Name the risk of the test.
8. **Result** and **root cause.** Reread the lesson's section 4, "A 400 that started right after a release", for how to read a 400 that follows a release (it is a heuristic: a 400 can also mean a spend limit). Say what part of your conclusion came from the traces, and what part came from the release notes or other knowledge.
9. **The other first-bad key.** Your tool will flag a second key as appearing on one release only. Say what it is and decide, with a reason, whether it is part of this incident.

---

## Part C — leave three things behind

1. `runbook-order-agent.md`: a runbook entry in the lesson's shape (title, alert name, symptom, confirm in traces, first mitigation, root-cause checks, who to tell, verify recovery, links, last tested). The "Confirm in traces" line must give the error type and the typical duration, and must say how to tell this failure from the other first-bad key your tool flags.
2. `incident-002.md`: a short blameless incident review with a summary, impact, root cause and trigger, timeline, lessons learned (went well, went poorly, got lucky) and at least three action items. Each action item has a type, a priority, one owner (a role, not a person) and a tracking reference. At least one must be of type `prevent` and at least one of type `detect`.
3. `prod-inc-002.json`: an evaluation task with exactly these fields: `id`, `source`, `set`, `input`, `setup`, `must_contain` (list), `must_not_contain` (list), `trials`. The `set` is `regression`. Use `ex_kit.answer(question, version)` as the agent: version `"3.2.0"` is the broken release, `"3.2.1"` is the fix, `"3.1.4"` is the old release. Pass criteria describe the outcome of the final answer.

---

## Part D — run-health tooling for agent failure modes (added 2026-11, deepening)

**Extra time:** about 1.5 hours. **Cost:** none. Offline, standard library only, synthetic data. Do Parts A to C first.

Parts A to C found a failure from span errors. This part covers failures that need no code change on your side or that no span marks as failed: runaway loops, soft budget caps, API error kinds, and traces a sampling policy may drop. You write `fleet.py` from a blank file. It works on two files: one JSON object per line of finished runs, and one of API error events. The field names are this exercise's own.

Save the check kit as `ex_kit_d.py`:

```python
"""ex_kit_d.py - synthetic runs, API error events and traces for Part D."""
import json

BUDGET = 1.00


def build_runs():
    runs = []

    def add(rel, i, subtype, turns, cost):
        r = {"session_id": f"s-{rel}-{i:02d}", "release": rel,
             "subtype": subtype, "num_turns": turns, "total_cost_usd": cost}
        if subtype == "success":
            r["result"] = "Done"
        runs.append(r)

    for i in range(8):
        add("5.0.0", i, "success", 4, 0.10)
    add("5.0.0", 8, "error_max_turns", 30, 0.60)
    add("5.0.0", 9, "error_during_execution", 0, None)
    for i in range(4):
        add("5.1.0", i, "success", 4, 0.10)
    for i in range(4, 9):
        add("5.1.0", i, "error_max_turns", 30, 0.60)
    add("5.1.0", 9, "error_max_budget_usd", 12, 1.07)
    return runs


def build_events():
    return [
        {"status": 404, "error_type": "not_found_error", "error_code": None,
         "message": "model not found", "request_id": "req_a1"},
        {"status": 400, "error_type": "invalid_request_error", "error_code": None,
         "message": "This model does not support assistant message prefill.",
         "request_id": "req_a2"},
        {"status": 429, "error_type": "rate_limit_error",
         "error_code": "enforced_spend_limit_reached",
         "message": "spend limit", "request_id": "req_a3"},
        {"status": 429, "error_type": "rate_limit_error", "error_code": None,
         "message": "slow down", "request_id": "req_a4"},
        {"status": None, "error_type": None, "error_code": None,
         "message": "connection failed"},
        {"status": 529, "error_type": "overloaded_error", "error_code": None,
         "message": "overloaded", "request_id": "req_a5"},
        {"status": 401, "error_type": "authentication_error", "error_code": None,
         "message": "key problem", "request_id": "req_a6"},
    ]


def write(runs_path="runs.jsonl", events_path="events.jsonl"):
    for path, rows in ((runs_path, build_runs()), (events_path, build_events())):
        with open(path, "w") as f:
            for row in rows:
                f.write(json.dumps(row) + "\n")


if __name__ == "__main__":
    write()
    print("wrote runs.jsonl and events.jsonl")
```

Save the checker as `check_part_d.py`:

```python
"""check_part_d.py - checks fleet.py."""
import os
import tempfile

import ex_kit_d as kit

results = []


def check(label, ok):
    print(("PASS " if ok else "FAIL ") + label)
    results.append(bool(ok))


try:
    import fleet
except Exception as exc:
    raise SystemExit(f"FAIL cannot import fleet.py: {exc!r}")

runs, events = kit.build_runs(), kit.build_events()

with tempfile.TemporaryDirectory() as d:
    rp, ep = os.path.join(d, "r.jsonl"), os.path.join(d, "e.jsonl")
    kit.write(rp, ep)
    check("load_jsonl reads 20 runs and 7 events",
          len(fleet.load_jsonl(rp)) == 20 and len(fleet.load_jsonl(ep)) == 7)

sh = fleet.subtype_shares(runs)
rounded = {rel: {k: round(v, 3) for k, v in s.items()} for rel, s in sh.items()}
check("subtype_shares", rounded == {
    "5.0.0": {"success": 0.8, "error_max_turns": 0.1, "error_during_execution": 0.1},
    "5.1.0": {"success": 0.4, "error_max_turns": 0.5, "error_max_budget_usd": 0.1}})
check("runaway_releases at 0.2", fleet.runaway_releases(runs, 0.2) == ["5.1.0"])
check("runaway_releases at 0.05", fleet.runaway_releases(runs, 0.05) == ["5.0.0", "5.1.0"])
check("runaway_releases at 0.9", fleet.runaway_releases(runs, 0.9) == [])
check("over_budget at 1.00", fleet.over_budget(runs, kit.BUDGET) == ["s-5.1.0-09"])
check("over_budget at 0.50 skips the run with no cost and does not crash",
      len(fleet.over_budget(runs, 0.5)) == 7)
cost = {k: round(v, 2) for k, v in fleet.cost_per_release(runs).items()}
check("cost_per_release", cost == {"5.0.0": 1.4, "5.1.0": 4.47})

want = ["not_found", "bad_request", "spend_cap", "rate_limit",
        "connection", "overloaded", "other"]
check("classify_event on 7 events", [fleet.classify_event(e) for e in events] == want)
check("retry_worth_it",
      [fleet.retry_worth_it(c) for c in
       ("rate_limit", "overloaded", "connection", "spend_cap", "bad_request", "not_found")]
      == [True, True, True, False, False, False])
check("log_line with a request id",
      fleet.log_line(events[2]) == "spend_cap status=429 request_id=req_a3")
check("log_line for a connection failure has no id",
      fleet.log_line(events[4]) == "connection status=- request_id=none")
check("keep_trace error and slow",
      fleet.keep_trace({"status": "ERROR", "ms": 6000, "flag": False}) == ["errors", "slow"])
check("keep_trace flagged OK trace",
      fleet.keep_trace({"status": "OK", "ms": 100, "flag": True}) == ["flagged"])
check("keep_trace plain OK trace", fleet.keep_trace({"status": "OK", "ms": 100, "flag": False}) == [])

print("\nAll checks passed." if all(results) else "\nSome checks failed.")
```

Generate the files: `python ex_kit_d.py`.

**Required functions** (the checker calls them by name):

| Function | Behaviour |
|---|---|
| `load_jsonl(path)` | Return a list of dicts, one per non-blank line. |
| `subtype_shares(runs)` | `{release: {subtype: share}}`. A share is the count of that subtype divided by all runs of that release. |
| `runaway_releases(runs, threshold)` | Sorted list of releases whose `error_max_turns` share is at least `threshold`. |
| `over_budget(runs, cap)` | `session_id` of every run whose `total_cost_usd` is above `cap`, in file order. A cost of `None` is skipped, not treated as zero cost or as an error. |
| `cost_per_release(runs)` | `{release: total cost}` over runs that have a cost. A release with only `None` costs still appears, with `0.0`. |
| `classify_event(event)` | One of `connection`, `spend_cap`, `rate_limit`, `not_found`, `bad_request`, `overloaded`, `other`. No `status` means `connection`. A 429 with `error_code` `enforced_spend_limit_reached` is `spend_cap` and must be tested before the general 429 case. |
| `retry_worth_it(category)` | `True` for `rate_limit`, `overloaded`, `connection`. `False` for `spend_cap`, `bad_request`, `not_found`. For any other category, choose a default and write one sentence in `notes-d.md` saying why. |
| `log_line(event)` | `"<category> status=<status or -> request_id=<id or none>"`. |
| `keep_trace(trace)` | A trace is a dict with `status`, `ms`, `flag`. Return the list of matching reasons, in this order: `errors` (status is `"ERROR"`), `slow` (`ms` above 5000), `flagged` (`flag` is true). An empty list means drop. |

**Command line.** `python fleet.py runs.jsonl events.jsonl --threshold 0.2 --budget 1.00` prints: the subtype shares per release as percentages, the runaway releases, the over-budget runs, the cost per release, and one `log_line` for each event. A missing file prints one message to standard error and exits with code 2.

**Constraints**

- Standard library only. Importing `fleet` runs nothing.
- The analysis functions do not print and do not read files.
- A connection failure has no response, so never invent a request ID for it.
- Do not read `result` on a run unless its `subtype` is `success`.
- No real data, key or address.

**Written part, in `notes-d.md`** (each item one to three lines):

1. Run your tool. Release 5.1.0 shows a high `error_max_turns` share. Write the first check, the mitigation, and which two caps you would set. Say why the budget cap does not guarantee spend stays under the figure.
2. Which `keep_trace` reason would drop a trace whose spans are all OK but whose answer is wrong? What would you add, and what is the limit of that addition?
3. For the 404 event: name two causes and the first check for each. One must depend on a date.
4. Write the postmortem question that mirrors Anthropic's own postmortem, and say how you would answer it for a loop that no alert caught.
5. Name the four incident roles and say which one may change the system.

**How to check Part D**

```bash
python ex_kit_d.py
python check_part_d.py
```

Every line should start with `PASS` and the last line should say `All checks passed.` The checker cannot judge `notes-d.md`; use `rubric.md` (items M13 to M15 and Q11 to Q13).

---

## How to check it works

```bash
python ex_kit.py
python check_exercise.py
```

Every line of the output should start with `PASS`, and the last line should say `All checks passed.`

Then run `python diagnose.py ex_traces.jsonl` and read your own report. Without looking at the numbers in this file, the report should make the story obvious to someone who has not seen the data. Expected spot checks: release 3.2.0 shows 14 of 14 failed (100.0%) and 3.1.4 shows 3 of 23 failed (13.0%).

The check kit cannot judge Part B and Part C's writing. Use `rubric.md` for those.

Then grade yourself with `rubric.md`, and only then read `solution.md`.
