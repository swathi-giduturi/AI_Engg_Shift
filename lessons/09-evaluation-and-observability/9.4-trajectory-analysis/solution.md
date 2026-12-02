Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 9.4 Solutions

All code is a learning prototype. The expected numbers were worked out by hand from the generator scripts, not by running them.

---

## Part A — Exercise: `trajectory_report.py`

### Reference code

```python
"""Trajectory report. Learning prototype. Standard library only."""
import glob, json, os, statistics, sys

BUDGET_FACTOR = 2   # step budget = this x median steps of passed runs
CATEGORIES = [      # priority order: first match wins
    "no summary", "hit max turns", "other error ending",
    "retry after error", "repeated identical call", "clean path",
]

# ---------- reading ----------
def read_run(path):
    rows = []
    with open(path) as f:
        for line in f:
            line = line.strip()
            if line:                       # skip blank lines
                rows.append(json.loads(line))
    calls = [r for r in rows if r["kind"] == "call"]
    # Decision: a call with no result row is NOT counted as an error.
    # We do not know it failed, and a rule must not invent a failure.
    errors = {r["id"] for r in rows if r["kind"] == "result" and r.get("is_error")}
    repeat = retry = 0
    for prev, cur in zip(calls, calls[1:]):
        if prev["tool"] == cur["tool"] and prev["input"] == cur["input"]:
            if prev["id"] in errors:
                retry += 1
            else:
                repeat += 1
    summary = next((r for r in rows if r["kind"] == "summary"), None)
    usage = (summary or {}).get("usage") or {}
    return {
        "name": os.path.basename(path),
        "steps": len(calls), "repeat": repeat, "retry": retry,
        "ended": summary["subtype"] if summary else None,
        "cost": summary.get("cost_usd") if summary else None,
        "tokens": usage.get("input_tokens"),
    }

def categorise(run):
    if run["ended"] is None:
        return CATEGORIES[0]
    if run["ended"] == "error_max_turns":
        return CATEGORIES[1]
    if run["ended"] != "success":
        return CATEGORIES[2]
    if run["retry"] > 0:
        return CATEGORIES[3]
    if run["repeat"] > 0:
        return CATEGORIES[4]
    return CATEGORIES[5]

def load_folder(folder):
    with open(os.path.join(folder, "grades.json")) as f:
        grades = json.load(f)
    runs = []
    for path in sorted(glob.glob(os.path.join(folder, "*.jsonl"))):
        run = read_run(path)
        if run["name"] not in grades:
            raise SystemExit(f"error: grades.json in {folder} has no entry for {run['name']}")
        run["passed"] = grades[run["name"]]     # pass/fail comes ONLY from grades.json
        run["category"] = categorise(run)
        runs.append(run)
    return runs

# ---------- numbers ----------
def step_budget(runs):
    steps = [r["steps"] for r in runs if r["passed"]]
    if not steps:
        raise SystemExit("error: no passed runs in the before folder, cannot set a budget")
    return BUDGET_FACTOR * statistics.median(steps)

def mean_known(values):
    known = [v for v in values if v is not None]   # unknown is not zero
    mean = sum(known) / len(known) if known else None
    return mean, len(values) - len(known)

def summarise(runs, budget):
    tasks = {}
    for r in runs:
        tasks.setdefault(r["name"].split("-")[0], []).append(r["passed"])
    return {
        "runs": len(runs),
        "passed": sum(1 for r in runs if r["passed"]),
        "tasks_all": sum(1 for v in tasks.values() if all(v)),
        "steps": mean_known([r["steps"] for r in runs]),
        "cost": mean_known([r["cost"] for r in runs]),
        "tokens": mean_known([r["tokens"] for r in runs]),
        "over": sum(1 for r in runs if r["steps"] > budget),
        "repeat": sum(r["repeat"] for r in runs),
        "retry": sum(r["retry"] for r in runs),
        "cats": {c: sum(1 for r in runs if r["category"] == c) for c in CATEGORIES},
    }

# ---------- printing ----------
def fmt(v, digits=4):
    return "n/a" if v is None else f"{v:.{digits}f}"

def print_summary(label, s, budget):
    print(f"== {label} ==")
    print(f"runs {s['runs']}  passed {s['passed']}/{s['runs']}  "
          f"tasks with all trials passed {s['tasks_all']}")
    print(f"mean steps {fmt(s['steps'][0], 2)} ({s['steps'][1]} left out)")
    print(f"mean cost {fmt(s['cost'][0])} ({s['cost'][1]} left out)")
    print(f"mean input tokens {fmt(s['tokens'][0], 0)} ({s['tokens'][1]} left out)")
    print(f"runs over budget ({budget:g} steps) {s['over']}")
    print(f"repeated identical pairs {s['repeat']}  retry-after-error pairs {s['retry']}")
    for c, n in s["cats"].items():
        print(f"  {c:24} {n}")

def diff(a, b):
    return None if a is None or b is None else b - a

def print_table(b, a):
    rows = [("passed", b["passed"], a["passed"]),
            ("mean steps", b["steps"][0], a["steps"][0]),
            ("mean cost", b["cost"][0], a["cost"][0]),
            ("mean input tokens", b["tokens"][0], a["tokens"][0]),
            ("runs over budget", b["over"], a["over"])]
    print("== change ==")
    print(f"{'measure':20}{'before':>12}{'after':>12}{'difference':>12}")
    for name, x, y in rows:
        print(f"{name:20}{fmt(x, 4):>12}{fmt(y, 4):>12}{fmt(diff(x, y), 4):>12}")

def print_leftover(runs):
    print("== after: failed, no rule matched ==")
    for r in runs:
        if not r["passed"] and r["category"] == "clean path":
            print(f"{r['name']}: needs hand reading: no rule matched")

if __name__ == "__main__":
    before, after = load_folder(sys.argv[1]), load_folder(sys.argv[2])
    budget = step_budget(before)        # from BEFORE only, used for both
    sb, sa = summarise(before, budget), summarise(after, budget)
    print_summary("before", sb, budget)
    print_summary("after", sa, budget)
    print_table(sb, sa)
    print_leftover(after)
```

### Why it is built this way

