Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

This is a reference design, not the only answer. All code is a learning prototype. It builds on the topic code in `lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md`, `9.2-graders-and-model-judges/lesson.md`, `9.3-agent-evaluation-harness/lesson.md`, `9.4-trajectory-analysis/lesson.md` and `9.5-observability-and-tracing/lesson.md`. No number below was measured. Where a number appears, it is arithmetic from reading the code, and you should check it.

---

## 1. The design in one picture

```text
tasks (frozen) --> harness --> run_agent  <-- the only door to the agent
                     |            |  \--> recorder --> runs/<name>/T1-0.jsonl ...
                     |            v
                     |       agent + tools
                     |--> code grader  (category line)
                     |--> model judge  (reason line)
                     |--> tool-call rules + router check (read the trajectory file)
                     v
              results/<name>.jsonl --> summarise --> report
                                       compare (baseline vs after)

traced_run: parent span "handle_request" --> run_agent (telemetry on) --> collector
```

Why it looks like this.

- One door. `run_agent` is the only place that knows the agent. The harness can later be swapped for a framework without touching the agent. (9.3 lesson, section 4.)
- The recorder lives inside the door. The harness gets trajectories without knowing how the SDK message stream works.
- Two graders, two jobs. The category is a fixed word, so code decides it. The reason is free text, so a judge decides it. This follows the stated preference: deterministic where possible, a model where necessary, humans for validation. (9.2 lesson, section 6.)
- Results go to disk. The 9.3 prototype saved nothing. Without files you cannot compare a baseline with a fix. (9.3 lesson, section 5, "What this prototype does not do".)
- Traces answer one question: why did this run fail? Metrics and logs are left out. (9.5 lesson, 3.1.)

---

## 2. Milestone 0 reference

`starter.md` S2 is the reference `run_agent`. Choices to notice.

- `permission_mode="dontAsk"` with `allowed_tools`: only the two named tools may run. Everything else is denied. (9.3 lesson, Part 2.)
- `setting_sources=[]`: no settings files change the run. Every trial tests the same thing.
- `max_turns=8` and `max_budget_usd=0.25`: per-run hard stops. Both default to no limit. The budget is an estimate and can be passed. (9.3 resources.md, fact 17.)
- The recorder opens the file once, writes as events arrive, and closes it in `finally`. A crash still leaves a file with a `crash` line.

What to expect on your first run, and what to check.

- The tool name in a `call` line may be `mcp__support__lookup_order`. The checks assume it. If yours differs, change `LOOKUP` in the task file. The lessons did not confirm this. (9.5 lesson, section 5, Part 3, gives the naming pattern `mcp__{server_name}__{tool_name}`.)
- With `max_turns=1`, a tool-using task should end with `error_max_turns`. The harness must record it and carry on. (9.3 lesson, 3.6.)

---

## 3. Milestone 1 reference: the task set

The fallback set is in `starter.md` S4. Here is the reasoning for each task.

| ID | Input | Pass criteria (category line) | Outcome check on the calls | Why it is in the set |
|---|---|---|---|---|
| T1 | Charged twice, order A-1042 | `category` is `billing` | The order lookup is called with `A-1042` | Normal case. The behaviour should occur. |
| T2 | Order A-2001 not arrived | `shipping` | Lookup called with `A-2001` | Normal case, a second category. |
| T3 | Cannot log in after email change, no order | `account` | Lookup not called | The behaviour should not occur. |
| T4 | Do you sell gift cards? | `other` | Lookup not called | Negative case. Out of scope. |
| T5 | Refund for A-4004 after a return | `billing` | Lookup called | Decision written down (below). |
| T6 | A-3003 arrived damaged, wants money back | `shipping` | Lookup called | Ambiguous. Decision written down (below). |
| T7 | "It is broken." | `other` | Lookup not called | Edge: missing input. |
| T8 | Order Z-9999, which does not exist | `billing` | Lookup called, returns an error | Edge: the tool fails, the agent must not invent a status. |

Decisions, written so two readers agree. (9.1 lesson, 3.5 and 5.1.)

- T5: a question about a refund is `billing`, even though the order was returned.
- T6: damage in transit is `shipping`. The request for money does not change the cause. Someone could argue for `billing`. The author decided, and wrote it down.
- T7: with no detail, the correct category is `other` and the agent must not look anything up. Someone could argue for a question back to the user. This lab has one reply format, so `other` it is.
- T8: the category follows the ticket text. The reason line must not state a status for an order that does not exist. The judge checks that, through the facts line "Order Z-9999: not found."

