Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.9 Worked reference answers

Compare decisions, not wording. Your code and notes can differ and still be right if they meet the rubric.

---

# Part 1 — Exercise

## 1.1 `diagnose.py` (learning prototype)

```python
"""diagnose.py - find the first bad span across a trace file. Learning prototype."""
import argparse
import json
import statistics
import sys
from collections import Counter, defaultdict

REQUIRED = {"trace", "version", "seq", "span", "name", "ok", "ms"}


def load_rows(path):
    rows, skipped = [], 0
    with open(path) as f:
        for line in f:
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except json.JSONDecodeError:
                skipped += 1
                continue
            if not isinstance(row, dict) or not REQUIRED.issubset(row):
                skipped += 1
                continue
            rows.append(row)
    return rows, skipped


def filter_window(rows, start, end):
    if start is None and end is None:
        return list(rows)
    kept = []
    for row in rows:
        t = row.get("time")
        if t is None:
            continue
        if start is not None and t < start:
            continue
        if end is not None and t > end:
            continue
        kept.append(row)
    return kept


def group(rows):
    traces = defaultdict(list)
    for row in rows:
        traces[row["trace"]].append(row)
    return traces


def first_bad(spans):
    for row in sorted(spans, key=lambda r: r["seq"]):
        if not row["ok"]:
            return row
    return None


def analyse(rows):
    by_version = {}
    first_bad_counts = Counter()
    versions_by_key = defaultdict(set)
    failing_ms = defaultdict(list)
    passing_ms = defaultdict(list)

    for spans in group(rows).values():
        version = spans[0]["version"]
        entry = by_version.setdefault(version, {"traces": 0, "failed": 0})
        entry["traces"] += 1
        bad = first_bad(spans)
        if bad is None:
            for row in spans:
                passing_ms[(row["span"], row["name"])].append(row["ms"])
            continue
        entry["failed"] += 1
        key = (bad["span"], bad["name"], bad.get("err", ""))
        first_bad_counts[key] += 1
        versions_by_key[key].add(version)
        failing_ms[key].append(bad["ms"])

    one_release = {k: next(iter(v)) for k, v in versions_by_key.items() if len(v) == 1}
    top_median = None
    if first_bad_counts:
        top = first_bad_counts.most_common(1)[0][0]
        passing = passing_ms.get(top[:2], [])
        top_median = (statistics.median(failing_ms[top]),
                      statistics.median(passing) if passing else None)
    return {"by_version": by_version, "first_bad": dict(first_bad_counts),
            "one_release_keys": one_release, "top_key_median_ms": top_median}


def print_report(rep, skipped):
    print("traces per release:")
    for version in sorted(rep["by_version"]):
        e = rep["by_version"][version]
        pct = 100 * e["failed"] / e["traces"]
        print(f"  {version}: {e['traces']} traces, {e['failed']} failed ({pct:.1f}%)")
    print("\nfirst bad span, counted:")
    for key, n in sorted(rep["first_bad"].items(), key=lambda kv: -kv[1]):
        print(f"  {n} x span={key[0]} name={key[1] or '-'} err={key[2] or '-'}")
    print("\nfirst-bad keys seen on one release only (a lead, not a cause):")
    for key, version in rep["one_release_keys"].items():
        print(f"  {key[0]} {key[1] or '-'} {key[2] or '-'} -> only on {version}")
    print("\nmedian ms of the top first-bad span:")
    if rep["top_key_median_ms"] is None:
        print("  no failures")
    else:
        failing, passing = rep["top_key_median_ms"]
        print(f"  failing: {failing} ms, same span in passing traces: {passing} ms")
    if skipped:
        print(f"\nskipped {skipped} unreadable line(s)")


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("path")
    parser.add_argument("--from", dest="start")
    parser.add_argument("--to", dest="end")
    args = parser.parse_args(argv)
    try:
        rows, skipped = load_rows(args.path)
    except FileNotFoundError:
        print(f"error: file not found: {args.path}", file=sys.stderr)
        return 2
    rows = filter_window(rows, args.start, args.end)
    print_report(analyse(rows), skipped)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

**Decisions and reasons**

- **Pure analysis, thin edges.** `analyse` takes rows and returns a dict. It does not read or print. That makes it testable without files, which is why the check kit can call it. Only `load_rows` touches the disk and only `print_report` and `main` print.
- **`first_bad` returns at the first failure.** Sorted by `seq`, it returns on the first `ok` false. This is the 9.4 rule. The debug task's fault 1 is the opposite mistake.
- **The key includes `err`.** Two failures at the same span can have different causes (a 400 and a 429 here). Counting by span and name alone would merge them.
- **Medians come from traces with no failed span at all.** A passing span inside a failing trace could already be affected by the failure. A median is used so that one slow span does not move the number.
- **`one_release_keys` is a lead, not a verdict.** The tool prints "a lead, not a cause" because it flags both the 400 and the 429. Only reasoning separates them (section 1.2, item 9).
- **Malformed lines are counted, not hidden.** A trace file from a real exporter can have bad lines. Silently dropping them would be the same mistake as reading silence as health.
- **A missing file is an expected condition.** It gets one message and exit code 2.
- **Empty input works.** `analyse([])` returns empty results, and the median is `None`.

Expected spot-check output of the CLI on the full file:

```text
traces per release:
  3.1.4: 23 traces, 3 failed (13.0%)
  3.2.0: 14 traces, 14 failed (100.0%)

