Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.9 Guided lab — diagnose a planted failure from traces

You will play the on-call engineer for a made-up support agent. A release went out, an alert fired, and all you have is a recorded trace file. You will find the cause, save the evidence, write the incident review and the runbook entry, and add the failure to a regression set.

**Time:** about 90 minutes for steps 1 to 12, and about 45 more for steps 13 to 17 (added 2026-11, deepening).

**Cost:** steps 1 to 11 and steps 13 to 17 cost nothing. They call no model and need no account, no API key and no network. Steps 13 to 17 use stand-in code (plain Python classes and invented data). They do not run the real Collector or the real SDK. Step 12 is optional. It makes two small API calls, which cost a fraction of a cent on `claude-sonnet-5-5` (about $2 per million input tokens and $10 per million output tokens, per the models page).

**This lab is the fallback route.** The lesson says you can reuse your own 13.7 deployment and 13.8 alerts. If yours are not in a usable state, this recorded trace file gives you the same job. If they are working, you can do the lab anyway and then repeat the diagnosis on your own traces.

All data is synthetic: invented data with no real customer content. A mock (used in step 11) is a stand-in program that behaves like the real service. The tool names, versions and times are invented for this lab. The `ok`, `time` and `err` fields in the trace file are this lab's own format. They are not an OpenTelemetry format and not a field list from the docs. The span names (`claude_code.llm_request`, `claude_code.tool`) are the ones the lesson takes from the Agent SDK observability page.

---

## Setup

1. You need Python 3.10 or later. Check it:

```bash
python3 --version
```

2. Make a work folder and a virtual environment. The offline steps need no packages, but the virtual environment keeps step 12 tidy.

```bash
mkdir -p ~/lab-13-9 && cd ~/lab-13-9
python3 -m venv .venv
source .venv/bin/activate
```

3. Environment variables: **none** for steps 1 to 11. For the optional step 12 only, you need `ANTHROPIC_API_KEY` set in your shell. Do not type the key into any file in this lab. Do not paste it into a note.

Keep a plain text file called `notes.md` open. The lesson says to write each idea, each test and each result as you go. You will use it as the timeline for the incident review.

---

## The scenario

A support agent has two tools, used in this order: `search_kb` (look up a help article) and `draft_reply` (write the reply). Release 2.1.0 went out at 10:00. At 10:05 the error-rate alert fired. Some instances were still on 2.0.9 until about 10:12.

---

## Step 1 — Build the trace file

Save this as `make_traces.py`.

```python
"""make_traces.py - writes traces.jsonl. Synthetic data."""
import json

LLM = "claude_code.llm_request"
TOOL = "claude_code.tool"

A_TIMES = ["09:50", "09:52", "09:54", "09:56", "09:58", "09:59",
           "10:00", "10:03", "10:06", "10:09", "10:11", "10:12"]
F_TIMES = ["10:02", "10:03", "10:04", "10:05", "10:06",
           "10:07", "10:08", "10:09", "10:10", "10:11"]
G_TIMES = ["10:04", "10:07", "10:10"]

rows = []


def add(trace, version, time, spans):
    for seq, (span, name, ok, ms, err) in enumerate(spans, start=1):
        rows.append({"trace": trace, "version": version, "time": time,
                     "seq": seq, "span": span, "name": name,
                     "ok": ok, "ms": ms, "err": err})


# Group A: healthy traces on 2.0.9
for i, t in enumerate(A_TIMES, start=1):
    add(f"t-a{i:02d}", "2.0.9", t, [
        (LLM, "", True, 900, ""),
        (TOOL, "search_kb", True, 400, ""),
        (LLM, "", True, 1200, ""),
        (TOOL, "draft_reply", True, 150, ""),
        (LLM, "", True, 1000, ""),
    ])

# Group N: two one-off API failures on 2.0.9, before the release
for i, t in enumerate(["09:55", "09:58"], start=1):
    add(f"t-n{i:02d}", "2.0.9", t, [(LLM, "", False, 2100, "overloaded_error")])

# Group F: the planted failure on 2.1.0
for i, t in enumerate(F_TIMES, start=1):
    add(f"t-f{i:02d}", "2.1.0", t, [
        (LLM, "", True, 900, ""),
        (TOOL, "search_kb", False, 5000, "timeout"),
        (LLM, "", True, 950, ""),
        (TOOL, "search_kb", False, 5000, "timeout"),
        (LLM, "", True, 940, ""),
        (TOOL, "search_kb", False, 5000, "timeout"),
        (LLM, "", True, 1500, ""),
    ])

# Group G: 2.1.0 traces that never call a tool
for i, t in enumerate(G_TIMES, start=1):
    add(f"t-g{i:02d}", "2.1.0", t, [(LLM, "", True, 700, "")])

with open("traces.jsonl", "w") as f:
    for row in rows:
        f.write(json.dumps(row) + "\n")

print("wrote", len(rows), "rows,", len({r["trace"] for r in rows}), "traces")
```

Run it, then count the lines:

```bash
python make_traces.py
wc -l traces.jsonl
```

**You should see:** `wrote 135 rows, 27 traces`, and `135 traces.jsonl` from `wc`.

