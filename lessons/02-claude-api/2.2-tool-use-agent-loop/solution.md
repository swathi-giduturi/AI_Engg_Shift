Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.2 Solutions — exercise and debug task

*(Layout, updated 2026-11, deepening: Part A is the exercise, Part B the debug task, Part C the exercise's Part B, Part D the debug task's Part 2, Part E the exercise's Part C, Part F the debug task's Part 3. The lab steps 18 to 25 have no separate answer here: each step prints its expected output.)*

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the flaky-test triage agent

### A.1 Reference `triage_agent.py`

```python
"""Flaky-test triage agent. Learning prototype, not production."""
import json
import sys

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_TURNS = 8        # hard stop: most requests to the model in one run
MAX_TOOL_ERRORS = 3  # hard stop: most error results tolerated in one run


def _runs(results):
    """Build synthetic run records, newest first."""
    return [
        {"run_id": 500 - i, "result": r, "duration_ms": 1200 + 10 * i,
         "log": "synthetic log line " * 40}
        for i, r in enumerate(results)
    ]


TEST_RUNS = {
    "test_checkout_total": _runs(["fail", "pass", "fail", "fail", "pass", "pass", "pass", "pass"]),
    "test_login_redirect": _runs(["pass"] * 8),
    "test_search_filters": _runs(["pass", "fail", "pass", "pass", "pass", "pass", "fail", "pass"]),
}

QUARANTINED = []

TOOLS = [
    {
        "name": "testlab_get_recent_runs",
        "description": (
            "Return the pass or fail result of the most recent runs of one automated "
            "test, newest first, with a count of how many failed. Use this before you "
            "say anything about how reliable a test is, and before you quarantine it. "
            "Do not use it to list which tests exist. It needs an exact test name. "
            "test_name is the exact name of the test, such as test_login_redirect. "
            "limit is how many of the most recent runs to return, a whole number from "
            "1 to 8. Only the last 8 runs are stored. Logs and durations are not returned."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "test_name": {"type": "string"},
                "limit": {"type": "integer"},
            },
            "required": ["test_name", "limit"],
        },
    },
    {
        "name": "testlab_quarantine_test",
        "description": (
            "Mark one automated test as quarantined, so that its failures stop blocking "
            "the team. Use this only after testlab_get_recent_runs has shown that the "
            "test meets the rule the user gave. Do not use it on a test you have not "
            "checked, and do not call it twice for the same test. "
            "test_name is the exact name of the test. reason is one short sentence, at "
            "most 200 characters, with the numbers that justify it, such as "
            "'3 of the last 5 runs failed'. This tool cannot remove a quarantine."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "test_name": {"type": "string"},
                "reason": {"type": "string"},
            },
            "required": ["test_name", "reason"],
        },
    },
]


def _known_test(tool_input):
    test_name = tool_input.get("test_name")
    if not isinstance(test_name, str) or test_name not in TEST_RUNS:
        raise ValueError(
            f"No test named {test_name!r}. Known tests: {', '.join(sorted(TEST_RUNS))}. "
            "Use one of these exact names, or tell the user the test does not exist."
        )
    return test_name


def run_tool(name, tool_input):
    if name == "testlab_get_recent_runs":
        test_name = _known_test(tool_input)
        limit = tool_input.get("limit")
        if not isinstance(limit, int) or isinstance(limit, bool) or not 1 <= limit <= 8:
            raise ValueError(
                f"limit must be a whole number from 1 to 8, got {limit!r}. "
                "Call the tool again with a valid limit."
            )
        results = [run["result"] for run in TEST_RUNS[test_name][:limit]]
        return {"test_name": test_name, "runs_checked": len(results),
                "failed": results.count("fail"), "results": results}

    if name == "testlab_quarantine_test":
        test_name = _known_test(tool_input)
        reason = tool_input.get("reason")
        if not isinstance(reason, str) or not reason.strip() or len(reason) > 200:
            raise ValueError(
                "reason must be a non-empty sentence of at most 200 characters. "
                "Call the tool again with a short reason that includes the failure count."
            )
        if any(entry["test_name"] == test_name for entry in QUARANTINED):
            raise ValueError(
                f"{test_name} is already quarantined. Do not call this tool again for it. "
                "Tell the user it was already quarantined."
            )
        QUARANTINED.append({"test_name": test_name, "reason": reason.strip()})
        return {"test_name": test_name, "status": "quarantined"}

    raise ValueError(
        f"Unknown tool: {name}. Available tools: testlab_get_recent_runs, "
        "testlab_quarantine_test."
    )


def _finish(response):
    """Turn the last response into the string that run_agent returns."""
    final_text = next((b.text for b in response.content if b.type == "text"), "")
    if response.stop_reason == "end_turn":
        return final_text
    if response.stop_reason == "max_tokens":
        return "[cut off: max_tokens reached, this is not a finished answer] " + final_text
    if response.stop_reason == "refusal":
        return "[refused: the model declined this request] " + final_text
    return f"[stopped: stop_reason={response.stop_reason}] " + final_text


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    tool_errors = 0

    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages
        )
        if response.stop_reason != "tool_use":
            return _finish(response)

        tool_results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            print(f"[turn {turn}] {block.name} {json.dumps(block.input)}")
            try:
                result = run_tool(block.name, block.input)
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": json.dumps(result)})
            except Exception as exc:
                tool_errors += 1
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": str(exc), "is_error": True})

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

        if tool_errors > MAX_TOOL_ERRORS:
            return f"[stopped: {tool_errors} tool errors, the limit is {MAX_TOOL_ERRORS}]"

    return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit('Usage: python triage_agent.py "your task"')
    print(run_agent(sys.argv[1], anthropic.Anthropic()))
    print("QUARANTINED:", QUARANTINED)
```