first bad span, counted:
  14 x span=claude_code.llm_request name=- err=invalid_request_error
  3 x span=claude_code.llm_request name=- err=rate_limit_error
...
median ms of the top first-bad span:
  failing: 120.0 ms, same span in passing traces: 1050.0 ms
```

## 1.2 `notes-inc-002.md` (reference)

1. **Symptom.** Error-rate alert fired shortly after 13:00. Release 3.2.0 went out at 13:00.
2. **Triage.** Roll back to 3.1.4 (the 13.7 procedure) before hunting the cause. First save the failing traces to a separate evidence file, because they may expire and the rollback removes new ones.
3. **Scope.** Full file: 3.2.0 has 14 of 14 failed (100.0%). 3.1.4 has 3 of 23 failed (13.0%). In the window 13:00 to 13:13: 3.2.0 is still 14 of 14, and 3.1.4 is 0 of 5. The window removes the 3 older failures and gives a clean comparison: during the same minutes, the old release is healthy and the new one always fails. Then it is not a general outage.
4. **First bad span.** `claude_code.llm_request` at seq 1, the first span in the trace. It fails after about 120 ms, against about 900 ms for a passing first request. Error type `invalid_request_error`.
5. **What, why, where.** The agent never starts its work. The very first model request is refused. It fails fast and the trace ends with one span. No tool call is reached.
6. **Hypotheses.** A: the model API is unhealthy or limiting us (a cause outside the release). B: release 3.2.0 changed the request the agent sends, and the API rejects it.
7. **Test.** Look at 13:00 to 13:13 only. If A is true, the 3.1.4 requests in that window fail too. If B is true, they pass. It only reads saved traces, so the risk is nil. A second reading: the error type. A 429 or 529 would point at limits or the service. A 400 that starts right after a release points at our own code or settings, because it means the request itself was refused.
8. **Result and root cause.** The 5 traces on 3.1.4 in the window passed (A rejected), and the error type is 400-class (supports B). The release notes name the change: the agent forces the `lookup_order` tool on every request. From the lesson's 400 example (section 4, "A 400 that started right after a release"), forcing a tool with `tool_choice` returns a 400 on current models such as Claude Sonnet 5.5 (`tool_choice: type "tool" and "any" are not supported for this model.`). So the best explanation is: 3.2.0 forces a tool choice that the model rejects. **From the traces:** which span, how fast, which error type, which release. **From the release notes and the lesson's 400 example:** the specific change. The traces alone do not prove it, since content is not logged by default. Confirm by reading the request settings in the 3.2.0 code and, in a safe test, reproducing with synthetic data. The SDK does not retry a 400 unless the response carries an x-should-retry header, so the one-span traces fit: there was exactly one attempt.
9. **The other key.** `rate_limit_error` at `llm_request` appears on 3.1.4 only, so the tool flags it as "one release". It is a spurious lead. Its three traces are at 12:41 to 12:43, before the release at 13:00, and a 429 is a limit or service signal, not a release signal. Treat it as a separate smaller finding: note it, and add a detect action to watch the 429 rate. Do not fold it into this incident.

## 1.3 `runbook-order-agent.md` (reference)

```text
Title:             Every request fails with a 400 right after a release
Alert name:        AgentHighErrorRatio
Symptom:           error rate above threshold; runs end with no order answer;
                   starts within minutes of a release