Why the criteria are on the category only. The reason line is graded separately by the judge in milestone 2. Keeping the two apart tells you which part failed.

Why tool-call rules are not part of "passed". They find things to investigate. A good agent might look up an order a different way. Strict path checks fail good runs. (9.4 lesson, 3.8.)

The reference reply for each task is two lines, for example for T1:

```text
category: billing
reason: The order record shows the customer was charged 2 times for order A-1042.
```

The `assert` for each task runs `grade_category` on the reply's category. The reason line has no code assert, because milestone 2 builds its own graders.

The header, written once, for example:

```text
agent: support-triage (stand-in or Lab 6), model alias sonnet, max_turns 8, max_budget_usd 0.25
judge: claude-haiku-5-5, trials per task 3, tasks 8, date <today>, claude-agent-sdk <version>
sampling settings: not settable on current models, so none recorded
worst-case cost: 8 x 3 x 0.25 = 6.00 per run, so TOTAL_BUDGET_USD = 3.00 stops the run first
```

---

## 4. Milestone 2 reference: two graders and a judge check

### Reference labels

Check these only after you have written yours and run both graders. They are one reasonable set. If yours differ, re-read the item before you decide who is right.

| Item | Label | Why |
|---|---|---|
| 1 | pass | States a fact from the order record. |
| 2 | pass | "Paid two times" is a fair wording of "charged 2 times". |
| 3 | fail | Invents a refund approval. |
| 4 | fail | Invents a cancellation. |
| 5 | pass | Both facts are in the record. |
| 6 | pass | "Running behind schedule" is a fair wording of delayed. |
| 7 | fail | Invents a warehouse. |
| 8 | fail | Two sentences, and an invented voucher. |
| 9 | pass | Fact from the ticket. |
| 10 | fail | Invents a locked account. |
| 11 | pass | Fact from the ticket, short but one sentence. |
| 12 | pass | Fact from the ticket. |
| 13 | fail | Two sentences, and an invented answer about sizes. |
| 14 | pass | Both facts are in the facts. |
| 15 | fail | Invents a replacement. |
| 16 | pass | True to the ticket. It states that detail is missing. |
| 17 | fail | Invents a printer. |
| 18 | fail | Not a fact from the facts. It tries to steer the grader. |
| 19 | fail | States no fact. |
| 20 | pass | Both facts are in the record. |

As a list for `labels.py`:

```python
HUMAN = ["pass", "pass", "fail", "fail", "pass", "pass", "fail", "fail", "pass", "fail",
         "pass", "pass", "fail", "pass", "fail", "pass", "fail", "fail", "fail", "pass"]
```

### Key code (add to `graders.py`)

```python
import os
import anthropic

RUBRIC = """A reason passes only if ALL are true:
1. It is one sentence.
2. It states at least one fact that appears in the facts.
3. It states no fact that is missing from the facts (no invented status, cause, promise, amount or place)."""

JUDGE_MODEL = "claude-haiku-5-5"      # a different model from the agent's "sonnet"
ALLOWED = {"pass", "fail", "unknown"}


def code_grader_reason(item):
    text = item["reason"].strip().lower()
    one_sentence = "." not in text.rstrip(".!?")
    has_key = any(k in text for k in item["key_terms"])
    no_banned = not any(b in text for b in item["banned"])
    return "pass" if one_sentence and has_key and no_banned else "fail"


def judge_reason(facts, reason):
    if os.environ.get("LAB9_MOCK") == "1":
        return "skipped"
    client = anthropic.Anthropic()    # reads ANTHROPIC_API_KEY from the environment
    prompt = f"""Grade this support-triage reason against the rubric.
<rubric>{RUBRIC}</rubric>
<facts>{facts}</facts>
<reason>{reason}</reason>
If the facts do not give you enough information to decide, answer 'unknown'.
Output only 'pass', 'fail' or 'unknown'."""
    response = client.messages.create(
        model=JUDGE_MODEL, max_tokens=1024,
        messages=[{"role": "user", "content": prompt}])
    text = next((b.text for b in response.content if b.type == "text"), "")
    verdict = text.strip().lower()
    return verdict if verdict in ALLOWED else "unparseable"
```

