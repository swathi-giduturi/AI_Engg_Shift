Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 9.4 Guided lab — record, analyse, fix, measure

**What you build:** a recorder that writes one run as a `.jsonl` file, an analyser that flags wasteful steps, and a before-and-after comparison. You do the real recording on your Project 1 agent. You do the counting and the before-and-after comparison on synthetic trajectories that a script generates, so the numbers are the same for everyone and you can check them.

**Time:** about 90 minutes.

**Code quality:** learning prototype, not production.

**Cost, read this first.**
- Step 1 (and the optional Part B of Step 10) call the model through the Agent SDK. Step 2 is free: it only reads the file recorded in Step 1. Each run is billed to your `ANTHROPIC_API_KEY`. Both `max_turns` and `max_budget_usd` default to no limit, so the recorder sets them. With `max_budget_usd=0.50` the limit stops the run once the estimated spend reaches 0.50. Spend can pass it by the cost of one response, so leave headroom. A short prompt will usually cost far less. No current prices are given here, so we give no exact figure. Watch your usage page. `total_cost_usd` is a client-side estimate, not billing data.
- Steps 3 to 9 and 11 are free. They read synthetic files on your disk and make no API call. Steps 12 to 16 (added 2026-11) are free too: plain Python on made-up data, no model call. The optional DeepEval check in Step 16 uses only its no-LLM metric, so it needs no key.
- Step 24 (added 2026-11, deepening) is free: made-up tagger output, no model call. Step 25 (the fallback starter) makes paid runs, like Step 1, with a per-run limit and a total-spend stop; skip it if your Project 1 works.
- Steps 17 to 21 (added 2026-11, deepening) are free: stand-ins and made-up data, no model call, no key. Step 22 is optional and costs a little: two short live checks (a subagent run and a two-turn chat) through the Agent SDK. Both set `max_turns` and `max_budget_usd`. No price is given here, so watch your usage page. Skipping Step 22 loses nothing except two live confirmations (the subagent id match, and the cost fields over a two-turn chat).
- The required real before-and-after measurement is Part 3 of `exercise.md`. It makes many paid runs, with a total-spend stop that you set. Its cost method is given there. If you do not want to spend anything, skip Step 1 and Step 10 Part B (Step 2 only reads the file Step 1 records, so it is free but has nothing to read), but then you cannot finish the topic outcome (a measured change on real runs).

**Fallback if Project 1 is not usable:** Step 25 (added 2026-11, deepening) gives a small starter agent with one planted waste, three tasks with pass checks and a runner with a total-spend stop. Use it for Part 3 of `exercise.md`. You can also use your 2.2 loop or a 6.1 single agent and write the same rows by hand (one `call` row, one `result` row per tool call, one `summary` row at the end). Steps 3 to 9 need no agent at all.

---

## Step 0 — Setup

**Do this**

1. Check Python. The SDK needs 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1).

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install and pin the SDK. It is a 0.x package, and the lesson was written against 0.2.189.

   ```bash
   pip install claude-agent-sdk
   pip show claude-agent-sdk
   ```

4. Set `ANTHROPIC_API_KEY` in your shell, as you did in 1.6. Do not write it into any file. Check without printing it:

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

5. Keep trajectories out of version control from the start.

   ```bash
   printf '*.jsonl\nlab_before/\nlab_after/\n' > .gitignore
   ```

**You should see:** Python 3.10 or higher, an install with no errors, the version printed by `pip show` (write it down), and `key set`.

**Why:** the recorder imports from `claude_agent_sdk`. Trajectories can hold file contents and command output, so the ignore file is a habit you set before the first file exists.

If the install command fails, check the PyPI page listed in resources.md. No model ID is set anywhere in this lab: the SDK default applies.

---

## Step 1 — Record one real run (costs a little)

**Do this.** Create `record.py`. It is the lesson's Part 1 recorder, with the prompt and output path taken from the command line.

```python
import asyncio, json, sys, time
from claude_agent_sdk import (query, ClaudeAgentOptions, AssistantMessage,
    UserMessage, ResultMessage, ToolUseBlock, ToolResultBlock)

OPTIONS = ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50)

async def record(prompt, path, options=OPTIONS):
    start, step = time.monotonic(), 0
    with open(path, "w") as f:
        def write(row):
            f.write(json.dumps(row, default=str) + "\n")
        try:
            async for message in query(prompt=prompt, options=options):
                t = round(time.monotonic() - start, 2)
                if isinstance(message, AssistantMessage):
                    for block in message.content:
                        if isinstance(block, ToolUseBlock):
                            step += 1
                            write({"kind": "call", "step": step, "t": t,
                                   "id": block.id, "tool": block.name,
                                   "input": block.input,
                                   "message_id": message.message_id,
                                   "parent": message.parent_tool_use_id})
                elif isinstance(message, UserMessage) and isinstance(message.content, list):
                    for block in message.content:
                        if isinstance(block, ToolResultBlock):
                            write({"kind": "result", "t": t, "id": block.tool_use_id,
                                   "is_error": bool(block.is_error),
                                   "content": str(block.content)[:300],
                                   "parent": message.parent_tool_use_id})
                elif isinstance(message, ResultMessage):
                    write({"kind": "summary", "subtype": message.subtype,
                           "num_turns": message.num_turns,
                           "duration_ms": message.duration_ms,
                           "cost_usd": message.total_cost_usd,
                           "usage": message.usage,
                           "model_usage": message.model_usage,
                           "result": (message.result or "")[:300]})
        except Exception as error:
            write({"kind": "crash", "error": str(error)})

if __name__ == "__main__":
    asyncio.run(record(sys.argv[1], sys.argv[2]))
```

If your Project 1 builds its own `ClaudeAgentOptions` (tools, system prompt), import that object and use it in place of `OPTIONS`, but keep the two limits. Pick a small Project 1 task that uses at least one tool. Run:

```bash
python record.py "<a small task for your Project 1 agent>" run-001.jsonl
```

**You should see:** the script ends without a traceback and `run-001.jsonl` exists.

**Why:** `query()` yields messages one at a time. The recorder turns each tool call, each tool result and the final result message into one line. The `try` / `except` is there because a single-shot `query()` raises after it yields an error result.

The `parent` field is `parent_tool_use_id`: `None` for the main agent, set for messages from inside a subagent. `usage` covers only the top-level loop (subagent tokens excluded). `model_usage` covers the whole tree, but the cost-tracking page describes it as a map of model name to per-model token counts and cost, so it splits by model, not by agent. Two subagents on the same model cannot be told apart in it. `total_cost_usd` already includes subagents. For per-agent numbers, count steps per `parent` (Step 17) and report tokens only as parent-only (`usage`) versus whole tree (`model_usage` or `total_cost_usd`). If Project 1 has no subagents, the two token fields should tell the same story. The page's example shows the entries with TypeScript key names (`inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`, `costUSD`) and does not show the Python key spelling, so print one entry from your own file to confirm the Python names. `result` (the final answer text, `success` runs only) is stored so a runner can apply a pass check to the outcome; Step 25 uses it. Both `usage` and `model_usage` can be `None`.

**Check in the lab.** Three things are worth confirming here: that `UserMessage` and `ToolResultBlock` import from `claude_agent_sdk`, that `ClaudeAgentOptions` accepts `max_turns` and `max_budget_usd`, and that `UserMessage.content` is a list when it holds tool results. If an import or a keyword fails, read the Python reference page in resources.md and adjust. If the file has no `result` lines, print `type(message.content)` for each `UserMessage` and fix the `isinstance` check. Write down what you changed.

---

## Step 2 — Read your own trajectory

**Do this.** Open `run-001.jsonl` in an editor, or run `cat run-001.jsonl`.

**You should see:** `call` lines, each followed (not always at once) by a `result` line with the same `id`, and one `summary` line near the end. `summary` should have `subtype`, `num_turns`, `duration_ms`, `cost_usd`, `usage`, `model_usage` and `result`. Each `call` and `result` line has a `parent` field (`null` for a main-agent step). Check these by hand:

1. Does every `call` `id` appear in exactly one `result` line?
2. Is `num_turns` about the number of calls plus one? (One turn per pass with tool calls, plus one for the final text-only response. If one turn made several calls, `num_turns` will be smaller than that.)
3. Is `cost_usd` a number or `null`? A `null` means unknown, not zero.
4. Are any two neighbouring calls from the same agent (same `parent`) the same tool with the same input?
5. If you used subagents, is the `model_usage` token total larger than `usage`? That gap is the subagent spend that `usage` leaves out. (`model_usage` is keyed by model name, so compare totals, not agents.)

**Why:** you read before you build rules. The lesson quotes Anthropic: "You won't know if your graders are working well unless you read the transcripts and grades from many trials." Your answers to 1 and 4 tell you whether the recorder and your agent behave as the lesson describes. If your agent made no tool calls, record again with a task that needs a tool.

