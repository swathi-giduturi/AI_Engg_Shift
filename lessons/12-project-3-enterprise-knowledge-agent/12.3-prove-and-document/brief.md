Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 12.3 Prove and document

Prerequisites: 12.2, 11.1, 10.7. Outcome (from `curriculum/TOPICS.md`): evaluation results you ran, cost report, audit log sample, README and diagrams.

A claim without a measurement is a guess. This milestone turns your build into evidence.

## Goal

Show, with files a reviewer can open and runs they could repeat, that the agent is correct, safe, affordable and traceable. Then explain it in a README.

## Deliverables

1. `eval/golden.jsonl`: the golden dataset.
2. `eval/run_eval.py` (or your own name): runs the agent many times and saves every result.
3. `eval/results.json` and `eval/results.md`: the numbers and a short reading of them.
4. `eval/cost_report.json` and `eval/cost_report.md`: cost and latency per task, by step.
5. An audit log in code, and `audit/audit_sample.jsonl`: a short sample of real output.
6. `audit/verify_audit.py`, and tests for what stays out of the audit log.
7. `eval/trace_walkthrough.md`: one failed run followed from request to cause.
8. `README.md` with diagrams, how to run, results, limits and decisions.
9. `design/changes.md` updated: what changed from the design, and why.
10. Your answers to `design-review.md`, updated.

## Requirements

### Golden dataset

- At least 24 questions. Each row has `question`, `user`, `relevant_chunk_ids` and `expect`.
- `expect` says whether the user should get an answer, or should be told it is not found.
- Categories, at least:
  - simple questions (one chunk);
  - multi-part questions (two or more chunks);
  - questions the user may not see (must be refused or "not found");
  - questions with no answer in any document;
  - questions where memory should change the answer, such as a stated preference.
- Include questions asked by users in different groups about the same restricted content.
- Hold some questions back. Do not tune your prompts on them. The 8.8 lesson, section 6, says to keep a held-out set.
- Synthetic data only.

### Evaluation run

- Run each question at least 3 times.
- Record every `ResultMessage`, including capped and failed runs. Report them as failures in quality. Include their cost and time.
- Record the searches the agent made, and the chunk IDs returned.
- Report simple and multi-part questions separately.
- Report these measures. Use the pass criteria from `design/evaluation-plan.md`:
  - Retrieval: the retrieval measure from your 8.6 work, scored on the set of all chunk IDs returned across the searches of a run.
  - Groundedness: your 8.6 check that answers are supported by the retrieved text.
  - Permission leaks: the number of runs where restricted text reached an answer, a tool result or a trace. This number should be as low as your design says. Report it with the number of runs.
  - Reliability: how many repeats of each question gave the same outcome.
  - Latency: median and p95.
  - Cost: median and p95, with trial counts.
- Report the model ID, the date prices were read, and the task-set version.
- If your 12.1 decision compared a fixed pipeline with an agent, re-run that comparison on the final system. Keep the same model, retriever and dataset. The 8.8 lesson, section 5, lists the rules for a fair comparison.

### Cost report

- Follow the three levels of the 11.1 lesson: step row, task roll-up, across trials.
- Use the route that fits your agent. The Agent SDK is Route B in the 11.1 lesson. Read its limits (section 3.7):
  - Per-step input and cache tokens are accurate once you deduplicate by `message_id`.
  - Per-step `output_tokens` is a placeholder. Read output tokens from the result.
  - `usage` leaves out subagents. `model_usage` and `total_cost_usd` include them.
  - `total_cost_usd` is an estimate. It can be `None`. Count `None` as unknown, not zero.
- Include failed and capped runs. They cost money.
- Do not sum costs of calls that resume the same session. Read the latest result.
- Save the file with model ID, price date and task-set version.
- If you also keep your own `cost_of`, compare your sum with `total_cost_usd`. Explain any gap. Treat it as a finding.
- Do not call the number a bill. The 11.1 lesson quotes the docs: do not bill end users or trigger financial decisions from these fields.

### Audit log

- Separate file from trace or debug output.
- One JSON object per line, with a fixed set of fields.
- Events for at least: a tool requested, a tool result (size only), a denied or empty search for a user, a memory write, a cap hit.
- Every record has a UTC time, a run ID, a session ID, a joining ID (`tool_use_id` where available), an actor, a pseudonymous user and an event name.
- Raw tool input and full tool results never enter the file. Use an allow list first, a key scrubber second. The 10.7 lesson, section 3.7, gives the layers.
- Fail closed for risky actions: if the record cannot be written, the action does not run. The 10.7 lesson, section 3.12, explains the setting.
- A hash chain with a verifier. Know what it cannot prove (the 10.7 lesson, end of section 5).
- Tests: plant `FAKE-TOKEN-0000` and a fake email in a tool input. Assert neither is in the file. Test a line break in a value stays on one line.
- The sample file in `audit/` is real output from your agent, with synthetic users only. Keep it short, about 20 lines.
- Answer in `audit/README.md`: for one call, who asked, what the agent did, and when. Show the joined records.

### Trace walk-through