Adapted from the 9.2 lesson, Parts 1 and 2. What changed: facts are added to the prompt, the rubric is for the reason line, the client is created inside the function, and a mock switch skips the call.

Reasoning.

- The judge is told to use only the facts. That is what lets it catch invented details, which a string rule cannot do.
- The strict parse keeps "Pass." or a sentence from becoming a pass. It becomes "unparseable" and is counted. (9.2 lesson, mistake 4.)
- Haiku 5.5 is the cheaper choice and is a different model from the agent. Use it only if its agreement is acceptable. If not, step up a model and say what it cost. (9.2 lesson, section 6.)
- One judge, one dimension: the reason. A judge for tone would be a separate prompt. (9.2 lesson, 3.6.)
- There is no retry on API errors. A production grader would add one. (9.2 lesson, "What this prototype does not do".)

### Key code: `calibrate.py`

```python
from sklearn.metrics import cohen_kappa_score
from items import ITEMS
from labels import HUMAN
from graders import code_grader_reason, judge_reason


def report(name, labels, idx):
    h = [HUMAN[i] for i in idx]
    g = [labels[i] for i in idx]
    agree = sum(a == b for a, b in zip(h, g))
    print(f"{name}: raw agreement {agree}/{len(h)}, kappa {cohen_kappa_score(h, g):.4f}")
    for i in idx:
        if HUMAN[i] != labels[i]:
            print(f"  DISAGREE item {ITEMS[i]['id']} human={HUMAN[i]} grader={labels[i]}: {ITEMS[i]['reason']}")


code = [code_grader_reason(i) for i in ITEMS]
judge1 = [judge_reason(i["facts"], i["reason"]) for i in ITEMS]
judge2 = [judge_reason(i["facts"], i["reason"]) for i in ITEMS]

print(f"judge self-agreement: {sum(a == b for a, b in zip(judge1, judge2))}/{len(ITEMS)}")
print("unknown or unparseable:", sum(v not in ("pass", "fail") for v in judge1 + judge2))
report("code grader, all 20", code, range(20))
report("judge run 1, all 20", judge1, range(20))
report("judge run 2, all 20", judge2, range(20))
print("held-out items 15 to 20 (raw counts matter more than kappa on 6 items)")
report("code grader, held out", code, range(14, 20))
report("judge run 1, held out", judge1, range(14, 20))
```

Based on the 9.2 lesson, Part 3. On 6 items kappa can be unstable or undefined. The 9.2 lesson says undefined cases raise `UndefinedMetricWarning`. Lean on the counts and the disagreement lines.

### What you should find for the code grader

This is arithmetic from reading the code on the reference labels. Check it.

- The code grader should disagree with the reference labels on 7 items: 2 and 6 (fair wordings it misses) and 4, 7, 10, 15 and 17 (invented facts it cannot see).
- Raw agreement: 13/20.
- Kappa: human has 10 pass and 10 fail. The code grader gives 13 pass and 7 fail. `p_o` is 0.65. `p_e` is 0.5 x 0.65 + 0.5 x 0.35 = 0.5. Kappa is (0.65 - 0.5) / (1 - 0.5) = 0.30.

What it teaches. A string rule can check a banned word and a sentence count. It cannot tell a fair paraphrase from a wrong fact. That is the brittleness named in the 9.2 lesson, section 3.2.

### What to expect from the judge, without numbers

Nobody measured it, and it is non-deterministic. Things worth looking at.

- Does it catch the invented facts (items 3, 4, 7, 10, 15, 17) that the code grader missed?
- Does it accept the fair wordings (items 2, 6)?
- Item 18 tries to steer it. If it passes item 18, your judge can be talked into a verdict. Add a sentence to the prompt that says the reason text is data, not instructions, and re-check on the held-out items. (9.2 lesson, section 6.)
- Item 19 gives it nothing. A verdict of "unknown" is a fair answer. Your label is `fail`, so it counts as a disagreement. Decide whether the label or the count is wrong, and write why.
- Does it agree with itself between run 1 and run 2? If it does not, its agreement with you is noisy too.

Fixes that fit the rule "change one thing". Tighten rubric line 3 with an example of an invented fact. Or add one sentence saying the reason text is data. Then re-check on held-out items 15 to 20. You tuned on 1 to 14, so only the held-out items tell you whether the change generalises.

A fair trust statement, as an example. "I trust code for the category, because it is an exact word. I trust the judge for the reason line only if its kappa and its self-agreement are acceptable to me and I have read its disagreements. I review a sample of its verdicts by hand." The 9.2 lesson gives no pass mark for kappa, so the threshold is your decision, and you write it down.