**Why:** 12 healthy traces of 5 spans (60 rows), 2 one-span failures (2), 10 failing traces of 7 spans (70) and 3 one-span traces (3) make 135 rows. The file holds one JSON object per line, one line per span. That is the format the lesson's analyser reads.

---

## Step 2 — Write down the symptom

In `notes.md`, write:

```text
10:05  Alert: AgentHighErrorRatio (the 13.8 Prometheus alert) fired. Release 2.1.0 went out at 10:00.
```

**You should see:** nothing to run. This is step 1 of the diagnosis loop: note which alert, and when. It is the symptom. You do not know the cause yet, and you should not guess it in this line.

---

## Step 3 — Triage and preserve the evidence

Triage comes before the root-cause hunt. For a bad release, the mitigation is the rollback you learned in 13.7. In this lab the rollback is simulated, so you only record it. In your notes, write:

```text
10:12  Mitigation: rolled back to 2.0.9 (13.7 procedure). Error rate back to normal.
10:12  Saved failing traces to evidence/ before anything expired.
```

Now do the second line for real. Save this as `save_evidence.py`.

```python
"""save_evidence.py - copy the rows of every failing trace to evidence/."""
import json
import os
from collections import defaultdict

traces = defaultdict(list)
with open("traces.jsonl") as f:
    for line in f:
        row = json.loads(line)
        traces[row["trace"]].append(row)

os.makedirs("evidence", exist_ok=True)
saved = 0
with open("evidence/inc-001-failing.jsonl", "w") as out:
    for spans in traces.values():
        if any(not r["ok"] for r in spans):
            saved += 1
            for r in spans:
                out.write(json.dumps(r) + "\n")
print("saved", saved, "failing traces")
```

```bash
python save_evidence.py
wc -l evidence/inc-001-failing.jsonl
```

**You should see:** `saved 12 failing traces` and `72 evidence/inc-001-failing.jsonl`.

**Why:** 10 failing traces of 7 spans plus 2 of 1 span make 72 rows. Evidence is saved first because logs and traces can expire or be overwritten. The lesson also warns that a working rollback is not a root cause. The diagnosis continues.

---

## Step 4 — Scope: which runs fail, on which release

Save the lesson's analyser as `first_bad.py`.

```python
import json, sys
from collections import Counter, defaultdict

def load(path):
    traces = defaultdict(list)
    with open(path) as f:
        for line in f:
            row = json.loads(line)
            traces[row["trace"]].append(row)
    return traces

def first_bad(spans):
    for row in sorted(spans, key=lambda r: r["seq"]):
        if not row["ok"]:
            return row
    return None

traces = load(sys.argv[1])
by_release, first_bad_spans = Counter(), Counter()
for trace_id, spans in traces.items():
    version = spans[0]["version"]
    bad = first_bad(spans)
    by_release[(version, "failed" if bad else "ok")] += 1
    if bad:
        first_bad_spans[(bad["span"], bad["name"])] += 1
        print(f"{trace_id} v{version} first bad: seq {bad['seq']} "
              f"{bad['span']} {bad['name']} ({bad['ms']} ms)")

print("\ntraces per release:")
for (version, state), n in sorted(by_release.items()):
    print(f"  {version} {state}: {n}")
print("\nfirst bad span, counted:")
for (span, name), n in first_bad_spans.most_common():
    print(f"  {n} x {span} {name}")
```

```bash
python first_bad.py traces.jsonl
```

**You should see:**

```text
t-n01 v2.0.9 first bad: seq 1 claude_code.llm_request  (2100 ms)
t-n02 v2.0.9 first bad: seq 1 claude_code.llm_request  (2100 ms)
t-f01 v2.1.0 first bad: seq 2 claude_code.tool search_kb (5000 ms)
... (t-f02 to t-f09 look the same) ...
t-f10 v2.1.0 first bad: seq 2 claude_code.tool search_kb (5000 ms)

traces per release:
  2.0.9 failed: 2
  2.0.9 ok: 12
  2.1.0 failed: 10
  2.1.0 ok: 3

first bad span, counted:
  10 x claude_code.tool search_kb
  2 x claude_code.llm_request 
```

**Why, and what to read from it:**

- Ten of the 13 traces on 2.1.0 failed. Two of 14 on 2.0.9 failed. That is a lead towards the release. It is a correlation, not yet a cause. The lesson lists "chasing a spurious correlation" as one of the four traps.
- The two `llm_request` failures sit on 2.0.9, a different first-bad span with a different error. Count them: 2 against 10. Favour the likely cause ("horses, not zebras"). Look at their times in the trace file: both are before 10:00, so they are not linked to the release. Write them in your notes as a separate, smaller finding.
- The 3 healthy traces on 2.1.0 never called a tool. Not every 2.1.0 run fails. Only the runs that reach `search_kb` do.

Add to `notes.md`:

```text
Scope: 10 of 13 traces on 2.1.0 failed, all first-bad at search_kb. 2 of 14 on 2.0.9 failed
with overloaded_error at llm_request, both before 10:00 (unrelated, noted separately).
2.1.0 traces that never call a tool are fine.
```