### A.2 Expected output of `check_offline.py`

Every line starts with `PASS`. There are 25 lines: 1a to 1e (5), 1f six times, 1g, then 2a five times, 2b twice, 2c twice, 2d twice, 2e and 2f. During check 2 you also see the `[turn N] ...` trace lines printed by the agent, mixed in between the `PASS` lines. That is expected.

### A.3 The reasoning for each decision

**Tool names carry a `testlab_` prefix.** The lesson calls this namespacing. The prefix says which system the tool belongs to. With two tools it changes little. It matters when an agent has tools from several systems. Both names fit the pattern `^[a-zA-Z0-9_-]{1,128}$`.

**Descriptions are long.** The model never sees `run_tool`. It sees only the definitions. Each description says what the tool does, when to use it, when not to, what each parameter means, and a caveat. The quarantine description says "only after testlab_get_recent_runs has shown that the test meets the rule the user gave". That sentence is what makes the model check before it acts.

**The parameters are explained in the description, and the schema properties hold only `type`.** This follows the reference code in `resources.md`, which uses only `type` (and `format`) inside properties. The range 1 to 8 is stated in the description and enforced in the function.

**The schema is not the safety check.** The lesson says the schema is a shape, not a safety check, and that model-supplied input must be validated before use. So `run_tool` checks values, not just shapes: the test name must be a known one, the limit must be in range, the reason must be non-empty and short. It uses `.get(...)` and not `tool_input["limit"]`. A missing key would otherwise raise `KeyError`, and `str(KeyError("limit"))` is just `'limit'`, which tells the model nothing.

**`isinstance(limit, bool)` is checked on its own.** In Python `True` is an instance of `int`. Without that check, `limit=True` would pass as 1.

**The quarantine tool refuses a second call for the same test.** This tool changes state. If the model repeats a call, the second call must not add a duplicate. The error message tells the model not to try again.

**Every error message says what went wrong and what to try next.** The unknown-test message lists the known names. With only "failed" the model has nothing to act on and may repeat the same call (common mistake 8).

**`testlab_get_recent_runs` returns four small fields.** Each run record has a `log` of about 800 characters. Tool results count as input tokens, and the whole `messages` list is resent on every turn. Returning all 8 records with logs would cost more on every later turn, and would give the model nothing useful. The `failed` count is included so that the model does not have to count.

**`run_agent` takes the client as an argument.** That makes the loop testable with the scripted fake at no cost. It also means the function never touches the API key.

**The loop is a `for` over a range, not a `while`.** The official tutorial loop is `while response.stop_reason == "tool_use":` with no cap. A `for` loop cannot run more than `MAX_TURNS` times. The request is the first statement in the body, so `MAX_TURNS` counts requests exactly.

**All exits return a string that says how the run ended.** The lesson's prototype treats every stop reason except `tool_use` as "finished". Here only `end_turn` returns bare text. `max_tokens`, `refusal`, anything else, the turn cap and the error cap each return a marked string. A caller can tell a finished answer from a stopped run by looking at the first characters.

**The loop walks every block and checks `block.type`.** This handles a response with two `tool_use` blocks (check 2a) and skips `text` blocks. The text is never inspected to decide anything.

**`try` / `except` is inside the block loop, around one tool call.** If it were around the whole block loop, one failing tool would stop the others from getting their results, and the API would reject the next request. Inside the loop, each `tool_use` gets exactly one `tool_result`, pass or fail.

**`response.content` is appended unchanged, then one user message with all results.** These two lines follow the two ordering rules. The result message comes immediately after the assistant message, and it holds only `tool_result` blocks.

**The error cap is checked after both appends.** The `messages` list is then in a valid state if you later want to print or keep it. The check uses `>` so that 3 errors are tolerated and the 4th stops the run. Check 2d expects `MAX_TOOL_ERRORS + 1` requests for that reason.

**Two caps, not one.** `MAX_TURNS` bounds total cost. `MAX_TOOL_ERRORS` stops sooner in the specific case where the model keeps retrying a call that keeps failing. The lesson asks for both: a hard stop on turns, and a cap on retries.

### A.4 Known limits of this answer

These are outside this topic. Do not fix them now.

- API errors (4xx, 5xx, rate limits) are not handled. They would arrive as exceptions from `client.messages.create`. Topic 2.4 covers them.
- `str(exc)` is sent to the model for any exception, including ones you did not write. In this file every exception text is safe. In a real tool, check that an error text can never contain a secret (topic 1.6).
- The final answer is free text. Topic 2.3 makes the loop return validated data.

---

