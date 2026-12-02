Try the exercise and debug task before reading this.
Run status — if a step fails, check the current official docs listed in resources.md. Run offline on 2026-11-27 (Python 3.12.13, anthropic 2.14.0): the C.1 reference `relay.py` (against `check_relay.py`) and the D.3 fixes applied to a copy of the buggy relay; see `code-check.md`. Not run: Parts A and B, and the `recovery_action` function in C.3 unless `code-check.md` says otherwise.

# 2.5 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the release-readiness assistant

### A.1 Reference `release_check.py`

```python
"""Release-readiness assistant with streamed progress. Learning prototype, not production."""
import json
import sys

import anthropic

MODEL = "claude-sonnet-5-5"
MAX_TURNS = 6  # hard stop: most requests to the model in one run

SERVICES = {  # synthetic data
    "checkout": {"build": "passed", "failed_tests": 0, "open_incidents": 0},
    "search": {"build": "failed", "failed_tests": 4, "open_incidents": 1},
    "profile": {"build": "passed", "failed_tests": 0, "open_incidents": 2},
}

TOOLS = [
    {
        "name": "relcheck_get_build",
        "description": (
            "Return the result of the latest build of one service: passed or failed, "
            "and how many tests failed. Use this before you say whether a service can "
            "be released. Do not use it to list which services exist. It needs an exact "
            "service name. service is the exact name of the service, such as checkout. "
            "It reports only the latest build, not earlier ones."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"service": {"type": "string"}},
            "required": ["service"],
        },
    },
    {
        "name": "relcheck_get_incidents",
        "description": (
            "Return how many incidents are open right now for one service. Use this "
            "before you say whether a service can be released. Do not use it to learn "
            "about the build. Use relcheck_get_build for that. service is the exact name "
            "of the service, such as checkout. It gives a count only, with no details "
            "of each incident."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"service": {"type": "string"}},
            "required": ["service"],
        },
    },
]


def _known_service(tool_input):
    service = tool_input.get("service")
    if not isinstance(service, str) or service not in SERVICES:
        raise ValueError(
            f"No service named {service!r}. Known services: {', '.join(sorted(SERVICES))}. "
            "Use one of these exact names, or tell the user the service does not exist."
        )
    return service


def run_tool(name, tool_input):
    if name == "relcheck_get_build":
        service = _known_service(tool_input)
        record = SERVICES[service]
        return {"service": service, "build": record["build"],
                "failed_tests": record["failed_tests"]}
    if name == "relcheck_get_incidents":
        service = _known_service(tool_input)
        return {"service": service, "open_incidents": SERVICES[service]["open_incidents"]}
    raise ValueError(
        f"Unknown tool: {name}. Available tools: relcheck_get_build, relcheck_get_incidents."
    )


def _print_now(piece):
    print(piece, end="", flush=True)


def _result(outcome, pieces, requests):
    return {"outcome": outcome, "answer": "".join(pieces), "requests": requests}


def _finish(response, pieces, requests, out):
    """Report a turn that did not ask for tools, and build the returned dictionary."""
    reason = response.stop_reason
    if reason == "end_turn":
        return _result("done", pieces, requests)
    if reason == "max_tokens":
        out("\n[cut off: max_tokens reached, this is not a finished answer]\n")
        return _result("cut_off", pieces, requests)
    if reason == "refusal":
        out("\n[refused: the model declined this request]\n")
        return _result("refused", pieces, requests)
    out(f"\n[stopped: stop_reason={reason}]\n")
    return _result("stopped", pieces, requests)


def run_agent(task, client, out=_print_now):
    messages = [{"role": "user", "content": task}]
    pieces = []

    for turn in range(1, MAX_TURNS + 1):
        pieces = []  # the text of this turn, kept in case the stream fails
        try:
            with client.messages.stream(
                model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages
            ) as stream:
                for event in stream:
                    if event.type == "text":
                        pieces.append(event.text)
                        out(event.text)
                    elif (event.type == "content_block_start"
                          and event.content_block.type == "tool_use"):
                        out(f"\n[calling {event.content_block.name}...]\n")
                response = stream.get_final_message()
        except anthropic.APIStatusError as exc:
            if exc.type != "overloaded_error":
                raise
            out(f"\n[stream interrupted: {exc.api_message}]\n")
            return _result("interrupted", pieces, turn)

        if response.stop_reason != "tool_use":
            return _finish(response, pieces, turn, out)

        tool_results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                result = run_tool(block.name, block.input)
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": json.dumps(result)})
                out(f"[{block.name} done]\n")
            except Exception as exc:
                tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                     "content": str(exc), "is_error": True})
                out(f"[{block.name} failed]\n")

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

    out(f"\n[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]\n")
    return _result("stopped", pieces, MAX_TURNS)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit('Usage: python release_check.py "your task"')
    outcome = run_agent(sys.argv[1], anthropic.Anthropic())
    print()
    print(outcome["outcome"], outcome["requests"])
```