---

## Step 5 — Find the first bad span in one trace

Save this as `show.py`.

```python
import json
import sys

wanted = sys.argv[1]
spans = []
with open("traces.jsonl") as f:
    for line in f:
        r = json.loads(line)
        if r["trace"] == wanted:
            spans.append(r)
spans.sort(key=lambda r: r["seq"])

print(f"{wanted} version={spans[0]['version']} time={spans[0]['time']}")
marked = False
for r in spans:
    state = "ok" if r["ok"] else "FAIL"
    parts = [str(r["seq"]), r["span"], r["name"], state, f"{r['ms']} ms", r["err"]]
    line = "  " + " ".join(p for p in parts if p)
    if not r["ok"] and not marked:
        line += "   <- first bad span"
        marked = True
    print(line)
```

```bash
python show.py t-f01
python show.py t-a07
```

**You should see:**

```text
t-f01 version=2.1.0 time=10:02
  1 claude_code.llm_request ok 900 ms
  2 claude_code.tool search_kb FAIL 5000 ms timeout   <- first bad span
  3 claude_code.llm_request ok 950 ms
  4 claude_code.tool search_kb FAIL 5000 ms timeout
  5 claude_code.llm_request ok 940 ms
  6 claude_code.tool search_kb FAIL 5000 ms timeout
  7 claude_code.llm_request ok 1500 ms
```

and

```text
t-a07 version=2.0.9 time=10:00
  1 claude_code.llm_request ok 900 ms
  2 claude_code.tool search_kb ok 400 ms
  3 claude_code.llm_request ok 1200 ms
  4 claude_code.tool draft_reply ok 150 ms
  5 claude_code.llm_request ok 1000 ms
```

**Why:**

- The first bad span is span 2, the first `search_kb` call, not span 7. Span 7 is `ok` here, but the final answer in this run would have been weak. The damage was done at span 2. This is the 9.4 rule: find the earliest step that went wrong.
- Ask what, why and where. The agent is still trying to do its job: it calls `search_kb` three times and gives up. The tool call takes 5000 ms and fails with `timeout`. A healthy call takes about 400 ms. A tool that waits exactly 5000 ms every time looks like a timeout limit being hit, which means the tool is waiting for something that does not answer. This differs from the lesson's worked example, where the tool failed in about 30 ms.

Add to `notes.md`:

```text
First bad span: seq 2, claude_code.tool search_kb, FAIL after 5000 ms, err=timeout.
Normal: 400 ms. The agent retries 3 times, then answers anyway. Span 7 is a symptom.
```

---

## Step 6 — Write two hypotheses and what each result would mean

Before you run a test, write it down. In `notes.md`:

```text
Hypothesis A: the knowledge-base server is down (a cause outside our release).
Hypothesis B: release 2.1.0 changed how the agent reaches the knowledge-base server.
Test: look only at search_kb spans in the window 10:00 to 10:12. Count ok and failed per version.
  If A is true: the 2.0.9 calls in that window also fail.
  If B is true: the 2.0.9 calls in that window pass, and the 2.1.0 calls fail.
Risk: none. The test only reads the saved trace file.
```

**Why:** a good test has mutually exclusive outcomes. The 2.0.9 instances that had not been updated yet are the control group (a comparison set that did not get the change, so you can see what the change did). If the server were down, they would fail too.

---

## Step 7 — Run the test

Save this as `kb_by_version.py`.

```python
import json
from collections import Counter

counts = Counter()
with open("traces.jsonl") as f:
    for line in f:
        r = json.loads(line)
        if r["name"] == "search_kb" and "10:00" <= r["time"] <= "10:12":
            counts[(r["version"], "ok" if r["ok"] else "failed")] += 1

for (version, state), n in sorted(counts.items()):
    print(f"{version} {state}: {n}")
```

```bash
python kb_by_version.py
```

**You should see:**

```text
2.0.9 ok: 6
2.1.0 failed: 30
```

**Why:** six `search_kb` calls on 2.0.9 in the window all succeeded. Thirty on 2.1.0 (10 traces, 3 calls each) all failed. Hypothesis A predicted that 2.0.9 would fail too, so A is rejected. B is supported. The string comparison on `"10:00" <= time <= "10:12"` works because the times are zero-padded `HH:MM`. Write the result in your notes.

This still does not name the cause. It tells you the knowledge-base server is reachable from 2.0.9 and not from 2.1.0.

---

## Step 8 — Name the root cause

Read the release notes of 2.1.0. Save them as `release_notes_2.1.0.txt` for your records. They are made up for this lab:

```text
Release 2.1.0
- Moved the knowledge-base address to a new setting. The new address is
  kb-new.example.internal. (That host name is not live yet.)
- Updated the reply-drafting prompt wording.
```

**What the traces gave you, and what they did not.** The traces localise the failure: which span (`search_kb`), which release (2.1.0), and how long (5000 ms, `timeout`). They do not name the root cause. The cause comes from the change record, here the release notes. So the roadmap outcome "diagnose from traces alone" is met up to the point of localisation. Naming the cause needs the change record.