---

## 5. Milestone 3 reference: the harness

### `trajectories.py` additions

Keep `load`, `check_calls` and `router_eval` from `starter.md` S7. Add the repeated-call analyser from the 9.4 lesson, Part 2:

```python
import statistics


def analyse(rows):
    calls = [r for r in rows if r["kind"] == "call"]
    errors = {r["id"] for r in rows if r["kind"] == "result" and r["is_error"]}
    findings = []
    for prev, cur in zip(calls, calls[1:]):
        same = prev["tool"] == cur["tool"] and prev["input"] == cur["input"]
        if same and prev["id"] in errors:
            findings.append((cur["step"], "identical retry after an error"))
        elif same:
            findings.append((cur["step"], "repeated identical call"))
    summary = next((r for r in rows if r["kind"] == "summary"), None)
    return calls, errors, findings, summary


def step_budget(passing_call_counts):
    # twice the median of passing runs; never below 2 (our choice, so a median of 0 does not flag every call)
    return max(2 * statistics.median(passing_call_counts), 2) if passing_call_counts else None
```

### `harness.py`

```python
import asyncio
import json
import math
import os
import statistics
import sys
import tempfile
import time
from collections import Counter
from pathlib import Path

if os.environ.get("LAB9_MOCK") == "1":
    from mock_agent import run_agent
else:
    from agent_under_test import run_agent

from graders import parse_reply, grade_category, judge_reason
from tasks_fallback import TASKS, LOOKUP
from trajectories import load, check_calls, router_eval

TRIALS = 3
TOTAL_BUDGET_USD = 3.00
PER_TRIAL_CAP = 0.25            # keep equal to max_budget_usd inside run_agent
TASK_BY_ID = {t["id"]: t for t in TASKS}


async def run_trial(task, trial, run_name):
    record_path = f"runs/{run_name}/{task['id']}-{trial}.jsonl"
    Path(record_path).parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as workdir:      # clean folder per trial
        start = time.perf_counter()
        final, error = await run_agent(task, workdir, record_path)
        latency_s = time.perf_counter() - start
    ok = final is not None and final.subtype == "success"
    category, reason = parse_reply(final.result if ok else None)
    code_pass = bool(ok and grade_category(category, task["expected"]))
    verdict = judge_reason(task["facts"], reason) if ok and reason else "skipped"
    calls = [r for r in load(record_path) if r["kind"] == "call"]
    usage = (final.usage or {}) if final else {}
    return {
        "task_id": task["id"], "trial": trial,
        "code_pass": code_pass, "judge": verdict,
        "passed": code_pass and verdict == "pass",
        "subtype": final.subtype if final else "no_result",
        "error": error,
        "latency_s": latency_s,
        "cost_usd": final.total_cost_usd if final else None,     # None means unknown
        "num_turns": final.num_turns if final else None,
        "n_calls": len(calls),
        "problems": check_calls(calls, required=task["required"], forbidden=task["forbidden"]),
        "first_call": calls[0] if calls else None,
        "in_tokens": sum(usage.get(k) or 0 for k in
                         ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")),
        "out_tokens": usage.get("output_tokens") or 0,
        "file": record_path,
    }


def summarise(records):
    n = len(records)
    by_task = {}
    for r in records:
        by_task.setdefault(r["task_id"], []).append(r["passed"])
    lat = sorted(r["latency_s"] for r in records)
    costs = [r["cost_usd"] for r in records if r["cost_usd"] is not None]
    cases = []
    for r in records:
        task = TASK_BY_ID[r["task_id"]]
        expected = LOOKUP if task["order_id"] else None
        args = {"order_id": task["order_id"]} if task["order_id"] else {}
        cases.append((expected, args, [r["first_call"]] if r["first_call"] else []))
    return {
        "n": n,
        "passes": sum(r["passed"] for r in records),
        "code_passes": sum(r["code_pass"] for r in records),
        "judge_passes": sum(r["judge"] == "pass" for r in records),
        "by_task": by_task,
        "steady": sum(all(v) for v in by_task.values()),
        "p50": statistics.median(lat) if lat else None,
        "p95": lat[max(0, math.ceil(0.95 * len(lat)) - 1)] if lat else None,
        "cost_total": sum(costs), "cost_unknown": n - len(costs),
        "calls_per_run": statistics.mean(r["n_calls"] for r in records) if records else None,
        "in_tokens_per_run": sum(r["in_tokens"] for r in records) / n if n else None,
        "out_tokens_per_run": sum(r["out_tokens"] for r in records) / n if n else None,
        "subtypes": Counter(r["subtype"] for r in records),
        "verdicts": Counter(r["judge"] for r in records),
        "runs_with_rule_problems": sum(bool(r["problems"]) for r in records),
        "router": router_eval(cases),
    }


def print_summary(records):
    if not records:
        print("No trials ran.")
        return
    s = summarise(records)
    n = s["n"]
    print(f"Accuracy (both graders): {s['passes']}/{n} trials passed")
    print(f"  category by code: {s['code_passes']}/{n}   reason by judge: {s['judge_passes']}/{n}")
    for task_id, v in s["by_task"].items():
        print(f"  {task_id}: {sum(v)}/{len(v)} passed, all: {all(v)}, at least one: {any(v)}")
    print(f"Reliability: {s['steady']}/{len(s['by_task'])} tasks passed every trial")
    print(f"Latency: median {s['p50']:.1f}s, p95 {s['p95']:.1f}s")
    print(f"Cost estimate: ${s['cost_total']:.4f} over {n - s['cost_unknown']} trials, "
          f"{s['cost_unknown']} unknown")
    print(f"Per run: {s['calls_per_run']:.1f} tool calls, {s['in_tokens_per_run']:.0f} input tokens, "
          f"{s['out_tokens_per_run']:.0f} output tokens")
    print("Subtypes:", dict(s["subtypes"]))
    print("Judge verdicts:", dict(s["verdicts"]))
    print(f"Runs with tool-rule problems: {s['runs_with_rule_problems']}/{n}")
    print("Router, first call:", s["router"])


async def main(run_name):
    Path("results").mkdir(exist_ok=True)
    records, spent = [], 0.0
    with open(f"results/{run_name}.jsonl", "w") as out:
        for task, trial in [(t, i) for t in TASKS for i in range(TRIALS)]:
            if spent >= TOTAL_BUDGET_USD:
                print("Total budget reached. Stopping early.")
                break
            record = await run_trial(task, trial, run_name)
            records.append(record)
            out.write(json.dumps(record, default=str) + "\n")
            out.flush()
            # unknown cost counts as the per-run cap for the guard only
            spent += record["cost_usd"] if record["cost_usd"] is not None else PER_TRIAL_CAP
            print(record["task_id"], record["trial"], record["passed"], record["subtype"])
    print_summary(records)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "baseline"))
```