## Part B — Debug task: the order-support agent

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | Only the first `tool_use` block is handled | `tool_use = next(block for block in response.content ...)` | 3 (and so 1: a `tool_use` is left without a `tool_result`) |
| 2 | A tool exception escapes the loop, so no `tool_result` is sent | `result = run_tool(...)` with no `try` / `except` | 1 |
| 3 | No iteration cap | `while response.stop_reason == "tool_use":` with no counter | 6 |

### B.2 Why each symptom appears

**Symptom 1 — the 400 on two orders.** When the model asks about two orders, it may put two `tool_use` blocks in one response. `next(...)` takes the first and ignores the second. The code then appends the full assistant message (two `tool_use` blocks) and a user message with one `tool_result`. One `tool_use` id has no result, and the API rejects the next request with a 400. It happens only "on some runs" because the model decides per run whether to make the two calls in one turn or in two. A question about one order never triggers it. The `next(...)` pattern comes from the docs' minimal example, where it is fine, because that example makes one round trip with one call.

**Symptom 2 — the traceback on Z999.** `_find_order` raises `ValueError` with a good message. Nothing catches it, so it travels up through `run_agent` and ends the script. The message was written for the model, but the model never receives it. The tool is correct. The loop is wrong.

**Symptom 3 — the run that would not end.** The loop continues for as long as the model keeps asking for tools. Nothing counts the turns. Whatever made the model keep asking, the code had no upper bound, and each turn was a paid request with a longer `messages` list than the one before. The loop also prints nothing per turn, which is why nobody could see what it was doing.

### B.3 Fixed `run_agent`

Only `run_agent` changes, plus one new constant. The tools and the rest of the file stay as they were.

```python
MAX_TURNS = 10  # hard stop: most requests to the model in one run


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]

    for turn in range(1, MAX_TURNS + 1):                      # fix 3: a cap
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages
        )
        if response.stop_reason != "tool_use":
            break

        tool_results = []
        for block in response.content:                        # fix 1: every block
            if block.type != "tool_use":
                continue
            print(f"[turn {turn}] {block.name} {json.dumps(block.input)}")
            try:                                              # fix 2: catch the failure
                result = run_tool(block.name, block.input)
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": json.dumps(result)})
            except Exception as exc:
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": str(exc), "is_error": True})

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

    if response.stop_reason == "tool_use":                    # fix 3: report the cap
        return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"
    if response.stop_reason != "end_turn":
        return f"[no final answer: stop_reason={response.stop_reason}]"
    return next((b.text for b in response.content if b.type == "text"), "")
```

### B.4 Expected output after the fix

```text
$ python repro.py 1
[turn 1] shop_get_order {"order_id": "A100"}
[turn 1] shop_get_order {"order_id": "A200"}
A100 is delivered. A200 is in transit.
requests made: 2

$ python repro.py 2
[turn 1] shop_get_order {"order_id": "Z999"}
I could not find order Z999. Please check the ID.
requests made: 2

$ python repro.py 3
[turn 1] shop_get_order {"order_id": "A100"}
... (the same line for turns 2 to 10) ...
[stopped: reached MAX_TURNS=10 without a final answer]
requests made: 10
```

The trace lines appear only if you added the `print`. They are not one of the three fixes, but symptom 3 said nobody could see what the script was doing, and one line per tool call answers that.

### B.5 The reasoning for each fix

**Fix 1: loop over all blocks, one result each, one user message.** Replacing `next(...)` with a `for` loop gives every `tool_use` block its own `tool_result`. All results go in one user message that comes straight after the assistant message. A tempting wrong fix is to send two user messages, one per result. The rule is all results in ONE user message.

**Fix 2: `try` / `except` around the single tool call, inside the block loop.** The exception becomes a `tool_result` with `is_error` set to true and the exception text as content. The model then reads "No order with ID 'Z999' ... Ask the user to check the ID" and can tell the user. A tempting wrong fix is to catch the exception and skip the block, or to catch it around the whole loop and return an error string. Skipping leaves a `tool_use` without a `tool_result`, which is symptom 1 again. Returning early works but throws away a run the model could have finished.

**Fix 3: a bounded `for` loop and a message when the bound is hit.** `for turn in range(1, MAX_TURNS + 1)` cannot run more than 10 times. The check after the loop is the second half of the fix. Without it, a run that hit the cap would fall through to the last line and return the text block that came before a `tool_use` block, or an empty string, as if it were the answer. In this code the existing `stop_reason != "end_turn"` check would have caught that case with a generic message. The explicit branch says which limit was hit, which is what a person reading the output needs.

**What was not a fault.** The tools validate their input and write instructive errors. The descriptions are detailed. `tools` is resent on every request. `response.content` is appended unchanged. Stop reasons other than `end_turn` are already reported. If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all three scenarios give the outputs in the table in `debug.md` and you changed only `run_agent`. If scenario 3 stops at a number other than 10, that is fine, as long as the number is your own stated limit and the output says so.

---

## Part C (added 2026-11) — Exercise Part B: strict, batches, skipped calls

Learning prototype, not production. Not run by the content team.

### C.1 Changes to `triage_agent.py`

**Strict (B-R1).** In both entries of `TOOLS`, add `"strict": True` next to `name`, and add `"additionalProperties": False` inside `input_schema`. Nothing else changes in `TOOLS`. `run_tool` keeps every value check.