**You should conclude:** the second bullet is a distractor: the drafting prompt does not explain a 5000 ms timeout in `search_kb`. The first bullet does: the agent now calls an address that does not answer, waits for its 5 second timeout, and fails. Every time. That matches both the failure time and the fact that only runs that reach `search_kb` fail.

Write in `notes.md`:

```text
Root cause: release 2.1.0 pointed the agent at kb-new.example.internal, which is not live.
search_kb waits its 5 s timeout and fails. Rollback only restored the old address.
Fix: restore the address, and add a startup check that the address answers before the deploy is accepted.
```

**Why:** the root cause is the change, not the release number. "Release 2.1.0" is where the cause lives. It is not the cause.

Note also what a trace cannot show you. With default settings you see span names, tool names, durations and token counts, not the request contents. You reached this conclusion from structure (which span, how long, which release) plus the release notes. You did not need to turn on content logging, and with real data you should not.

---

## Step 9 — Write the incident review

Save this as `incident-001.md`. Fill in every part. Keep it blameless: name no person, and describe what allowed the change to reach production.

```text
# INC-001 Knowledge-base timeouts after release 2.1.0

Owner: (a role, not a person's name)     Status: draft     Date: (today)

## Summary
(2 sentences: what happened and the impact)

## Impact
(how many runs failed, for how long)

## Root cause and trigger
(root cause, in one sentence; the trigger is the release)

## Timeline
10:00  Release 2.1.0 deployed.
10:05  Error-rate alert fired.
10:12  Rolled back to 2.0.9. Evidence saved.
(add your hypothesis, test and result lines from notes.md)

## Lessons learned
What went well:
What went poorly:
Where we got lucky:

## Action items
(P0 is the most urgent priority and P2 the least urgent. These levels are the team's own scale; the workbook does not define them.)

| Item | Type | Priority | Owner | Tracking |
|---|---|---|---|---|
| (item 1) | prevent | P0 | (one role) | (bug id) |
| (item 2) | detect | P0 | (one role) | (bug id) |
| (item 3) | detect | P1 | (one role) | (bug id) |
```

**Check yourself:** every action item has a type, a priority, one owner and a tracking reference. None is vague like "make deploys safer". For example: a prevent item such as "add a startup check that fails the deployment when the knowledge-base address does not answer", and a detect item such as "add an alert on the failure rate of the `search_kb` tool".

---

## Step 10 — Write the runbook entry

Save this as `runbook-search-kb.md`. Fill in each line, using the lesson's shape.

```text
Title:             search_kb tool times out after a release
Alert name:        AgentHighErrorRatio
Symptom:
Confirm in traces: (what to see: which release, which first bad span, how long it takes)
First mitigation:  (what to do first, before looking for a cause)
Root-cause checks: 1.
                   2.
Who to tell:
Verify recovery:
Links:             incident review INC-001; evaluation task prod-inc-001
Last tested:       (date, and by whom - not the author)
```

**Check yourself:** the "Confirm" line mentions the first bad span and the 5 second duration. The mitigation is the rollback. The root-cause checks include "do traces on the old release pass in the same window?" and "did the release change an address or setting?". The last line is empty until someone else has run it.

**Test the runbook.** An untested runbook is a risk. The lesson cites a real outage where untested rollback steps lengthened the outage. Give the file to another person and ask them to follow it on the `traces.jsonl` file, using only what is written. If nobody is available, put it aside for an hour, then follow it exactly as written on trace `t-f05`. Write down every step where you had to guess. Fix those lines. Then fill in "Last tested".

---

## Step 11 — Add the failure to the regression set

You will build a small evaluation task and prove that it fails on the broken release and passes on the fix.

First save `mock_agent.py`. It stands in for the agent. It calls no model, so it costs nothing and is the same every time.

```python
"""mock_agent.py - stand-in for the agent. No model, no cost. Synthetic."""
LIVE = "kb.example.internal"
KB = {"reset password":
      "To reset your password, open Settings, choose Security, then select Reset."}
VERSIONS = {"2.0.9": LIVE, "2.1.0": "kb-new.example.internal", "2.1.1": LIVE}
SORRY = "Sorry, I could not find an article for that."


def search_kb(query, kb_url):
    if kb_url != LIVE:
        raise TimeoutError("knowledge base did not answer in 5 s")
    return KB.get(query)


def answer(question, version):
    try:
        article = search_kb(question, VERSIONS[version])
    except TimeoutError:
        return SORRY
    if article is None:
        return SORRY
    return f"Here is what to do: {article}"
```

Then save the task as `prod-inc-001.json`:

```json
{
  "id": "prod-inc-001",
  "source": "incident INC-001, release 2.1.0, search_kb timed out",
  "set": "regression",
  "input": "reset password",
  "setup": "Mock knowledge base holds one synthetic article for 'reset password'.",
  "must_contain": ["Settings", "Security"],
  "must_not_contain": ["could not find"],
  "trials": 3
}
```

Then save the runner as `run_eval.py`.