### A.2 Expected output of `check_offline.py`

Every line starts with `PASS`. There are 32 lines: 1a to 1d (4), 1e four times, then 2a ten times, 2b three times, 2c three times, 2d three times, 2e four times and 2f once. Nothing else is printed, because the agent writes only through `out` and the check script captures that.

### A.3 The reasoning for each decision

**`out` is a parameter, and nothing calls `print` directly.** Progress is the thing this exercise is about, so it must be testable. With `out` passed in, the check script can record every piece and the moment it was written. The same design lets a later interface replace the terminal without touching the loop.

**The default `out` uses `end=""` and `flush=True`.** Without `end=""` every piece sits on its own line. Without `flush=True` output can wait in a buffer and arrive in lumps (common mistake 8).

**Text comes from the helper's `text` event only.** The stream carries each piece of text twice: once as a raw `content_block_delta` with a `text_delta`, and once as the helper's `text` event. Handle one of them. If you handle both, every piece is shown twice, and check "2a each text is shown once" fails. Using the raw event alone would also be correct.

**The status line is written on `content_block_start`.** That event already carries the tool's name, and it is the earliest moment the user can be told. Its `input` is an empty placeholder, so the code reads only `name` from it (common mistake 2). Check 2a proves the line was written while the stream was still open.

**No tool input is shown.** The `input_json` events are not handled at all. Raw fragments such as `{"ser` are noise to a user (common mistake 12).

**There is no `else` branch in the event handling.** Every other event type falls through and is ignored: `ping`, `message_start`, the raw deltas, and the made-up `some_future_event` that the check kit sends. New event types may be added, so ignoring unknown ones is the required behaviour, not laziness (common mistake 6).

**`get_final_message()` is called inside the `with` block, after the `for` loop.** The stream is cancelled when the block exits. Inside the block, after the loop has read everything, the complete message is ready (common mistake 7).

**Tools are run from the final message.** Its `tool_use` blocks hold complete, parsed `input`. The code never joins fragments and never parses JSON, so mistakes 1 and 5 cannot happen here. The lesson's Part 3 shows what the helper is doing underneath.

**The assistant message is `response.content`, unchanged.** The `pieces` list holds only text. An assistant message rebuilt from it would lose the `tool_use` blocks, and the next request would be rejected (common mistake 4). `pieces` exists for one purpose: to keep the user-visible text if the stream fails.

**From `if response.stop_reason != "tool_use"` down, it is the 2.2 loop.** The API did not run the tools because the response was streamed (common mistake 3). Each `tool_use` gets one `tool_result`, a failure goes back with `is_error`, and all results go in one user message.

**The `try` wraps the whole `with` statement, not the tool calls.** A mid-stream failure is raised from the `for event in stream` line or from `get_final_message()`. Both are inside the `try`. Tool exceptions are a different matter and have their own `try` further down.

**The handler checks `exc.type`, not a status code.** After a stream starts, the API has already returned 200. An overload that would be a 529 on a non-streamed call arrives here with a status of 200 or none (common mistake 9). The check kit's simulated error has `status_code = 200` to make that point.

**Other error types are re-raised.** The code knows what to do about one kind of failure. Swallowing every `APIStatusError` would hide problems such as a bad request. Check 2f proves this.

**An interrupted run returns at once, with the partial text.** The SDK does not retry after a stream has started, and this exercise does not either: retries are topic 2.4. The partial text has already been shown to the user, and it is returned in `answer`, so nothing the user saw is thrown away.

**`pieces` is reset at the start of every turn.** `answer` is defined as the text of the last turn. Text from earlier turns, such as "Checking both services.", is commentary before a tool call and not part of the answer.