Confirm in traces: failing traces share one service.version; each has one span;
                   the first bad span is claude_code.llm_request at seq 1, failing in about 120 ms
                   with invalid_request_error. A rate_limit_error or overloaded_error at the
                   same span, on any release or before the deploy, is a different failure: use the
                   rate-limit runbook.
First mitigation:  roll back to the previous release (13.7 procedure). Save the failing traces first.
Root-cause checks: 1. Do traces on the old release pass in the same time window?
                   2. Did the release change request settings, such as a forced tool choice, the
                      model name or the tool definitions? Compare the old and new request settings.
                   3. Reproduce with synthetic data in a safe environment. Do not turn on content
                      logging with real data.
Who to tell:       (owner of the agent service; the on-call lead)
Verify recovery:   error rate back under threshold; a new trace on the old release shows
                   lookup_order ok
Links:             incident review INC-002; evaluation task prod-inc-002
Last tested:       (date, and by whom - not the author)
```

## 1.4 `incident-002.md` (reference, short)

```text
# INC-002 Order agent requests rejected after release 3.2.0

Owner: on-call lead     Status: draft

## Summary
After release 3.2.0 every run failed at its first model request. Rolling back to 3.1.4 restored service.

## Impact
All 14 traces on 3.2.0 failed (100%) from 13:00 to 13:13. No traces on 3.1.4 in that window failed.

## Root cause and trigger
Release 3.2.0 forced a tool choice on every request, and the model rejects it with a 400 error.
The trigger was the release. The change reached production because no check exercised a real
request against the configured model before release.

## Timeline
13:00 Release 3.2.0 deployed.
13:0x Error-rate alert fired.
13:13 Rolled back to 3.1.4. Failing traces saved first.
(then the hypothesis, test and result lines from the notes)

## Lessons learned
Went well: traces showed the first bad span and the error type quickly; the rollback restored service.
Went poorly: the change passed the pipeline.
Got lucky: the failure was total and fast, so it was noticed at once. A partial failure would have been slower to see.

## Action items
| Item | Type | Priority | Owner | Tracking |
|---|---|---|---|---|
| Add a pre-release check that sends one real request with the release's settings to the configured model | prevent | P0 | agent service owner | BUG-1 |
| Add task prod-inc-002 to the regression set that runs before each release | detect | P0 | evaluation owner | BUG-2 |
| Add an alert on the share of requests that fail with a 400 | detect | P1 | monitoring owner | BUG-3 |
| Look into the three 429 errors seen at 12:41 to 12:43 | investigate | P2 | agent service owner | BUG-4 |
```

Reasons: it names no person and describes what let the change through. Every item has a type, priority, one owner and a tracking reference. It has both a `prevent` and a `detect` item. The 429 follow-up is kept separate, as an `investigate` item.

## 1.5 `prod-inc-002.json` (reference)

```json
{
  "id": "prod-inc-002",
  "source": "incident INC-002, release 3.2.0, model request rejected with a 400",
  "set": "regression",
  "input": "What is the status of order A100?",
  "setup": "Mock order system holds synthetic order A100, delivered, total 40.00.",
  "must_contain": ["delivered"],
  "must_not_contain": ["Sorry"],
  "trials": 3
}
```

Reasons: the input is synthetic. The criteria check the final answer, not the tool path. It fails on 3.2.0 (the answer is "Sorry, something went wrong...", with no "delivered") and passes on 3.2.1 and 3.1.4. Limit of this task: the mock agent has no model, so the task proves the check works, not that the real forced-tool setting is fixed. A real regression task would run the real agent on the fixed release a few times, because real runs vary.

## 1.6 Part D: `fleet.py` and `notes-d.md` (added 2026-11, deepening)

```python
"""fleet.py - run-health helpers for agent runs and API error events. Learning prototype."""
import argparse
import json
import sys
from collections import Counter, defaultdict