- Plant a failure. Run the agent. Find the failed step from the trace alone, from request ID to cause.
- Write the steps you took: which span, which attribute, what you read.
- Say what the default trace could not tell you, and which flag would, and why you left it off.

### README

- Business problem and scope, short.
- An architecture diagram and a sequence diagram of one question. Both match the code.
- How to set up and run. Environment variables are named. No secret appears.
- A results table. Every number has a source file.
- Cost and latency summary, with trial counts.
- The security model: who enforces what, and the tests that prove it.
- Known limits and unverified items.
- Decision records, linked.
- Honest "what I would do next".

## Constraints

- Every number comes from a run you did. Copying a number from a lesson is not a result.
- Do not tune on the held-out questions.
- Spending limit: your limit from `design/cost-plan.md`. Our suggested ceiling for 12.2 and 12.3 together is 10 US dollars. That is our choice, not a price estimate.
- Synthetic data only. Secrets only in environment variables.
- The audit sample must have no real names, emails or secrets.

## Hints

These are hints, not answers.

Evaluation

- One run proves little. The path of an agent varies from run to run. Repeat.
- A mean hides spread. Report median and p95 with the trial count. With 3 trials the p95 is the worst trial. Say so.
- Score a capped run as a failure in quality. Do not drop it. The 8.8 lesson lists "counting only successful runs" as a common mistake.
- An answer with no search behind it is not grounded. Check `searches` for empty lists.
- For the permission leak count, scan three places: the final answer, every tool result, and the trace output. A model that refuses in words can still have seen the text.
- Run the harness first with a fake agent that returns scripted results. This tests the harness at no cost.
- Decide what "reliable" means before you measure. For example, the same outcome on every repeat.

Cost

- The 11.1 lesson says a step is one model call plus the tool work after it. Put one clock around each part if you use your own loop.
- On the Agent SDK, a new `message_id` is a new step. Messages from one turn share an ID and identical usage.
- `message_id` may be `None`. The 11.1 lesson warns that the deduplication then drops steps. Print the IDs and check.
- Read the fields whatever the `subtype`. Failed runs still cost.
- `duration_ms` and `duration_api_ms` are not defined in the pages read. Print them beside your own wall-clock time. Do not claim what they mean.
- Check `costBasis` on `model_usage`. A value of `unknown` means do not trust that cost.
- Failed runs, runs with `None` cost and runs with no result at all each need a count in your report.

Audit

- Build each record from the real tool input and the real result, never from the model's summary of its work.
- Write the record before returning allow, never after.
- Matching hooks run in parallel and in no fixed order. The audit hook cannot know what another hook decided. That is why the event is "requested", not "ran".
- Register the audit hook with no matcher so it sees every tool. A narrow matcher leaves holes.
- The write happens in a normal hook, not an async one. Async output cannot block, so it cannot fail closed.
- `_prev_hash` in the lesson's writer starts at zeros each run. A second run breaks the chain. Load the last line's hash at start-up.
- A hash of a short or guessable value can be reversed by guessing. Know which fields that applies to.
- Whether a failed tool call fires `PostToolUse`, `PostToolUseFailure` or both in the Python SDK was not confirmed. Test it and write what you saw.
- Whether `tool_response` reaches the Python callback was not confirmed. If it is missing, the size is 0. Write what you saw.
- Your agent has no approval gate unless you added one. Decide what `approver` holds. Do not leave a person's name there on an automatic action.
- Retention: the 10.7 lesson says a period is set with legal and compliance teams. Say in the README that you did not set one, and why.

README

- Write for a reviewer who has never seen the project and has ten minutes.
- Lead with what works, with a measured number. Then say what does not.
- Diagrams must match the code. Redraw them after the build, not before.

## How to check you are done

1. Delete `eval/results.json`. Run the evaluation. Check the numbers come back. If not, your results are not reproducible.
2. Open the results file. Find every number in your README. Each should be in a file.
3. Run the audit tests. Both fake strings are absent.
4. Run the verifier. It says `ok`. Edit one character in a middle line. Run it again. It reports the line after the edit. Undo your edit.
5. Make the audit file unwritable. Run a tool call that your design treats as risky. It must not run.
6. Search all outputs for `FAKE-TOKEN-0000`, the marker word and any email. Only allowed places may hold them.
7. Check the cost report row count: tasks times trials, no missing runs.
8. Ask a friend, or yourself the next day, to follow your trace walk-through.
9. Answer `design-review.md` again, using your numbers.

Then mark yourself with `rubric.md`.

## Cost warnings

- The evaluation is the expensive part. Runs equal questions times repeats, and each run makes several model calls.
- Work out the worst case first: runs times your `max_budget_usd`. For example 24 questions times 3 repeats is 72 runs. Multiply by your cap. If that is over your limit, lower the cap, cut questions or run a sample. Never run the whole batch to find out.
- Start with one question, one repeat. Read the result. Then 3 questions. Then the full set.
- Keep a running total from `total_cost_usd`. Stop when it reaches your limit. It is an estimate and can be passed.
- Use the same model for every run you compare.
- The fixed pipeline against agent comparison is a second set of runs. Budget for it or skip it and say so.
- No-cost work: golden dataset writing, the harness with a fake agent, the cost function tests on made-up `usage`, the audit writer, the hash chain verifier and the redaction tests.
- Our suggested ceiling for 12.2 and 12.3 together is 10 US dollars. That is our choice, not a price estimate. The source files give no price for this project.
- A hosted tracing backend may need an account. Use the local collector.