```python
import json
import sys

from mock_agent import answer, VERSIONS

task = json.load(open("prod-inc-001.json"))
version = sys.argv[1]
passed = 0
for _ in range(task["trials"]):
    out = answer(task["input"], version)
    ok = (all(s in out for s in task["must_contain"])
          and not any(s in out for s in task["must_not_contain"]))
    passed += ok
print(f"{task['id']} on {version}: {passed}/{task['trials']} passed")
```

Run it against the broken release, then against the fixed one, then against the old one:

```bash
python run_eval.py 2.1.0
python run_eval.py 2.1.1
python run_eval.py 2.0.9
```

**You should see:**

```text
prod-inc-001 on 2.1.0: 0/3 passed
prod-inc-001 on 2.1.1: 3/3 passed
prod-inc-001 on 2.0.9: 3/3 passed
```

**Why:**

- The task fails on the broken release first. If it had passed there, it would not test the failure and would not catch a repeat. This is the step people skip.
- The pass criteria look at the final answer: it contains the steps and does not say the article was missing. They do not say "must call `search_kb` exactly once". Grade the outcome, not the path.
- `set` is `regression`: this agent could do the task, then could not, and now can. Its pass rate should sit near 100%.
- The input is synthetic. No real customer text was copied from a trace.
- `trials` is 3 only as a placeholder. A real agent varies between runs. This mock does not, so here all three trials are the same.
- One task is one case. It catches the same failure coming back. It does not catch its cousins, such as a different bad address.

Add to `notes.md`: `Eval task prod-inc-001 added to regression set. Fails on 2.1.0, passes on 2.1.1 and 2.0.9.`

---

## Step 12 — Optional, small cost: log the request ID of a real call

Skip this step if you have no API key. It needs `pip install anthropic` and `ANTHROPIC_API_KEY` set in your shell.

```bash
pip install anthropic
```

Save this as `call_and_log.py`. It is the lesson's Part 2, with one extra call that you expect to fail.

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"


def call_and_log(messages, model=MODEL):
    try:
        message = client.messages.create(
            model=model, max_tokens=1024, messages=messages
        )
        print(f"ok request_id={message._request_id}")
        return message
    except anthropic.RateLimitError as exc:
        print(f"429 rate limit or spend cap: {exc}")
        raise
    except anthropic.BadRequestError as exc:
        print(f"400 bad request, the SDK does not retry this unless the response carries an x-should-retry header: {exc}")
        raise
    except anthropic.APIStatusError as exc:
        print(f"API error status={exc.status_code} request_id={exc.request_id}: {exc}")
        raise
    except anthropic.APIConnectionError as exc:
        print(f"connection failure, no response arrived: {exc}")
        raise


call_and_log([{"role": "user", "content": "Hello, Claude"}])
try:
    # an invalid model name: the errors page lists a 404 for a missing resource (status for a bad model name not stated)
    call_and_log([{"role": "user", "content": "Hello"}], model="not-a-real-model")
except anthropic.APIError:
    pass
```

```bash
python call_and_log.py
```

**You should see:** a line like `ok request_id=req_...` for the first call. The second call uses an invalid model name. It is likely a 404 `not_found_error`, which the `APIStatusError` branch would print as `API error status=404 request_id=req_...`. The errors page does not state which status a bad model name returns, so record what you get and compare it with the errors page in `resources.md`.

On a failed call the request ID is `e.request_id` on the exception (the `request_id` field of the error body), as lesson section 3.7 and Part 4 say. Record the ID in `notes.md`. A connection failure has no response and so no request ID; that branch cannot print one.

**Why:** log `_request_id` on every successful call, so any run can be matched to one exact API request later. The `raise` at the end of each branch records the failure and lets it continue upward.

---

## Part 2 — agent-specific failures (added 2026-11, deepening)

Steps 13 to 17 practise lesson sections 3.12, 3.13 and the sampling part of section 4. Everything is offline. The classes, files and numbers are invented stand-ins. They show the idea; they are not the real Collector, SDK or API. All data is synthetic. Keep adding lines to `notes.md`.

---

## Step 13 — Walk down nested subagent spans (added 2026-11, deepening)

The lesson says a subagent's spans nest under the parent's `claude_code.tool` span, and that reading spans in time order makes one failure look like two. Save this as `nested.py`. The file format is this lab's own (it adds `id` and `parent`). It is not OTLP.

```python
"""nested.py - flat versus nested first bad span. Synthetic data."""
import json
from collections import defaultdict

INTER = "claude_code.interaction"
TOOL = "claude_code.tool"
LLM = "claude_code.llm_request"


def span(trace, id_, parent, seq, kind, name, ok, ms):
    return {"trace": trace, "id": id_, "parent": parent, "seq": seq,
            "span": kind, "name": name, "ok": ok, "ms": ms}


rows = [
    span("t-9", "a", None, 1, INTER, "", True, 5000),
    span("t-9", "b", "a", 2, TOOL, "subagent", False, 900),
    span("t-9", "c", "b", 3, TOOL, "get_ticket", False, 30),
    span("t-10", "a", None, 1, INTER, "", True, 4000),
    span("t-10", "b", "a", 2, TOOL, "subagent", True, 800),
    span("t-10", "c", "b", 3, TOOL, "get_ticket", True, 400),
    span("t-11", "a", None, 1, INTER, "", True, 4500),
    span("t-11", "b", "a", 2, TOOL, "subagent", False, 700),
    span("t-11", "c", "b", 3, LLM, "", True, 600),
]
with open("nested.jsonl", "w") as f:
    for r in rows:
        f.write(json.dumps(r) + "\n")