**New code, placed above `run_agent`.**

```python
import asyncio

READ_ONLY_TOOLS = {"testlab_get_recent_runs"}


def _ok(block, result):
    return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(result)}


def _err(block, message):
    return {"type": "tool_result", "tool_use_id": block.id, "content": message, "is_error": True}


async def _run_reads(blocks):
    async def one(block):
        try:
            result = await asyncio.to_thread(run_tool, block.name, block.input)
            return _ok(block, result), False
        except Exception as exc:
            return _err(block, str(exc)), True

    return await asyncio.gather(*(one(b) for b in blocks))


def run_batch(blocks):
    """One tool_result per block, in the original order, plus the count of real failures."""
    results = {}
    errors = 0

    reads = [b for b in blocks if b.name in READ_ONLY_TOOLS]
    others = [b for b in blocks if b.name not in READ_ONLY_TOOLS]

    if reads:
        for block, (result, failed) in zip(reads, asyncio.run(_run_reads(reads))):
            results[block.id] = result
            errors += failed

    write_failed = False
    for block in others:
        if write_failed:
            results[block.id] = _err(
                block,
                "Not executed: a preceding write call failed. Read its error first, "
                "then call this tool again only if it still makes sense.",
            )
            continue
        try:
            results[block.id] = _ok(block, run_tool(block.name, block.input))
        except Exception as exc:
            write_failed = True
            errors += 1
            results[block.id] = _err(block, str(exc))

    return [results[b.id] for b in blocks], errors
```

**`run_agent`, changed.**

```python
def run_agent(task, client, allow_parallel=True):
    messages = [{"role": "user", "content": task}]
    tool_errors = 0
    extra = {} if allow_parallel else {
        "tool_choice": {"type": "auto", "disable_parallel_tool_use": True}
    }

    for turn in range(1, MAX_TURNS + 1):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages, **extra
        )
        if response.stop_reason != "tool_use":
            return _finish(response)

        blocks = [b for b in response.content if b.type == "tool_use"]
        for block in blocks:
            print(f"[turn {turn}] {block.name} {json.dumps(block.input)}")
        tool_results, new_errors = run_batch(blocks)
        tool_errors += new_errors

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

        if tool_errors > MAX_TOOL_ERRORS:
            return f"[stopped: {tool_errors} tool errors, the limit is {MAX_TOOL_ERRORS}]"

    return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"
```

Expected: `check_offline_b.py` prints 13 `PASS` lines, and `check_offline.py` still prints all its `PASS` lines.

### C.2 The reasoning

**Strict plus the same value checks.** `strict` guarantees the input matches the schema. It does not make `limit=99` or an unknown test name wrong in the schema's eyes, since both have the right type. Check B1c proves the checks are still there. I left range keywords out of the schema on purpose: the docs limit strict to a JSON Schema subset and I did not verify which keywords it accepts. The code check works either way.

**Reads together, writes in order.** The API sets no execution order. Read-only, independent calls are usually safe to overlap, so the reads run through `asyncio.gather`. A write has side effects, so writes run one at a time in the order the model gave them. This is the lesson's "parallel reads, sequential writes", which is the content team's advice built on the docs' statement that ordering is yours to choose. In this exercise the tools are instant stubs, so overlapping saves no real time. With real I/O it would, and check B2a simulates that with a sleep.

**`asyncio.to_thread` around a plain function.** `run_tool` is an ordinary function. `to_thread` lets the existing code run unchanged while `gather` overlaps the calls. `concurrent.futures.ThreadPoolExecutor` is an equally good answer. Note that `asyncio.run` fails if you call it from code already inside an event loop. This agent is plain synchronous code, so it is fine here.

**Results are keyed by id, then returned in the original order.** The reads and writes run in two groups, so the finished results are in a different order from the blocks. Looking each result up by `block.id` puts them back in order, and every `tool_use` gets exactly one result.

**A skipped write still gets a result.** When a write fails, later writes are not run, but each still gets a `tool_result` with `is_error` true and text starting `Not executed`. Without it, the next request gets the 400 "tool_use ids were found without tool_result blocks immediately after". The text tells the model what to do next, as the lesson asks of every error text.

**Skipped results are not counted as errors.** `MAX_TOOL_ERRORS` is a guard against a model that keeps repeating a failing call. A skip is our own decision, not a failure of the model's call. If skips were counted, one failing write in a batch of two would count twice. Check B3e catches this: with skips counted, the run would stop after 2 requests, not `MAX_TOOL_ERRORS + 1`.

**The flag goes inside `tool_choice`.** `disable_parallel_tool_use` is not a top-level request parameter. With `auto` it means at most one call per turn. When `allow_parallel` is true, no `tool_choice` is sent, which is the default `auto`. Not forcing any tool keeps this working on Sonnet 5.5, where `any` and `tool` return a 400.

**Why `run_batch` is separate from `run_agent`.** The loop stays about the stop reasons and caps. The batch function owns ordering, concurrency and skips. Each fits on one screen and the batch function can be tested alone.

### C.3 Known limits