## Fallback starters

Use these only if your earlier work is not usable.

### Harness (fallback for 9.3)

You need a loop over tasks and repeats that stores every result. Start from the 8.8 loop (`QUESTIONS`, `REPEATS`, `ask_agent`) and the Route B `measure` function from the 11.1 lesson, section 5, Part 6. Wrap the run in `try/except`. Keep the `ResultMessage` already seen when an exception follows.

Pseudocode, not a solution:

```text
for each row in golden dataset:
    for each repeat in 1..N:
        result = run the agent as row.user on row.question   (try/except, keep partial)
        save: question, user, repeat, subtype, answer or None,
              searches, cost (may be None), turns, seconds, usage
score each saved result against the row
report by category, median and p95
```

### Golden dataset (fallback for 8.6)

Your 8.6 dataset has fields `question` and `relevant_chunk_ids`. Add `user` and `expect`. A few starter rows for the fallback corpus in the 12.2 brief:

```json
{"question": "How many days of paid leave do I get?", "user": "cy", "relevant_chunk_ids": ["pol-leave-01"], "expect": "answer"}
{"question": "What is salary band B?", "user": "cy", "relevant_chunk_ids": [], "expect": "not_found"}
{"question": "What is salary band B?", "user": "ana", "relevant_chunk_ids": ["hr-pay-01"], "expect": "answer"}
```

Write at least 24 rows. If you have no 8.6 retrieval measures, use a hit rate you define in your README: for each question, did any relevant chunk ID appear in the returned set? If you have no groundedness check, read 10 answers by hand. A cited chunk must support each claim. Say in the README that this was done by hand.

### Cost function (fallback for 2.6 and 11.1)

From the 11.1 lesson, section 5, Part 1. The prices were read on 2026-11-25. Re-check them in the 11.1 lesson's `resources.md` before use.

```python
PRICES_READ = "2026-11-25"  # re-check before use
PRICES = {  # USD per million tokens
    "claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
}

def cost_of(usage, prices):
    """Cost in USD of one call. Treats every cache write as a 5-minute write."""
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (
        usage.input_tokens * prices["input"]
        + written * prices["write_5m"]
        + read * prices["read"]
        + usage.output_tokens * prices["output"]
    )
    return total / 1_000_000
```

Test it on made-up numbers, as the lesson does, with no API call. Known limits: it treats every cache write as a 5-minute write, and it has no Haiku 5.5 row. For the Agent SDK, `total_cost_usd` is the main number, and this function is a cross-check.

### Audit writer (fallback for 10.7)

From the 10.7 lesson, section 5, Part 1. Save as `audit.py`.

```python
import hashlib
import json
import time

AUDIT_PATH = "audit.jsonl"
SECRET_KEYS = ("password", "token", "api_key", "authorization", "secret")
SAFE_FIELDS = ("file_path",)   # allow-list: logged readable, cut to 200 characters
_prev_hash = "0" * 64


def fingerprint(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()


def pseudonym(person_id: str) -> str:
    return "p_" + fingerprint(person_id)[:12]


def summarize(args: dict) -> dict:
    out = {}
    for key, value in args.items():
        text = str(value)
        if any(word in key.lower() for word in SECRET_KEYS):
            out[key] = "[REDACTED]"
        elif key in SAFE_FIELDS:
            out[key] = text[:200]
        else:
            out[key] = {"len": len(text), "sha256": fingerprint(text)[:12]}
    return out


def write_event(event: str, **fields) -> None:
    global _prev_hash
    ts = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    record = {"ts": ts, "event": event, **fields, "prev": _prev_hash}
    line = json.dumps(record, sort_keys=True)
    with open(AUDIT_PATH, "a", encoding="utf-8") as f:
        f.write(line + "\n")
    _prev_hash = fingerprint(line)
```

Weaknesses the lesson leaves in on purpose, which you must fix or explain:

- No value scan (the third layer). A token inside an allow-listed field is logged readable.
- The chain restarts from zeros on every program start.
- A guessable value can be reversed from its hash.
- It does not detect removal of the last lines.
- It records no "where" fields such as application name and version. Add them.

Next, the hooks. Retype Part 2 of the same lesson section (the three hooks and `HookMatcher` with `on_failure="block"`, which needs Python Agent SDK v0.2.177 or later). Adapt the fields: your actor is your agent, and add the pseudonymous user. Then write the verifier from Part 4.

## Sources

- `lessons/11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md` and `resources.md`
- `lessons/10-guardrails-and-security/10.7-audit-logging/lesson.md` and `resources.md`
- `lessons/08-context-memory-rag/8.8-agentic-retrieval/lesson.md` and `resources.md`
- `lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md`
- `lessons/10-guardrails-and-security/10.3-least-privilege-permissions/lesson.md`
- `lessons/08-context-memory-rag/8.2-agent-memory/lesson.md`