print("wrote", len(rows), "rows")


def flat_first_bad(spans):
    for r in sorted(spans, key=lambda r: r["seq"]):
        if not r["ok"]:
            return r
    return None


def nested_first_bad(spans):
    children = defaultdict(list)
    for r in spans:
        children[r["parent"]].append(r)

    def walk(parent_id):
        for r in sorted(children[parent_id], key=lambda r: r["seq"]):
            deeper = walk(r["id"])
            if deeper:
                return deeper
            if not r["ok"]:
                return r
        return None

    return walk(None)


traces = defaultdict(list)
for r in rows:
    traces[r["trace"]].append(r)
for tid, spans in traces.items():
    flat = flat_first_bad(spans)
    deep = nested_first_bad(spans)
    if flat:
        print(f"{tid} flat={flat['name']} nested={deep['name']}")
```

```bash
python nested.py
```

**You should see:**

```text
wrote 9 rows
t-9 flat=subagent nested=get_ticket
t-11 flat=subagent nested=subagent
```

**Why:**

- In `t-9` the flat reading stops at the `subagent` tool span (seq 2) because it is the earliest failed span. The nested walk goes down its children and finds `get_ticket` failing in 30 ms. That is the deepest failing span, and the one to investigate. The parent failed because its child failed.
- In `t-11` the subagent span failed but its only child is `ok`. Nothing is deeper, so both methods agree: the failure is in the subagent span itself.
- `t-10` is healthy and prints nothing.
- Limits: this relies on `seq` being right and on one clock. It is the lesson's Part 7 prototype, not an OTLP reader.

Add to `notes.md`: `Nested walk: t-9 root of failure is get_ticket under subagent, not subagent itself.`

---

## Step 14 — See which traces a sampling policy keeps (added 2026-11, deepening)

Lesson section 4 says an error-only tail policy drops "OK but wrong" traces, and that tail sampling needs all spans of a trace at one collector. This step simulates both ideas in plain Python. It is **not** the OpenTelemetry Collector and does not read your YAML. The `every_tenth` rule is a deterministic stand-in for the `probabilistic` policy, which is random in the real processor. Save as `sampling_sim.py`.

```python
"""sampling_sim.py - stand-in for tail sampling. NOT the Collector."""
traces = []
for i in range(20):
    traces.append({"id": f"t{i:02d}", "status": "OK", "ms": 1000,
                   "flag": False, "wrong": False})
traces[3].update(status="ERROR", ms=300)
traces[7].update(ms=7000)
traces[11].update(flag=True, wrong=True)
traces[15].update(wrong=True)


def errors(t):
    return t["status"] == "ERROR"


def slow(t):
    return t["ms"] > 5000


def every_tenth(t):
    return int(t["id"][1:]) % 10 == 0


def flagged(t):
    return t["flag"]


def kept(policies):
    return [t["id"] for t in traces if any(p(t) for p in policies)]


for label, pol in [("A (errors, slow, 1 in 10)", [errors, slow, every_tenth]),
                   ("B (A plus flagged)", [errors, slow, every_tenth, flagged])]:
    ids = kept(pol)
    wrong = [t["id"] for t in traces if t["wrong"] and t["id"] in ids]
    print(f"policy set {label}: kept {ids}")
    print(f"  wrong-answer traces kept: {len(wrong)} of 2")

spans = [("s1", "OK"), ("s2", "ERROR"), ("s3", "OK")]


def collector_keeps(group):
    if any(status == "ERROR" for _, status in group):
        return [sid for sid, _ in group]
    return []


split = {0: [], 1: []}
for i, s in enumerate(spans):
    split[i % 2].append(s)
kept_split = [sid for g in split.values() for sid in collector_keeps(g)]
print("spans split across two collectors: kept", kept_split)
print("spans routed by trace id: kept", collector_keeps(spans))
```

```bash
python sampling_sim.py
```

**You should see:**

```text
policy set A (errors, slow, 1 in 10): kept ['t00', 't03', 't07', 't10']
  wrong-answer traces kept: 0 of 2
policy set B (A plus flagged): kept ['t00', 't03', 't07', 't10', 't11']
  wrong-answer traces kept: 1 of 2