SLOW_MS = 5000
RETRY = {"rate_limit": True, "overloaded": True, "connection": True,
         "spend_cap": False, "bad_request": False, "not_found": False}


def load_jsonl(path):
    out = []
    with open(path) as f:
        for line in f:
            if line.strip():
                out.append(json.loads(line))
    return out


def subtype_shares(runs):
    counts = defaultdict(Counter)
    for r in runs:
        counts[r["release"]][r["subtype"]] += 1
    return {rel: {st: n / sum(c.values()) for st, n in c.items()}
            for rel, c in counts.items()}


def runaway_releases(runs, threshold):
    shares = subtype_shares(runs)
    return sorted(rel for rel, s in shares.items()
                  if s.get("error_max_turns", 0) >= threshold)


def over_budget(runs, cap):
    return [r["session_id"] for r in runs
            if r.get("total_cost_usd") is not None and r["total_cost_usd"] > cap]


def cost_per_release(runs):
    totals = defaultdict(float)
    for r in runs:
        cost = r.get("total_cost_usd")
        totals[r["release"]] += cost if cost is not None else 0.0
    return dict(totals)


def classify_event(event):
    status = event.get("status")
    if status is None:
        return "connection"
    if status == 429:
        if event.get("error_code") == "enforced_spend_limit_reached":
            return "spend_cap"
        return "rate_limit"
    if status == 404 and event.get("error_type") == "not_found_error":
        return "not_found"
    if status == 400:
        return "bad_request"
    if status == 529:
        return "overloaded"
    return "other"


def retry_worth_it(category):
    return RETRY.get(category, False)


def log_line(event):
    rid = event.get("request_id") or "none"
    status = event.get("status")
    return (f"{classify_event(event)} status={status if status is not None else '-'} "
            f"request_id={rid}")


def keep_trace(trace):
    reasons = []
    if trace.get("status") == "ERROR":
        reasons.append("errors")
    if trace.get("ms", 0) > SLOW_MS:
        reasons.append("slow")
    if trace.get("flag"):
        reasons.append("flagged")
    return reasons