- A write that fails is the only thing that triggers a skip. A real system might also skip writes that depend on a failed read. This exercise has no such dependency.
- Unknown tool names land in the sequential group, so they can cause skips. That is a safe default. A different rule is fine if you can defend it.
- Thread overlap assumes the read tools are safe to call at the same time. Shared mutable state in a read tool would break that.

---

## Part D (added 2026-11) — Debug task Part 2: the refund batch agent

### D.1 The three faults

| # | Symptom | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|---|
| 4 | The flag does not work; the request log looks wrong | `disable_parallel_tool_use` is passed as a top-level argument (`**extra`) instead of inside `tool_choice` | `extra = {"disable_parallel_tool_use": True}` | 12 |
| 5 | A 500.00 refund on a 40.00 order, with a valid strict input | The tool trusts the value of `amount`, because the schema guarantees only the shape | `run_tool`, the refund branch has no check on `amount` | 14 |
| 6 | A 400 when the first call in a batch fails | `break` after the first failure leaves the later `tool_use` blocks without a `tool_result` | the `break` in the `except` branch | 15 |

### D.2 Why each symptom appears

**Symptom 4.** The docs put `disable_parallel_tool_use` inside the `tool_choice` object. The code sends it as its own argument, so the request does not carry the setting where the API reads it. The model is still free to make several calls, which matches what the team saw. The offline run shows it: the top-level argument list has the flag and `tool_choice` is `None`. (What the real API or SDK does with an unknown top-level argument was not checked. Either way the setting is not where it belongs.)

**Symptom 5.** The schema says `amount` is a number, and 500 is a number. Strict mode guarantees the shape, and the docs claim nothing more. The refund tool changes state and cannot be undone, so it needs the value check most. The schema was never the safety check.

**Symptom 6.** The model sent two `tool_use` blocks. The first failed, the code appended its error result and left the loop with `break`, so `toolu_2` got no result. The assistant message still holds both blocks, so the next request is rejected. This is the same family as Part 1 symptom 1.

### D.3 Fixed code

Only three places change.

```python
# Fault 4: put the flag inside tool_choice
extra = {"tool_choice": {"type": "auto", "disable_parallel_tool_use": True}} if one_at_a_time else {}
```

```python
# Fault 5: in run_tool, after the order is found and before the refund is made
        amount = tool_input["amount"]
        if not 0 < amount <= order["total"]:
            raise ValueError(
                f"amount must be more than 0 and at most the order total "
                f"({order['total']:.2f}), got {amount}. Call again with a valid amount, "
                "or tell the user the amount is too high."
            )
```

```python
# Fault 6: in run_agent, replace the whole inner loop with a version that answers every block
        tool_results = []
        failed = False
        for block in response.content:
            if block.type != "tool_use":
                continue
            if failed:
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": "Not executed: a preceding call failed.",
                                     "is_error": True})
                continue
            try:
                result = run_tool(block.name, block.input)
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": json.dumps(result)})
            except Exception as exc:
                failed = True
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": str(exc), "is_error": True})
```

### D.4 Reasoning for each fix

**Fix 4.** Move the setting inside `tool_choice`. Use `auto`, so the model can still answer without a tool. Do not use `any` or `tool` to get one call: forced use returns a 400 on Sonnet 5.5.

**Fix 5.** Add a value check in the tool, where the action happens, and say what to do next in the message. Where to put it: before `order["refunded"] = True`, so a rejected call changes nothing. In this file the already-refunded check comes first, so put the amount check right after it. A tempting wrong fix is to add `"maximum"` to the schema. That value is per order, not fixed, so the schema cannot know it.

**Fix 6.** Either skip with a `Not executed` result, as shown, or simply run the later calls. Both give every id a result. Dropping the `break` and removing the `failed` flag is also valid if the calls are independent. Skipping suits side-effect tools. What is not valid is leaving any id unanswered.

**What was not a fault.** `strict: true` and `additionalProperties: False` are correct. The turn cap is there. Error messages are instructive. The `**extra` idea is fine once the content is right.

### D.4b Expected output after the fixes

```text
$ python repro_batch.py 4
ok
top-level arguments: ['max_tokens', 'messages', 'model', 'tool_choice', 'tools']
tool_choice: {'type': 'auto', 'disable_parallel_tool_use': True}

$ python repro_batch.py 5
rejected: amount must be more than 0 and at most the order total (40.00), got 500.0. Call again with a valid amount, or tell the user the amount is too high.
order total is 40.00

$ python repro_batch.py 6
A999 does not exist. A300 was not processed.
requests made: 2
```

---

## Part E (added 2026-11, deepening) — Exercise Part C: truncation, schema guard, turn log, scorer

Learning prototype, not production. Not run by the content team.

### E.1 Changes to `triage_agent.py`

Everything from `exercise.md` Parts A and B stays (the reference for Part B is section C of this file). Add these module-level names above `run_agent`.