spans split across two collectors: kept ['s2']
spans routed by trace id: kept ['s1', 's2', 's3']
```

**Why:**

- Set A is the lesson's three policies. The two wrong-answer traces (`t11`, `t15`) have status OK, are fast, and are not in the 1-in-10 sample, so both are lost. The failure you most need to read is the one the policy drops.
- Set B adds a policy on a flag your own code sets (a validator fires, a thumbs-down arrives). It keeps `t11`. It still loses `t15`, which nobody flagged. A flag helps only for what you can detect; the random share is your net for the rest. The flag pattern is our design, not documented.
- The split demo: the collector that holds only `s2` sees the error and keeps a **partial** trace. The collector holding `s1` and `s3` sees no error and drops them. Routing every span of a trace to one collector keeps all three. This is the README's "MUST be received by the same collector instance".
- Retention periods for any backend were not verified, so this lab says nothing about how long kept traces last.

Add to `notes.md`: `Sampling: error-only drops OK-but-wrong traces. Need a flag policy or a random share, and one collector per trace.`

---

## Step 15 — Read the result subtype of a capped run (added 2026-11, deepening)

Lesson section 3.12 says a capped run ends with a `ResultMessage` whose `subtype` tells you why, and that a capped run has no `result` field. This step uses `SimpleNamespace` objects as stand-ins for result messages, so it needs no SDK and no model. The real Python class may expose fields differently; the safe habit is the same: read `subtype` first. Save as `subtypes.py`.

```python
"""subtypes.py - stand-ins for ResultMessage. No SDK, no model."""
from collections import Counter
from types import SimpleNamespace as NS


def ok_run():
    return NS(subtype="success", result="Fixed it.", session_id="s1",
              total_cost_usd=0.0123, num_turns=4)


def turns_run():
    return NS(subtype="error_max_turns", session_id="s2",
              total_cost_usd=0.5, num_turns=30)


def budget_run():
    return NS(subtype="error_max_budget_usd", session_id="s3",
              total_cost_usd=1.01, num_turns=12)


def describe(msg):
    if msg.subtype == "success":
        text = f"Done: {msg.result}"
    elif msg.subtype == "error_max_turns":
        text = f"Hit turn limit. Resume session {msg.session_id}."
    elif msg.subtype == "error_max_budget_usd":
        text = "Hit budget limit."
    else:
        text = f"Stopped: {msg.subtype}"
    cost = f"${msg.total_cost_usd:.4f}" if msg.total_cost_usd is not None else "n/a"
    return f"{msg.subtype}: {text} | turns={msg.num_turns} cost={cost}"


for make in (ok_run, turns_run, budget_run):
    print(describe(make()))

try:
    print(f"Done: {turns_run().result}")
except AttributeError:
    print("unsafe read on error_max_turns: AttributeError")

runs = ["success"] * 7 + ["error_max_turns"] * 3
counts = Counter(runs)
share = counts["error_max_turns"] / len(runs)
print(f"subtype counts: {dict(counts)}")
print(f"error_max_turns share: {share:.0%} (alert at 20%)")
if share >= 0.2:
    print("ALERT: possible loop")
```

```bash
python subtypes.py
```

**You should see:**

```text
success: Done: Fixed it. | turns=4 cost=$0.0123
error_max_turns: Hit turn limit. Resume session s2. | turns=30 cost=$0.5000
error_max_budget_usd: Hit budget limit. | turns=12 cost=$1.0100
unsafe read on error_max_turns: AttributeError
subtype counts: {'success': 7, 'error_max_turns': 3}
error_max_turns share: 30% (alert at 20%)
ALERT: possible loop
```

**Why:**

- `describe` checks `subtype` before it touches `result`. The unsafe read on the capped run fails, which is lesson mistake 20.
- The third run cost $1.01 against a cap you would have set at $1.00. Budget caps are checked after each response arrives, so spend can pass the cap by up to one response plus running subagents. The cap is soft.
- The share of `error_max_turns` is an early loop signal. The 20% threshold is invented for this lab. Choose your own from your own baseline.
- In a real run, set `max_turns` and `max_budget_usd` (both default to no limit) and wrap `query()` in `try/except`, as in lesson Part 5. That part needs a live model, so it is not run here.

Add to `notes.md`: `Runs: log subtype, num_turns, total_cost_usd for every run. Alert on rising error_max_turns share.`

---

## Step 16 — Catch order for spend-limit errors (added 2026-11, deepening)

Lesson mistake 21: `EnforcedSpendLimitReachedError` is a subclass of `RateLimitError`, so it must be caught first. The stand-in classes below copy that relationship. Save as `catch_order.py`.

```python
"""catch_order.py - stand-in exception classes. Not the anthropic SDK."""


class APIStatusError(Exception):
    def __init__(self, status, request_id):
        super().__init__(status)
        self.status_code = status
        self.request_id = request_id


class RateLimitError(APIStatusError):
    pass


class EnforcedSpendLimitReachedError(RateLimitError):
    pass


class APIConnectionError(Exception):
    pass


def wrong_order(exc):
    try:
        raise exc
    except RateLimitError:
        return "retry with backoff"
    except EnforcedSpendLimitReachedError:
        return "stop: spend cap, do not retry"
    except APIConnectionError:
        return "connection failure, no request id"


def right_order(exc):
    try:
        raise exc
    except EnforcedSpendLimitReachedError as e:
        return f"stop: spend cap, do not retry (request_id={e.request_id})"
    except RateLimitError as e:
        return f"retry with backoff (request_id={e.request_id})"
    except APIConnectionError:
        return "connection failure, no request id"


errors = [EnforcedSpendLimitReachedError(429, "req_1"),
          RateLimitError(429, "req_2"),
          APIConnectionError("timeout")]