**A `for` loop over a range, and a line when the cap is hit.** Streaming does not remove the need for a hard stop (common mistake 11). The request is the first thing in the loop body, so `MAX_TURNS` counts requests exactly. A capped run writes `[stopped ...]` so that the user is not left looking at a half-finished screen.

**Every ending that is not `end_turn` writes a bracketed line.** With streaming, a cut-off answer looks on screen exactly like a finished one that happens to end mid-sentence. The line and the `outcome` value make the difference visible to the person and to the calling code.

**The tool functions validate their input and return small results.** This is unchanged from 2.2. The error message for an unknown service lists the known names, so the model can tell the user something useful.

### A.4 The optional stretch — continuing after an interruption

A sketch of the approach, not checked by the kit.

```python
def continue_after_interruption(client, partial_text, out):
    """One continuation attempt, for Claude 4.6 and later. Text only."""
    prompt = (f"Your previous response was interrupted and ended with {partial_text}. "
              "Continue from where you left off.")
    pieces = []
    with client.messages.stream(
        model=MODEL, max_tokens=1024,
        messages=[{"role": "user", "content": prompt}],
    ) as stream:
        for text in stream.text_stream:
            pieces.append(text)
            out(text)
    return "".join(pieces)
```

Reasoning:

- The prompt follows the docs sample quoted in the lesson. The partial response goes in a **user** message. That is the pattern for Claude 4.6 and later. For 4.5 and earlier, the partial response goes in an assistant message instead, so check which model you run.
- It is used only when the interrupted turn had started no tool call. Tool use blocks cannot be partially recovered. An interrupted tool call has to be requested again from scratch, which means running the turn again, and that is a retry (topic 2.4).
- It makes one attempt. If the continuation fails too, report it and stop.
- This sketch sends only the continuation prompt. In a run that already had tool rounds, the model would need the earlier `messages` as well to continue sensibly. Decide and state what you send.
- The partial text stays on screen and the new text is appended after it.

### A.5 Known limits of this answer

These are outside this topic. Do not fix them now.

- A failure before the stream starts raises the normal errors. If one of them is an `APIStatusError` with type `overloaded_error`, this code reports it as an interruption too. Topic 2.4 separates these cases and adds retries.
- A connection that drops mid-stream gives no error event, and may not be caught by this handler.
- There is no timeout around the stream. You saw the async form in lab step 11.
- `str(exc)` from a tool is sent to the model. In this file every exception text is safe.

---

## Part B — Debug task: the streamed order-support agent

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | The assistant message is rebuilt from the printed text, so its `tool_use` blocks are lost | `messages.append({"role": "assistant", "content": text})` | 4 |
| 2 | One accumulator string for all tool calls in a turn | `input_json = ""` set once per turn, then `input_json += ...` for every block | 5 |
| 3 | Any event type that is not listed is treated as a `content_block_delta` | the final `else:` branch in `stream_turn`, which reads `event.delta` | 6 |

### B.2 Why each symptom appears

**Symptom 1 — the 400 on every lookup.** `stream_turn` returns the text it printed. `run_agent` appends that string as the assistant message. The `tool_use` block that the model produced is not in it. The next message holds a `tool_result` whose `tool_use_id` points at a tool call that, as far as the API can see, never happened. The request is rejected. "Hello" works because a turn with no tool call never reaches those two `append` lines. The status lines appear first because the tool really did run. The failure is in what was sent back afterwards.

**Symptom 2 — `failed` for an order that exists.** `input_json` is set to an empty string once, at the top of `stream_turn`. The fragments of the first call are added to it and parsed correctly. The fragments of the second call are then added to the same string. At the second `content_block_stop` the string is `{"order_id": "A100"}{"order_id": "A200"}`: two inputs glued together. That is not valid JSON, the guarded parse sets `input` to `None`, and the loop sends the `INVALID_JSON` error to the model. A question about one order never shows it, because there is only one block to accumulate. The parse guard and the `INVALID_JSON` reply are correct code doing their job. They turned a crash into a visible symptom.

**Symptom 3 — the `AttributeError` on some runs.** The event handling names five event types and then assumes that "everything else is a `content_block_delta`". A `ping` event can appear at any time and has no `delta`. So can any event type added in future. When one arrives, `event.delta` raises `AttributeError`. It is intermittent because `ping` events are not sent on every response.