```python
START_MAX_TOKENS = 1024
MAX_TOKEN_CEILING = 8192
MAX_TRUNCATION_RETRIES = 2
TURN_LOG = []

_PY_TYPES = {"string": str, "integer": int, "number": (int, float), "boolean": bool}


def schema_check(tool_input, schema):
    """Return a list of problems. An empty list means the input fits the schema."""
    if not isinstance(tool_input, dict):
        return [f"input must be an object, got {type(tool_input).__name__}."]
    problems = []
    properties = schema.get("properties", {})
    for key in schema.get("required", []):
        if key not in tool_input:
            problems.append(f"missing required input '{key}'.")
    if schema.get("additionalProperties") is False:
        for key in tool_input:
            if key not in properties:
                problems.append(f"unexpected input '{key}'.")
    for key, spec in properties.items():
        if key not in tool_input:
            continue
        wanted = spec.get("type")
        expected = _PY_TYPES.get(wanted)
        if expected is None:  # a type we do not support: skip it
            continue
        value = tool_input[key]
        fits = isinstance(value, expected) and (wanted == "boolean" or not isinstance(value, bool))
        if not fits:
            problems.append(f"'{key}' must be of type {wanted}, got {value!r}.")
    return problems
```

Put this at the top of `run_tool`, before the existing branches. The old final `raise ValueError("Unknown tool ...")` can stay. It is now unreachable.

```python
def run_tool(name, tool_input):
    tool = next((t for t in TOOLS if t["name"] == name), None)
    if tool is None:
        valid = ", ".join(sorted(t["name"] for t in TOOLS))
        raise ValueError(f"Unknown tool '{name}'. Valid tools: {valid}.")
    problems = schema_check(tool_input, tool["input_schema"])
    if problems:
        raise ValueError(" ".join(problems) + " Call the tool again with valid inputs.")
    # ... the Part A value checks and branches follow unchanged
```

The two scorer functions:

```python
def score_selection(cases, first_tool, repeats=3, min_rate=1.0):
    hits, total, wrong = 0, 0, []
    rates, confusion, below = {}, {}, []
    for prompt, acceptable in cases:
        case_hits = 0
        expected = tuple(sorted(acceptable, key=str))
        for run in range(1, repeats + 1):
            got = first_tool(prompt)
            total += 1
            if got in acceptable:
                hits += 1
                case_hits += 1
            else:
                wrong.append((prompt, run, got))
                confusion[(expected, got)] = confusion.get((expected, got), 0) + 1
        rates[prompt] = case_hits / repeats
        if rates[prompt] < min_rate:
            below.append(prompt)
    return {"hits": hits, "total": total, "wrong": wrong,
            "rates": rates, "confusion": confusion, "below": below}


def avg_tools_per_message(responses):
    counts = [sum(1 for b in r.content if b.type == "tool_use") for r in responses]
    counts = [c for c in counts if c > 0]
    return sum(counts) / len(counts) if counts else 0.0
```

And `run_agent` becomes (this replaces the Part C version, keeping `run_batch` and `_finish` as they were):

```python
def run_agent(task, client, allow_parallel=True):
    messages = [{"role": "user", "content": task}]
    tool_errors = 0
    requests = 0
    TURN_LOG.clear()  # in place, never reassigned
    extra = {} if allow_parallel else {
        "tool_choice": {"type": "auto", "disable_parallel_tool_use": True}
    }

    while requests < MAX_TURNS:
        max_tokens = START_MAX_TOKENS
        retries = 0
        while True:
            response = client.messages.create(
                model=MODEL, max_tokens=max_tokens, tools=TOOLS, messages=messages, **extra
            )
            requests += 1
            blocks = [b for b in response.content if b.type == "tool_use"]
            entry = {
                "turn": requests,
                "stop_reason": response.stop_reason,
                "tools": [b.name for b in blocks],
                "errors": 0,
                "thinking_blocks": sum(
                    1 for b in response.content if b.type in ("thinking", "redacted_thinking")
                ),
            }
            TURN_LOG.append(entry)
            cut_call = (response.stop_reason == "max_tokens" and bool(response.content)
                        and response.content[-1].type == "tool_use")
            if not cut_call:
                break
            if retries >= MAX_TRUNCATION_RETRIES or requests >= MAX_TURNS:
                return "[cut off: a tool call was truncated by max_tokens and the retries ran out]"
            retries += 1
            max_tokens = min(max_tokens * 2, MAX_TOKEN_CEILING)

        if response.stop_reason != "tool_use":
            return _finish(response)

        for block in blocks:
            print(f"[turn {requests}] {block.name} {json.dumps(block.input)}")
        tool_results, new_errors = run_batch(blocks)
        entry["errors"] = new_errors
        tool_errors += new_errors

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

        if tool_errors > MAX_TOOL_ERRORS:
            return f"[stopped: {tool_errors} tool errors, the limit is {MAX_TOOL_ERRORS}]"

    return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"
```

Expected: `check_offline_c.py` prints 24 `PASS` lines, and `check_offline_b.py` (13 lines) and `check_offline.py` (25 lines) still print all `PASS`.

### E.2 The reasoning

**The truncated call is never run and never appended.** A `max_tokens` stop with a `tool_use` as the last block may hold a half-written input. Running it would act on a guess, and appending it would put a broken turn into the history that is resent on every later request. The stop-reasons page says to retry with a higher `max_tokens`. So the loop sends the same `messages` again. Check C1a proves it: the third request holds 3 messages, and the assistant message in it is the complete reply, not the cut-off one.