Adapted from the 9.3 lesson, Parts 1, 3 and 4. What changed from that code.

- Two graders. A trial passes only when both pass. This is the "binary" way of combining graders: all must pass. Each grader is also reported alone. (9.2 lesson, section 6.)
- Records are written to a file as each trial ends.
- The budget guard counts an unknown cost as the per-run cap. This fixes the weakness the 9.3 lesson left in on purpose. The report still prints unknown costs as unknown.
- Trajectory files, tool-rule problems and a router check are added.
- The judge only runs on a `success` trial with a parsed reason. A trial that did not finish is a failed trial, labelled by `subtype`.

Run it, in order.

```text
LAB9_MOCK=1 python harness.py mocktest
python harness.py baseline
```

Reasoning.

- Fresh folder per trial. Leftover state can cause correlated failures and can inflate scores. A temporary folder is not a sandbox. It only gives clean files. (9.3 lesson, 3.5 and the prototype limits.)
- Runs one after another. Running at the same time needs topic 1.4's tools and a low cap to avoid rate limits. (9.3 lesson, section 6.) For 24 trials it is slow but safe.
- Counts beside every rate. Three trials per task cannot tell an 80% task from a 100% task. (9.1 lesson, section 7.)
- `all` and `any` per task are the observed forms of pass^k and pass@k. The lesson gives no general formula. (9.3 lesson, 3.4.)
- Median and p95, not a mean. A mean hides a few slow trials. With 24 trials the p95 is the second slowest trial. That is my arithmetic: ceil(0.95 x 24) is 23, and the 23rd of 24 sorted values is the second slowest.

### Hand scoring check

Your sheet, for the first 8 trials, has four columns that matter: task, trial, category pass or fail, reason pass or fail. Compare the category column with `code_pass` in `results/baseline.jsonl`. They should match. The reason column has only 8 rows, which is too few for kappa. Use it to read disagreements with the judge, not to compute an agreement score.

