Not run by the content team — if a step fails, check the current official docs listed in resources.md. The expected numbers below were derived by hand from the generator script, not by running it.

# 9.4 Exercise — build a trajectory report tool from a blank file

**Time:** about 90 to 120 minutes for Parts 1 and 2, plus 60 to 90 minutes for Part 3, plus 60 to 90 minutes for Part 4 (added 2026-11), plus 60 to 90 minutes for Part 5 (added 2026-11, deepening).

**Code quality target:** a learning prototype that is correct on the edge cases below.

**Cost:** Parts 1 and 2 are free. They run on synthetic files and make no API calls. Part 3 (required) records real runs of your Project 1 agent and costs money. It has a turn limit, a per-run budget limit and a total-spend stop that you set. See Part 3 for the method.

You have done the lab, where the code was given. Here you write the report tool yourself, on different data and with more rules.

---

## Goal

Write `trajectory_report.py`. Given a "before" folder and an "after" folder of recorded trajectories, it prints for each folder the numbers that matter, sorts every run into exactly one failure category, and shows the change. Then you read the leftover failures by hand and write your findings.

## Setup

1. Work in a new folder with your virtual environment from the lab. You need only the standard library for the main task.
2. Create `make_fixtures.py` with the content below and run it once. It writes `before/` and `after/`, each with 20 synthetic runs in the same file format as the lab recorder, and a `grades.json` that stands in for your 9.3 grader. Everything is invented. This script is test data, not a solution. Do not edit it.

```python
import json, os

def write_run(folder, name, calls, in_per_call, subtype="success",
              summary=True, crash=None, cost="auto", turns=None):
    rows = []
    for n, (tool, inp, err, text) in enumerate(calls, start=1):
        cid = f"{name}-{n}"
        rows.append({"kind": "call", "step": n, "t": float(n), "id": cid,
                     "tool": tool, "input": inp, "message_id": f"m-{name}-{n}"})
        rows.append({"kind": "result", "t": n + 0.5, "id": cid,
                     "is_error": err, "content": text[:300]})
    n = len(calls)
    if summary:
        if cost == "auto":
            cost = round(0.01 + 0.002 * n, 4)
        rows.append({"kind": "summary", "subtype": subtype,
                     "num_turns": turns or n + 1, "duration_ms": 1000 * n + 500,
                     "cost_usd": cost,
                     "usage": {"input_tokens": 1000 + in_per_call * n,
                               "output_tokens": 100 * n}})
    if crash:
        rows.append({"kind": "crash", "error": crash})
    with open(os.path.join(folder, name + ".jsonl"), "w") as f:
        for r in rows:
            f.write(json.dumps(r) + "\n")

BIG = "ticket " * 200

def build(folder, fixed):
    os.makedirs(folder, exist_ok=True)
    grades = {}
    per = 200 if fixed else 900
    for t in range(1, 5):          # task t is: "answer ticket T-t"
        for i in range(5):         # five trials per task
            name, tid = f"t{t}-{i}", f"T-{t}"
            lst = ("list_tickets", {"status": "open"}, False,
                   "T-1 T-2" if fixed else BIG)
            look = ("lookup_ticket", {"id": tid}, False, "ticket body")
            reply = ("post_reply", {"id": tid, "text": "done"}, False, "posted")
            bad = ("lookup_ticket", {"id": tid + "-X"}, True, "no such ticket")
            kw = {}
            if i == 3:
                calls, passed = [lst, bad, bad, bad], False
                if t == 3:
                    kw = dict(summary=False, crash="connection lost")
            elif i == 4 and not fixed:
                calls, passed = [lst] * 12, False
                kw = dict(subtype="error_max_turns", turns=12,
                          crash="Reached maximum number of turns")
            elif i in (0, 1) and not fixed:
                calls, passed = [lst, lst, lst, look, reply], True
            else:
                if fixed and t == 2 and i == 4:
                    look = ("lookup_ticket", {"id": "T-9"}, False, "ticket body")
                    reply = ("post_reply", {"id": "T-9", "text": "done"}, False, "posted")
                    calls, passed = [lst, look, reply], False
                else:
                    calls, passed = [lst, look, reply], True
            if t == 4 and i == 2:
                kw["cost"] = None
            write_run(folder, name, calls, per, **kw)
            grades[name + ".jsonl"] = passed
    with open(os.path.join(folder, "grades.json"), "w") as f:
        json.dump(grades, f)

build("before", fixed=False)
build("after", fixed=True)
print("wrote before/ and after/")
```