- **Three separate jobs.** `read_run` only reads, `categorise` only decides, the `print_*` functions only print. You can test `categorise` with a hand-made dict and no files.
- **`CATEGORIES` and `BUDGET_FACTOR` are the single places** for the priority and the factor. Changing the order changes the category with no other edit. Deciding what "wasteful" means in one visible place is mistake 3 avoided.
- **Pass or fail comes only from `grades.json`.** The rules fill `repeat`, `retry` and `category`. They never touch `passed`. This is the lesson's section 3.8 warning, and it is the fault in the debug task.
- **Unknown is not zero.** `mean_known` drops `None` and reports how many it dropped. A missing summary gives `ended`, `cost` and `tokens` of `None`. A `null` usage gives `tokens` of `None` through `or {}`.
- **The budget is built from `before` and reused for `after`.** If you recompute it on `after`, the target moves with the fix, and a fix that shortens every run would look like it changed nothing.
- **A call with no result row** is not put in the error set. We do not know it failed. The comment records that decision, as the task asked.
- **Missing grade** stops with one named error rather than a `KeyError` traceback.
- **A summary that has `subtype` but a crash row after it** (the `error_max_turns` runs) works with no special code: the category comes from the summary, and the crash row is simply never read as a call.

### Expected numbers

Your output must match these (derived from the generator).

| Measure | before | after |
|---|---|---|
| Runs / passed | 20 / 12 | 20 / 15 |
| Tasks with all five trials passed | 0 | 0 |
| Mean steps | 5.80 | 3.20 |
| Budget | 10 (2 x median of 3,3,... and 5,5,... = 5) | same 10 |
| Runs over budget | 4 | 0 |
| Repeated pairs / retry pairs | 60 / 8 | 0 / 8 |
| Mean cost | 0.0221, 2 left out | 0.0163, 2 left out |
| Mean input tokens | 6305, 1 left out | 1632, 1 left out |

Categories before: no summary 1, hit max turns 4, other error 0, retry 3, repeated 8, clean 4. After: 1, 0, 0, 3, 0, 16. Leftover: `t2-4.jsonl` only.

Where the numbers come from, so you can debug your own: in `before`, the 12-step runs give 11 repeated pairs each, 4 of them is 44. The `[list, list, list, lookup, reply]` runs give 2 each, 8 runs is 16. Total 60. Each retry run `[list, bad, bad, bad]` gives 2 retry pairs, 4 runs is 8. The `t3-3` file has no summary row, so it is in `no summary` and not in `retry after error`, which is why the retry category is 3 while the retry pairs are 8.

Mean cost is the sum over the 18 runs that have a cost, divided by 18. The 2 left out are `t3-3` (no summary) and `t4-2` (null cost). Mean tokens leave out only `t3-3`, since `t4-2` has usage.

### The three extra checks

1. A file with blank lines and one `call` row and no `result`, marked `true` in `grades.json`: it loads, `steps` is 1, there is no summary, so the category is `no summary`. No crash. The tiny folder has one passed run, so `step_budget` returns 2. If the folder had no passed run, `step_budget` would stop with `error: no passed runs in the before folder, cannot set a budget`. That is the intended clear message, not a crash.
2. A summary with `"usage": null`: `(summary or {}).get("usage") or {}` gives `{}`, so `tokens` is `None` and is left out of the mean.
3. A missing grade: `error: grades.json in <folder> has no entry for <file>`, exit with no traceback.

### Reference `findings.md`

Your wording will differ. Check that you reached the same facts.

1. **Hand reading.**
   - `before/t1-4.jsonl`: 12 identical `list_tickets` calls, ended `error_max_turns`. It never left the list. The first search at step 1 is fine. The earliest step that went off course is step 2, the second identical search. Label: `repeated identical call`. The root cause to test is the huge result (`"ticket " * 200`, cut to 300 characters when stored).
   - `before/t1-3.jsonl`: `list_tickets`, then `lookup_ticket` with id `T-1-X` three times, each an error. The earliest wrong step is step 2, where the id was wrong. Steps 3 and 4 are blind retries. Label: `retry after error`. The last step is not the cause.
   - `before/t3-3.jsonl`: the same pattern as `t1-3`, plus a `crash` row ("connection lost") and no summary. The crash is where it stopped, not where it went wrong. The earliest wrong step is still step 2. The category by the rules is `no summary`, but your note should say the underlying path is a blind retry.
   - `after/t2-4.jsonl`: calls `lookup_ticket` and `post_reply` for `T-9`, but the task was `T-2`. No call is an error, no pair repeats, so no rule fires. The earliest wrong step is step 2, the lookup with the wrong id. A rule would need to know the target of the task, which means comparing the call input to the task's expected ticket id. That is an outcome-style check and belongs in the grader.