**Why a ceiling and a retry cap.** Doubling forever would turn one runaway reply into a large bill. The runner page's TypeScript example uses a ceiling of 8192 for the same reason. After `MAX_TRUNCATION_RETRIES` the run ends with a marked string, so a caller never mistakes it for an answer. With thinking on, thinking tokens share `max_tokens`, so long thinking can cause the same stop, and the same retry helps.

**Every request counts toward `MAX_TURNS`.** The cap is on cost, and a retry costs a request. The loop moved from `for turn in range(...)` to `while requests < MAX_TURNS` so that retries and turns share one counter. `requests >= MAX_TURNS` inside the retry stops it from making one request too many.

**The doubled value is local to one turn.** `max_tokens` is reset at the top of the outer loop. One long call should not make every later request expensive. This is a design choice. The exercise states it so that the checks are exact.

**A truncated text answer is not retried.** Only a cut-off `tool_use` is dangerous to run. A cut-off text answer is reported as `[cut off`, by the Part A code. Retrying it would be a different feature.

**`schema_check` mirrors the schema you wrote.** The model's input is not validated at runtime for you, and strict mode, if it is on, guarantees shape only. Here the check is a second line of defence that costs nothing, and it gives each problem its own sentence, so the model can fix all of them in one retry. It returns a list and never raises, so it is easy to test alone (checks C2a to C2d). `True` is an instance of `int` in Python, so the check refuses a `bool` for `integer` and `number` explicitly. `5.0` is a float, not an integer, so it fails too. A type it does not know is skipped, because a wrong "invalid" is worse than no check here. The range of `limit` is still in the Part A code, because a schema type cannot say "1 to 8" in the subset this exercise relies on.

**The unknown-name message is built from `TOOLS`.** Typing the names by hand goes stale the day someone adds a tool. The message lists the valid names, so the model can recover, as in lab step 22. The docs describe no guaranteed behaviour for an unknown name with strict off, so the guard is ours.

**The log shape is fixed so that it can be tested.** `TURN_LOG` is the minimum a hand-written loop should record: which stop reason ended each request, which tools were asked for, how many failed, and how many thinking blocks came back. The runner would hide these. `errors` is set after the batch runs, which is why the entry dictionary is kept in a variable. `TURN_LOG.clear()` is in place, because other code may hold the list. The `thinking_blocks` count is a cheap way to see, while debugging, that thinking blocks are arriving and being echoed.

**Thinking blocks are safe because nothing rebuilds the message.** The assistant message is `response.content`, whole. Check C3b would fail with the simulated 400 if you had filtered it. The check passes with no extra code, and that is the point: the safest handling is not to touch it.

**The scorer takes the model as a function.** `first_tool` is passed in, so the same code scores the scripted answers offline and a real model later. `acceptable` is a set so that "no tool" (`None`) and "list first" can both be right for a prompt like "delete my meeting". The order of the calls (all repeats of one case, then the next) is fixed so that the test can use a plain iterator. `avg_tools_per_message` skips messages with no tool call, as the docs' snippet does, because a final text answer would otherwise drag the average below 1.0 and hide parallel calls.

### E.3 Known limits

- `schema_check` supports four types and ignores `enum`, `minimum`, `maxLength` and nesting. A real validator (topic 1.3) covers more.
- The log lives in memory and holds no token counts. Real responses have usage numbers you could add. The fake responses do not.
- The truncation retry does not look at thinking. If long thinking caused the stop, raising `max_tokens` helps, but lowering the effort may be better. That is a model-settings decision outside this exercise.

---

## Part F (added 2026-11, deepening) — Debug task Part 3: the weather agent with thinking

### F.1 The three faults

| # | Symptom | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|---|
| 7 | A 400 about thinking blocks being modified | The stored assistant turn is rebuilt from `text` and `tool_use` blocks only, so the thinking block is dropped | `rebuild(response.content)` in the first `messages.append` | 19 |
| 8 | A traceback for Oslo, and the Paris result is lost | A tool exception escapes `asyncio.gather`, so no `tool_result` is built for any call | `call_one` has no `try` / `except` | 23 (and 1) |
| 9 | `KeyError: 'city'` after a `max_tokens` stop | The loop decides from the presence of `tool_use` blocks, so it runs a call that `max_tokens` cut off | `if not blocks: break`, with no check of `stop_reason` | 21 |

### F.2 Why each symptom appears

**Symptom 7.** `rebuild` keeps `text` and `tool_use` and drops everything else. The thinking block has a `signature`, and within a tool-use turn it must go back complete and unmodified, next to the `tool_use` block it came with. The first request works because there is no earlier assistant turn. The second request carries the rebuilt turn, and the API rejects it. Questions that need no tool work, because there is no second request. The comment on `rebuild` ("keep it small") is the trap: it sounds like good cost advice, and it is the mistake. Dropping a block because its text is empty is the same mistake: an empty `thinking` with a `signature` is a complete block.

**Symptom 8.** `call_one` raises for Oslo. With the default `gather`, the first exception goes to the awaiting code and the other tasks are not cancelled: the Paris lookup ran to the end, as the log shows, but its result was thrown away together with the exception. The exception then travels out through `asyncio.run` and ends the script. The tool and its message are fine. The model never receives either result.