### B.3 Fixed `stream_turn` and the changed lines of `run_agent`

```python
def stream_turn(client, messages):
    """Stream one model turn. Returns (content, tool_calls, stop_reason)."""
    tool_calls = []
    open_calls = {}   # block index -> the call being built
    tool_inputs = {}  # block index -> accumulated JSON string       (fix 2)
    stop_reason = None

    with client.messages.stream(
        model=MODEL, max_tokens=1024, tools=TOOLS, messages=messages
    ) as stream:
        for event in stream:
            if event.type == "content_block_start":
                if event.content_block.type == "tool_use":
                    open_calls[event.index] = {"id": event.content_block.id,
                                               "name": event.content_block.name}
                    tool_inputs[event.index] = ""
                    print(f"\n[calling {event.content_block.name}...]", flush=True)
            elif event.type == "content_block_delta":               # fix 3: name the type
                if event.delta.type == "text_delta":
                    print(event.delta.text, end="", flush=True)
                elif event.delta.type == "input_json_delta":
                    tool_inputs[event.index] += event.delta.partial_json
            elif event.type == "content_block_stop":
                if event.index in open_calls:
                    tool_call = open_calls.pop(event.index)
                    raw = tool_inputs[event.index]
                    try:
                        tool_call["input"] = json.loads(raw)
                    except json.JSONDecodeError:
                        tool_call["input"] = None
                    tool_call["raw"] = raw
                    tool_calls.append(tool_call)
            elif event.type == "message_delta":
                stop_reason = event.delta.stop_reason
            # every other event type is ignored                      (fix 3)
        content = stream.get_final_message().content                 # fix 1

    return content, tool_calls, stop_reason
```

In `run_agent`, two lines change:

```python
        content, tool_calls, stop_reason = stream_turn(client, messages)
```

```python
        messages.append({"role": "assistant", "content": content})  # fix 1
```

### B.4 Expected output after the fix

Blank lines may differ slightly. The lines themselves should not.

```text
$ python repro.py 1
Let me look that up.
[calling shop_get_order...]
[shop_get_order done]
Order A100 is delivered.
[done]
requests made: 2
tool_result sent: ok {"order_id": "A100", "status": "delivered", "total": 40.0, "refunded": false}

$ python repro.py 2
I'll look up both orders.
[calling shop_get_order...]

[calling shop_get_order...]
[shop_get_order done]
[shop_get_order done]
A100 is delivered. A200 is in transit.
[done]
requests made: 2
tool_result sent: ok {"order_id": "A100", "status": "delivered", "total": 40.0, "refunded": false}
tool_result sent: ok {"order_id": "A200", "status": "in_transit", "total": 15.5, "refunded": false}

$ python repro.py 3
Hello! How can I help with your order?
[done]
requests made: 1
```

### B.5 The reasoning for each fix

**Fix 1: append the final message's content, unchanged.** `stream.get_final_message()` is called inside the `with` block, after the loop has read the whole stream, and its `content` is returned in place of the joined text. That content holds the `text` block and every `tool_use` block, so each `tool_result` has a tool call to match. A tempting wrong fix is to build the assistant content by hand from `text` and `tool_calls`. It can be made to pass, but it is the same mistake in a more careful form: you would be reconstructing something the SDK already gives you whole, and any block type you did not think of would be lost. The task said to keep collecting tool calls from the events, and the fix does. It only stops using collected text as history. `text_parts` is no longer needed.

**Fix 2: key the accumulated strings by `event.index`.** Each content block has its own index, and every delta carries the index of the block it belongs to. A dictionary from index to string gives each tool call its own accumulator. This is the form in the lesson's Part 3 and in the docs. A smaller change also passes the scenarios: set `input_json = ""` again inside the `tool_use` branch of `content_block_start`. That works as long as one block's fragments are never mixed with another's. The index is the stated way to know which block a fragment belongs to, so the dictionary does not depend on that assumption. Accept your fix if you used the reset and can explain this trade-off.

**Fix 3: handle `content_block_delta` by name and ignore everything else.** The `else:` became `elif event.type == "content_block_delta":`. The `elif` that listed `message_start`, `message_stop`, `text` and `input_json` is gone, because there is nothing left for it to do: a type that is not handled is skipped. A tempting wrong fix is to add `"ping"` to that list. It makes scenario 3 pass until the fake sends `some_future_event` a moment later, and the real API can add new event types too. Listing the types you ignore is the wrong way round. List the types you handle.