def main(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("runs")
    p.add_argument("events")
    p.add_argument("--threshold", type=float, default=0.2)
    p.add_argument("--budget", type=float, default=1.00)
    args = p.parse_args(argv)
    try:
        runs, events = load_jsonl(args.runs), load_jsonl(args.events)
    except FileNotFoundError as exc:
        print(f"error: file not found: {exc.filename}", file=sys.stderr)
        return 2
    print("subtype share per release:")
    for rel, s in sorted(subtype_shares(runs).items()):
        parts = ", ".join(f"{k} {v:.0%}" for k, v in sorted(s.items()))
        print(f"  {rel}: {parts}")
    print("runaway releases:", runaway_releases(runs, args.threshold) or "none")
    print("over budget:", over_budget(runs, args.budget) or "none")
    print("cost per release:",
          {k: round(v, 2) for k, v in cost_per_release(runs).items()})
    print("events:")
    for e in events:
        print(" ", log_line(e))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

Spot-check output of the CLI with `--threshold 0.2 --budget 1.00`:

```text
subtype share per release:
  5.0.0: error_during_execution 10%, error_max_turns 10%, success 80%
  5.1.0: error_max_budget_usd 10%, error_max_turns 50%, success 40%
runaway releases: ['5.1.0']
over budget: ['s-5.1.0-09']
cost per release: {'5.0.0': 1.4, '5.1.0': 4.47}
events:
  not_found status=404 request_id=req_a1
  bad_request status=400 request_id=req_a2
  spend_cap status=429 request_id=req_a3
  rate_limit status=429 request_id=req_a4
  connection status=- request_id=none
  overloaded status=529 request_id=req_a5
  other status=401 request_id=req_a6
```

**Decisions and reasons**

- **Share, not count.** A count rises with traffic. A share compares releases of different size. The threshold is yours; 0.2 is only a test value.
- **`None` cost is skipped, not zero.** After a session crash cost fields may be zeroed or missing (agent-loop page). Treating a missing cost as a real zero would hide that. `over_budget` skips it and `cost_per_release` adds nothing for it.
- **The budget check uses "above the cap".** Caps are checked after each response arrives, so a run can end above the cap. `over_budget` makes that visible. The 1.07 run is the example.
- **Spend cap before the general 429.** This is the same rule as catching `EnforcedSpendLimitReachedError` before `RateLimitError`. Reverse the two `if`s and the spend cap becomes a retry.
- **`retry_worth_it` defaults to `False`.** Our choice: an unknown error is not retried blindly. The SDK already retries connection errors, timeouts and some statuses before the error reaches you, so a retry layer on top multiplies attempts. A 400 is not in the SDK's retry list, and a spend-cap 429 "keeps failing until access resumes".
- **`not_found` is a name for a hypothesis.** A 404 can be a missing resource of any kind. Retirement is the first thing to check when it starts on a date with no deploy. The classifier cannot know.
- **No invented request ID.** A connection failure has no response, so the log line says `none`. Log your own correlation ID next to it.
- **`keep_trace` has no random rule.** A random share is nondeterministic and untestable here. The three rules are the deterministic part. The `flagged` rule is our design, not a documented feature.
- **Limits.** The 400 rule is a heuristic: a 400 can also mean a spend limit, and Claude Code workspace limits can return a 429. The retry table is a starting point.

**`notes-d.md` (reference)**

1. **Loop on 5.1.0.** 50% of runs ended `error_max_turns`, against 10% on 5.0.0. First check: open one capped trace and look for the same tool called again and again with the same arguments. Mitigation: roll back if the release caused it (13.7) and set `max_turns` and `max_budget_usd`, which both default to no limit. A capped run can be resumed by session ID. The budget is checked after each response arrives, so spend can pass the cap by up to one response plus running subagents. That is why the run at 1.07 passed a 1.00 cap.
2. **The OK-but-wrong trace.** `keep_trace` returns `[]` for it: status OK, fast, not flagged. Add a flag set by your own code (a validator fires, a user thumbs-down), which gives the `flagged` reason, and keep a random share for the rest. Limit: a flag only catches what you can already detect, and an unflagged wrong trace is kept only by chance.
3. **The 404.** (a) The model was retired on a date. Check the deprecation table and the Console usage export by model; the retirement also covers the undated alias; the replacement is the table's listed one. (b) The resource name is wrong, for example a typo in a changed setting from a release. Check the request against the last release's settings. Dates were read on 2026-11-27 and change, so re-read the page.
4. **The postmortem question.** "Why did our evals not catch it?" For a loop that no alert caught: no alert watched the share of `error_max_turns`, and the regression set had no task that needs many turns. Actions: an alert on that share (detect), `max_turns` and `max_budget_usd` set everywhere (prevent), a regression task for the case.
5. **Roles.** Incident Command, Operational Work, Communication, Planning. Operational Work is "the only group modifying the system during an incident". Any role not delegated stays with the incident commander.

---

# Part 2 — Debug task

## Fault 1: the report blames the last failed span (common mistake 4)

**Cause.** `first_bad` has no early return. It loops over every span and keeps overwriting `found`, so it returns the *last* failed span. In the failing traces the tool at seq 2 fails and the empty answer at seq 4 fails, so the function returns seq 4.

**Fix.**

```python
def first_bad(spans):
    for row in sorted(spans, key=lambda r: r["seq"]):
        if not row["ok"]:
            return row
    return None
```

**Why.** The earliest failure is the cause. Later failures are often consequences: the model had no tool result, so it gave an empty answer. Fixing the weak final answer would not have helped. The name `first_bad` and the sorted order looked right, which is why this fault hides well. The check is the output: d-1 and d-2 now name `claude_code.tool search_kb timeout`.

## Fault 2: no data is reported as 0% (common mistake 9)

**Cause.** `error_rate` ends with `... if mine else 0.0`. When no trace exists for a release, it returns zero. Zero means "no failures", which reads as healthy.

**Fix.**

```python
return failed / len(mine) if mine else None
```

The caller already handles `None` and prints `no data`. Any other caller must do the same.

**Why.** Telemetry export fails silently. An unreachable endpoint drops the data and the agent keeps running, so "no traces" does not prove "no requests". A function that cannot tell "no failures" from "no data" hides the missing telemetry. In a real system, also set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` and read the diagnostics through the SDK's stderr callback (Python) or `stderr` option, because setting the variable alone may show nothing. Consider an alert on missing data.

## Fault 3: the grader checks the path (common mistake 17)

**Cause.** `grade_prod_inc_003` requires `tool_calls == ["search_kb", "draft_reply"]`. A correct run that searched twice has a different list and fails.

**Fix.**

```python
def grade_prod_inc_003(final_answer, tool_calls):
    return "settings" in final_answer.lower()
```

You may keep the parameter `tool_calls` so that callers do not break, or remove it and update the callers. Run A and B now pass. Run C still fails because its answer has no "settings".

**Why.** The criterion should describe the outcome: what the user got. The route is the agent's own business, and the model may take a different valid route on each run. A grader that fails good runs adds noise, and people stop trusting it.

**Extra thinking (task item 5).** Run the fixed grader on a run known to be broken (run C, or a saved answer from the failing release) and see it return False. Then run it on a good run and see True. If a regression task only ever passes, it does not test the failure. That is common mistake 16 and the step people skip.

## Summary table

| Symptom | Fault | Lesson mistake |
|---|---|---|
| 1 | `first_bad` returns the last failure | 4 Blaming the last span |
| 2 | `error_rate` returns 0.0 with no data | 9 Reading silence as health |
| 3 | grader requires an exact tool path | 17 An evaluation task that checks the path |

## Fault 4: `result` is read before the subtype is checked (common mistake 20) (added 2026-11, deepening)

**Cause.** In `summarize`, the first line is `text = message.result.strip()`. It runs for every run. Only a `success` run has a `result` field, so a capped or interrupted run raises `AttributeError` before any `subtype` branch is reached. The `try/except AttributeError` in the loop hides the crash as a report line, so nothing stops the job.

**Fix.** Read `result` only inside the `success` branch.

```python
def summarize(message):
    if message.subtype == "success":
        return f"done: {message.result.strip()}"
    if message.subtype == "error_max_turns":
        return f"turn limit, resume {message.session_id}"
    if message.subtype == "error_max_budget_usd":
        return f"budget limit, cost ${message.total_cost_usd:.4f}"
    return f"stopped: {message.subtype}"
```

**Check.** The output is now `run-1: done: Fixed the auth bug.`, `run-2: turn limit, resume s-2`, `run-3: budget limit, cost $1.0700` and `run-4: stopped: error_during_execution`.

**Why.** The agent-loop page says a capped run's final `ResultMessage` has a subtype and no `result` field, so check `subtype` first. The fault hides because testing used only successful runs, and because the broad-looking `except` turned a crash into an ordinary line. It matches the lesson's bad habit of treating every ending as success. Two related points. The `error_during_execution` run may have no cost, so reading `total_cost_usd` there would need a `None` check, as Part 5 of the lesson does. A single-shot `query()` also raises after yielding an error result, so the real loop needs its own try/except around the whole stream. The stand-in class only copies the documented "no `result` field" behaviour; the real SDK was not run.

| Symptom | Fault | Lesson mistake |
|---|---|---|
| 4 | `result` read before `subtype` is checked | 20 Reading `result` on a capped run |