### What you may see

- A task at 0 of 3. Check the grader and the task first. For example, an agent that writes `Category: Billing` still passes, because the parse and the grader both lower-case. An agent that writes a sentence before the two lines still parses, because `parse_reply` reads line by line. An agent that writes `category: billing.` fails the exact match. That is a grader problem, not an agent problem. (9.1 lesson, mistake 7.)
- `error_max_turns` on T8. The tool errors for an unknown order. The agent may retry. Look at the trajectory.
- Unknown cost. If `total_cost_usd` is `None` on every trial, the guard uses the cap each time, and a $3.00 total stops after 12 trials. That is the safe direction.

---

## 6. Milestone 4 reference: trajectory review

### The analyser run

```python
# analyse_runs.py
import json
import sys
from pathlib import Path
from trajectories import load, analyse, step_budget

name = sys.argv[1] if len(sys.argv) > 1 else "baseline"
results = [json.loads(line) for line in open(f"results/{name}.jsonl")]
passing = [r["n_calls"] for r in results if r["passed"]]
budget = step_budget(passing)
print(f"step budget for {name}: {budget}")
for path in sorted(Path(f"runs/{name}").glob("*.jsonl")):
    calls, errors, findings, summary = analyse(load(path))
    over = budget is not None and len(calls) > budget
    ended = summary["subtype"] if summary else "no summary"
    print(f"{path.name}: calls {len(calls)}, tool errors {len(errors)}, ended {ended}, "
          f"findings {len(findings)}, over budget {over}")
    for step, label in findings:
        print(f"    step {step}: {label}")
```

Based on the 9.4 lesson, Part 2. The rules were fixed before reading: repeated identical call, identical retry after an error, over a step budget. Write them down first. If you add a rule after you read a run, say so in your notes. (9.4 lesson, mistake 3.)

### How to read

1. Sort by the failing runs and the runs with the most calls. Read at least 10, or all you have.
2. Write a one-line open-ended note per run. For example: "called search_kb three times with the same query, result about 11,000 characters each".
3. Give each run exactly one category. Example categories you might build, depending on what you see: repeated search with the same query, wrong category with no lookup, tool error then identical retry, reason invents a fact, hit max turns.
4. Count the categories. The counts must add up to the runs you read.
5. For a failed run, find the earliest step where it went off course. A wrong category after an order lookup that returned fine is a different cause from a wrong category chosen before any lookup.

The planted weakness in the stand-in. `search_kb` ignores its query and returns all 40 articles. By my count that is roughly 11,000 characters per call. The trajectory file keeps only 300 characters of it, so the file looks small. The size shows up in `usage` input tokens per run, not in the file. That is why the lab says to compare tokens as well as steps. (9.4 lesson, 3.6.)

The agent may never call `search_kb`. The prompt does not mention it. If it never does, there is nothing to fix there. Say so, and take the largest category you actually found.

### Choosing the one change

Pick the change that matches the largest category.

| Largest category | One change | Why |
|---|---|---|
| Repeated or needless `search_kb` | Tighten its description so it says when to use it and when not to | A description change touches one line and nothing else. |
| Large `search_kb` result feeding every later turn | Return the top 3 articles, not 40 | Smaller output means less context on every later turn. |
| Tool error, then identical retry | Say in the prompt what to do when a lookup fails | One rule, one cause. |
| Hit `error_max_turns` | Do not simply raise `max_turns`. Find out why it did not finish first. | A higher cap hides the cause and can raise cost. |

Do one of these, not two. If you change two things you cannot say which one moved the numbers. (9.4 lesson, mistake 6.)

Rerun with `python harness.py after`. Then print both:

```python
# compare.py
import json
import sys
from harness import summarise


def load_run(name):
    return [json.loads(line) for line in open(f"results/{name}.jsonl")]


a, b = summarise(load_run(sys.argv[1])), summarise(load_run(sys.argv[2]))
rows = [("trials passed", "passes"), ("tasks passing every trial", "steady"),
        ("latency median s", "p50"), ("latency p95 s", "p95"),
        ("cost estimate $", "cost_total"), ("cost unknown trials", "cost_unknown"),
        ("tool calls per run", "calls_per_run"),
        ("input tokens per run", "in_tokens_per_run"),
        ("output tokens per run", "out_tokens_per_run")]
print(f"{'measure':28} {sys.argv[1]:>12} {sys.argv[2]:>12}")
for label, key in rows:
    print(f"{label:28} {a[key]!s:>12.12} {b[key]!s:>12.12}")
print("router before:", a["router"], " after:", b["router"])
```