**What was not a fault.** The guarded parse and the `INVALID_JSON` tool result follow the lesson. So do the turn cap and its message, the `try` / `except` around each tool call, the `flush=True` on every print, reading the tool name (and not the input) from `content_block_start`, taking `stop_reason` from `message_delta`, and resending `TOOLS`. The code does not handle an error in the middle of a stream. That is a limit of the prototype, not one of the three planted faults. If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all three scenarios give the outputs in the table in `debug.md`, the tool functions are unchanged, and you can name the lesson mistake behind each fault. A larger fix is also valid engineering: delete the hand-written collection and run the tools from `get_final_message().content`, as the exercise does. It removes faults 1 and 2 together. It was ruled out here only so that you would practise the accumulation contract.

---

## Part C — Exercise Part B: the relay, the clock and the recovery rules (added 2026-11, deepening)

The reference `relay.py` below was run offline against `check_relay.py` on 2026-11-27 (32 PASS lines; see `code-check.md`). That verifies the checker, not your answer. Reference answers, not the only correct ones.

### C.1 Reference `relay.py`

```python
"""Relay, timing and recovery helpers for the 2.5 exercise Part B. Learning prototype."""
import asyncio
import json
import statistics

import anthropic

READ_ONLY_TOOLS = {"relcheck_get_build", "relcheck_get_incidents"}


def sse(event=None, data=None, comment=None):
    """One SSE message as a string."""
    if comment is not None:
        return f": {comment}\n\n"
    lines = []
    if event is not None:
        lines.append(f"event: {event}")
    lines.append("data: " + json.dumps(data))   # json.dumps keeps the data on one line
    return "\n".join(lines) + "\n\n"


async def relay(stream, log):
    stop_reason = None
    try:
        async with stream as s:
            async for event in s:
                if event.type == "text":
                    yield sse("text", {"t": event.text})
                elif (event.type == "content_block_start"
                      and event.content_block.type == "tool_use"):
                    yield sse("tool_start", {"name": event.content_block.name})
                elif event.type == "message_delta":
                    stop_reason = event.delta.stop_reason
        if stop_reason == "refusal":
            yield sse("error", {"type": "refusal"})
        else:
            yield sse("done", {"stop_reason": stop_reason})
    except anthropic.APIStatusError as exc:
        if exc.type != "overloaded_error":
            raise
        yield sse("error", {"type": exc.type})
    except asyncio.CancelledError:
        log.append("cancelled")
        raise
    finally:
        log.append("closed")


def measure_turn(events, clock, output_tokens):
    t0 = clock()
    first_block = ttft = None
    for event in events:
        now = clock() - t0
        if first_block is None and event.type == "content_block_start":
            first_block = now
        if ttft is None and event.type == "text":
            ttft = now
    total = clock() - t0
    rate = None
    if ttft is not None and total > ttft:
        rate = output_tokens / (total - ttft)
    return {"first_block": first_block, "ttft": ttft, "total": total,
            "tokens_per_s": rate}


def summarize(values):
    if not values:
        raise ValueError("summarize needs at least one value")
    ordered = sorted(values)
    rank = -(-95 * len(ordered) // 100)          # ceil(95 * n / 100), integer maths
    return {"median": statistics.median(ordered), "p95": ordered[rank - 1]}


def can_start_early(name, raw_input):
    if name not in READ_ONLY_TOOLS:
        return False
    try:
        parsed = json.loads(raw_input)
    except json.JSONDecodeError:
        return False
    return isinstance(parsed, dict)


def recovery_action(last_open_block, partial_text, refused):
    if refused:
        return "none"
    if last_open_block == "text" and partial_text:
        return "continue"
    return "retry_turn"


def coalesce(chunks, window):
    groups, start = [], None
    for t, piece in chunks:
        if start is not None and t - start < window:
            groups[-1] += piece
        else:
            groups.append(piece)
            start = t
    return groups
```

### C.2 Expected output of `check_relay.py`

All 32 lines start with `PASS` and nothing else is printed. In order: 4a to 4c, 5a to 5k, 6a to 6c, 7a to 7c, the four lines of check 8, the five lines of check 9, then 10a to 10c. Check 5i to 5k use timers (a piece every 0.1 s, a cancel at 0.35 s), so on a heavily loaded machine a run could in principle be late. The checks only need "some, but not all" pieces, so they stay robust.