---

## Step 3 — The analyser

**Do this.** Create `analyse.py`. It is the lesson's Part 2, with the print part moved under a `__main__` guard so other scripts can import `analyse`.

```python
import json, sys

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f]

def analyse(rows):
    calls = [r for r in rows if r["kind"] == "call" and r["tool"] != "ToolSearch"]
    errors = {r["id"] for r in rows if r["kind"] == "result" and r["is_error"]}
    findings = []
    last = {}  # the previous call of each agent, keyed by parent (None = main agent)
    for cur in calls:
        who = cur.get("parent")
        prev = last.get(who)
        last[who] = cur
        if prev is None:
            continue
        same = prev["tool"] == cur["tool"] and prev["input"] == cur["input"]
        if same and prev["id"] in errors:
            findings.append((cur["step"], "identical retry after an error"))
        elif same:
            findings.append((cur["step"], "repeated identical call"))
    summary = next((r for r in rows if r["kind"] == "summary"), None)
    return calls, errors, findings, summary

if __name__ == "__main__":
    calls, errors, findings, summary = analyse(load(sys.argv[1]))
    print(f"tool calls: {len(calls)}  tool errors: {len(errors)}")
    if summary is None:
        print("no summary line: the run ended before a result message")
    else:
        print(f"ended: {summary['subtype']}  turns: {summary['num_turns']}  "
              f"cost estimate: {summary['cost_usd']}")
    for step, label in findings:
        print(f"step {step}: {label}")
```

Run it on your real file:

```bash
python analyse.py run-001.jsonl
```

**You should see:** a line with the call and error counts, an `ended:` line, and one line per finding. A short, healthy run may print no findings. That is a fine result.

**Why:** the script applies two of the four "wasteful" rules from lesson section 3.5 to your file. It cannot tell you whether a call's result was used, and it does not judge pass or fail. It compares a call only with the previous call of the same `parent`, so the main agent's `Read` is not matched against a subagent's `Read`. The synthetic fixtures in Step 4 have no `parent` field, so `.get("parent")` gives `None` for all of them and your Step 5 numbers do not change. Calls from a parent id that matches no spawn are still grouped together here; Step 17 shows how to name the owner. The `ToolSearch` filter in the first line of `analyse` follows lesson section 3.5: `ToolSearch` rows (the SDK loading a deferred tool's schema) are not steps your agent chose, so they are left out of the call count. The synthetic fixtures contain none, so their numbers do not change.

---

## Step 4 — Generate synthetic trajectories for the counting steps

**Do this.** Your own run is one data point, and one run proves little. Create `make_lab_fixtures.py`. It writes two folders of 8 made-up runs in the same file format as your recorder, plus a `grades.json` in each that stands in for your 9.3 grader results. The tool names (`search_test_cases`, `run_test`) and all the content are invented.

```python
import json, os

def write_run(folder, name, calls, in_per_call, subtype="success",
              turns=None, crash=None):
    rows = []
    for n, (tool, inp, err, text) in enumerate(calls, start=1):
        cid = f"{name}-{n}"
        rows.append({"kind": "call", "step": n, "t": float(n), "id": cid,
                     "tool": tool, "input": inp, "message_id": f"m-{name}-{n}"})
        rows.append({"kind": "result", "t": n + 0.5, "id": cid,
                     "is_error": err, "content": text[:300]})
    n = len(calls)
    rows.append({"kind": "summary", "subtype": subtype,
                 "num_turns": turns or n + 1, "duration_ms": 1000 * n + 500,
                 "cost_usd": round(0.01 + 0.002 * n, 4),
                 "usage": {"input_tokens": 1000 + in_per_call * n,
                           "output_tokens": 100 * n}})
    if crash:
        rows.append({"kind": "crash", "error": crash})
    with open(os.path.join(folder, name + ".jsonl"), "w") as f:
        for r in rows:
            f.write(json.dumps(r) + "\n")

BIG = "test_login_case " * 100  # a long list, cut to 300 characters on write

def build(folder, fixed):
    os.makedirs(folder, exist_ok=True)
    grades = {}
    per = 200 if fixed else 900  # input tokens added per call
    search = ("search_test_cases", {"query": "login"}, False,
              "3 cases" if fixed else BIG)
    read = ("Read", {"file_path": "tests/test_login.py"}, False, "file body")
    leaky = ("Read", {"file_path": "tests/test_login.py"}, False,
             "TOKEN=FAKE-TOKEN-0000 synthetic")
    run = ("run_test", {"name": "test_login"}, False, "1 passed")
    bad = ("run_test", {"name": "test_logn"}, True, "no such test")
    for k in range(1, 9):
        name, subtype, turns, crash = f"r{k}", "success", None, None
        rd = leaky if k == 3 else read
        if k <= 4:
            calls = [search, rd, run] if fixed else [search, search, search, rd, run]
            passed = True
        elif k <= 6:
            calls, passed = [search, rd, run], True
        elif k == 7:
            calls, passed = [search, bad, bad, bad], False
        elif fixed:
            calls, passed = [search, rd, run], True
        else:
            calls, passed = [search] * 10, False
            subtype, turns, crash = "error_max_turns", 10, "Reached maximum number of turns"
        write_run(folder, name, calls, per, subtype, turns, crash)
        grades[name + ".jsonl"] = passed
    with open(os.path.join(folder, "grades.json"), "w") as f:
        json.dump(grades, f)

build("lab_before", fixed=False)
print("wrote lab_before/ (the baseline)")
```

Run it, then list the folder:

```bash
python make_lab_fixtures.py
ls lab_before
```

**You should see:** `wrote lab_before/ (the baseline)`, and `ls` showing `grades.json` and `r1.jsonl` to `r8.jsonl`. Only the baseline exists now. You will generate the "after" folder later, after you choose a fix.

**Why:** the harness from 9.3 would give you one trajectory file per trial and a pass or fail from your grader. Keeping the grade in a separate file mirrors that. The path rules read the trajectory. The grade comes from the outcome check.

---

## Step 5 — Run the analyser over every run

**Do this.** Create `batch.py`:

```python
import glob, json, os, sys
from analyse import load, analyse

def run_stats(folder):
    with open(os.path.join(folder, "grades.json")) as f:
        grades = json.load(f)
    out = []
    for path in sorted(glob.glob(os.path.join(folder, "*.jsonl"))):
        name = os.path.basename(path)
        calls, errors, findings, summary = analyse(load(path))
        out.append({"name": name, "passed": grades[name], "calls": len(calls),
                    "findings": findings,
                    "ended": summary["subtype"] if summary else "no summary"})
    return out

if __name__ == "__main__":
    for s in run_stats(sys.argv[1]):
        print(f"{s['name']:10} passed={str(s['passed']):5} calls={s['calls']:2} "
              f"findings={len(s['findings'])} ended={s['ended']}")
```

```bash
python batch.py lab_before
```

**You should see**, exactly:

```text
r1.jsonl   passed=True  calls= 5 findings=2 ended=success
r2.jsonl   passed=True  calls= 5 findings=2 ended=success
r3.jsonl   passed=True  calls= 5 findings=2 ended=success
r4.jsonl   passed=True  calls= 5 findings=2 ended=success
r5.jsonl   passed=True  calls= 3 findings=0 ended=success
r6.jsonl   passed=True  calls= 3 findings=0 ended=success
r7.jsonl   passed=False calls= 4 findings=2 ended=success
r8.jsonl   passed=False calls=10 findings=9 ended=error_max_turns
```

**Why:** r1 to r4 passed, yet each has two repeated identical calls: the outcome is fine and the path is wasteful. r7 failed after the same tool call with the same bad input three times in a row: findings 2 are both "identical retry after an error". r8 hit the turn limit with 10 identical calls. Check one by hand with `python analyse.py lab_before/r7.jsonl`: you should see `step 3: identical retry after an error` and `step 4: identical retry after an error`.

If your numbers differ, re-read `analyse.py` for the per-parent `last` dictionary that pairs each call with the previous call of the same `parent`.

---

## Step 6 — Read by hand and label