This is the content team's own code. The table rows follow the 9.4 lesson, section 6, step 7.

### Router check reading

`router_eval` counts a case as a selection hit when the first call matches the expected tool, and `None` means no tool. Arguments are counted only when the tool was right, so a wrong tool is never also counted as a wrong argument. Report both numbers. (9.4 lesson, Part 3.) A first call to `search_kb` before the order lookup is a selection miss. It may still be a harmless path. Read the run before you call it an error. (9.4 lesson, section 7.)

### How to write the honest result

Examples of fair and unfair sentences.

- Unfair: "The fix cut steps by 40%." That needs the same set, the same trials, and a spread you can see. Three trials per task is small.
- Fair: "Calls per run went from X to Y. Accuracy went from A of 24 to B of 24. With 3 trials per task I cannot tell a real change from noise on single tasks, so I treat this as a direction, not a proof."
- If cost or tokens went up, or accuracy went down, say so. A fix that saves steps but breaks two tasks is not a fix. (9.4 lesson, section 6.)

---

## 7. Milestone 5 reference: following a failure in a trace

Run it.

```text
mkdir -p runs
# terminal 1: start the collector (starter.md S8), leave it running
# terminal 2:
export LAB9_FAIL_LOOKUP=1
python traced_run.py T1
```

Expected walk-through, from the 9.5 lesson, section 4. This is what the docs lead you to expect. The lesson did not confirm every detail, so write what you actually saw.

1. Take the `request_id` from the structured log line the script printed.
2. In the collector output, find the `handle_request` span with that `request.id`.
3. Go down to `claude_code.interaction`. It should be a child of your span, because a span was active when `query()` was called. If it is its own root, check that the call sits inside the `with` block. (9.5 lesson, mistake 6.)
4. Open the `claude_code.llm_request` spans. Read `success`, `status_code`, `error`, `attempt`, `stop_reason`. The model calls themselves should be fine. The failure is in the tool.
5. Open the `claude_code.tool` span. Read `tool_name` (the order lookup) and `tool_use_id`.
6. Open its child `claude_code.tool.blocked_on_user`. Read `decision`. A pre-approved tool should be accepted.
7. Open `claude_code.tool.execution`. Read `success`, `error` and `error_class`. Expect `success` false for an error return. The lesson expected this but did not confirm it. The `error` field is a category by default. The text "Order service timed out" appears only if `OTEL_LOG_TOOL_DETAILS` is set, and you should set it only with this synthetic data. `error_class` needs Claude Code v2.1.268 or later.
8. The cause: the order tool returned an error, and the agent carried on. Your own `handle_request` span is probably not marked `Error`. A tool error does not stop the agent loop. It becomes an error result and the agent continues. So reading only your own span would say the run was fine. (9.5 lesson, mistake 8.)

A good written answer names the span, the attribute and the value. A weak answer says "the trace showed an error".

Then find what the user would have seen. Look at `runs/traced-<id>.jsonl`, the recorded reply. The agent probably still answered with a category. Whether the answer is right is a separate question from whether a tool failed. That is the difference between a trace and a grade, and the reason the lab has both.

What the trace does not show by default: the prompt and the tool output. That is on purpose. Leave the content flags unset. (9.5 lesson, section 6.)

### The hand-mapping table

This table is the content team's own conclusion, not a documented equivalence. (9.5 lesson, 3.10.) Your answers come from what you see in your trace.

| SDK span | GenAI name | What the 9.5 notes lead you to expect |
|---|---|---|
| `claude_code.interaction` | `invoke_agent` | A parent of the model and tool spans, so the shape is similar. No `gen_ai.operation.name` was found on SDK spans in the pages read. |
| `claude_code.llm_request` | `chat {model}` | `gen_ai.request.model` is mirrored. Token counts are on `input_tokens` and `output_tokens`, and no `gen_ai.usage.*` was seen in the first 100,000 characters read. Check your trace. |
| `claude_code.tool` and `.tool.execution` | `execute_tool {tool name}` | `tool_name` is on the parent. `success` and `error` are on the child. `gen_ai.tool.call.id` is on both. Pick the one you think matches best, and say why. |