### C.3 The reasoning for each decision

**`sse()` uses `json.dumps` for the data.** The wire format ends a message with a blank line and treats several `data:` lines as one value joined by newlines. `json.dumps` escapes a newline inside the text, so one `data:` line always carries one value (check 4c). Building the string by hand invites a broken message the first time the model writes a paragraph break.

**`relay` depends only on "an async context manager that yields events".** Nothing in it builds a request or reads a key. That is why the checks need no API key, and why the same function accepts a real `client.messages.stream(...)` from `AsyncAnthropic`. Whether the real object matches this shape in every detail is for you to confirm in lab step 20.

**The tool name goes to the browser, the input never does.** The `content_block_start` event has the name early, and its `input` is only a placeholder. The `input_json` fragments are not handled at all, so they cannot leak (check 5b). The browser is outside your trust boundary and model-written tool input can carry data it should not see.

**Unknown events fall through.** There is no `else`, so `ping`, `message_start` and the made-up `some_future_event` are ignored, as the lesson requires (mistake 6).

**One terminal event.** The stop reason is remembered from `message_delta` and decided once after the loop: `done` for everything except a refusal, an `error` of type `refusal` for a refusal. A refusal is an HTTP 200, so the relay is the only place that can tell the browser it was not a normal end (mistake 19). No recovery is attempted. The browser needs a clear end signal because `EventSource` reconnects when a connection closes (mistake 17). `error` and `done` are both ends, so the page closes on either.

**The overload branch yields `error` and stops.** After a stream has started the status is already 200, so the code reads `exc.type`, not a status code (mistake 9). Other types are re-raised, since this code knows what to do about one kind of failure only (check 5h). A retry belongs to the caller, with a limit, because the SDK does not retry after a stream has started.

**The cancel branch logs and re-raises. `finally` always records `"closed"`.** Leaving the `async with` is what closes the upstream stream, which is the documented behaviour of the helper. `CancelledError` must be re-raised, or the caller is told the task finished normally (mistake 15, and debug Part 2). `finally` runs for a normal end, an error and a cancel, so the log shows `["closed"]`, `["closed"]` and `["cancelled", "closed"]`. The order in the last case is the order in which the clauses run.

**`measure_turn` reads the clock once per event, in a loop that does nothing else.** Taking `now` for every event keeps the code simple, and the fake clock in the check makes the arithmetic exact. `first_block` and `ttft` are separate because with thinking on the first text comes after the thinking. The rate divides by the time after the first text. The `total > ttft` guard avoids dividing by zero when the last text and the end are the same instant. The docs give no formula for tokens per second, so this is a method, not a fact. In real code, `output_tokens` would come from `get_final_message().usage.output_tokens`, which includes thinking tokens.

**`summarize` uses integer maths for the rank.** `-(-95 * n // 100)` is `ceil(95 * n / 100)` without floats. For 20 values the rank is 19, so p95 is the 19th smallest. With five values the rank is 5, the largest, which is why five runs say nothing about the tail. An empty list raises, because a median of nothing is a bug upstream.

**`can_start_early` has two gates: the tool is read-only, and the input is a parsed object.** An early start is the content team's reading of the event model, with its own rules (lesson 3.11). A write tool or an unknown name never starts early. Input that does not parse is never run, because with fine-grained streaming it can be partial or invalid (and the right reply is the `INVALID_JSON` tool result). A JSON list is rejected because tool input is always an object. The function is only half of the rules. The other half is outside it: still wait for `message_delta` before the next request, and cancel any task that turns out unneeded.

**`recovery_action` is a pure function so the rule can be tested.** A refusal gets no recovery. Only a text block with some shown text can be continued. An open `tool_use` or `thinking` block cannot be partially recovered, so the whole turn is retried, and so is a turn with nothing shown. Lesson Part 6 has a two-argument `recovery_action` with no refusal input, and it uses the same continue rule. R12 adds the refusal gate as a third argument.

**`coalesce` compares with `<` so a window of 0 joins nothing.** Each group starts at its first piece, so a long run of fast pieces cannot stretch a group forever: it ends as soon as a piece is a full window after the start.

### C.4 Answers to the "what to write down" questions