print("wrong order:")
for e in errors:
    print(f"  {type(e).__name__} -> {wrong_order(e)}")
print("right order:")
for e in errors:
    print(f"  {type(e).__name__} -> {right_order(e)}")
```

```bash
python catch_order.py
```

**You should see:**

```text
wrong order:
  EnforcedSpendLimitReachedError -> retry with backoff
  RateLimitError -> retry with backoff
  APIConnectionError -> connection failure, no request id
right order:
  EnforcedSpendLimitReachedError -> stop: spend cap, do not retry (request_id=req_1)
  RateLimitError -> retry with backoff (request_id=req_2)
  APIConnectionError -> connection failure, no request id
```

**Why:**

- Python picks the first `except` that matches. A subclass matches its parent, so in `wrong_order` the spend-cap branch can never run. A spend-cap 429 "keeps failing until access resumes", so retrying it wastes time and calls.
- Only the status errors carry a request ID. The connection branch has no response and so no ID to log.
- Optional check against the real SDK (no API call, no cost; needs `pip install anthropic`):

```bash
python -c "import anthropic; print(issubclass(anthropic.EnforcedSpendLimitReachedError, anthropic.RateLimitError))"
```

The [errors page](https://platform.claude.com/docs/en/api/errors) (SDK error types) says `RateLimitError` also catches `EnforcedSpendLimitReachedError`, so the answer should be `True`. If you get an `AttributeError`, your SDK is older than the page's examples ("need the latest version of the SDK"); upgrade it, or read the page again.

---

## Step 17 — Count failure labels and look up a first check (added 2026-11, deepening)

Two small tools from lesson sections 3.12 and 3.13. First, error analysis: you read traces, write a label for each, then count. The labels below are invented. Second, a lookup from a symptom to the first check. Save as `analyse_labels.py`.

```python
"""analyse_labels.py - count labels, then look up a first check. Synthetic."""
from collections import Counter

labels = (["wrong_date"] * 5 + ["ignored_tool_result"] * 3
          + ["truncated_answer"] * 2 + ["other"] * 2)
counts = Counter(labels)
total = len(labels)
running = 0
for label, n in counts.most_common():
    running += n
    print(f"{label}: {n} ({n / total:.0%}), cumulative {running / total:.0%}")


def triage(e):
    if e.get("subtype") == "error_max_turns":
        return "loop: look for repeated tool arguments; cap max_turns and max_budget_usd"
    if e.get("status") == 404 and e.get("error_type") == "not_found_error" \
            and not e.get("recent_deploy"):
        return "model retired? read the deprecation table, change the model ID"
    if e.get("status") == 400 and e.get("after_upgrade"):
        return "removed parameter, prefill or thinking handling: read the exact message"
    if e.get("stop_reason") == "refusal":
        return "refusal, not an error: read stop_details"
    return "no rule: use the hypothesis loop"


events = [{"subtype": "error_max_turns"},
          {"status": 404, "error_type": "not_found_error", "recent_deploy": False},
          {"status": 400, "after_upgrade": True},
          {"status": 200, "stop_reason": "refusal"},
          {"status": 500}]
print()
for i, e in enumerate(events):
    print(f"{i}: {triage(e)}")
```

```bash
python analyse_labels.py
```

**You should see:**

```text
wrong_date: 5 (42%), cumulative 42%
ignored_tool_result: 3 (25%), cumulative 67%
truncated_answer: 2 (17%), cumulative 83%
other: 2 (17%), cumulative 100%

0: loop: look for repeated tool arguments; cap max_turns and max_budget_usd
1: model retired? read the deprecation table, change the model ID
2: removed parameter, prefill or thinking handling: read the exact message
3: refusal, not an error: read stop_details
4: no rule: use the hypothesis loop
```

**Why:**

- Counting tells you what to fix first. The top two labels are 67% of the problems you read, so write regression tasks for those first. The community field guide's own example says "just three issues accounted for over 60%". With only 12 labelled traces this is a lead, not a measurement; the lesson gives no confidence-interval method.
- The labels came from reading transcripts. Spans alone would not have shown them, because spans are `ok` and carry no content by default. Check the grader before you blame the agent.
- `triage` is the lesson's failure-mode table as code. It is a suggestion from the content team, and the 404 branch is a hypothesis: any missing resource gives a 404. The rule `not recent_deploy` mirrors "starting on a date, no deploy". Retirement dates move, so re-read the deprecation page rather than trusting a copy.
- The last event shows the limit of a lookup table. A 500 matches nothing, so you fall back on the method in section 3.3.

---

## What you have now

- `notes.md`: symptom, scope, first bad span, two hypotheses, the test and its result, the root cause, plus lines from steps 13 to 17.
- `evidence/inc-001-failing.jsonl`: the saved failing traces.
- `incident-001.md`, `runbook-search-kb.md`, `prod-inc-001.json`.
- `nested.py`, `sampling_sim.py`, `subtypes.py`, `catch_order.py`, `analyse_labels.py` (added 2026-11, deepening).

Next, do `exercise.md`. It uses a different failure and a blank file. Its Part D (added 2026-11, deepening) uses the ideas of steps 13 to 17.