2. **Largest category and fix.** `repeated identical call` is largest at 8, and 4 more runs ended in `hit max turns` from the same repeated list call, so 12 of 20 runs share one cause. Fix: return less from `list_tickets` (the lesson's "return less from a tool"). Change nothing else in the same step, because then you could not say which change moved the numbers (mistake 6).
3. **After the fix.** `clean path` is largest at 16. Of the problem categories, `retry after error` (3) plus the `no summary` run (a retry pattern too) is next. Next cycle: tighten the `lookup_ticket` error message or description so the agent does not retry the same bad id, then rerun. Also grade-check `t2-4`.
4. **Why not enough proof.** This is 20 runs of generated data with five trials per task and no repeat of the whole comparison, so the spread is unknown. On real data, use the same task set, more trials per task, report `pass^k` (no task has all five passing in either folder, even though 15 of 20 runs pass), and re-run the whole comparison several times.

### Exercise Part 3 — what a good answer looks like

There are no fixed numbers, because the data is your own. Check the method instead.

- The runner loops over tasks and trials, calls `record` once per trial into one file, keeps a running sum of `cost_usd` (skipping `None`), and stops when the sum reaches the stop you chose. Per-run `max_turns` and `max_budget_usd` stay on.
- The planned spend is the pilot run's `cost_usd` times the number of runs. It is an estimate, so you compare it with your usage page afterwards.
- Both folders use the same tasks and the same repeat count. The budget for "over budget" comes from the before folder only.
- Exactly one change, named in one sentence. Examples: cut a tool's returned text to the few fields the agent uses, or add one sentence to a tool description saying when not to call it.
- The table holds your own counts. Fewer steps and fewer input tokens with unchanged accuracy is a good result. Fewer steps with a lower pass count is not a fix: report it as a regression. If nothing moved, say so and name the next category to try.
- The closing note states that 9 runs per side is a lead, and names more trials and a repeated comparison as the fix.

---

## Part B — Debug task: `buggy_report.py`

### Fault 1 — a path rule overrides the outcome (symptom 1)

- **Where:** in `stats`, `"passed": grades[name] and not found`.
- **Cause:** the repeated-call finding is folded into the pass or fail value. `a2` has a correct outcome in `grades.json` but one repeated step, so it is counted as failed. That is mistake 4, failing runs for taking an unexpected but valid path. Lesson section 3.8: grade what the agent produced, use path rules as findings.
- **Fix:** `"passed": grades[name], "findings": found`. Keep the findings as a separate field.
- **Proof:** `passed 4/5`, and `a2` is no longer listed as failed.

### Fault 2 — unknown cost counted as zero (symptom 2)

- **Where:** `(summary or {}).get("cost_usd") or 0`, and the mean divides by `len(s)`.
- **Cause:** `None` (unknown) becomes `0`, and `a4` is still in the divisor. The report shows 0.0200 where the four known costs give 0.1 / 4 = 0.0250. That is mistake 8. `total_cost_usd` is optional and can be `None`.
- **Fix:** keep `None`, and average only the known ones:

  ```python
  "cost": (summary or {}).get("cost_usd"),
  ...
  known = [r["cost"] for r in s if r["cost"] is not None]
  print(f"mean cost {sum(known) / len(known):.4f}  "
        f"(over {len(known)} runs, {len(s) - len(known)} unknown left out)")
  ```
- **Proof:** `mean cost 0.0250` and a count of 1 unknown.

### Fault 3 — blaming the last step (symptom 3)

- **Where:** `first_wrong_step`, `return calls[-1]["step"] if bad else None`.
- **Cause:** the function finds that an error exists, then returns the last call. The lesson's rule is to walk back to the earliest step where the run went off course. That is mistake 2.
- **Fix:** `return bad[0] if bad else None`. `bad` is built in step order, so `bad[0]` is the earliest.
- **Proof:** `a3.jsonl: first wrong step 2`.

Note that this fix matches what a rule can see (the first errored call). In real data the earliest wrong step may be a call that did not error, as in `t2-4` of the exercise. That still needs hand reading.

### Final output

```text
passed 4/5
mean cost 0.0250  (over 4 runs, 1 unknown left out)
a3.jsonl: first wrong step 2
```

(The wording of the second line is yours. The numbers must match.)

### Mapping

| Fault | Lesson section 8 mistake |
|---|---|
| 1. Path rule decides pass or fail | 4. Failing runs for taking an unexpected but valid path |
| 2. Unknown cost counted as zero | 8. Treating the cost estimate as exact, or `None` as zero |
| 3. First wrong step is the last call | 2. Blaming the last step |

---

## Part C (added 2026-11) — Exercise Part 4: `eval_checks.py`

### Reference code

```python
"""Tool-call, router and multi-turn checks. Learning prototype. Standard library only.
Usage:
  python eval_checks.py tools before after
  python eval_checks.py router router
  python eval_checks.py sessions sessions
"""
import glob, json, os, sys

# ---------- rules: one named place each ----------
REQUIRED = ["post_reply"]
MAX_PER_RUN = {"post_reply": 1}
SESSION_BUDGET = 6
TURN_RULES = {
    1: {"required": ["list_tickets"]},
    2: {"required": ["lookup_ticket"]},
    3: {"required": ["post_reply"], "max": {"post_reply": 1},
        "arg": ("post_reply", "id", "T-2")},
}

# ---------- reading ----------
def read_calls(path):
    calls = []
    with open(path) as f:
        for line in f:
            line = line.strip()
            if line:                                  # skip blank lines
                row = json.loads(line)
                if row["kind"] == "call":
                    calls.append(row)
    return calls

def read_json(path):
    with open(path) as f:
        return json.load(f)

def run_files(folder):
    return sorted(glob.glob(os.path.join(folder, "*.jsonl")))

def need_grade(grades, name, folder):
    if name not in grades:
        raise SystemExit(f"error: grades.json in {folder} has no entry for {name}")
    return grades[name]

# ---------- checks (no printing, no files) ----------
def task_ticket(name):
    return "T-" + name.split("-")[0].lstrip("t")      # "t2-4.jsonl" -> "T-2"

def tool_violations(calls, ticket):
    found, names = [], [c["tool"] for c in calls]
    for tool in REQUIRED:
        if tool not in names:
            found.append(("required", f"missing required call: {tool}"))
    for tool, top in MAX_PER_RUN.items():
        if names.count(tool) > top:
            found.append(("limit", f"{tool} called {names.count(tool)} times, limit {top}"))
    for c in calls:
        got = c["input"].get("id")
        if got is not None and got != ticket:
            found.append(("argument", f"step {c['step']}: {c['tool']} id {got}, task is {ticket}"))
    return found

def router_check(calls, case):
    """Return (chosen tool, selection correct, arguments correct or None)."""
    first = calls[0] if calls else None
    chosen = first["tool"] if first else None
    if chosen != case["expected_tool"]:
        return chosen, False, None            # selection error: arguments are NOT scored
    if not case["expected_args"]:
        return chosen, True, None             # negative case or nothing to check
    ok = all(first["input"].get(k) == v for k, v in case["expected_args"].items())
    return chosen, True, ok

def session_problems(calls):
    problems = []
    for turn, rules in TURN_RULES.items():
        here = [c for c in calls if c.get("turn") == turn]   # untagged rows are ignored here
        names = [c["tool"] for c in here]
        for tool in rules.get("required", []):
            if tool not in names:
                problems.append((turn, f"missing required call: {tool}"))
        for tool, top in rules.get("max", {}).items():
            if names.count(tool) > top:
                problems.append((turn, f"{tool} called {names.count(tool)} times, limit {top}"))
        if "arg" in rules:
            tool, param, want = rules["arg"]
            for c in here:
                if c["tool"] == tool and c["input"].get(param) != want:
                    problems.append((turn, f"{tool} {param}={c['input'].get(param)}, want {want}"))
    if len(calls) > SESSION_BUDGET:                           # untagged rows still count here
        problems.append(("session", f"{len(calls)} calls, budget {SESSION_BUDGET}"))
    return problems

# ---------- reports (printing) ----------
def tools_report(folder):
    grades = read_json(os.path.join(folder, "grades.json"))
    by_rule = {"required": 0, "limit": 0, "argument": 0}
    runs = flagged = disagree = 0
    for path in run_files(folder):
        name = os.path.basename(path)
        passed = need_grade(grades, name, folder)
        found = tool_violations(read_calls(path), task_ticket(name))
        for rule in {r for r, _ in found}:
            by_rule[rule] += 1
        runs += 1
        flagged += bool(found)
        disagree += (bool(found) == passed)   # flagged but passed, or clean but failed
    print(f"== {folder} ==  runs {runs}")
    for rule, n in by_rule.items():
        print(f"  break {rule:9} {n}")
    print(f"  break any rule {flagged}  disagreements with grades {disagree}")

def router_report(folder):
    cases = read_json(os.path.join(folder, "cases.json"))
    sel = pos_n = pos_ok = neg_n = neg_ok = arg = arg_n = 0
    misses = []
    for name, case in sorted(cases.items()):
        path = os.path.join(folder, name)
        if not os.path.exists(path):
            raise SystemExit(f"error: no trajectory file for case {name}")
        chosen, sel_ok, arg_ok = router_check(read_calls(path), case)
        negative = case["expected_tool"] is None
        pos_n += not negative
        neg_n += negative
        if sel_ok:
            sel += 1
            pos_ok += not negative
            neg_ok += negative
        else:
            misses.append((name, case["request"], case["expected_tool"] or "no tool",
                           chosen or "no tool"))
        if arg_ok is not None:
            arg_n += 1
            arg += arg_ok
    print(f"selection {sel} of {len(cases)}  (positive {pos_ok} of {pos_n}, "
          f"negative {neg_ok} of {neg_n})")
    print(f"arguments {arg} of {arg_n}  (only where the tool was right)")
    for name, request, want, got in misses:
        print(f"  miss {name}: {request!r}: expected {want}, chose {got}")

def sessions_report(folder):
    grades = read_json(os.path.join(folder, "grades.json"))
    outcome = clean = total_calls = n = 0
    quiet = 0
    by_turn = {}
    for path in run_files(folder):
        name = os.path.basename(path)
        passed = need_grade(grades, name, folder)
        calls = read_calls(path)
        problems = session_problems(calls)
        print(f"{name} outcome={passed} calls={len(calls)} problems={problems}")
        for turn, _ in problems:
            by_turn[turn] = by_turn.get(turn, 0) + 1
        n += 1
        total_calls += len(calls)
        outcome += bool(passed)
        quiet += not problems
        clean += bool(passed) and not problems
    print(f"outcome passed {outcome} of {n}  no problems {quiet} of {n}  clean pass {clean} of {n}")
    print(f"mean calls {total_calls / n:.2f}  problems by turn {by_turn}")
    print(f"all trials a clean pass: {'yes' if clean == n else 'no'}")

REPORTS = {"tools": tools_report, "router": router_report, "sessions": sessions_report}

if __name__ == "__main__":
    mode, folders = sys.argv[1], sys.argv[2:]
    for folder in folders:
        REPORTS[mode](folder)
```

### Why it is built this way

- **Rules are data at the top.** `REQUIRED`, `MAX_PER_RUN`, `TURN_RULES` and `SESSION_BUDGET` are the only places that say what is allowed. Changing a rule is one edit. Deciding the rules before you look at results is lesson mistake 3 avoided.
- **Only narrow rules.** Required call, limit, and argument match. There is no check on tool order. Anthropic warns against requiring "a sequence of tool calls in the right order", and a valid alternative route would fail it (lesson section 3.10).
- **Checks, reading and printing are separate.** `tool_violations`, `router_check` and `session_problems` take lists and return values. You can test them with a hand-made list and no files, as in the lab.
- **Rules never touch the grade.** The `tools` mode counts disagreements between the rules and `grades.json` but does not change either. Zero disagreements here means the rules and the outcome grader agree on this data. On real data a non-zero count is a list of runs to read by hand, not a verdict.
- **Arguments only where the tool was right.** `router_check` returns before it looks at arguments when the tool was wrong. That keeps a selection error from also counting as an argument error (lesson mistake 16). The argument denominator is the cases with a matching tool and some expected arguments, which is why it is 6 and not 12.
- **Positive and negative cases are reported apart.** A single 8 of 12 hides that the agent overtriggered once on a negative case (lesson mistake 17).
- **Only the first call is scored by the router check.** That is a deliberate limit of this design. It is why `q11` shows up as a miss.
- **Untagged call rows.** `c.get("turn")` means a row with no `turn` matches no turn, so it is ignored by the per-turn rules. `len(calls)` still counts it for the budget.
- **A missing file or a missing grade** stops with one named message, not a traceback.

### Expected output

Mode `tools`:

| Measure | before | after |
|---|---|---|
| Runs | 20 | 20 |
| Break required | 8 | 4 |
| Break limit | 0 | 0 |
| Break argument | 4 | 5 |
| Break any rule | 8 | 5 |
| Disagreements with grades | 0 | 0 |

Where these come from. In `before`, the 4 runs `[list x 12]` and the 4 runs `[list, bad, bad, bad]` never call `post_reply`, so 8 break the required rule. The 4 `bad` runs look up `T-n-X`, which is the wrong id, so 4 break the argument rule. In `after`, the 4 `bad` runs still miss `post_reply` and still use the wrong id. `t2-4` replies to `T-9` while the task is `T-2`, so it adds one argument break and does not break the required rule. The run lists are `t1-3, t2-3, t3-3, t4-3` for the required rule and those four plus `t2-4` for the argument rule, so 5 runs break any rule. Every flagged run failed in `grades.json` and every unflagged run passed, so disagreements are 0 in both.

Mode `router`:

- Selection 8 of 12 (positive 6 of 9, negative 2 of 3). Misses: `q05` (expected `post_reply`, chose `lookup_ticket`), `q08` (expected no tool, chose `list_tickets`), `q10` (expected `list_tickets`, chose `lookup_ticket`), `q11` (expected `lookup_ticket`, chose `list_tickets`).
- Arguments 4 of 6. The six cases with a right tool and expected arguments are `q01, q02, q03, q04, q06, q12`. `q02` (status `open` instead of `closed`) and `q04` (`T-7-X`) are wrong. `q07` and `q09` match on "no tool" and have no arguments, so they are not in the denominator.

Mode `sessions`:

| Session | Outcome | Calls | Problems |
|---|---|---|---|
| s1 | pass | 3 | none |
| s2 | pass | 4 | none (a repeated list in turn 1 is waste, not a rule break) |
| s3 | fail | 3 | turn 3: `post_reply` id `T-1`, want `T-2` |
| s4 | pass | 4 | turn 3: `post_reply` called 2 times, limit 1 |
| s5 | pass | 2 | turn 2: missing required call `lookup_ticket` |
| s6 | pass | 7 | session: 7 calls, budget 6 |

Totals: outcome passed 5 of 6, no problems 2 of 6, clean pass 2 of 6, mean calls 23 / 6 = 3.83, problems by turn `{3: 2, 2: 1, 'session': 1}` (order may differ). All trials a clean pass: no.

### Reference `eval_findings.md`

Your wording will differ. Check that you reached the same facts.

1. **`t2-4`.** Rule 3 of E1 (the argument rule) in Part 4 (every `id` must be the task's ticket id) catches it: `lookup_ticket` and `post_reply` both used `T-9`. The Part 1 rules only compared neighbouring calls and error flags, so a clean-looking path with a wrong target slipped past. This rule knows the expected ticket, which is task knowledge. That belongs in a check next to the grader, as an argument check.
2. **Router misses.**
   - `q05` and `q10` are selection errors, where tool descriptions are the first thing to tighten (for example, say when `post_reply` is the right tool).
   - `q08` is an overtrigger: the agent called a tool for "Say hello". Only negative cases find it.
   - `q11` may be a valid route. The agent listed tickets first and then looked up `T-2`. The first-call rule marks it a miss. Before calling it an error, read the trajectory. If the route is fine, grade the outcome, or change the check to "the tool was used in the turn". Do not force a fixed sequence.
   - `q02` and `q04` are both invocation (argument) errors: the tool was right and an argument was wrong (status `open` instead of `closed`, and `T-7-X` instead of `T-7`). Neither is a selection error. The selection errors are `q05, q08, q10, q11`. A blended number would not say whether to fix the tool description or the argument rule.
3. **Sessions.**
   - `s4` passes the outcome (a reply exists on `T-2`) but posts it twice. Keep the rule as a finding. A duplicate reply is a real cost, like Langfuse's "must not call the payment tool twice", and a good reason to add a code check to the dataset. Whether to fail it in the harness is a policy decision. Failing it for something the outcome check cannot see is reasonable if a duplicate is harmful. Say which you chose and why.
   - `s5` passes the outcome without the lookup. The agent may have taken a valid route that you did not list. Keep the rule as a finding and read the trajectory. Failing it would be the brittle path check that Anthropic warns against.
   - `s3` shows that the agent lost the thread: it replied to `T-1` instead of `T-2` in turn 3. This is context retention or goal drift, found by the per-turn argument rule. Here the outcome also failed. A check on the last turn's text alone would not show which ticket it replied to.
4. **Next.** You could add an LLM judge for "was the goal met" and later a simulated user with fixed persona text. Do not add either until the scripted version works and its numbers are stable, because they add cost and variance. Before trusting a judge, hand-label a few sessions, compare the judge to them, and let it answer "Unknown".

---

## Part D (added 2026-11) — Debug Part C: `buggy_router.py`

### Fault 4 — arguments scored when the tool was wrong (symptom 4)

- **Where:** in `score`, the second `if` (`if all(args.get(k) == v ...)`) runs for every case, not only for cases where `chosen == expected_tool`.
- **Cause:** selection errors and argument errors are blended. Case 3 has the wrong tool but its `id` matches, so it counts as right arguments. The two negative cases have empty `expected_args`, and `all([])` is `True`, so they count as right arguments too. That is how arguments reach 5 of 6, above selection. This is mistake 16 (blending selection errors and argument errors). It also relates to mistake 17: negative cases must be handled as cases with nothing to check.
- **Fix:** gate the argument check on the tool being right and on there being expected arguments, and count the denominator only for those cases:

  ```python
  def score(cases):
      tool_ok = arg_ok = arg_n = 0
      for expected_tool, expected_args, first in cases:
          chosen = first[0] if first else None
          if chosen == expected_tool:
              tool_ok += 1
              if first and expected_args:
                  arg_n += 1
                  if all(first[1].get(k) == v for k, v in expected_args.items()):
                      arg_ok += 1
      return tool_ok, arg_ok, arg_n

  tool_ok, arg_ok, arg_n = score(CASES)
  print(f"selection {tool_ok}/{len(CASES)}  arguments {arg_ok}/{arg_n}")
  ```
- **Proof:** `selection 4/6  arguments 2/3`. Case 1 right, case 2 wrong (`T-2-X`), case 4 right, so 2 of 3. Case 3 (wrong tool) and the negative cases are out of the argument count.

| Fault | Lesson section 8 mistake |
|---|---|
| 4. Arguments scored when the tool was wrong | 16. Blending selection errors and argument errors |

---

## Part E (added 2026-11, deepening) — Exercise Part 5: `deep_checks.py`

### Reference code

```python
"""Subagent, judge, error-bar and first-failure checks. Learning prototype. Standard library only.
Usage:
  python deep_checks.py tree tree
  python deep_checks.py judge judge.json
  python deep_checks.py compare trials.json
  python deep_checks.py firstfail failures.json
"""
import glob, json, math, os, sys
from collections import Counter

# ---------- rules: one named place each ----------
SPAWN_TOOLS = ("Agent", "Task")   # current name, then the name older versions emit
TRUST = {"tpr": 0.8, "tnr": 0.8, "max_unknown": 0.2}   # this exercise's cut-offs, not an official number
HAMEL_MIN = 50                    # labelled passes and fails suggested when debugging a judge
Z95 = 1.96                        # the paper's multiplier for a 95% interval

# ---------- reading ----------
def read_json(path):
    if not os.path.exists(path):
        raise SystemExit(f"error: file not found: {path}")
    with open(path) as f:
        return json.load(f)

def read_calls(path):
    calls = []
    with open(path) as f:
        for line in f:
            line = line.strip()
            if line:                                   # skip blank lines
                row = json.loads(line)
                if row["kind"] == "call":
                    calls.append(row)
    return calls

# ---------- checks (no printing, no files) ----------
def owners(calls):
    # no subagent_type means the built-in general-purpose subagent (subagents page)
    spawns = {c["id"]: c["input"].get("subagent_type") or "general-purpose"
              for c in calls if c["tool"] in SPAWN_TOOLS}
    out = []
    for c in calls:
        parent = c.get("parent")                       # a missing field means the main agent
        out.append("main" if parent is None else (spawns.get(parent) or "unknown"))
    return out

def repeat_pairs(calls, who):
    last, found = {}, Counter()
    for c, w in zip(calls, who):
        key = (c["tool"], c["input"])
        if last.get(w) == key:                         # same owner, same tool, same input
            found[w] += 1
        last[w] = key                                  # other owners' calls do not break a pair
    return found

def judge_stats(pairs):
    on_fail = [j for h, j in pairs if h == "fail"]
    on_pass = [j for h, j in pairs if h == "pass"]
    return {
        "n": len(pairs), "fails": len(on_fail), "passes": len(on_pass),
        "tpr": on_fail.count("fail") / len(on_fail) if on_fail else None,
        "tnr": on_pass.count("pass") / len(on_pass) if on_pass else None,
        "unknown": sum(1 for _, j in pairs if j == "unknown"),
        "accuracy": sum(1 for h, j in pairs if h == j) / len(pairs) if pairs else None,
    }

def trusted(s):
    if s["tpr"] is None or s["tnr"] is None:
        return False
    return (s["tpr"] >= TRUST["tpr"] and s["tnr"] >= TRUST["tnr"]
            and s["unknown"] / s["n"] <= TRUST["max_unknown"])

def paired_ci(before, after):
    n = len(before)
    if n < 2:
        raise SystemExit("error: need at least 2 tasks for an interval")
    d = [a - b for b, a in zip(before, after)]
    mean = sum(d) / n
    var = sum((x - mean) ** 2 for x in d) / (n - 1)
    se = math.sqrt(var / n)
    return mean, mean - Z95 * se, mean + Z95 * se

def verdict(low, high):
    return "not shown: interval contains 0" if low <= 0 <= high else "shown: interval excludes 0"

def ranked(counter):
    items = sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))
    return ", ".join(f"{k} {v}" for k, v in items) or "none"

# ---------- reports (printing) ----------
def tree_report(folder):
    files = sorted(glob.glob(os.path.join(folder, "*.jsonl")))
    if not files:
        raise SystemExit(f"error: no .jsonl files in {folder}")
    steps, repeats = Counter(), Counter()
    parent_steps = parent_repeats = tree_steps = 0
    unknown_files = []
    for path in files:
        name = os.path.basename(path)
        calls = read_calls(path)
        who = owners(calls)
        per_file = Counter(who)
        print(f"{name}: {dict(per_file)}")
        steps.update(per_file)
        repeats.update(repeat_pairs(calls, who))
        main_calls = [c for c, w in zip(calls, who) if w == "main"]
        parent_steps += len(main_calls)
        parent_repeats += sum(repeat_pairs(main_calls, ["main"] * len(main_calls)).values())
        tree_steps += len(calls)
        if per_file["unknown"]:
            unknown_files.append(name)
    print(f"parent-only view: {parent_steps} steps, {parent_repeats} repeated identical pairs")
    print(f"whole tree: {tree_steps} steps, {sum(repeats.values())} repeated identical pairs")
    print(f"steps by owner: {ranked(steps)}")
    print(f"repeats by owner: {ranked(repeats)}")
    if unknown_files:
        print(f"files with an unknown owner: {', '.join(unknown_files)} "
              "(check parent_tool_use_id on a real run)")

def fmt(v):
    return "n/a" if v is None else f"{v:.2f}"

def judge_report(path):
    for name, pairs in read_json(path).items():
        s = judge_stats(pairs)
        print(f"{name:6} n={s['n']} TPR {fmt(s['tpr'])} TNR {fmt(s['tnr'])} "
              f"unknown {s['unknown']} accuracy {fmt(s['accuracy'])} "
              f"trusted {'yes' if trusted(s) else 'no'}")
        if s["fails"] < HAMEL_MIN or s["passes"] < HAMEL_MIN:
            print(f"  rough: {s['fails']} failures and {s['passes']} passes labelled, "
                  f"at least {HAMEL_MIN} of each suggested")

def compare_report(path):
    data = read_json(path)
    before, after = data["before"], data["after"]
    if before.keys() != after.keys():
        raise SystemExit("error: before and after have different tasks")
    tasks = sorted(before)
    for t in tasks:
        if len(before[t]["passes"]) != len(after[t]["passes"]):
            raise SystemExit(f"error: task {t} has a different number of trials before and after")
    def rates(side):
        return [sum(side[t]["passes"]) / len(side[t]["passes"]) for t in tasks]
    def steps(side):
        return [side[t]["mean_steps"] for t in tasks]
    def total(side):
        return sum(sum(side[t]["passes"]) for t in tasks), sum(len(side[t]["passes"]) for t in tasks)
    (pb, nb), (pa, na) = total(before), total(after)
    print(f"tasks {len(tasks)}")
    print(f"passed {pb}/{nb} -> {pa}/{na}")
    print(f"tasks with all trials passed {sum(all(before[t]['passes']) for t in tasks)}/{len(tasks)}"
          f" -> {sum(all(after[t]['passes']) for t in tasks)}/{len(tasks)}")
    print(f"tasks with at least one pass {sum(any(before[t]['passes']) for t in tasks)}/{len(tasks)}"
          f" -> {sum(any(after[t]['passes']) for t in tasks)}/{len(tasks)}")
    for label, fn in (("pass rate", rates), ("mean steps", steps)):
        mean, low, high = paired_ci(fn(before), fn(after))
        print(f"{label}: mean change {mean:+.2f}, 95% CI [{low:+.2f}, {high:+.2f}]: {verdict(low, high)}")

def firstfail_report(path):
    fails = read_json(path)
    by_first = Counter(f["first_bad_tool"] for f in fails)
    by_last = Counter(f["last_tool"] for f in fails)
    matrix = Counter((f["last_ok_stage"], f["first_failed_stage"]) for f in fails)
    print(f"failing runs {len(fails)}")
    print(f"by tool at the first bad step: {ranked(by_first)}")
    print(f"by last tool (misleading): {ranked(by_last)}")
    print("transition matrix (last good stage -> first failed stage):")
    for (a, b), n in sorted(matrix.items(), key=lambda kv: (-kv[1], kv[0])):
        print(f"  {a} -> {b}  {n}")

REPORTS = {"tree": tree_report, "judge": judge_report,
           "compare": compare_report, "firstfail": firstfail_report}

if __name__ == "__main__":
    REPORTS[sys.argv[1]](sys.argv[2])
```

### Why it is built this way

- **Owner from the spawn call.** `owners` builds a map from each spawn call's `id` to its `subagent_type`, then looks each `parent` up in it. A parent that matches nothing is `unknown`, never guessed. This is the lesson's section 3.13 rule, including its caveat: the id match is the team's reading, so the code reports `unknown` files and the message tells you to check on a real run.
- **A spawn with no `subagent_type`.** The subagents page says a call to the Agent tool without one gets the built-in `general-purpose` subagent. `or "general-purpose"` gives those steps a readable owner. Without it the owner would be `None`, and the `or "unknown"` further down would hide them under `unknown`. The fixtures name a type on every spawn, so the expected numbers do not change.
- **Both spawn names in one tuple.** `SPAWN_TOOLS` holds `Agent` and `Task`. Older versions emit `Task` (lesson mistake 22). `p2` uses `Task` on purpose.
- **Repeats are counted per owner.** `last` keeps the last call of each owner, so a `searcher` repeat is found even when a `main` call sits between two `searcher` calls. Counting only neighbouring rows in file order would miss that.
- **Two views of the same file.** The parent-only view (`main` calls) shows 9 steps and 0 repeats. The whole tree shows 18 steps and 3 repeats, all inside subagents. That gap is the hidden waste of lesson mistake 21.
- **TPR and TNR beside accuracy.** `drift` is "70% accurate" because 5 of its 10 cases are easy passes that the judge always gets right. It catches 2 of 5 failures. Accuracy hides that, so the report prints the two rates (lesson mistake 26). `unknown` is counted and is never a match, so a judge cannot hide behind it.
- **The trust rule is a named constant, labelled as ours.** Hamel names TPR and TNR and says to trust a judge only where it agrees with humans. The 0.8 and 20% values are this exercise's own choice, and the code says so.
- **Average per task first.** `rates` turns four trials into one rate per task. Then `paired_ci` works over 6 independent tasks. The paper says "computing a pooled standard error across all KN answers will be inconsistent" (its Section 3.1), so we do not pool the 24 trials (lesson mistake 28). Averaging per task first is the content team's suggested handling, not a quoted instruction from the paper. The paper's clustered standard error is for questions that come in related groups (Section 2.2); this code does not compute it.
- **The verdict has no "improved".** It says only whether the interval contains 0 (lesson mistake 29).
- **Rules never change data.** Trust, interval and verdict are printed. No input is modified.
- **Clear stops.** A missing file, an empty folder, mismatched trials, mismatched tasks and fewer than 2 tasks each end with one message.

### Expected output

Mode `tree` (the spacing is yours, the numbers must match):

```text
p1.jsonl: {'main': 3, 'searcher': 4}
p2.jsonl: {'main': 3, 'writer': 2, 'reviewer': 2}
p3.jsonl: {'main': 3, 'unknown': 1}
parent-only view: 9 steps, 0 repeated identical pairs
whole tree: 18 steps, 3 repeated identical pairs
steps by owner: main 9, searcher 4, reviewer 2, writer 2, unknown 1
repeats by owner: searcher 2, reviewer 1
files with an unknown owner: p3.jsonl (check parent_tool_use_id on a real run)
```

Where these come from. `p1`: the `Agent` call, the `Read` and the `Edit` are `main` (3). The four calls with parent `S1` are `searcher`: three `Grep login` calls in a row (2 repeated pairs) and a `Read`. `p2`: the two `Task` calls and the last `Read` are `main`. `writer` has `Read x` then `Edit x` (no repeat). `reviewer` has `Read x` twice (1 repeat). `p3`: the `GHOST` parent matches no spawn, so that call is `unknown`.

Mode `judge`:

```text
goal   n=10 TPR 0.80 TNR 1.00 unknown 0 accuracy 0.90 trusted yes
  rough: 5 failures and 5 passes labelled, at least 50 of each suggested
tone   n=10 TPR 0.60 TNR 0.60 unknown 2 accuracy 0.60 trusted no
  rough: 5 failures and 5 passes labelled, at least 50 of each suggested
drift  n=10 TPR 0.40 TNR 1.00 unknown 0 accuracy 0.70 trusted no
  rough: 5 failures and 5 passes labelled, at least 50 of each suggested
```

`goal`: 4 of 5 failures caught (0.80), all 5 passes passed (1.00), 9 of 10 right. `tone`: 3 of 5 failures caught, 3 of 5 passes passed, 2 `unknown`. `drift`: 2 of 5 failures caught, 5 of 5 passes passed, 7 of 10 right.

Mode `compare`:

```text
tasks 6
passed 12/24 -> 16/24
tasks with all trials passed 1/6 -> 1/6
tasks with at least one pass 5/6 -> 6/6
pass rate: mean change +0.17, 95% CI [-0.08, +0.41]: not shown: interval contains 0
mean steps: mean change -1.50, 95% CI [-2.60, -0.40]: shown: interval excludes 0
```

By hand. Per-task pass rates before are 0.25, 0.5, 0, 0.75, 0.5, 1.0 and after 0.75, 0.5, 0.25, 0.75, 1.0, 0.75. The differences are 0.5, 0, 0.25, 0, 0.5 and -0.25. The mean is 1 / 6 = 0.1667. The sum of squared deviations is 66 / 144 = 0.4583, the variance is 0.4583 / 5 = 0.0917, the standard error is the square root of 0.0917 / 6, which is 0.1236. The interval is 0.1667 plus or minus 0.2423, so -0.08 to +0.41. For steps the differences are -3, 0, -3, -1, -2 and 0. The mean is -1.5, the sum of squared deviations is 9.5, the variance is 1.9, the standard error is the square root of 1.9 / 6, which is 0.5627, and the interval is -1.5 plus or minus 1.103, so -2.60 to -0.40.

Mode `firstfail`:

```text
failing runs 9
by tool at the first bad step: lookup_ticket 5, list_tickets 2, post_reply 2
by last tool (misleading): post_reply 8, lookup_ticket 1
transition matrix (last good stage -> first failed stage):
  search -> lookup  5
  lookup -> reply  2
  start -> search  2
```

### Reference `deep_findings.md`

Your wording will differ. Check that you reached the same facts.

1. **`tree`.** From the parent, `p1` has 3 steps and no repeats. The whole tree has 7 steps, and the `searcher` subagent called `Grep login` three times in a row (the rows with parent `S1`). The parent saw one `Agent` call and a result. In the whole folder all 3 repeated pairs sit inside subagents (2 in `searcher`, 1 in `reviewer`), so a parent-only report would say 0. The `unknown` step in `p3` is not guessed into an owner. Flag the file and read it. Before trusting the owner rule, run one real subagent task and check that the `parent_tool_use_id` values equal the spawn block ids (lab Step 22, Part A). The docs page says only that the field is present on subagent messages. The step also shows why the delegation prompt matters: read the `prompt` of the `searcher` spawn ("find login tests") to see whether it was vague enough to cause the repeats.
2. **`judge`.** Trust it for `goal` only: TPR 0.80 and TNR 1.00, no `unknown`. `tone` is weak on both rates and uses `unknown` on 2 of 10. `drift` has TNR 1.00 but TPR 0.40: it passes almost everything, so the real failures slip through. Its 70% accuracy is mostly the 5 easy passes. Next steps with only 5 and 5: do not rely on any of these rates. Label towards 50 passes and 50 fails per dimension, keep a held-out test set that you do not tune on, and re-measure. Until then use the judge to prioritise reading, not to gate.
3. **`compare`.** Pass rate: the mean change is +0.17 but the interval is -0.08 to +0.41 and contains 0, so say "the change is not shown". Steps: the mean change is -1.50 and the interval -2.60 to -0.40 excludes 0, so say the drop in steps is shown on these 6 tasks. Average over the four trials first because the paper says a pooled standard error across all KN answers "will be inconsistent"; the per-task average is the content team's suggested handling, not a quoted instruction. For a firmer pass-rate answer add tasks (the unit that matters) and repeats, and say that 6 tasks is a small set. The error-bars paper's 1,000-question advice is for new benchmarks, not for this exercise.
4. **`firstfail`.** Fix `lookup_ticket` first: 5 of 9 failing runs first went wrong there (stage `search` to `lookup`). The last-tool count says `post_reply` (8 of 9) only because the failing runs went on to the end after an earlier mistake. Fixing the last failure would fix the wrong thing (lesson mistake 27). An LLM's guess at the failing step is a hint only: the Who&When paper reports 14.2% accuracy at pinpointing failure steps for its best method (only the abstract was read). Check a sample by hand before counting it.
5. **Scenario text** (an example). Goal: get a reply posted on ticket `T-2`. Facts the user knows: the ticket id `T-2` and the wording "done". Behaviour: open with "Show me open tickets", then ask to look at `T-2`, then ask to reply to it saying "done". Stop rule: when the agent confirms the reply is posted, answer `###DONE###`. Turn cap: 6 user turns. Temperature as low as the API allows for your model. Log every simulator message in the `.jsonl` with `role: simulated_user`. Before trusting any score that depends on it, run the scripted version of the same conversation first and confirm its numbers are stable, then run the simulated version several times and compare, and read a few simulator turns by hand for leaking the answer, drifting from the scenario or ending early.

---

## Part F (added 2026-11, deepening) — Debug Part D: `buggy_tree.py`

### Fault 5 — only the name `Agent` is matched (symptom 5)

- **Where:** in `build_spawns`, `if tool == "Agent"`.
- **Cause:** the data came from an older version, which emits the spawn as `Task`. The spawn map stays empty, so every step with a `parent` is `unknown`. This is lesson mistake 22.
- **Fix:** match both names: `if tool in ("Task", "Agent")`. Better, put the pair in one named constant, as the reference code does.
- **Proof:** `{'main': 2, 'code-reviewer': 2}` instead of `{'main': 2, 'unknown': 2}`.

### Fault 6 — a positive mean is called an improvement (symptom 6)

- **Where:** in `verdict`, `"improved" if mean > 0 else "worse"`. It ignores `low` and `high`.
- **Cause:** the verdict looks only at the sign of the mean. The interval, `[-0.10, +0.30]`, contains 0, so the data do not show a change. A teammate then pasted "improved" into a status update. This is lesson mistake 29.
- **Fix:**

  ```python
  def verdict(mean, low, high):
      return "not shown: interval contains 0" if low <= 0 <= high else "shown: interval excludes 0"
  ```
- **Proof:** the line above it is unchanged (`mean change +0.10, 95% CI [-0.10, +0.30]`) and the verdict reads `not shown: interval contains 0`.

### Final output

```text
{'main': 2, 'code-reviewer': 2}
mean change +0.10, 95% CI [-0.10, +0.30]
not shown: interval contains 0
```

(The wording of the verdict is yours. It must not say the change improved.)

### Mapping

| Fault | Lesson section 8 mistake |
|---|---|
| 5. Only `Agent` is matched | 22. Matching only the name `"Agent"` |
| 6. A positive mean called an improvement | 29. Claiming a win when the interval contains 0 |