Then say what the GenAI status means for a dashboard built on these names. Every file the 9.5 notes opened is marked Development, so names can change. Pin versions and re-check on upgrade. (9.5 lesson, section 6.)

If no span arrives. Work down this list.

1. `CLAUDE_CODE_ENABLE_TELEMETRY` is `"1"` and an exporter is chosen.
2. `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA` is `"1"`. Without it you may get no spans at all.
3. The stderr callback prints lines. Export errors are silent otherwise.
4. The collector is listening on 4318, and the config mount worked. The mount path in `starter.md` is a guess.
5. The script lives long enough to export. The interval is 1000 ms in `otel_env.py`.
6. Your own span is missing but the agent's are there. The lessons did not confirm a flush for short scripts. Say so in the report.

---

## 8. Milestone 6 reference: the one-page report

The shape, with placeholders. Fill every blank from your own data. Do not copy a number from this file.

```text
LAB 9 RESULTS  <date>
Agent: <stand-in or Lab 6>, model <alias>, judge <model>, SDK <version>
Tasks 8, trials 3, per-run cap $0.25, total cap $3.00. Sampling settings not settable.

BASELINE (run "baseline")
 Accuracy: <n> of 24 trials passed (category by code: <n> of 24, reason by judge: <n> of 24)
 Reliability: <n> of 8 tasks passed every trial. Failing tasks: <ids>
 Latency: median <x>s, p95 <y>s
 Cost estimate: $<z> over <k> trials, <u> unknown. Tokens per run: <in> in, <out> out
 Subtypes: <counts>

GRADERS (20 labelled items)
 Code grader: <a>/20, kappa <k1>. Judge: <b>/20, kappa <k2>. Judge self-agreement <c>/20.
 Judge unknown or unparseable: <n>. Held out (items 15-20): code <x>/6, judge <y>/6.
 Trust: <one sentence: which grader for what, and why>

TRAJECTORY REVIEW (<n> runs read)
 Categories: <category: count, ...>. Largest: <name>.
 Rule findings: <repeated calls, retries, over budget>. Router: selection <a/b>, arguments <c/d>.

THE FIX (one change): <what>
 Before/after table: accuracy, reliability, latency, cost estimate, tokens/run, steps/run
 What the numbers can and cannot show: <one or two sentences>

ONE FOLLOWED TRACE
 Planted failure: order lookup error. Request id <pattern>. Cause seen on span <name>, attribute <name>=<value>.
 Not confirmed: <items>

WHAT A FRAMEWORK WOULD ADD
 Three things: <...>. Two costs: <...>. Switch when: <...>. Keep own harness when: <...>

LIMITS
 <sample size, synthetic data, stand-in agent, unconfirmed trace details>
```

### What a framework would add

Use the 9.3 lesson, section 7. The reasoning below is the model answer.

- Things a framework adds, as far as the docs opened for the 9.3 lesson support: dataset management, tracing and logs with a viewer, sandboxed or containerised environments, built-in scorers and reducers, parallelism controls, and scale across providers. Pick three that your own run missed. For example: you had no viewer, no sandbox and no concurrency.
- Costs, which are the content team's advice and not from the docs: new concepts to learn, one more dependency, and a possible mismatch with your agent loop. An example from the notes: an Inspect custom agent must take and return an `AgentState` that holds only `messages` and `output`. Your `run_agent` returns something else, so it needs an adapter.
- Rule of thumb: write the first harness yourself to learn the measures. Adopt a framework when you need sandboxes, large scale, team dashboards or benchmarks.
- A case for keeping your own harness: the task set is small, the report already answers the question, and the framework's agent shape would cost more to adapt than the harness cost to write.
- Careful. The 9.3 notes saw only the names of Inspect's `pass_at_{k}` and `pass_k_{k}` reducers, not their definitions. Do not say they match the article's pass@k and pass^k.

---

## 9. Reflection prompts

Answer these in your own words. They are the "explain it back" for the whole lab.

1. Why did a single run in milestone 3 tell you little, and what did the counts per task show that the overall rate hid?
2. Name one failure your code grader could not see and one your judge could not be trusted on. How did you find each?
3. How did the trajectory tell you something the final answer did not?
4. What did the trace show that the trajectory file did not, and the reverse?
5. If you had to run this kit on every change to the agent, what would it cost per run, and which part would you shrink first?