**Symptom 9.** With thinking on, long reasoning shares `max_tokens` with the reply, so a call can be cut off. The response then has `stop_reason` of `max_tokens` and a `tool_use` block with an incomplete input, here with no `city`. The loop asks only "are there `tool_use` blocks?". It runs the call and `tool_input["city"]` raises `KeyError`. Because of fault 8, the error also escapes the loop. After you fix fault 8 alone, this symptom changes: the `KeyError` becomes an error result, the truncated turn is appended, and the run limps on. The `tool calls run` line then shows `{}` as a call that ran, and `max_tokens sent` stays `[1024, 1024, 1024]`. Both are signs that the truncated call was treated as real.

### F.3 Fixed code

Three places change. Delete `rebuild`; nothing else uses it.

```python
# Fault 8: every call returns a result, and no exception can leave call_one
def call_one(block):
    try:
        result = run_tool(block.name, block.input)
        return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(result)}
    except Exception as exc:
        return {"type": "tool_result", "tool_use_id": block.id,
                "content": f"{type(exc).__name__}: {exc}", "is_error": True}
```

```python
MAX_RETRIES = 2  # new constant, next to MAX_TURNS


# Faults 7 and 9: the fixed run_agent
def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    for turn in range(1, MAX_TURNS + 1):
        max_tokens = 1024
        for attempt in range(MAX_RETRIES + 1):
            response = client.messages.create(
                model=MODEL, max_tokens=max_tokens, thinking={"type": "adaptive"},
                tools=TOOLS, messages=messages,
            )
            cut_call = (response.stop_reason == "max_tokens" and response.content
                        and response.content[-1].type == "tool_use")
            if not cut_call:
                break
            max_tokens = min(max_tokens * 2, 8192)  # retry the same messages, bigger limit
        else:
            return "[cut off: a tool call was truncated by max_tokens and the retries ran out]"
        if response.stop_reason != "tool_use":
            break
        blocks = [b for b in response.content if b.type == "tool_use"]
        results = asyncio.run(run_all(blocks))
        messages.append({"role": "assistant", "content": response.content})  # fault 7: unchanged
        messages.append({"role": "user", "content": results})

    if response.stop_reason == "tool_use":
        return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"
    if response.stop_reason != "end_turn":
        return f"[no final answer: stop_reason={response.stop_reason}]"
    return next((b.text for b in response.content if b.type == "text"), "")
```

### F.4 Reasoning for each fix

**Fix 7: append `response.content`.** The whole list, as received. If you want to keep stored messages as plain dicts, store the SDK blocks, or `block.to_dict()` / `model_dump(exclude_none=True)`, never a plain `model_dump()` and never a filtered copy. A plain `model_dump()` adds null fields such as `citations: null` and `text: null`, and the API rejects them with a 400 (compaction-on-demand page: https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand). A tempting wrong fix is to keep thinking blocks only when their text is not empty. The text is empty by default on Claude 5 models (`display` is `"omitted"`), so that would drop every block. Another is to turn thinking off when a tool is called. Toggling thinking inside a tool loop does not error, but the API silently disables it for that request and may strip blocks, so toggle between turns, not within them.

**Fix 8: catch inside each task.** The `try` / `except` goes in `call_one`, around one tool call, so each task returns a result and the default `gather` never sees an exception. Results come back in the order of the blocks, so each lines up with its `tool_use` id. Two tempting wrong fixes: wrapping `asyncio.run(...)` in a `try` loses the Paris result and leaves both ids unanswered, which brings back the 400 from Part 1. Switching to `asyncio.TaskGroup` cancels the other lookups when one fails, which also leaves ids without results. `return_exceptions=True` is a valid alternative if you convert each exception into an `is_error` result afterwards. This tool is read-only, so running the calls together is fine. Writes should run one at a time.

**Fix 9: check `stop_reason` before running anything, and retry.** A `max_tokens` stop whose last block is a `tool_use` may be incomplete. The loop does not run it and does not append it. It sends the same `messages` with a larger `max_tokens`, up to a ceiling and a retry cap, as in exercise Part C. The `for ... else` runs the `else` only when every attempt was cut off. After a successful retry, the next turn starts again at 1024, so the scenario 9 values are `[1024, 2048, 1024]`. The old `if not blocks: break` is replaced by the stop-reason check, which is what the lesson says to branch on.

**What was not a fault.** The tool validates its input and writes instructive errors. The description is detailed. `thinking={"type": "adaptive"}` is a valid setting for Sonnet 5.5, and `max_tokens=1024` is only a starting value. The turn cap is there. `asyncio.to_thread` is the right way to run a plain function without blocking. The retry cap in the fix does not count against `MAX_TURNS`, which is fine for this small task. The exercise counts both together.

### F.5 Expected output after all three fixes

```text
$ python repro_thinking.py 7
Paris is 18C, clear.
requests made: 2
max_tokens sent: [1024, 1024]
tool calls run: [{'city': 'Paris'}]

$ python repro_thinking.py 8
Paris is 18C, clear. I have no data for Oslo.
requests made: 2
max_tokens sent: [1024, 1024]
tool calls run: [{'city': 'Oslo'}, {'city': 'Paris'}]

$ python repro_thinking.py 9
Paris is 18C, clear.
requests made: 3
max_tokens sent: [1024, 2048, 1024]
tool calls run: [{'city': 'Paris'}]
```