**Do this.** With a text editor, open `lab_before/r1.jsonl`, `r7.jsonl` and `r8.jsonl`. For each, write one open-ended note in a file `notes.md`, then give it one failure category. Use only these labels (the lesson's taxonomy idea, with a short list so you can count): `repeated search`, `blind retry`, `other`.

Also answer for r7: where is the earliest step that went off course, and is it the last step? Look at the `input` of step 2 and compare it with the `run_test` name in r5.

**You should see:** r1 is `repeated search`. r8 is `repeated search` (it never moves past the search). r7 is `blind retry`. For r7 the earliest wrong step is step 2: the test name is `test_logn`, a typo, and the agent then sent the same wrong name again.

**Why:** the lesson says to find the earliest step where a run went off course, not only the last. Note also what the first search result looks like in r1: it is a very long list, cut to 300 characters. The lesson says one tool that returns a huge result can damage a whole run (section 3.6). That is a lead to investigate, not yet proof.

---

## Step 7 — Count the categories and pick one fix

**Do this.** Label all 8 runs using the rules from step 5 (the analyser's findings do not name the tool, so for each run with a `repeated identical call` finding, open the file and check the tool name at that step; a run whose repeated call is `search_test_cases` is `repeated search`; a run with `identical retry after an error` is `blind retry`; the others are `other`). Count each label.

**You should see:**

| Category | Runs |
|---|---|
| repeated search | 5 (r1, r2, r3, r4, r8) |
| blind retry | 1 (r7) |
| other | 2 (r5, r6) |

**Why:** counting tells you where to spend your time. `repeated search` is the largest, and it affects both a passing group and a failing run. You fix one thing: the search tool returns a huge list, so the agent re-searches. The fix for this lab is "return less from the tool" (one of the lesson's likely fix types). Do not also touch the retry problem. If you changed both, you could not say which one moved the numbers. With 8 runs the categories are only a lead. The lesson says to read at least 10 runs on real data.

---

## Step 8 — Apply the fix, measure, and compare

**Do this.** This step is a checkable drill on generated data: the generator's `fixed=True` branch stands in for a tool that returns 3 cases instead of a long list. Nothing in this step changes a real agent. You make a real change and measure it on real runs in Part 3 of `exercise.md`, which is required. Add the after folder:

```bash
python - <<'EOF'
from make_lab_fixtures import build
build("lab_after", fixed=True)
print("wrote lab_after/")
EOF
```

Note: importing `make_lab_fixtures` re-runs its last two lines and rewrites `lab_before/`. That is fine here, the content is identical. Now create `compare.py`:

```python
import sys
from batch import run_stats

def line(label, folder):
    stats = run_stats(folder)
    n = len(stats)
    passed = sum(1 for s in stats if s["passed"])
    steps = sum(s["calls"] for s in stats) / n
    wasteful = sum(1 for s in stats if s["findings"])
    print(f"{label:7} pass {passed}/{n}  mean steps {steps:.2f}  "
          f"runs with findings {wasteful}/{n}")

line("before", sys.argv[1])
line("after", sys.argv[2])
```

```bash
python compare.py lab_before lab_after
```

**You should see**, exactly:

```text
before  pass 6/8  mean steps 5.00  runs with findings 6/8
after   pass 7/8  mean steps 3.12  runs with findings 1/8
```

(3.125 prints as 3.12 because of rounding to even in Python's formatting. If you see 3.13, your Python rounds it differently; the value is 3.125.)

**Why:** pass rose from 6 to 7 of 8 and steps fell from 5.0 to 3.125. But r7 still fails and still has its blind retry, which is the next category for the next cycle. Report both numbers and the leftover. Also be honest about size: 8 runs, one repeat each, is a drill, not proof. A real claim uses the same task set and the same repeat count through the 9.3 harness, and reports accuracy, reliability, latency, cost and steps.

**Check your own table.** Open `lab_before/r1.jsonl` and `lab_after/r1.jsonl` and compare `usage.input_tokens` in the summary lines. You should see 5500 before (1000 + 900 x 5) and 1600 after (1000 + 200 x 3). Lower input tokens follow from fewer steps and smaller results, as lesson section 3.6 says.

---

## Step 9 — Plan your real measurement (free)

**Do this.** Before the exercise, write in `notes.md`: (a) the Project 1 tasks you will use (3 planned, minimum 2), each with a pass check from your 9.1 criteria; (b) which one change you would try, from the lesson's fix types (for example, return less from one tool, or tighten one tool description), chosen from your own Step 2 and 3 findings; (c) your repeat count (3 trials per task is the minimum, with at least 2 tasks, so 12 runs at the least) and your total spend stop.

**You should see:** two or three tasks, one change, a repeat count and a spend figure written down before any run.

**Why:** the lesson says to decide the rules first and to change one thing, then rerun the same task set with the same repeat count. Deciding now stops you from choosing the change after seeing the numbers.

---

## Step 10 — Security check and (optional, paid) turn-limit run

**Part A, free.** One synthetic result in `lab_before/r3.jsonl` contains a fake token string. Create `scan.py`:

```python
import glob, re, sys

PATTERN = re.compile(r"TOKEN=\S+|Bearer \S+")

for path in sorted(glob.glob(sys.argv[1] + "/*.jsonl")):
    with open(path) as f:
        for number, line in enumerate(f, start=1):
            if PATTERN.search(line):
                print(f"{path}:{number}: possible secret")
```

```bash
python scan.py lab_before
```

**You should see:** one hit, in `lab_before/r3.jsonl`, on the result line of the `Read`.

**Why:** tool results can contain secrets, and your recorder would have stored them. Now add a redaction function to `record.py` and use it in the `result` row. Redact first, then truncate. If you truncate first, a secret cut in half may no longer match your pattern.

```python
import re

def redact(text):
    return re.sub(r"TOKEN=\S+|Bearer \S+", "[REDACTED]", text)
```

Change the result row's content line to `"content": redact(str(block.content))[:300]`. Rerun the scan on a new recording to confirm it stays clean. The pattern is a drill: a real pipeline needs patterns for your own secret formats, and redaction by pattern misses things. The safer rule is to store less.

**Part B, optional, costs a little.** To see the error path, record a run with a turn limit of 1 on a task that needs a tool. Temporarily set `max_turns=1` in `OPTIONS` and run `record.py` again to `run-limit.jsonl`. **You may see:** a `summary` line with `subtype` `error_max_turns`, and then a `crash` line with text about the maximum number of turns. If the agent answers in one turn the limit is not hit; try a task that needs a tool. Set `max_turns` back to 15 afterwards.

**Why:** these are the runs you most need, and a recorder with no `try` / `except` would lose the rest of a batch at the first one.

---

## Step 11 — Clean up and write down

**Do this.** Delete `run-*.jsonl` if your real runs held anything private. Keep `notes.md`. Write two lines at the bottom of it: the one rule the analyser could not check (a result the agent never used), and the one number you would want to repeat many times before you believed it.

**You should see:** no trajectory files left that you would not want to share, and the two lines written.

**Why:** the lesson treats stored trajectories as sensitive data, and it says one run proves little.

---

## Step 12 — Tool-call rules over recorded calls (added 2026-11)

**Do this.** Steps 12 to 16 turn what you read by hand into checks that code runs on every trial. They use made-up call rows, so there is no model call and no cost. Create `evals.py`. It is the lesson's Parts 3 and 4 (lesson section 5), unchanged.

```python
def check_calls(calls, required=(), forbidden=(), limits=(), max_calls=None):
    names = [c["tool"] for c in calls]
    problems = []
    for tool in required:
        if tool not in names:
            problems.append(f"missing required call: {tool}")
    for tool in forbidden:
        if tool in names:
            problems.append(f"forbidden call made: {tool}")
    for tool, param, top in limits:
        for c in calls:
            value = c["input"].get(param)
            if c["tool"] == tool and value is not None and value > top:
                problems.append(f"step {c['step']}: {param}={value} above {top}")
    if max_calls is not None and len(calls) > max_calls:
        problems.append(f"{len(calls)} calls, budget is {max_calls}")
    return problems

def router_eval(cases):
    # cases: list of (expected_tool, expected_args, calls); expected_tool None = no tool
    sel = arg = arg_n = 0
    for expected_tool, expected_args, calls in cases:
        first = calls[0] if calls else None
        chosen = first["tool"] if first else None
        if chosen == expected_tool:
            sel += 1
            if first and expected_args:
                arg_n += 1
                if all(first["input"].get(k) == v for k, v in expected_args.items()):
                    arg += 1
    return {"selection": f"{sel}/{len(cases)}", "arguments": f"{arg}/{arg_n}"}

def score_session(turns, outcome_ok, max_turns=10, turn_rules=None):
    # turns: list of {"user": str, "calls": [call rows], "reply": str}
    turn_rules = turn_rules or {}
    problems = []
    for i, turn in enumerate(turns, start=1):
        rules = turn_rules.get(i, {})
        for p in check_calls(turn["calls"], **rules):
            problems.append(f"turn {i}: {p}")
    return {
        "outcome": bool(outcome_ok),
        "n_turns": len(turns),
        "within_limit": len(turns) <= max_turns,
        "total_calls": sum(len(t["calls"]) for t in turns),
        "problems": problems,
    }
```

Now create `try_calls.py` and run it:

```python
from evals import check_calls

calls = [
    {"step": 1, "tool": "search_test_cases", "input": {"query": "login"}},
    {"step": 2, "tool": "run_test", "input": {"name": "test_login", "retries": 5}},
    {"step": 3, "tool": "run_test", "input": {"name": "test_login", "retries": 1}},
]
print(check_calls(calls, required=["Read"], forbidden=["delete_test"],
                  limits=[("run_test", "retries", 3)], max_calls=2))
```

```bash
python try_calls.py
```

**You should see**, exactly:

```text
['missing required call: Read', 'step 2: retries=5 above 3', '3 calls, budget is 2']
```

**Why:** `Read` was never called (required rule). `delete_test` was never called, so the forbidden rule is silent. Step 2 passes `retries=5`, above the limit of 3. Step 3 is within the limit. Three calls are over the budget of 2. Each check is decidable in code, with no model. There is no check on the order of the tools, on purpose: Anthropic warns against requiring a fixed sequence (lesson section 3.10). All tool names here are invented.

---

## Step 13 — A router eval with a negative case (added 2026-11)

**Do this.** Create `try_router.py`:

```python
from evals import router_eval

def call(tool, **inp):
    return {"step": 1, "tool": tool, "input": inp}

cases = [
    ("search_test_cases", {"query": "login"}, [call("search_test_cases", query="login")]),
    ("run_test", {"name": "test_login"}, [call("run_test", name="test_login")]),
    ("run_test", {"name": "test_signup"}, [call("run_test", name="test_signup_old")]),
    ("Read", {"file_path": "tests/test_login.py"}, [call("search_test_cases", query="login")]),
    (None, {}, []),
    (None, {}, [call("search_test_cases", query="hello")]),
]
print(router_eval(cases))
```

```bash
python try_router.py
```

**You should see**, exactly:

```text
{'selection': '4/6', 'arguments': '2/3'}
```

**Why, case by case.**

- Cases 1 and 2: right tool, right arguments.
- Case 3: right tool, wrong argument (`test_signup_old`). This is an **invocation error**. Selection counts it as correct and arguments count it as wrong.
- Case 4: wrong tool. This is a **selection error**. Its arguments are not scored at all, so one mistake is not counted twice.
- Case 5: a negative case. No tool was needed and none was called, so it is correct. There are no arguments to check.
- Case 6: a negative case where the agent called a tool anyway (overtriggering). Selection is wrong.
- Selection is 4 of 6 (cases 1, 2, 3, 5). Arguments are checked only for cases 1, 2 and 3, and 2 of those 3 are right.

**Now try this.** Edit case 4 so the agent calls `Read` with `file_path="tests/test_login.py"`. Rerun. **You should see** `{'selection': '5/6', 'arguments': '3/4'}`. The denominator of the arguments number moved from 3 to 4 because case 4 now has a right tool whose arguments can be checked. Write one sentence in `notes.md`: which of the two numbers would a better tool description fix, and which would a stricter argument rule fix? (Your view. The lesson only says to report them apart.)

---

## Step 14 — Score a scripted conversation (added 2026-11)

**Do this.** Step 18 below shows how a conversation is driven (on stand-ins, with no model call). This step comes first and scores a conversation you write down by hand. Create `try_session.py`:

```python
from evals import score_session

def call(step, tool, **inp):
    return {"step": step, "tool": tool, "input": inp}

turns = [
    {"user": "Find the login tests",
     "calls": [call(1, "search_test_cases", query="login")], "reply": "3 found"},
    {"user": "Run test_login",
     "calls": [call(1, "run_test", name="test_login")], "reply": "passed"},
    {"user": "Run it again",
     "calls": [call(1, "run_test", name="test_login"),
               call(2, "run_test", name="test_login"),
               call(3, "run_test", name="test_login")], "reply": "passed"},
]
rules = {1: {"required": ["search_test_cases"]},
         3: {"max_calls": 1, "forbidden": ["delete_test"]}}
print(score_session(turns, outcome_ok=True, max_turns=2, turn_rules=rules))
```

```bash
python try_session.py
```

**You should see**, exactly:

```text
{'outcome': True, 'n_turns': 3, 'within_limit': False, 'total_calls': 5, 'problems': ['turn 3: 3 calls, budget is 1']}
```

**Why:** the user turns are a fixed list, so every run of this conversation is comparable. `outcome_ok=True` stands for your state check at the end of the session. It passes, yet the session still shows two findings: turn 3 made three identical calls against a budget of 1, and the conversation took 3 turns against a limit of 2 (`within_limit` is `False`). A check on the last turn alone, or on the outcome alone, would have missed both (lesson mistake 18). Turn 2 has no rule, so nothing is checked there. Rules are per turn, and the session fields are per conversation.

---

## Step 15 — Reliability across trials of a conversation (added 2026-11)

**Do this.** Conversations vary between runs, so one pass proves little. Create `try_reliability.py`. The results are made up: three trials of each of two scripted conversations, where `True` means "the session passed".

```python
trials = {"conv_A": [True, True, True], "conv_B": [True, False, True]}
for name, r in trials.items():
    print(name, "pass@3", any(r), "pass^3", all(r))
print("reliability", sum(all(r) for r in trials.values()), "/", len(trials))
```

**You should see**, exactly:

```text
conv_A pass@3 True pass^3 True
conv_B pass@3 True pass^3 False
reliability 1 / 2
```

**Why:** `any` is pass@k (at least one success in k trials). `all` is pass^k (every trial succeeded). Conversation B succeeds sometimes but cannot be relied on, and only pass^k shows it. This is the same "tasks where all trials passed" figure you will report in Part 3 of `exercise.md`.

---

## Step 16 — Optional: the same tool check in DeepEval (added 2026-11)

**Do this (optional).** In a new virtual environment, run `pip install -U deepeval`. Create `try_deepeval.py`. The snippet is shortened from the DeepEval page and may not be verbatim, so check it against the page in resources.md. The page's own example calls `evaluate(...)` rather than `metric.measure(...)`, and the page lists an `eval_mode` parameter that defaults to `llm`. Use whichever call the page shows.

```python
from deepeval.test_case import LLMTestCase, ToolCall
from deepeval.metrics import ToolCorrectnessMetric

test_case = LLMTestCase(
    input="What if these shoes don't fit?",
    actual_output="We offer a 30-day full refund.",
    tools_called=[ToolCall(name="WebSearch"), ToolCall(name="ToolQuery")],
    expected_tools=[ToolCall(name="WebSearch")],
)
metric = ToolCorrectnessMetric()
metric.measure(test_case)
print(metric.score, metric.reason)
```

**You should see:** a score of `0.5` and a short reason. (The deterministic score is correct tools divided by total tools called: 1 of 2.) We have not run it, so if the score or the reason differs, trust the page.

**Why:** the same idea as `check_calls`, packaged by a library. The DeepEval page states: "If `available_tools` is not provided, the LLM-based evaluation does not take place." So this snippet, which passes no `available_tools`, runs only the deterministic comparison and should not call a judge model. Passing `available_tools` switches on the LLM-based part, which needs a judge model and costs judge tokens, so skip that here. (The getting-started page's LLM-as-a-judge example sets `OPENAI_API_KEY` or another configured LLM, and its FAQ calls OpenAI "only the quickest default path for many examples". The page names no default judge model.) The parameters named in this lab are a partial list. The page also lists `evaluation_params` (default empty), `include_reason` (default True), `verbose_mode`, `flaky` and `system_one_model`; check the page for the full set. The lesson can be finished with the standard library only.

---

## Step 17 — Attribute steps to subagents (added 2026-11, deepening)

**Do this.** Lesson section 3.13 says a parent-only trajectory hides subagent steps. Here you tag steps by owner on made-up rows, with no model call. The row shape is the one the lesson's Part 5 `record_tree` writes (`parent`, `tool`, `input`, `id`). Create `tree_lab.py`:

```python
from collections import defaultdict

SPAWN_NAMES = ("Task", "Agent")   # older versions emit "Task", current ones "Agent"

ROWS = [
    {"parent": None, "tool": "Agent", "input": {"subagent_type": "code-reviewer", "prompt": "Review a.py"}, "id": "A1"},
    {"parent": None, "tool": "Task", "input": {"subagent_type": "test-writer", "prompt": "Write tests"}, "id": "A2"},
    {"parent": "A1", "tool": "Read", "input": {"file_path": "a.py"}, "id": "c1"},
    {"parent": "A1", "tool": "Read", "input": {"file_path": "a.py"}, "id": "c2"},
    {"parent": "A1", "tool": "Grep", "input": {"pattern": "TODO"}, "id": "c3"},
    {"parent": "A2", "tool": "Read", "input": {"file_path": "t.py"}, "id": "c4"},
    {"parent": None, "tool": "Read", "input": {"file_path": "README.md"}, "id": "c5"},
    {"parent": "ZZ", "tool": "Read", "input": {"file_path": "x.py"}, "id": "c6"},
]

def build_spawns(rows):
    # no subagent_type means the built-in general-purpose subagent (subagents page)
    return {r["id"]: r["input"].get("subagent_type") or "general-purpose"
            for r in rows if r["tool"] in SPAWN_NAMES}

def owner(row, spawns):
    if row["parent"] is None:
        return "main"
    return spawns.get(row["parent"], "unknown")

def per_agent(rows, spawns):
    counts = defaultdict(int)
    for r in rows:
        counts[owner(r, spawns)] += 1
    return dict(counts)

def repeats_per_agent(rows, spawns):
    last, found = {}, defaultdict(int)
    for r in rows:
        who = owner(r, spawns)
        key = (r["tool"], r["input"])
        if last.get(who) == key:
            found[who] += 1
        last[who] = key
    return dict(found)

if __name__ == "__main__":
    spawns = build_spawns(ROWS)
    print(spawns)
    counts = per_agent(ROWS, spawns)
    print(counts)
    print("repeats", repeats_per_agent(ROWS, spawns))
    main_only = [r for r in ROWS if r["parent"] is None]
    print("parent-only view:", len(main_only), "steps, repeats",
          repeats_per_agent(main_only, spawns))
    print("whole tree:", len(ROWS), "steps")
    if counts.get("unknown"):
        print(f"{counts['unknown']} step(s) with an unknown owner: "
              "check parent_tool_use_id on a real run")
```

```bash
python tree_lab.py
```

**You should see**, exactly:

```text
{'A1': 'code-reviewer', 'A2': 'test-writer'}
{'main': 3, 'code-reviewer': 3, 'test-writer': 1, 'unknown': 1}
repeats {'code-reviewer': 1}
parent-only view: 3 steps, repeats {}
whole tree: 8 steps
1 step(s) with an unknown owner: check parent_tool_use_id on a real run
```

**Why.** `build_spawns` maps each spawn call's `id` to its `subagent_type`. A row whose `parent` is that id belongs to that subagent. `None` is the main agent. The parent-only view shows 3 steps and no repeats, while the whole tree has 8 steps and a repeated `Read` inside `code-reviewer`. That is the hidden waste of lesson mistake 21. Row `c6` has a `parent` (`ZZ`) that matches no spawn, so it is `unknown`. The recorder flags it instead of guessing.

The `or "general-purpose"` in `build_spawns` matters because the subagents page says: "When Claude calls the Agent tool without a `subagent_type`, it gets the built-in `general-purpose` subagent". Without it, a spawn with no `subagent_type` would store `None` as the owner name and its steps would be counted under the key `None`. The made-up rows above all name a type, so the output does not change.

**Now break it on purpose.** Change `SPAWN_NAMES` to `("Agent",)` and rerun. **You should see** `{'main': 3, 'code-reviewer': 3, 'unknown': 2}`: the `Task` spawn is no longer recognised, so `test-writer`'s step becomes `unknown`. That is lesson mistake 22. Restore the tuple.

Whether a real message's `parent_tool_use_id` equals the spawn block's `id` is the part the docs do not state (lesson section 3.13). You check it on a real run in Step 22.

---

## Step 18 — Drive a conversation with a scripted and a simulated user (added 2026-11, deepening)

**Do this.** The real driver (lesson Part 6) uses `ClaudeSDKClient` and a paid model. Here you build the same loop, with a stand-in agent and a stand-in user model, so you can see the stop token, the turn cap and the role tags with no model call. Create `convo_lab.py`:

```python
STOP = "###DONE###"

def scripted(turns):
    it = iter(turns)
    return lambda transcript: next(it, STOP)

def simulated(scenario, ask_model):
    return lambda transcript: ask_model(scenario, transcript)

def fake_user_model(scenario, transcript):
    # stand-in for a second model call: opening line, one follow-up, stop on "done"
    if not transcript:
        return scenario["opening"]
    if "done" in transcript[-1]["text"].lower():
        return STOP
    return scenario["followup"]

def fake_agent(text):
    # stand-in for client.query(...) plus receive_response(): returns (calls, reply)
    if "find" in text.lower():
        return [("search_test_cases", {"query": "login"})], "3 found"
    if "run" in text.lower():
        return [("run_test", {"name": "test_login"})], "done: passed"
    return [], "ok"

def drive(next_user, agent, role="scripted", max_user_turns=4):
    transcript, rows = [], []
    for turn in range(1, max_user_turns + 1):
        text = next_user(transcript)
        if text.strip() == STOP:
            rows.append({"kind": "stop", "turn": turn})
            break
        transcript.append({"role": "user", "text": text})
        rows.append({"kind": "user", "turn": turn, "role": role, "text": text})
        calls, reply = agent(text)
        for tool, inp in calls:
            rows.append({"kind": "call", "turn": turn, "tool": tool, "input": inp})
        transcript.append({"role": "assistant", "text": reply})
    else:
        rows.append({"kind": "cap", "turn": max_user_turns})
    return transcript, rows

def to_turns(rows, transcript):
    replies = [t["text"] for t in transcript if t["role"] == "assistant"]
    turns = []
    for r in rows:
        if r["kind"] == "user":
            turns.append({"user": r["text"], "calls": [], "reply": replies[len(turns)]})
        elif r["kind"] == "call":
            calls = turns[-1]["calls"]
            calls.append({"step": len(calls) + 1, "tool": r["tool"], "input": r["input"]})
    return turns

def show(rows):
    for r in rows:
        print(" ".join(str(x) for x in (r["turn"], r["kind"], r.get("role") or r.get("tool")) if x))

if __name__ == "__main__":
    from evals import score_session
    print("-- scripted")
    transcript, rows = drive(scripted(["Find the login tests.", "Now run them."]), fake_agent)
    show(rows)
    print(score_session(to_turns(rows, transcript), outcome_ok=True, max_turns=2,
                        turn_rules={2: {"required": ["run_test"]}}))
    print("-- simulated")
    scenario = {"opening": "Find the login tests.", "followup": "Please run them."}
    _, rows = drive(simulated(scenario, fake_user_model), fake_agent, role="simulated_user")
    show(rows)
    print("-- never stops")
    _, rows = drive(lambda t: "Run it again", fake_agent, role="simulated_user", max_user_turns=3)
    show(rows)
```

```bash
python convo_lab.py
```

(It imports `score_session` from `evals.py` of Step 12, so run it in the same folder.)

**You should see**, exactly:

```text
-- scripted
1 user scripted
1 call search_test_cases
2 user scripted
2 call run_test
3 stop
{'outcome': True, 'n_turns': 2, 'within_limit': True, 'total_calls': 2, 'problems': []}
-- simulated
1 user simulated_user
1 call search_test_cases
2 user simulated_user
2 call run_test
3 stop
-- never stops
1 user simulated_user
1 call run_test
2 user simulated_user
2 call run_test
3 user simulated_user
3 call run_test
3 cap
```

**Why.**

- In the scripted run the user turns are a fixed list, so every run of this conversation is the same. The list ends, `scripted` returns `STOP` and the loop writes a `stop` row.
- In the simulated run the user text comes from a function that sees the transcript. It stops when the agent's reply contains "done". The only difference in the file is the `role` tag. That tag is how you tell a simulator mistake from an agent mistake later (lesson section 3.15).
- The third run is a simulator that never stops. Only the hard cap ends it, and the `cap` row records that the run was cut off, not finished. A conversation that ends on `cap` is a finding to read, like `error_max_turns` for the agent.
- `to_turns` turns the rows into the `turns` list that `score_session` (Step 12) expects, so one scorer works for both user types.
- What is different from the real driver: `ClaudeSDKClient`, `await client.query(text)` and a `receive_response()` loop that drains to the `ResultMessage` with no `break`. The real driver is in the lesson, Part 6. You run it for real in Step 22.

---

## Step 19 — Calibrate a judge and count first failures (added 2026-11, deepening)

**Do this.** Create `judge_lab.py`. It is the lesson's Part 7 functions plus two small data sets, all made up.

```python
from collections import Counter

def calibrate(labels):
    judged_on_fail = [j for h, j in labels if h == "fail"]
    judged_on_pass = [j for h, j in labels if h == "pass"]
    tpr = judged_on_fail.count("fail") / len(judged_on_fail) if judged_on_fail else None
    tnr = judged_on_pass.count("pass") / len(judged_on_pass) if judged_on_pass else None
    unknown = sum(j == "unknown" for _, j in labels)
    return {"TPR": tpr, "TNR": tnr, "unknown": unknown, "n": len(labels)}

def first_failure_by_tool(failures):
    return Counter(tool for _, _, tool in failures).most_common()

def transition_matrix(pairs):
    return Counter(pairs)

mixed = [("fail", "fail"), ("fail", "fail"), ("fail", "pass"), ("fail", "unknown"),
         ("pass", "pass"), ("pass", "pass"), ("pass", "pass"), ("pass", "fail")]
print(calibrate(mixed))

lenient = [("fail", "pass")] * 3 + [("pass", "pass")] * 7
print(calibrate(lenient))
print("accuracy of the lenient judge:", sum(h == j for h, j in lenient) / len(lenient))

failures = [("r1", 2, "lookup_ticket"), ("r2", 2, "lookup_ticket"), ("r3", 1, "list_tickets"),
            ("r4", 3, "post_reply"), ("r5", 2, "lookup_ticket")]
print(first_failure_by_tool(failures))

pairs = [("search", "lookup"), ("search", "lookup"), ("start", "search"),
         ("lookup", "reply"), ("search", "lookup")]
for (a, b), n in transition_matrix(pairs).most_common():
    print(f"{a:>8} -> {b:<8} {n}")
```

```bash
python judge_lab.py
```

**You should see**, exactly:

```text
{'TPR': 0.5, 'TNR': 0.75, 'unknown': 1, 'n': 8}
{'TPR': 0.0, 'TNR': 1.0, 'unknown': 0, 'n': 10}
accuracy of the lenient judge: 0.7
[('lookup_ticket', 3), ('list_tickets', 1), ('post_reply', 1)]
  search -> lookup   3
   start -> search   1
  lookup -> reply    1
```

**Why.**

- First line: of 4 human-labelled failures the judge said `fail` twice (TPR 2 of 4). Of 4 human-labelled passes it said `pass` three times (TNR 3 of 4). The `unknown` answer counts as not caught, and it is counted on its own.
- Second and third lines: a judge that always says `pass` is "70% accurate" on this set, yet it catches none of the failures (TPR 0.0). Overall accuracy hides this. That is why the lesson asks for both TPR and TNR (mistake 26).
- The data sets here have 8 and 10 cases. Hamel's guidance for debugging a judge is at least 50 passing and 50 failing examples, with a held-out test set (lesson section 3.16). This drill checks the arithmetic only.
- Fourth line: counting by the tool at the first bad step. `lookup_ticket` is the hotspot (3 of 5). The matrix has the same information by stage. Labelling the last failure instead would hide it (mistake 27).

---

## Step 20 — A before and after with an error bar (added 2026-11, deepening)

**Do this.** Create `ci_lab.py`. It is the lesson's Part 8 function. Each list holds one pass rate per task, already averaged over the repeats.

```python
import math

def paired_ci(before, after):
    d = [a - b for b, a in zip(before, after)]
    n = len(d)
    mean = sum(d) / n
    var = sum((x - mean) ** 2 for x in d) / (n - 1)
    se = math.sqrt(var / n)
    return mean, mean - 1.96 * se, mean + 1.96 * se

def report(before, after):
    mean, low, high = paired_ci(before, after)
    print(f"mean change {mean:+.2f}, 95% CI [{low:+.2f}, {high:+.2f}]")
    print("shown" if low > 0 or high < 0 else "not shown: interval contains 0")

report([0.6, 0.4, 0.8, 0.2, 0.6], [0.8, 0.6, 0.8, 0.4, 0.8])
report([0.4, 0.6, 0.2, 0.8, 0.4, 0.6], [0.8, 0.6, 0.2, 0.8, 0.8, 0.4])
```

```bash
python ci_lab.py
```

**You should see**, exactly:

```text
mean change +0.16, 95% CI [+0.08, +0.24]
shown
mean change +0.10, 95% CI [-0.10, +0.30]
not shown: interval contains 0
```

**Why.**

- Set 1: the per-task differences are 0.2, 0.2, 0, 0.2 and 0.2. The mean is 0.16. The sum of squared deviations is 0.032, so the variance is 0.032 / 4 = 0.008, and the standard error is the square root of 0.008 / 5, which is 0.04. The interval is 0.16 plus or minus 1.96 x 0.04, about 0.08 to 0.24. It excludes 0.
- Set 2: the differences are 0.4, 0, 0, 0, 0.4 and -0.2. The mean is +0.10 and the standard error is 0.10, so the interval runs from about -0.10 to +0.30. A positive mean with an interval that contains 0 is not a result. Say "the change is not shown" (mistake 29).
- Averaging per task first avoids the pooled-repeats trap (mistake 28). The paper says "computing a pooled standard error across all KN answers will be inconsistent" (resources.md fact 75). Averaging the K answers per task first is the content team's suggested handling, not a quoted instruction from the paper. The paper's clustered standard error is a different thing, for questions that come in related groups (its Section 2.2); this lab does not compute it.
- With 5 or 6 tasks the interval is rough. The lesson states that limit and the paper's 1,000-question advice is for new benchmarks. The formulas were read through a summarising tool, so re-check them against the paper before you print them in a report.

---

## Step 21 — Time to first token from stream events (added 2026-11, deepening)

**Do this.** The live version (lesson Part 9) needs `include_partial_messages=True` and a paid run. Here you replay a made-up event list through the same timing logic. Create `ttft_lab.py`:

```python
def ttft_from_events(events, output_tokens):
    # events: (seconds, kind). kinds: "request", "tool_result", "content_block_delta", "message_stop"
    mark, first, ttfts, stream_secs = None, None, [], 0.0
    for t, kind in events:
        if kind in ("request", "tool_result"):
            mark = t                       # the next model request starts here
        elif kind == "content_block_delta" and first is None:
            first = t
            ttfts.append(round(t - mark, 3))
        elif kind == "message_stop" and first is not None:
            stream_secs += t - first
            first = None
    tps = round(output_tokens / stream_secs, 2) if output_tokens and stream_secs else None
    return {"ttft_s": ttfts, "output_tokens_per_sec": tps, "cut_off": first is not None}

whole = [(0.0, "request"), (0.8, "content_block_delta"), (1.0, "content_block_delta"),
         (2.0, "message_stop"), (2.5, "tool_result"), (3.0, "content_block_delta"),
         (4.0, "message_stop")]
print(ttft_from_events(whole, 150))
print(ttft_from_events([(0.0, "request"), (0.5, "content_block_delta")], 80))
```

```bash
python ttft_lab.py
```

**You should see**, exactly:

```text
{'ttft_s': [0.8, 0.5], 'output_tokens_per_sec': 68.18, 'cut_off': False}
{'ttft_s': [0.5], 'output_tokens_per_sec': None, 'cut_off': True}
```

**Why.**

- Step 1 of the replay: request at 0.0, first delta at 0.8, so TTFT is 0.8. `message_stop` at 2.0 closes a 1.2-second stream. The tool result at 2.5 starts the next request, the first delta at 3.0 gives TTFT 0.5, and `message_stop` at 4.0 closes a 1.0-second stream. The streaming time is 2.2 seconds, and 150 output tokens over 2.2 seconds is 68.18 per second.
- Second replay: the stream is cut off before `message_stop`. The code reports `cut_off: True` and no tokens-per-second figure, instead of a wrong one. The lesson's Part 9 loses that step silently; this version flags it. A cut-off stream can lack `content_block_stop` and `message_delta` (lesson section 3.21).
- The output token count comes from the `ResultMessage`, not from per-step values, which are placeholders. Whole-run `duration_ms` and `duration_api_ms` are the check on your own clock.
- This is the content team's method, not an Anthropic helper, and stream events cover the main session only.

---

## Step 22 — Optional, costs a little: confirm two points live (added 2026-11, deepening)

Skip this step if you do not want to spend anything. Set the limits first. Each run below uses `max_turns` and `max_budget_usd`. No price is given here: watch your usage page, and treat `total_cost_usd` as an estimate.

**Part A. Do the subagent ids match?** Save the lesson's Part 5 code (`OPTIONS`, `record_tree`, `per_agent`) as `tree_live.py`, add `import asyncio` at the top, and run:

```bash
python - <<'EOF'
import asyncio
from tree_live import record_tree, per_agent
rows, spawns = asyncio.run(record_tree("Use the code-reviewer agent to review the Python files in this folder"))
print(spawns)
print(per_agent(rows, spawns))
EOF
```

**You may see:** `spawns` with one key (the spawn call's id) and `per_agent` with a `code-reviewer` count above 0 and `unknown` at 0. That would support the lesson's reading. If the `code-reviewer` count is 0 and `unknown` is large, the id match does not hold in your version. Print `{r["parent"] for r in rows}` next to `spawns.keys()`, look at both, and write down what you find. If the model never starts the subagent (`spawns` is empty), reword the prompt and try once more. Write down the result either way.

**Part B. Confirm that `total_cost_usd` is a running total over turns.** The cost-tracking page, under "Track costs in streaming input mode", says that when one `query()` call carries several user turns, each turn emits its own result; `usage` "covers only that turn" and only the main loop, while `total_cost_usd` and `model_usage` "carry the running total for the whole call so far". It says to "read the latest result for call totals rather than summing across results" (resources.md fact 81). What the page does not say, and what you confirm here, is whether a `ClaudeSDKClient` session is the "streaming input mode" it describes (the streaming-vs-single-mode page was not opened by the content team). `num_turns` is not mentioned on the page, so what you see for it is your own observation. Save the lesson's Part 6 code (`STOP`, `scripted`, `drive`) as `drive_live.py`. The limits are already set there: the Python reference gives the signature `ClaudeSDKClient(options: ClaudeAgentOptions | None = None, transport=None)`, and the lesson's driver opens `ClaudeSDKClient(options=ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50))`. Check that your copy has exactly that, then run a big first turn and a tiny second turn:

```bash
python - <<'EOF'
import asyncio
from drive_live import drive, scripted
asyncio.run(drive(scripted(["List the files in this folder and say what each is for.",
                            "Reply with the single word ok."]), "chat-live.jsonl"))
EOF
grep turn_summary chat-live.jsonl
```

**You may see (not run by the content team):** two `turn_summary` rows. Compare `cost_usd` and `num_turns`. The second turn is tiny. If a `ClaudeSDKClient` session behaves as the page describes, the second `cost_usd` is the same as or larger than the first (a running total), even though the second turn did almost no work. That would support taking the last value and not summing. If the second `cost_usd` is much smaller than the first, the field is per turn in your version: then the page's streaming-mode description does not apply to a `ClaudeSDKClient` session, and you should write down both numbers and not rely on it. Either way, also write down what `num_turns` did (it is undocumented on that page). If two numbers do not settle it, add a third turn. If you also have the `usage` dict on each row, check whether the second turn's `usage` looks small (the page says it covers only that turn).

**Why:** the page documents the behaviour for streaming input mode. This step confirms it on your own SDK version for `ClaudeSDKClient`, which is the one part that is not documented, and it shows you what `num_turns` does. Delete `chat-live.jsonl` afterwards if the folder held anything private (Step 11).

---

## Step 23 — Optional drill: partial credit next to all-or-nothing (added 2026-11, deepening)

**Do this.** The lesson's `score_session` gives no partial credit. This is the content team's own function, not a library helper. No model call. Create `partial_lab.py`:

```python
def partial_credit(results):
    # results: dimension name -> True (pass) or False (fail)
    passed = sum(1 for ok in results.values() if ok)
    return {"all_or_nothing": passed == len(results),
            "fraction": round(passed / len(results), 2),
            "failed": [k for k, ok in results.items() if not ok]}

print(partial_credit({"state_check": True, "required_calls": True,
                      "within_limit": False, "judge_tone": True}))
print(partial_credit({"state_check": True, "required_calls": True}))
```

```bash
python partial_lab.py
```

**You should see**, exactly:

```text
{'all_or_nothing': False, 'fraction': 0.75, 'failed': ['within_limit']}
{'all_or_nothing': True, 'fraction': 1.0, 'failed': []}
```

**Why:** 3 of 4 dimensions passed, so the fraction is 0.75, but the all-or-nothing result is still a fail. The fraction shows how close a session came and the `failed` list shows where to look; the all-or-nothing flag is still the one to gate on. Both come from the same per-dimension results, so report them side by side. Not run by the content team: if the output differs, re-read the code.

**Try it.** Add a fifth dimension that fails and predict the new fraction before you run it.

---

## Step 24 — An LLM tagger: prompt, strict parser, agreement (added 2026-11, deepening)

**Do this.** Lesson section 3.18 scales error analysis: you hand-label a small set, then ask an LLM to tag the rest. Resources fact 69 says only that you "can use an LLM to help with this step"; the prompt, parser and agreement check below are the content team's own method, not an official helper. This drill runs the tagger's plumbing on made-up tagger output, so there is no model call and no cost. Create `tagger_lab.py`:

```python
TAXONOMY = ["repeated search", "blind retry", "bad argument"]
OTHER = "other"

PROMPT = """You label one agent trajectory with exactly one failure tag.
Allowed tags: {tags}.
Use "other" only when none of the other tags fits.
Reply with the tag only, nothing else.

Trajectory:
{trajectory}"""

def build_prompt(trajectory, taxonomy=TAXONOMY):
    return PROMPT.format(tags=", ".join(taxonomy + [OTHER]), trajectory=trajectory)

def parse_tag(raw, taxonomy=TAXONOMY):
    # strict: tidy case, spaces and end punctuation, then exact match; anything else is "other"
    t = raw.strip().strip(".\"'").lower()
    if t in taxonomy or t == OTHER:
        return t, False
    return OTHER, True          # True = the parser had to map an unknown answer

def agreement(hand, raw_outputs, taxonomy=TAXONOMY):
    tags, mapped = [], 0
    for raw in raw_outputs:
        tag, was_mapped = parse_tag(raw, taxonomy)
        tags.append(tag)
        mapped += was_mapped
    rows = {}
    for name in taxonomy + [OTHER]:
        rows[name] = (sum(h == name for h in hand),
                      sum(h == name and t == name for h, t in zip(hand, tags)))
    total = sum(h == t for h, t in zip(hand, tags))
    return rows, total, tags.count(OTHER) / len(tags), hand.count(OTHER) / len(hand), mapped

def needs_retag(stored_taxonomy, current_taxonomy):
    return tuple(stored_taxonomy) != tuple(current_taxonomy)

if __name__ == "__main__":
    print(build_prompt("step 1 search_notes ...")[:70].replace("\n", " / "))
    hand = (["repeated search"] * 8 + ["blind retry"] * 5
            + ["bad argument"] * 4 + ["other"] * 3)
    raw = (["repeated search"] * 6 + ["Repeated search.", "search loop"]
           + ["blind retry"] * 3 + ["retry loop", "Tag: blind retry"]
           + ["bad argument", "bad argument", "blind retry", "other"]
           + ["other", "other", "repeated search"])
    rows, total, t_other, h_other, mapped = agreement(hand, raw)
    for name, (h, a) in rows.items():
        print(f"{name:16} hand {h:2}  agree {a:2}")
    print("overall", total, "/", len(hand))
    print(f"other rate: tagger {t_other:.2f}, hand {h_other:.2f}")
    print("mapped to other by the parser:", mapped)
    print(needs_retag(TAXONOMY, TAXONOMY), needs_retag(TAXONOMY, TAXONOMY + ["stale context"]))
```

```bash
python tagger_lab.py
```

**You should see**, exactly (the first line is the start of the prompt, cut at 70 characters, with the line break shown as `/`):

```text
You label one agent trajectory with exactly one failure tag. / Allowed t
repeated search  hand  8  agree  7
blind retry      hand  5  agree  3
bad argument     hand  4  agree  2
other            hand  3  agree  2
overall 14 / 20
other rate: tagger 0.30, hand 0.15
mapped to other by the parser: 3
False True
```

**Why.**

- The prompt gives the fixed taxonomy plus `other` and asks for exactly one tag and nothing else. A free-form answer is hard to count.
- The parser is strict. `"Repeated search."` is tidied and accepted (case and a trailing full stop are harmless). `"search loop"` and `"retry loop"` are **invented tags**: the parser maps them to `other` instead of adding new categories. `"Tag: blind retry"` is a format slip, and it also becomes `other`, so you notice it in the counts instead of fixing it silently. Three answers were mapped, and that count is a health number: a rising count means the prompt or the model is drifting.
- Per-tag agreement: `repeated search` 7 of 8, `blind retry` 3 of 5, `bad argument` 2 of 4, `other` 2 of 3. Overall 14 of 20. The same idea as `calibrate()` in Step 19 (compare the tagger with human labels), but there are more than two classes, so you count per tag instead of TPR and TNR. A tag with weak agreement is the one you do not trust yet.
- The tagger's `other` rate is 0.30 against 0.15 by hand. Over-use of `other` is the usual way a tagger hides failures. Of its 6 `other` answers, only 2 match a hand `other`. The other 4 are the ones to read first.
- The loop that Hamel's FAQ describes is accept or reject (resources.md fact 70a: annotate "at least 30 traces yourself" first, then "let it search the remaining traces for likely instances of the failures you described", then "Accept or reject its suggestions"): the LLM proposes, you read the proposals, and you keep or throw away each one. The prompt, parser and agreement numbers in this step are the content team's own, not from the FAQ. Here that means reading every disagreement (6 of the 20) and every `other`, then either fixing the hand label, rewording the prompt or adding a tag. Only after that do you let it tag the rest.
- Drift between batches: tag the same 20 hand-checked runs again with every new batch and compare. If agreement falls, stop. Retag rule: when you change the taxonomy (the last line), every earlier tag was made against the old list, so `needs_retag` is `True` and you retag all runs, not only the new ones. Store the taxonomy with each tag so you can tell.
- Limit: 20 runs is a drill. The lesson says to hand-check about 20 tagger answers; with so few, per-tag counts are rough.

**Try it.** Change `hand[8]` (a `blind retry`) to `"other"`, predict which line moves, then run again.

---

## Step 25 — Fallback starter agent with planted waste (added 2026-11, deepening)

**When to use this.** Only if your Project 1 agent is not usable. It gives you a small Agent SDK agent, three tasks with pass checks, and a runner with a total-spend stop, so Part 3 of `exercise.md` can be done on real runs. **This is a learning prototype with a planted fault**: the search tool returns 40 lines where 3 would do.

**Cost.** Paid. Each run calls the model. Every run uses `max_turns=10` and `max_budget_usd=0.25`; the runner also stops at your total-spend figure. No price is given here. Record one pilot run first and read its `cost_usd` (Part 3 of `exercise.md` gives the method).

**Sources.** The in-process tool helpers follow resources.md facts 70b and 70c and reference sample K (docs: https://code.claude.com/docs/en/agent-sdk/custom-tools and the Python reference). From those facts: `@tool(name, description, input_schema)` takes a dict such as `{"query": str}` and decorates an `async` handler that takes `args` and returns `{"content": [{"type": "text", "text": ...}]}` (optional `is_error`); `create_sdk_mcp_server(name=, version=, tools=)` makes an in-process server; `ClaudeAgentOptions(mcp_servers={"notes": SERVER}, allowed_tools=[...], system_prompt=...)` registers it; and tool names follow `mcp__{server_name}__{tool_name}`, so the server key `notes` gives `mcp__notes__search_notes`. The content team has not run this code, and the notes, tasks and pass checks are our own. Three sourced rules matter here (resources.md facts 70d and 70e, from the custom-tools page, "Configure allowed tools"). First, the two layers: `allowed_tools` is the Permission layer, so listed tools are pre-approved and nothing is removed; `tools` is the Availability layer, and `tools=[]` removes all built-ins so "Claude can only use your MCP tools" (the Python reference confirms the option is spelled `tools`). So the options below set `tools=[]`; without it the agent can still see `Read`, `Grep`, `Bash` and others, and calls to them (or permission denials) would add steps to your baseline that have nothing to do with the planted waste. The system-prompt line "Use no other tools" stays as a second guard. Second, tool search is on by default and defers SDK MCP tools, so a `ToolSearch` call may appear as a step you did not write (fact 70d). Third, handle those rows the same way before and after (see "You may see" below).

**Do this.** Put this in `fallback_agent.py`, next to the lab's `record.py` and `analyse.py` (Step 1 gave `record` an `options` argument and a `result` field for exactly this).

```python
import asyncio, json, os, sys
from claude_agent_sdk import tool, create_sdk_mcp_server, ClaudeAgentOptions
from record import record
from analyse import load

SEARCH_LINES = 40   # PLANTED WASTE. Part 3's one change is to make this 3.

NOTES = {
    "n1": ("Refund policy", "Refunds are allowed within 30 days of purchase."),
    "n2": ("Shipping times", "Standard shipping takes 5 business days."),
    "n3": ("Warranty length", "The warranty lasts 24 months."),
    "n4": ("Password reset", "Password reset links expire after 15 minutes."),
    "n5": ("Support hours", "Support is open 9 to 17 on weekdays."),
}

@tool("search_notes", "Search note titles by keyword. Returns matching note ids and titles.",
      {"query": str})
async def search_notes(args):
    words = [w.rstrip("?.,").removesuffix("s") for w in args["query"].lower().split()]
    words = [w for w in words if len(w) >= 4]   # ignore short words such as "a" or "the"
    hits = [f"{nid} | {title}" for nid, (title, _) in NOTES.items()
            if any(w in title.lower() for w in words)]
    filler = [f"archive-{i:02d} | unrelated old entry" for i in range(SEARCH_LINES)]
    text = "\n".join((hits + filler)[:SEARCH_LINES])   # real matches come first
    return {"content": [{"type": "text", "text": text}]}

@tool("get_note", "Return the full text of one note by id, for example n1.", {"id": str})
async def get_note(args):
    title, body = NOTES.get(args["id"], ("", "no such note"))
    return {"content": [{"type": "text", "text": body}]}

SERVER = create_sdk_mcp_server(name="notes", version="1.0.0", tools=[search_notes, get_note])

OPTIONS = ClaudeAgentOptions(
    mcp_servers={"notes": SERVER},
    tools=[],   # Availability: remove all built-ins (fact 70e); MCP tools are unaffected
    allowed_tools=["mcp__notes__search_notes", "mcp__notes__get_note"],   # Permission: pre-approve
    system_prompt=("Answer only from the notes. Use search_notes to find the note id, "
                   "then get_note to read it. Use no other tools. Reply with the number only."),
    max_turns=10, max_budget_usd=0.25)

# (task id, prompt, text the final answer must contain). The check reads the OUTCOME, not the path.
TASKS = [
    ("t1", "How many days do refunds last?", "30"),
    ("t2", "How many months does the warranty last?", "24"),
    ("t3", "After how many minutes does a password reset link expire?", "15"),
]
TRIALS = 3
STOP_USD = None   # SET THIS to your own total-spend stop from your pilot run; None stops the script

def run_all(folder):
    if STOP_USD is None:
        sys.exit("Set STOP_USD first (your total-spend stop).")
    os.makedirs(folder, exist_ok=True)
    total, grades = 0.0, {}
    for tid, prompt, expect in TASKS:
        for i in range(TRIALS):
            if total >= STOP_USD:
                print(f"stopped: estimated spend {total:.4f} reached the stop")
                break
            name = f"{tid}-{i}.jsonl"
            asyncio.run(record(prompt, os.path.join(folder, name), OPTIONS))
            rows = load(os.path.join(folder, name))
            summary = next((r for r in rows if r["kind"] == "summary"), None)
            total += (summary or {}).get("cost_usd") or 0.0    # None counts as 0 here only for the stop
            grades[name] = bool(summary and expect in (summary.get("result") or ""))
        if total >= STOP_USD:
            break
    with open(os.path.join(folder, "grades.json"), "w") as f:
        json.dump(grades, f)
    print(f"wrote {len(grades)} runs and grades.json; estimated spend {total:.4f}")

if __name__ == "__main__":
    run_all(sys.argv[1])
```

First set `STOP_USD` from your pilot. Then run the baseline and look at it:

```bash
python fallback_agent.py fallback_before
python batch.py fallback_before
python analyse.py fallback_before/t1-0.jsonl
```

**You may see** (not run by the content team): files `t1-0.jsonl` to `t3-2.jsonl` (9 runs) and `grades.json`; `batch.py` rows with about 2 to 3 notes-tool calls each (`search_notes`, then `get_note`), most passing, plus possibly one extra row with `tool == "ToolSearch"` where Claude loads the deferred tool schema (the page says the output "may also include a `ToolSearch` call"; it does not say it appears on every run). `analyse.py` and `batch.py` leave `ToolSearch` rows out of the step count (Step 3). Count them separately, for example `grep -c ToolSearch fallback_before/t1-0.jsonl` (the count includes the call row only if the tool name appears on one line per call; use `grep ToolSearch` and read the lines if unsure). Do the same for `fallback_before/` and `fallback_after/` alike. If you handle them in only one arm, your numbers will change for a reason unrelated to the fix. Check that the first trajectory shows only `mcp__notes__...` tool names (and maybe `ToolSearch`); if you see `Read`, `Bash` or similar, `tools=[]` did not take effect. Most runs pass; and in each run's first `result` line a long search result cut to 300 characters, which is mostly `archive-NN | unrelated old entry` lines. The agent may not repeat any call, so `findings` can be 0: the planted waste is **result size**, not repeats. That is lesson section 3.6's case: the cost shows up in input tokens (read `usage.input_tokens` in the summary lines, and `model_usage`), not in the step count. If a run ends without a `summary` or fails its check, read it by hand first.

**Why.** The search tool puts real matches first, then pads with filler up to `SEARCH_LINES` lines, so cutting the limit to 3 keeps the real answer and drops the filler (a task's query usually matches one title; check the first result line of each run, because a query that matches two titles adds an extra `get_note` step to the baseline). That is one change to one tool's output (lesson fix type "return less"). Pass or fail comes from the final answer text, which is the outcome. Do not grade it by the path. Part 3 then asks you to: set `SEARCH_LINES = 3`, rerun into `fallback_after/` with the same tasks and the same `TRIALS`, and compare with `trajectory_report.py` or `compare.py`. Change nothing else.

**To practise subagent attribution on a real run,** use Step 22 Part A. This starter has no subagents.

---

## What to take to the exercise

You can record a run, find repeats and blind retries by rule, label by hand, count, change one thing, and compare the same task set before and after on generated data. The exercise has you write the whole report tool from a blank file, then make a real change to your Project 1 agent and measure it (Part 3). Part 4 (added 2026-11) has you write tool-call rules, a router eval and a session scorer yourself, on new synthetic data. Part 5 (added 2026-11, deepening) has you write the subagent, judge-calibration, before-and-after and first-failure checks yourself, on different synthetic data. Step 24 gave you the LLM tagger's plumbing, and Step 25 gave you a fallback agent for Part 3 if Project 1 is not usable.