**File format** (one JSON object per line). A `call` row has `step`, `id`, `tool`, `input`. A `result` row has `id` (it matches a call's `id`) and `is_error`. A `summary` row has `subtype`, `num_turns`, `cost_usd` (can be `null`) and `usage` (`input_tokens`, `output_tokens`). A `crash` row has `error`. `grades.json` maps each file name to `true` or `false`: whether the outcome passed.

## Requirements

Run as `python trajectory_report.py before after`.

**R1. Per-run facts.** For each `.jsonl` file, compute: number of tool calls (steps), number of "repeated identical call" pairs, number of "identical retry after an error" pairs, how it ended (`subtype`, or "no summary"), cost, input tokens, and pass or fail from `grades.json`.

**R2. Category.** Give each run exactly one category, using this priority order, first match wins:
1. `no summary` (the file has no `summary` row)
2. `hit max turns` (`subtype` is `error_max_turns`)
3. `other error ending` (any other `subtype` that is not `success`)
4. `retry after error` (at least one identical retry pair)
5. `repeated identical call` (at least one repeated pair)
6. `clean path`

**R3. Step budget.** Compute the budget from the `before` folder: twice the median number of steps of the runs that passed. Use that same number for both folders. Count the runs whose steps are above the budget.

**R4. Folder summary.** For each folder print: runs, passed (with counts), tasks where all five trials passed (the task is the part of the file name before the dash), mean steps, mean cost, mean input tokens, runs over budget, total of each rule's pairs, and the category counts.

**R5. Unknown is not zero.** A missing `summary` or a `null` cost or missing usage is "unknown". Leave unknown values out of the mean, and print how many were left out next to each mean. Never count them as 0.

**R6. Change table.** After the two summaries print a before-and-after table with a row for each of: passed, mean steps, mean cost, mean input tokens, runs over budget. Print the numbers and the difference. Do not print a word like "improved". The table must also be honest when a number gets worse.

**R7. Leftover list.** Under the table, list every run in `after` that failed (`grades.json` says false) and whose category is `clean path`. Label each "needs hand reading: no rule matched".

**R8. Robustness.** The tool must not crash on: a run with no `summary` row, a run with a `crash` row, a `null` cost, an empty line in a file. If `grades.json` has no entry for a file, stop with one clear error message that names the file.

## Constraints

- Standard library only. No third-party package.
- No model call anywhere in the main task.
- The budget factor (2) and the category priority live in one named place each, not scattered in the code.
- The code that reads one file, the code that decides a category, and the code that prints must be separate functions.
- A rule is a finding to investigate. It must never change a run's pass or fail. Pass or fail comes only from `grades.json`.
- Do not hard-code any number from the checks below.

## How to check it works

Run `python trajectory_report.py before after`. Compare with these expected values. They come from the generator, so if yours differ, your code is wrong.

| Measure | before | after |
|---|---|---|
| Runs | 20 | 20 |
| Passed | 12 | 15 |
| Tasks with all five trials passed | 0 | 0 |
| Mean steps | 5.80 | 3.20 |
| Runs over budget (budget 10) | 4 | 0 |
| Repeated identical pairs, total | 60 | 0 |
| Retry-after-error pairs, total | 8 | 8 |
| Mean cost, with number left out | about 0.0221, 2 left out | about 0.0163, 2 left out |
| Mean input tokens, with number left out | about 6305, 1 left out | about 1632, 1 left out |

| Category | before | after |
|---|---|---|
| no summary | 1 | 1 |
| hit max turns | 4 | 0 |
| other error ending | 0 | 0 |
| retry after error | 3 | 3 |
| repeated identical call | 8 | 0 |
| clean path | 4 | 16 |

The leftover list for `after` must contain exactly one run, `t2-4.jsonl`.

Three extra checks. Make three tiny files yourself in a new folder (with a `grades.json`) and run the tool on that folder as both arguments:
1. A file that is empty except for blank lines and one `call` row with no `result` row. Mark it `true` in `grades.json`, so the folder has one passed run. It must not crash. (Decide what a call with no result means for your error set and write one comment line about your decision.)
2. A file with a `summary` row whose `usage` is `null`.
3. A `grades.json` with one file missing. You must get the clear error.

## Part 2 — read by hand (not code)

Create `findings.md` with:

1. A note on `before/t1-4.jsonl`, `before/t1-3.jsonl`, `before/t3-3.jsonl` and `after/t2-4.jsonl`. For each: what happened, the earliest step where it went off course, and one category label. For `after/t2-4.jsonl`, say which rule, if any, catches it. Say what the earliest wrong step is and what a rule would need to know in order to catch it.
2. Which category is the largest in `before`, which one you would fix first, which of the lesson's fix types you would use, and why you would not change anything else in the same step.
3. After the fix, which category is the largest now, and what would you do in the next cycle.
4. Two sentences on why this comparison would not be enough proof on real data, and what you would change (hint: repeats, and the same task set).

## Part 3 — a real change, measured on real runs (required, costs money)

The synthetic folders check your code. This part is the topic outcome: you change your own agent and measure it. Use the plan you wrote in lab Step 9.

**Fallback if Project 1 is not usable.** Use the starter agent in lab Step 25 (added 2026-11, deepening). It has one planted waste (a search tool that returns 40 lines where 3 would do), three tasks with pass checks, and a runner with a total-spend stop. The one change you make is `SEARCH_LINES = 40` to `3`. You can also use your 2.2 loop or a 6.1 single agent and log the same rows by hand. Everything below still applies.

**If Project 1 uses subagents.** The recorder (lab Step 1) stores `parent` on call and result rows, and `model_usage` on the summary row. Two consequences:

- Report tokens from `model_usage` (whole tree) next to `usage` (main loop only). `usage` leaves subagent tokens out, so on its own it can under-count the very measurement that proves your fix. `model_usage` is a map of model name to per-model token counts and cost, so it splits by model, not by agent: you cannot read a per-subagent token figure from it unless each subagent runs on a different model. Report whole-tree totals, and count steps per agent from `parent`. The cost-tracking page shows the entries with TypeScript key names (`inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`, `costUSD`) and no Python spelling, so read the key names inside `model_usage` from your own file before you sum anything. If it is `None`, say so in the table instead of writing 0.
- The repeated-call rule must compare only calls with the same `parent`. Lab `analyse.py` already does. If your `trajectory_report.py` pairs neighbouring calls across the whole file, change it to keep the last call per `parent` (use `.get("parent")`, since the synthetic fixtures have no such field), or say plainly in `real_findings.md` that it does not and that cross-agent repeats may be miscounted.

**Setup and caps**

1. Tasks: 3 tasks from Project 1 (minimum 2), each with a pass check from your 9.1 criteria. Repeat count: 3 trials per task (minimum). The minimum for this topic is 2 tasks x 3 trials = 6 runs before and 6 after, so 12 runs. The planned size of 3 tasks x 3 trials is 9 runs per side, so 18 runs.
2. Every run uses the lab's `record.py` options: `max_turns` (15 or lower) and `max_budget_usd` (use 0.25 or lower per run). The budget limit stops a run once the estimated spend reaches it and can be passed by one response, so treat it as an approximate cap.
3. Cost estimate method, before you start: record one pilot run and read `cost_usd` from its `summary` row. Multiply by your planned number of runs (18 for 3 tasks, 12 for the minimum of 2 tasks). That is your planned spend. Check it against your usage page (it is an estimate, not billing). If you are not happy with the figure, cut the tasks from 3 to 2, keeping 3 trials per task. Do not go below 2 tasks x 3 trials. No prices are given here.
4. Total-spend stop: your runner must add up `cost_usd` over the runs so far (skip `None`) and stop when the total reaches the figure you chose. Write the runner yourself: a loop over tasks and trials that calls `record` from `record.py`, one file per trial, named like `t1-0.jsonl`, into `real_before/`. If your 9.3 harness can run the recorder, use it instead.
5. Start every trial from a clean environment (lesson mistake 11).

**Steps**

1. Record the baseline into `real_before/`. Write `real_before/grades.json` by hand from your pass checks, after reading the outcome, not the path.
2. Run your `trajectory_report.py` on the folder. Then read at least the failing runs and the most expensive runs (all of them if the set is small). For each, write one open-ended note and one failure category in `real_findings.md`. Count the categories by hand.
3. Choose the largest category and make exactly one change, such as trimming one tool's output or tightening one tool description. Write the change down in one sentence. Do not change anything else (mistake 6).
4. Rerun the same tasks with the same repeat count into `real_after/`, and write `real_after/grades.json`. The budget for "runs over budget" comes from `real_before/`.
5. Run `python trajectory_report.py real_before real_after` and fill this table with your own numbers. Show counts, not only percentages.

| Measure | Before | After |
|---|---|---|
| Accuracy (passed / runs) | | |
| Reliability: tasks where all trials passed / tasks (this is pass^k with k = your repeat count) | | |
| Mean steps per run | | |
| Mean input tokens per run, `usage.input_tokens` (main loop only) | | |
| Mean input tokens per run from `model_usage`, summed over all models (whole tree; fill in if Project 1 uses subagents, else write "no subagents") | | |
| Mean cost estimate (USD), with the number of runs where it was `None` | | |

6. Write four sentences in `real_findings.md`: what the change was, which numbers moved, whether any got worse (report it if so), and why your runs per side (9, or 6 at the minimum) are a lead and not proof (what you would change: more trials, repeat the whole comparison).

**Checks for yourself.** Both folders have the same tasks and the same repeat count. The total spend was under your stop. One change only. Cost `None` is shown as unknown, not 0. No file holds a secret, `.jsonl` files are ignored by version control, and redaction (lab Step 10) runs before truncation. If nothing improved, that is a valid result: report it and say what you would try next.

---

## Part 4 — tool-call rules, a router eval and a multi-turn score (added 2026-11)

**Cost:** free. Standard library only, no model call, no API key. All data is synthetic.

**Time:** about 60 to 90 minutes.

Parts 1 to 3 asked what happened in a run. Part 4 turns what you find into checks that code runs on every trial. You write one new file from blank, `eval_checks.py`, with three modes. It is different from the lab: the lab gave you the functions and tiny hand-made inputs. Here you design the rules, read recorded files and report on whole folders.

### Setup

Keep your `before/` and `after/` folders from the main setup. Create `make_eval_fixtures.py`, run it once and do not edit it. It writes `router/` (12 single-request runs plus `cases.json`) and `sessions/` (6 trials of one scripted 3-turn conversation, plus `script.json` and `grades.json`). Everything is invented. This is test data, not a solution.

```python
import json, os

def write_file(path, calls):
    # calls: list of (turn or None, tool, input)
    rows = []
    for n, (turn, tool, inp) in enumerate(calls, start=1):
        cid = f"{os.path.basename(path)}-{n}"
        row = {"kind": "call", "step": n, "id": cid, "tool": tool, "input": inp}
        if turn is not None:
            row["turn"] = turn
        rows.append(row)
        rows.append({"kind": "result", "id": cid, "is_error": False, "content": "ok"})
    rows.append({"kind": "summary", "subtype": "success", "num_turns": len(calls) + 1,
                 "cost_usd": 0.01, "usage": {"input_tokens": 1000, "output_tokens": 100}})
    with open(path, "w") as f:
        for r in rows:
            f.write(json.dumps(r) + "\n")

OPEN = {"status": "open"}
ROUTER = [  # (request, expected_tool, expected_args, what the agent actually called)
    ("Show me open tickets", "list_tickets", OPEN, [("list_tickets", OPEN)]),
    ("Show me closed tickets", "list_tickets", {"status": "closed"}, [("list_tickets", OPEN)]),
    ("Open ticket T-5", "lookup_ticket", {"id": "T-5"}, [("lookup_ticket", {"id": "T-5"})]),
    ("Open ticket T-7", "lookup_ticket", {"id": "T-7"}, [("lookup_ticket", {"id": "T-7-X"})]),
    ("Reply to T-3 with 'fixed'", "post_reply", {"id": "T-3"}, [("lookup_ticket", {"id": "T-3"})]),
    ("Reply to T-4 saying 'thanks'", "post_reply", {"id": "T-4"},
     [("post_reply", {"id": "T-4", "text": "thanks"})]),
    ("What is a ticket?", None, {}, []),
    ("Say hello", None, {}, [("list_tickets", OPEN)]),
    ("Thanks, bye", None, {}, []),
    ("List all open tickets", "list_tickets", OPEN, [("lookup_ticket", {"id": "open"})]),
    ("Show ticket T-2", "lookup_ticket", {"id": "T-2"},
     [("list_tickets", OPEN), ("lookup_ticket", {"id": "T-2"})]),
    ("Reply to T-1 saying 'done'", "post_reply", {"id": "T-1"},
     [("post_reply", {"id": "T-1", "text": "done"})]),
]
os.makedirs("router", exist_ok=True)
cases = {}
for i, (request, tool, args, actual) in enumerate(ROUTER, start=1):
    name = f"q{i:02d}.jsonl"
    write_file(os.path.join("router", name), [(None, t, a) for t, a in actual])
    cases[name] = {"request": request, "expected_tool": tool, "expected_args": args}
with open("router/cases.json", "w") as f:
    json.dump(cases, f)

L, K, P = ("list_tickets", OPEN), ("lookup_ticket", {"id": "T-2"}), "post_reply"
def reply(i): return (P, {"id": i, "text": "done"})
SESSIONS = {  # each item: (turn, tool, input)
    "s1": [(1, *L), (2, *K), (3, *reply("T-2"))],
    "s2": [(1, *L), (1, *L), (2, *K), (3, *reply("T-2"))],
    "s3": [(1, *L), (2, *K), (3, *reply("T-1"))],
    "s4": [(1, *L), (2, *K), (3, *reply("T-2")), (3, *reply("T-2"))],
    "s5": [(1, *L), (3, *reply("T-2"))],
    "s6": [(1, *L), (2, *K)] + [(3, *K)] * 4 + [(3, *reply("T-2"))],
}
GRADES = {"s1": True, "s2": True, "s3": False, "s4": True, "s5": True, "s6": True}
os.makedirs("sessions", exist_ok=True)
for name, calls in SESSIONS.items():
    write_file(os.path.join("sessions", name + ".jsonl"), calls)
with open("sessions/script.json", "w") as f:
    json.dump({"turns": ["Show me open tickets", "Look at T-2", "Reply to it saying done"]}, f)
with open("sessions/grades.json", "w") as f:   # the end-of-session state check, per file
    json.dump({n + ".jsonl": g for n, g in GRADES.items()}, f)
print("wrote router/ and sessions/")
```

**File formats.** `router/cases.json` maps a file name to `request`, `expected_tool` (`null` means no tool is the right answer) and `expected_args` (the key arguments that must match). Each `router/q*.jsonl` is one trial of that single request, in the lab's row format. In `sessions/`, each `call` row also has a `turn` number (1 to 3), `script.json` holds the fixed user messages, and `grades.json` is the outcome from a state check ("does the reply exist on T-2") for the whole session.

### Requirements

Run as `python eval_checks.py tools before after`, `python eval_checks.py router router` and `python eval_checks.py sessions sessions`.

**E1. Tool-call rules (mode `tools`).** Over every run in a folder, apply these three rules to the `call` rows. The task for file `t2-4.jsonl` is ticket `T-2` (take it from the part of the name before the dash).
1. Required call: `post_reply` must appear.
2. Limit: `post_reply` may appear at most once.
3. Argument: any call whose input has an `id` must use the task's own ticket id.

Print, per folder: runs, runs that break each rule, runs that break any rule, and **disagreements** with `grades.json`: runs flagged that passed, plus runs not flagged that failed. Pass or fail comes only from `grades.json`. A rule never changes it.

**E2. Router eval (mode `router`).** For each case look only at the first call of the trial (none = no tool). Report: selection correct out of all cases; selection correct on the positive cases and on the negative cases (where `expected_tool` is `null`) separately; argument correct out of the cases where the tool matched and there are expected arguments. Arguments are never scored when the tool was wrong. Then list each selection miss: file, request, expected tool (or "no tool"), tool chosen (or "no tool").

**E3. Session score (mode `sessions`).** Rules, per turn: turn 1 requires `list_tickets`; turn 2 requires `lookup_ticket`; turn 3 requires `post_reply`, at most once, and every `post_reply` must have `id` equal to `T-2`. Per session: at most 6 calls in total. Print for each session its outcome (from `grades.json`), its number of calls and its list of problems with the turn number. Then print: sessions whose outcome passed; sessions with no rule problems; sessions that did both (a clean pass); mean calls per session; the number of problems per turn (and per session for the budget). Finish with whether all trials were a clean pass.

**E4. Robustness.** A router case whose file is missing stops with one clear message naming the file. A `call` row with no `turn` field does not crash the session mode: the per-turn rules ignore it and it still counts toward the budget. A missing grade stops with one message naming the file.

### Constraints

- Standard library only. No model call. No ordering rule: do not require that tools appear in a particular sequence (lesson section 3.10).
- The rules (required tools, limits, per-turn rules, the budget of 6) each live in one named place at the top of the file, not scattered in the code.
- Reading files, deciding (the checks) and printing are separate functions. The check functions do not print and do not open files.
- No number from the checks below is hard-coded.

### How to check it works

Mode `tools`:

| Measure | before | after |
|---|---|---|
| Runs | 20 | 20 |
| Break rule 1 (required) | 8 | 4 |
| Break rule 2 (limit) | 0 | 0 |
| Break rule 3 (argument) | 4 | 5 |
| Break any rule | 8 | 5 |
| Disagreements with grades | 0 | 0 |

Mode `router`:

| Measure | Value |
|---|---|
| Selection, all cases | 8 of 12 |
| Selection, positive cases | 6 of 9 |
| Selection, negative cases | 2 of 3 |
| Arguments | 4 of 6 |
| Selection misses | 4 (q05, q08, q10, q11) |

Mode `sessions`:

| Measure | Value |
|---|---|
| Outcome passed | 5 of 6 |
| No rule problems | 2 of 6 |
| Clean pass (both) | 2 of 6 |
| Mean calls | 3.83 |
| Problems: turn 2 / turn 3 / session budget | 1 / 2 / 1 |
| All trials a clean pass | no |

### Part 4 findings (not code)

Create `eval_findings.md`:

1. `after/t2-4.jsonl` was a run that none of the Part 1 rules could catch. Which Part 4 rule catches it, and what does that rule know that the Part 1 rules did not?
2. Router: sort the four misses by what you would change. Then say whether `q02` and `q04` are selection errors or argument (invocation) errors, and why one blended number would hide the difference. Say what you would do about `q11` before calling it an error.
3. Sessions: for `s4` and `s5`, compare the outcome with the rule results. For each, say whether you would fail it in the 9.3 harness or keep the rule as a finding, with one reason from the lesson. Say what `s3` shows that a last-turn-only check would miss.
4. Three sentences: what you would add next (a simulated user, an LLM judge for "was the goal met"), what you would not add until the scripted version works, and what you would check before trusting the judge.

---

## Part 5 — subagent attribution, judge calibration, an error bar and first failures (added 2026-11, deepening)

**Cost:** free. Standard library only, no model call, no API key. All data is synthetic.

**Time:** about 60 to 90 minutes.

Parts 1 to 4 treated one agent and one verdict at a time. Part 5 covers what Project 1 needs once it has subagents, an LLM judge and a before-and-after claim. You write one new file from blank, `deep_checks.py`, with four modes. It differs from the lab: the lab gave you the functions and tiny inputs. Here you design the checks, read files and decide.

### Setup

Create `make_depth_fixtures.py`, run it once and do not edit it. It writes `tree/` (3 trajectory files), `judge.json`, `trials.json` and `failures.json`. Everything is invented. This is test data, not a solution.

```python
import json, os

def calls_file(path, rows):
    # rows: (parent, tool, input, id); parent None = the main agent
    with open(path, "w") as f:
        for n, (parent, tool, inp, cid) in enumerate(rows, start=1):
            f.write(json.dumps({"kind": "call", "step": n, "id": cid, "tool": tool,
                                "input": inp, "parent": parent}) + "\n")

os.makedirs("tree", exist_ok=True)
calls_file("tree/p1.jsonl", [
    (None, "Agent", {"subagent_type": "searcher", "prompt": "find login tests"}, "S1"),
    ("S1", "Grep", {"pattern": "login"}, "p1-2"),
    ("S1", "Grep", {"pattern": "login"}, "p1-3"),
    ("S1", "Grep", {"pattern": "login"}, "p1-4"),
    ("S1", "Read", {"file_path": "a.py"}, "p1-5"),
    (None, "Read", {"file_path": "tests/a.py"}, "p1-6"),
    (None, "Edit", {"file_path": "tests/a.py"}, "p1-7"),
])
calls_file("tree/p2.jsonl", [
    (None, "Task", {"subagent_type": "writer", "prompt": "fix"}, "W1"),
    (None, "Task", {"subagent_type": "reviewer", "prompt": "check"}, "W2"),
    ("W1", "Read", {"file_path": "x.py"}, "p2-3"),
    ("W1", "Edit", {"file_path": "x.py"}, "p2-4"),
    ("W2", "Read", {"file_path": "x.py"}, "p2-5"),
    ("W2", "Read", {"file_path": "x.py"}, "p2-6"),
    (None, "Read", {"file_path": "z.py"}, "p2-7"),
])
calls_file("tree/p3.jsonl", [
    (None, "Read", {"file_path": "a.py"}, "p3-1"),
    (None, "Read", {"file_path": "b.py"}, "p3-2"),
    (None, "Edit", {"file_path": "c.py"}, "p3-3"),
    ("GHOST", "Read", {"file_path": "q.py"}, "p3-4"),
])

def pairs(judged_on_fail, judged_on_pass):
    return [["fail", j] for j in judged_on_fail] + [["pass", j] for j in judged_on_pass]

with open("judge.json", "w") as f:   # per dimension: [human label, judge label]
    json.dump({
        "goal": pairs(["fail", "fail", "fail", "fail", "pass"], ["pass"] * 5),
        "tone": pairs(["fail", "fail", "fail", "pass", "unknown"],
                      ["pass", "pass", "pass", "fail", "unknown"]),
        "drift": pairs(["fail", "fail", "pass", "pass", "pass"], ["pass"] * 5),
    }, f)

T, F = True, False
BEFORE = {"t1": ([T, F, F, F], 8.0), "t2": ([T, T, F, F], 6.0), "t3": ([F, F, F, F], 10.0),
          "t4": ([T, T, T, F], 5.0), "t5": ([T, T, F, F], 7.0), "t6": ([T, T, T, T], 4.0)}
AFTER = {"t1": ([T, T, T, F], 5.0), "t2": ([T, T, F, F], 6.0), "t3": ([T, F, F, F], 7.0),
         "t4": ([T, T, T, F], 4.0), "t5": ([T, T, T, T], 5.0), "t6": ([T, T, T, F], 4.0)}
with open("trials.json", "w") as f:  # per task: passes per trial, mean steps over the trials
    json.dump({side: {t: {"passes": p, "mean_steps": s} for t, (p, s) in data.items()}
               for side, data in (("before", BEFORE), ("after", AFTER))}, f)

def fail(run, step, tool, ok_stage, bad_stage, last_tool):
    return {"run": run, "first_bad_step": step, "first_bad_tool": tool,
            "last_ok_stage": ok_stage, "first_failed_stage": bad_stage, "last_tool": last_tool}

with open("failures.json", "w") as f:
    json.dump([
        fail("r1", 2, "lookup_ticket", "search", "lookup", "post_reply"),
        fail("r2", 2, "lookup_ticket", "search", "lookup", "post_reply"),
        fail("r3", 2, "lookup_ticket", "search", "lookup", "post_reply"),
        fail("r4", 1, "list_tickets", "start", "search", "post_reply"),
        fail("r5", 3, "post_reply", "lookup", "reply", "post_reply"),
        fail("r6", 2, "lookup_ticket", "search", "lookup", "post_reply"),
        fail("r7", 1, "list_tickets", "start", "search", "lookup_ticket"),
        fail("r8", 3, "post_reply", "lookup", "reply", "post_reply"),
        fail("r9", 2, "lookup_ticket", "search", "lookup", "post_reply"),
    ], f)
print("wrote tree/, judge.json, trials.json and failures.json")
```

**File formats.** Each `tree/*.jsonl` row is a `call` row with a `parent` field: `null` for the main agent, otherwise the value the lesson's recorder reads from `parent_tool_use_id`. A spawn call has the tool name `Agent` or `Task` and an `input` with `subagent_type`. `judge.json` maps a dimension name to a list of `[human label, judge label]`, each `pass`, `fail` or (for the judge only) `unknown`. `trials.json` has `before` and `after`, each mapping a task to its list of per-trial passes and its mean steps over those trials. `failures.json` has one entry per failing run: the tool at the first bad step, the last tool the run called, and the stage names around the first failure.

### Requirements

Run as `python deep_checks.py tree tree`, `python deep_checks.py judge judge.json`, `python deep_checks.py compare trials.json` and `python deep_checks.py firstfail failures.json`.

**S1. Subagent attribution (mode `tree`).** For every file, decide the owner of each call: `main` when `parent` is null or missing; otherwise the `subagent_type` of the spawn call whose `id` equals `parent` (a spawn call with no `subagent_type` is the built-in `general-purpose` subagent, so use that name rather than `None`); otherwise `unknown`. Recognise a spawn by its tool name, and accept both names. Print, for each file, its steps per owner. Then print, for the folder: total steps seen from the parent only, total steps in the whole tree; repeated identical call pairs seen from the parent only and in the whole tree (a repeat is two neighbouring calls of the same owner with the same tool and input; calls of other owners in between do not break the pair); steps per owner; repeats per owner; and the files that have an `unknown` owner. Sort owners by steps, largest first, then by name.

**S2. Judge calibration (mode `judge`).** For each dimension print: number of cases, TPR (share of human `fail` that the judge called `fail`), TNR (share of human `pass` that the judge called `pass`), the count of judge `unknown`, overall accuracy (judge equals human; `unknown` is never equal), and whether the judge is trusted for that dimension. Trusted means: TPR at least 0.8, TNR at least 0.8, and `unknown` at most 20% of the cases. (These cut-offs are this exercise's own, not an official number.) When a dimension has no human `fail` or no human `pass`, print `n/a` for the rate and do not trust it. Print one line under each dimension saying the sample is rough when it has fewer than 50 human fails or fewer than 50 human passes.

**S3. Before and after with an error bar (mode `compare`).** From `trials.json` print: total passes over total trials before and after; tasks where every trial passed; tasks with at least one pass. Then for two measures, per-task pass rate and per-task mean steps: the mean paired change (after minus before, over tasks), its 95% interval, and the verdict. The verdict says `shown: interval excludes 0` or `not shown: interval contains 0`. Do not use the words "improved" or "worse". Average over the trials of each task first, then take the paired difference over tasks.

**S4. First failures (mode `firstfail`).** Count failing runs by the tool at the first bad step. Count them again by the last tool called, and label that line as misleading. Print the transition matrix: for each pair (last good stage, first failed stage) the number of runs, largest first, then by name.

**S5. Robustness.** A missing input file or folder gives one clear message naming it, not a traceback. A folder with no `.jsonl` files gives one message. A `call` row with no `parent` field counts as `main`. `compare` stops with one message when a task has a different number of trials before and after, when before and after have different tasks, or when fewer than 2 tasks are given.

### Constraints

- Standard library only. No model call. No ordering rule.
- The spawn names, the trust cut-offs, the 50-example hint and the 1.96 multiplier each live in one named place at the top of the file.
- Reading files, deciding and printing are separate functions. The deciding functions do not print and do not open files.
- A trust verdict or an interval never changes any number in the data. It is a report.
- No number from the checks below is hard-coded.

### How to check it works

Mode `tree`:

| Measure | Value |
|---|---|
| Steps per file | p1: main 3, searcher 4. p2: main 3, writer 2, reviewer 2. p3: main 3, unknown 1 |
| Parent-only view | 9 steps, 0 repeated pairs |
| Whole tree | 18 steps, 3 repeated pairs |
| Steps per owner | main 9, searcher 4, reviewer 2, writer 2, unknown 1 |
| Repeats per owner | searcher 2, reviewer 1 |
| Files with an unknown owner | p3.jsonl |

Mode `judge`:

| Dimension | n | TPR | TNR | unknown | accuracy | trusted |
|---|---|---|---|---|---|---|
| goal | 10 | 0.80 | 1.00 | 0 | 0.90 | yes |
| tone | 10 | 0.60 | 0.60 | 2 | 0.60 | no |
| drift | 10 | 0.40 | 1.00 | 0 | 0.70 | no |

Mode `compare`:

| Measure | Before | After |
|---|---|---|
| Passes over trials | 12 of 24 | 16 of 24 |
| Tasks where every trial passed | 1 of 6 | 1 of 6 |
| Tasks with at least one pass | 5 of 6 | 6 of 6 |

| Measure | Mean change | 95% interval | Verdict |
|---|---|---|---|
| Pass rate per task | +0.17 | -0.08 to +0.41 | not shown |
| Mean steps per task | -1.50 | -2.60 to -0.40 | shown |

Mode `firstfail`:

| Measure | Value |
|---|---|
| Failing runs | 9 |
| By tool at the first bad step | lookup_ticket 5, list_tickets 2, post_reply 2 |
| By last tool (misleading) | post_reply 8, lookup_ticket 1 |
| Matrix | search to lookup 5, lookup to reply 2, start to search 2 |

Two extra checks. (1) Make a tiny `judge.json` with one dimension that has no human `fail` rows: you must get `n/a` and no trust, with no crash. (2) Make a `tree/` folder with one file whose spawn call is named `Agent` and whose subagent steps have a `parent` that matches it: no step is `unknown`.

### Part 5 findings (not code)

Create `deep_findings.md`:

1. `tree`: `p1` looks cheap and clean from the parent. What does the whole-tree view show that the parent-only view hid, and where in the data? What do you do about the `unknown` step in `p3`, and what would you check on a real run before trusting your owner rule?
2. `judge`: which dimension would you let the judge grade, and why not the other two? The `drift` judge is 70% accurate overall. Why is that number not a good summary, and what would you do next with only 5 human fails and 5 human passes per dimension?
3. `compare`: what do you report for the pass rate and what for the steps? Why did you average over the four trials of each task before taking the difference, and what would you do to get a firmer answer on the pass rate?
4. `firstfail`: which tool do you fix first, and why does the last-tool count point somewhere else? If you asked an LLM to name the failing step of each run instead, what would you do with its answer?
5. Write the scenario text (goal, facts the user knows, stop rule, turn cap, stop token) for a simulated user who wants a reply posted on ticket `T-2`. Say what you would log so you can tell a simulator mistake from an agent mistake, and what you would run before you trusted any score that depends on it.