1. The name tells the user which lookup is running. The input is model-written, may be half-finished while it streams, and may contain data the person at the browser should not see.
2. `EventSource` reconnects by default when the connection closes, which would run the request again and spend the money twice. The page closes it, by calling `.close()` in its `done` and `error` handlers. The server's job is to send a clear last event so the page knows when to do that.
3. Wait for `message_delta` before sending the next request: collect all results and check `stop_reason == "tool_use"`. (Also: cancel unused tasks.)
4. The docs pages the lesson read do not state what you are billed for a stream you cancel or drop. The safe reading is that you may be billed for work done before the cancel. Before agreeing, measure: cancel a long answer, then compare the Console usage page. Promise no saving until then.

### C.5 Known limits of this answer

- The relay yields strings. A real FastAPI endpoint wants `ServerSentEvent` objects (lesson Part 4). Wrapping them is mechanical, and the mapping logic here is the part that matters.
- There is no keep-alive in `relay`. FastAPI's `EventSourceResponse` sends one every 15 s when idle, per its page. Test it with a slow tool.
- Backpressure and a bounded queue are practised in lab step 16 but not wired into this relay.
- The recovery function decides but does not act. Acting on `"continue"` needs the message layout from lesson Part 6, which the docs do not spell out.

---

## Part D — Debug task Part 2: the relay that will not be cancelled (added 2026-11, deepening)

### D.1 The fault

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 4 | The relay catches the cancellation and returns without re-raising it | `except BaseException:` followed by `log.append(...)` and `return` | 15 |

### D.2 Why the symptom appears

`task.cancel()` throws `asyncio.CancelledError` into the `sleep` inside the stream. It travels up through `async with stream`, which closes the stream, and reaches the `except BaseException:` clause. That clause catches it (`CancelledError` subclasses `BaseException`, which is exactly why a bare `except Exception` would have let it through), logs a line and returns. A `return` in an async generator ends it quietly. So `consume`'s `async for` ends normally, the task finishes normally, and the caller sees `await task` return and `task.cancelled()` be `False`. The clean-up all happened, which is why the log and `stream closed: True` look right and the fault is easy to miss.

The harm is that the cancellation signal is lost. Whatever asked for the cancel (a timeout, a shutdown, a server noticing the client left) believes the task ended by itself. How a given web server reacts is outside this offline task. The Python docs say that a caught `CancelledError` should generally be re-raised after clean-up, and the `sse-starlette` README says the same for its disconnect case.

### D.3 The fix

Smallest change: add `raise` after the log line, and keep everything else. Each block below is the whole `buggy_relay.py` file after the fix, so it can be saved and run as it is.

```python
"""Relay a text stream as (event, data) pairs. Learning prototype."""


async def relay(stream, log):
    try:
        async with stream as s:
            async for text in s.text_stream:
                yield ("text", {"t": text})
        yield ("done", {"ok": True})
    except BaseException:
        log.append("stopped early")
        raise
    finally:
        log.append("relay finished")
```

Better: narrow the clause to what you mean.

```python
"""Relay a text stream as (event, data) pairs. Learning prototype."""
import asyncio


async def relay(stream, log):
    try:
        async with stream as s:
            async for text in s.text_stream:
                yield ("text", {"t": text})
        yield ("done", {"ok": True})
    except asyncio.CancelledError:
        log.append("cancelled")
        raise
    finally:
        log.append("relay finished")
```

The narrow version needs `import asyncio` at the top of the file, as shown. Both give `await task: raised CancelledError` and `task.cancelled(): True`. With the narrow clause the log reads `['cancelled', 'relay finished']`. With the smallest change it reads `['stopped early', 'relay finished']`. Either is accepted.

### D.4 Expected output after the fix

```text
await task: raised CancelledError
task.cancelled(): True
pieces: ['a', 'b', 'c']
log: ['stopped early', 'relay finished']
stream closed: True
```

(For the smallest change. The number of pieces can differ by one on a slow machine.)

### D.5 What was not a fault

The `finally` clause, which closes the log line on every path. The `async with stream` in the relay, which is what closes the upstream stream. The `done` event after a normal end. Leaving those alone is correct. A tempting wrong fix is to delete the `except` clause. That removes the symptom, and it also removes the "stopped early" record, which was the reason for the clause. The right fix keeps the record and passes the cancellation on.
