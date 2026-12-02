Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.1 Worked reference answers

Your code can differ and still be right. Compare the decisions, not the wording. The decisions that matter are marked **Decision**.

---

## Part 1 — Exercise: `agent.py`

```python
import asyncio
import json

MODEL = "claude-sonnet-5-5"   # the check's fake ignores it; a real client would not
RETRYABLE_CODES = {408, 409, 429}


# ---- retry wrapper -------------------------------------------------------

def is_retryable(exc):
    if isinstance(exc, TimeoutError):
        return True
    code = getattr(exc, "status_code", None)
    return code is not None and (code in RETRYABLE_CODES or code >= 500)


async def call_with_retry(call, max_attempts, base_delay, sleep):
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            if not is_retryable(exc) or attempt == max_attempts:
                raise
            await sleep(base_delay * 2 ** (attempt - 1))


# ---- tool dispatch -------------------------------------------------------

def error_result(block, text):
    return {"type": "tool_result", "tool_use_id": block.id, "content": text, "is_error": True}


async def run_one(block, tools, sem, limit):
    try:
        if block.name not in tools:
            raise ValueError(f"Unknown tool '{block.name}'. Available tools: {sorted(tools)}")
        async with sem:
            async with asyncio.timeout(limit):
                value = await tools[block.name](**block.input)
        return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(value)}
    except TimeoutError:
        return error_result(block, f"Timed out after {limit}s. Try a narrower request.")
    except Exception as exc:
        return error_result(block, f"{type(exc).__name__}: {exc}")


async def run_tools(content, tools, limit, max_parallel):
    sem = asyncio.Semaphore(max_parallel)
    calls = [b for b in content if b.type == "tool_use"]
    done = await asyncio.gather(
        *(run_one(b, tools, sem, limit) for b in calls), return_exceptions=True)
    return [r if isinstance(r, dict) else error_result(b, f"Not executed: {r!r}")
            for b, r in zip(calls, done)]


# ---- parsing -------------------------------------------------------------

def extract_json(text):
    """Return (data, None) on success or (None, error_message) on failure."""
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        return None, "No JSON object found. Reply with one JSON object and nothing else."
    try:
        return json.loads(text[start:end + 1]), None
    except json.JSONDecodeError as exc:
        return None, (f"Invalid JSON: {exc.msg} at line {exc.lineno} column {exc.colno}. "
                      "Reply with one valid JSON object and nothing else.")


# ---- the loop ------------------------------------------------------------

def outcome(status, turns, data=None, message=""):
    return {"status": status, "data": data, "message": message, "turns": turns}


def reply_text(response):
    return next((b.text for b in response.content if b.type == "text"), "")


async def run_agent(client, tool_defs, tools, task, *,
                    max_turns=5, tool_timeout=1.0, max_parallel=2,
                    max_attempts=3, sleep=asyncio.sleep):
    messages = [{"role": "user", "content": task}]
    for turn in range(1, max_turns + 1):
        response = await call_with_retry(
            lambda: client.messages.create(
                model=MODEL, max_tokens=1024, tools=tool_defs, messages=messages),
            max_attempts, 0.5, sleep)

        reason = response.stop_reason
        if reason == "end_turn":
            text = reply_text(response)
            data, err = extract_json(text)
            if err:
                return outcome("bad_json", turn, message=err)
            return outcome("ok", turn, data=data, message=text)
        if reason in ("max_tokens", "refusal"):
            return outcome(reason, turn, message=reply_text(response))
        if reason != "tool_use":
            return outcome("other", turn, message=reply_text(response))

        results = await run_tools(response.content, tools, tool_timeout, max_parallel)
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    return outcome("max_turns", max_turns)
```

### Reasoning for each decision

**Decision 1 — Restate, ask, plan (the first three minutes).** A good spoken version: "I will write an async agent loop that calls the model, runs every tool the model asks for, and returns a status dictionary. Two questions: if one tool hangs, should the others still finish and the model still get all answers? And should a bad-JSON final answer raise or be reported? I would say report it, so the caller decides. My plan costs one model call per turn, plus retries, and I cap both." (Content team advice on the routine.)

**Decision 2 — The loop is a `for` over a fixed range.** The cap is the stopping condition ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)). The run falls out of the loop only if every turn asked for tools, and then the function returns `"max_turns"`. A `while True` would have no cap. The check D1 proves exactly 2 calls for `max_turns=2`.

**Decision 3 — Only `tool_use` continues.** The three exits above it each return a distinct status. `end_turn` is the only finished answer. `max_tokens` is cut-off text, `refusal` is a decline, and anything else (for example `pause_turn`) is reported as `"other"` rather than guessed at. The stop-reasons page lists seven values ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)). The trade-off: for `max_tokens` with an incomplete `tool_use`, the docs' fix is to retry with a higher `max_tokens`. The exercise asks you only to report it. Say that in an interview as a next step.

**Decision 4 — Retry wraps only the model call, with a `lambda`.** `call_with_retry` receives a zero-argument callable, so the retry code does not need to know what it is retrying. The `lambda` reads `messages` when it runs, which is the current list. Retry never wraps the tool calls here: tool failures go back to the model as `is_error` results instead. The policy copies the SDK's documented defaults (three attempts, retryable 408, 409, 429 and 5xx, plus timeouts) ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)). `raise` with no argument keeps the original error and traceback. The `turns` count does not include retries, because the retry loop is inside `call_with_retry`.

**Decision 5 — The sleep is a parameter.** `sleep=asyncio.sleep` is the default, and the check passes a fake that records the wait. The test then runs instantly and can assert the waits (0.5 then 1.0). A hard-coded `time.sleep` would block the whole event loop and make the test slow (Brief section 7, team advice).

**Decision 6 — `run_one` returns, never raises.** Everything between "the model asked" and "the model got an answer" is here. The `try` encloses the call, and the result is built in both branches, so each block always gets one `tool_result`. The `except TimeoutError` is outside `async with asyncio.timeout(...)`, the only place it can be caught ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)). `except Exception` does not catch `CancelledError` because that subclasses `BaseException`, so a real cancellation still passes through.

**Decision 7 — Timeout inside the semaphore.** Time spent waiting for a free slot does not count against a tool's limit. This is a design choice. The alternative (timeout outside) measures total wait. Whichever you pick, say it out loud. The check passes either way.

**Decision 8 — `gather(..., return_exceptions=True)` plus the `zip` fallback.** With the default, the first exception would reach the caller while the other calls kept running, so you could not tell which call failed. With `return_exceptions=True` every call yields an item. `run_one` already catches everything, so the fallback line is a safety net that preserves the "one result per block" rule. `zip` relies on `gather` returning results in input order (taught in 1.4). `TaskGroup` would be wrong here: one failure would cancel the others and raise an `ExceptionGroup`, and the model would lose results it needs.

**Decision 9 — Message shape.** The assistant message is `response.content` unchanged. The next message has role `user` and holds only `tool_result` blocks, in the order of the calls, with no text. Text before the results would cause a 400 ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)). Each `content` is a string, via `json.dumps`, or the error text.

**Decision 10 — `extract_json` returns a pair and never raises.** This is the interview-safe choice: the caller can send the message back to the model, retry once, or give up. Known limits (say them): arrays are not found, and a stray brace in the prose defeats it. A cut-off reply should really be caught earlier, from `stop_reason == "max_tokens"`, which the loop does.

**What I would add with more time.** Jitter on the wait and a cap on total retry time (shown in lesson Sample 7 and in Part B of this file). Reading a `retry-after` header. A cap on error results so a model cannot call a failing tool for ever (the docs say to limit retries). A raise of `max_tokens` when a `tool_use` was cut off. Logging each turn's `stop_reason`, each tool name and whether its result was an error. And one layer owning retries, because stacking this wrapper on an SDK that already retries multiplies the attempts (content team conclusion).

### Common wrong turns

- `for block in ...: result = await tool(...)` instead of `gather`. Check A2 fails: two 0.2 s tools take 0.4 s.
- `try` around the whole block loop. One failure leaves the later calls without results. Check C1 fails.
- `except Exception: continue` in the retry. A 400 gets retried. Check G3 fails.
- `time.sleep` in a coroutine. It blocks every other task while it waits.
- Putting the status in the text, such as `"Error: max turns"`, so the caller has to parse words.

---

## Part 2 — Debug task

### Fault 1 — a failed tool call gets no `tool_result`

**Where:** the `except Exception as exc:` branch only prints.

**Why it is a fault:** the API requires one `tool_result` per `tool_use` block, "even if the tool failed", with `is_error: true`. Here, a `boom` call and an unknown-tool call (the `KeyError` from `tools[block.name]` lands in the same `except`) produce nothing. The next request would be rejected with a 400 ("tool_use ids were found without tool_result blocks immediately after"). The model is also never told what went wrong. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) Lesson mistake 1 and mistake 4.

**Fix:** build a result in the `except` branch too:

```python
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": f"{type(exc).__name__}: {exc}", "is_error": True})
```

For an unknown tool, the `KeyError` text is only the name. Better to check the name first and say what tools exist (see Fault 2's code).

**How to catch it in review:** look at every branch of every `try`. If one branch ends without appending a result, a block can go unanswered.

### Fault 2 — tools run one after another

**Where:** `await tools[...]` inside a `for` loop.

**Why it is a fault:** the waits add up (about 0.6 s for three 0.2 s tools). The docs leave the choice to you, and independent read-only calls are usually safe to run together ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)). Lesson mistake 5. (If the tools had side effects or an ordering need, sequential would be the right choice. Say that in an interview, so you are not seen as reaching for `gather` by reflex.)

**Fix:** move one call into its own coroutine that always returns a result, and gather them:

```python
async def run_one(block, tools):
    try:
        if block.name not in tools:
            raise ValueError(f"Unknown tool '{block.name}'. Available tools: {sorted(tools)}")
        value = await tools[block.name](**block.input)
        return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(value)}
    except Exception as exc:
        return {"type": "tool_result", "tool_use_id": block.id,
                "content": f"{type(exc).__name__}: {exc}", "is_error": True}

# in the loop:
calls = [b for b in response.content if b.type == "tool_use"]
results = await asyncio.gather(*(run_one(b, tools) for b in calls))
results = list(results)
```

This also fixes Fault 1, since `run_one` has a result in both branches. `gather` returns results in the order of the calls, so the ids stay in order. Adding `return_exceptions=True` and a timeout and a semaphore, as in the exercise, is a good hardening step: the code still has no time limit, so one hung tool would hang the whole run.

**How to catch it in review:** an `await` inside a `for` over tool calls is the signal. Ask: is the order needed?

### Fault 3 — the loop exits only on `end_turn`

**Where:** `if response.stop_reason == "end_turn":` is the only exit test. Everything else falls through into the tool code.

**Why it is a fault:** a `max_tokens`, `refusal` or other stop has no `tool_use` blocks, so the loop appends an assistant message and an empty `user` message, and calls the model again. The cut-off answer is never reported. The stop reasons have different meanings ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)). Lesson mistake 3. (The `for` loop does have a cap, so it will not run for ever, but it can waste up to `max_turns` calls.)

**Fix:** make `tool_use` the only reason to continue, and return the stop reason:

```python
        if response.stop_reason != "tool_use":
            text = next((b.text for b in response.content if b.type == "text"), "")
            return response.stop_reason, text
```

**How to catch it in review:** find the exit test. If it compares with `end_turn` and not with `tool_use`, every other stop reason falls through. Then ask: what does the caller get for a refusal?

### The full fixed function

```python
import asyncio
import json

async def run_one(block, tools):
    try:
        if block.name not in tools:
            raise ValueError(f"Unknown tool '{block.name}'. Available tools: {sorted(tools)}")
        value = await tools[block.name](**block.input)
        return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(value)}
    except Exception as exc:
        return {"type": "tool_result", "tool_use_id": block.id,
                "content": f"{type(exc).__name__}: {exc}", "is_error": True}

async def run_agent(client, tool_defs, tools, task, max_turns=5):
    messages = [{"role": "user", "content": task}]
    for turn in range(max_turns):
        response = await client.messages.create(
            model="claude-sonnet-5-5", max_tokens=1024,
            tools=tool_defs, messages=messages)
        if response.stop_reason != "tool_use":
            text = next((b.text for b in response.content if b.type == "text"), "")
            return response.stop_reason, text
        calls = [b for b in response.content if b.type == "tool_use"]
        results = list(await asyncio.gather(*(run_one(b, tools) for b in calls)))
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    return "max_turns", ""
```

The expected check output after the fix is `PASS` on lines 1, 1b, 2 and 3. Not measured.

### What the symptoms did not say (moved here from the debug task)

- **The 400 behind Fault 1.** The check printed `3 | 1`, which is fewer results than calls. Against the real API the next request would fail with a 400 whose text names tool_use ids found without tool_result blocks, because the two failed calls got no `tool_result`. The fake client never raises that 400, so the count is your only clue. The `tool boom failed: ...` lines were the loop printing the error and then never telling the model.
- **Why Fault 3 "does not stop".** For `max_tokens` the loop did not return. It appended the assistant message and an empty `user` message (no results), then called the model again. The check scripted only one reply, so the second call raised `IndexError`. In a real run that is a pointless extra paid call, and the model would see an empty set of results.

### What the fake client does not show

Faults in message shape (wrong role, text before results, `response.content` not appended, wrong `tool_use_id`) would pass the fake silently. Only a real API call, or reading `last_messages`/`sent` against the rules, reveals them. This task had none of them planted, but the lab's Step 7 did.

### A fixing order for the clock (content team advice)

Shape of the two appended messages first, because those break every run. Then every block answered. Then the exits. Say it aloud before you start editing.

---

## Part 3 — Exercise Parts B and C (added 2026-11, deepening)

Try Parts B and C yourself first. Compare decisions, not wording. None of this code was run by the content team. The reference versions were traced by hand against `check_batch.py` and `check_stream.py`, so if a line FAILs on code you believe is right, suspect the script as well as your code.

### Part B reference — `batch.py`

```python
import asyncio
import random
import time
from typing import Any, Awaitable, Callable, Protocol

RETRYABLE_CODES = {408, 409, 429}
SPEND_CAP = "enforced_spend_limit_reached"

# Type hints are a code-quality signal (lesson 3.17). A Protocol names the shape
# of an injected dependency, so a fake sleep needs no base class.
class Sleeper(Protocol):
    def __call__(self, seconds: float, /) -> Awaitable[None]: ...   # positional-only: a fake may name it anything

Handler = Callable[[Any, str], Awaitable[Any]]   # handle(item, key)
Clock = Callable[[], float]                      # now()
Rng = Callable[[float, float], float]            # rng(low, high)


# ---- retry policy --------------------------------------------------------

def is_retryable(exc):
    if getattr(exc, "error_code", None) == SPEND_CAP:
        return False                      # keeps failing until access resumes
    if isinstance(exc, TimeoutError):
        return True
    code = getattr(exc, "status_code", None)
    return code is not None and (code in RETRYABLE_CODES or code >= 500)


def retry_after_seconds(exc):
    headers = getattr(getattr(exc, "response", None), "headers", None) or {}
    value = headers.get("retry-after")
    try:
        return float(value) if value is not None else None
    except ValueError:
        return None                       # the HTTP-date form is not parsed here


async def run_item(index: int, item: Any, handle: Handler, *, max_attempts: int,
                   base: float, cap: float, budget: float,
                   sleep: Sleeper, now: Clock, rng: Rng) -> dict:
    key = f"item-{index}"                 # same on every attempt for this item
    deadline = now() + budget
    for attempt in range(1, max_attempts + 1):
        try:
            value = await handle(item, key)
            return {"index": index, "status": "ok", "value": value, "attempts": attempt}
        except Exception as exc:
            delay = None
            if attempt < max_attempts and is_retryable(exc):
                delay = rng(0, min(cap, base * 2 ** (attempt - 1)))
                hinted = retry_after_seconds(exc)
                if hinted is not None:
                    delay = max(hinted, delay)
                if now() + delay > deadline:
                    delay = None          # the wait would pass the budget
            if delay is None:
                return {"index": index, "status": "error", "attempts": attempt,
                        "error": f"{type(exc).__name__}: {exc}"}
        await sleep(delay)


# ---- worker and pool -----------------------------------------------------

async def worker(queue, results, handle, cfg):
    while True:
        index, item = await queue.get()
        try:
            results[index] = await run_item(index, item, handle, **cfg)
        except Exception as exc:          # a bug in the policy must not hang join()
            results[index] = {"index": index, "status": "error", "attempts": 0,
                              "error": f"{type(exc).__name__}: {exc}"}
        finally:
            queue.task_done()             # always runs


async def process_batch(items: list, handle: Handler, *, workers: int = 3,
                        queue_size: int = 4, max_attempts: int = 4,
                        base: float = 0.5, cap: float = 8.0, budget: float = 30.0,
                        sleep: Sleeper = asyncio.sleep, now: Clock = time.monotonic,
                        rng: Rng = random.uniform) -> list[dict]:
    cfg = dict(max_attempts=max_attempts, base=base, cap=cap, budget=budget,
               sleep=sleep, now=now, rng=rng)
    queue, results = asyncio.Queue(maxsize=queue_size), {}
    tasks = [asyncio.create_task(worker(queue, results, handle, cfg))
             for _ in range(workers)]
    for index, item in enumerate(items):
        await queue.put((index, item))    # blocks when full: back-pressure
    await queue.join()
    for t in tasks:
        t.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    return [results[i] for i in range(len(items))]
```

**Decision B1 — Results go in a dict by index.** Workers finish in any order, so the list is built at the end from the index. A shared list with `append` would give finish order. The tasks only write distinct keys, and there is no `await` between reading and writing a key, so no lock is needed.

**Decision B2 — `try` / `except` / `finally: queue.task_done()` in the worker.** This is the line that prevents the hang. In the official sample's shape (`get`, work, `task_done`), one exception ends the worker task before `task_done()`, the unfinished count never reaches zero, and `join()` waits for ever. (That is the content team's observation about the sample, not a statement on the docs page.) `except Exception` does not catch `CancelledError`, so the final `cancel()` still works.

**Decision B3 — The policy lives in `run_item`, which returns a result and does not raise.** The worker only adds the safety net. `run_item` has one exit for every failure: not retryable, last attempt, or over budget. That makes `attempts` easy to get right.

**Decision B4 — Spend-cap first in `is_retryable`.** A spend-cap 429 has no `retry-after` and "keeps failing until access resumes", so a retry only adds load and cost. Every other 429 stays retryable. The real code sits in `error.details.error_code`. The check's `Err` carries it as an attribute, so a real version would read it from the response body.

**Decision B5 — Full jitter, then `max` with the hint.** `rng(0, min(cap, base * 2 ** (attempt - 1)))` spreads clients in time. `max(hinted, delay)` never waits less than the server asked. The jitter shape is the content team's judgement, not a quoted formula.

**Decision B6 — The budget check happens before the sleep.** With the check's moving fake clock, waits of 0.5 and then 1.0 against a budget of 1.0 give one sleep and two attempts: after the first sleep the clock reads 0.5, and 0.5 + 1.0 passes the deadline. A fixed clock (as in lab Step 9) cannot show that, because time never runs down. The budget is per item here. A per-batch budget is a different design, and a fair edge-case question to ask.

**Decision B7 — The key is built from the index.** `item-{index}` is the same on every attempt for the item and different across items. In a batch you control the work list, so the index is a stable identity, and a retry after a lost reply maps to the same key. Say aloud that the downstream service must save the first response and return it on a repeat. Your key alone prevents nothing. (If the key came from a model-issued `tool_use` `id`, a model re-issue would get a new key. That is lesson 3.10.)

**Decision B8 — `asyncio.Queue(maxsize=queue_size)` through the module.** The bound gives back-pressure: the producer's `put` waits while the queue is full, so a huge item list is never all queued at once. Calling it as `asyncio.Queue(...)` lets check B8 see it.

**What I would add with more time.** A circuit breaker per provider, so a dead service stops everyone at once. A token bucket in front of `handle` to pace calls per second (the worker count only limits calls in flight). Parsing the HTTP-date form of `retry-after`. A per-batch deadline. Logging each retry with its wait and each attempt count.

**Common wrong turns**

- `task_done()` after the `try`, not in `finally`. Check B4 fails with a hang.
- Sleeping with `asyncio.sleep` directly. The checks need the fake sleep, so B2, B5 and B6 fail.
- Checking the deadline after the sleep. B6 fails (the wait has already happened).
- Computing the jitter and ignoring the hint, or using the hint alone. B2 fails.
- Building the key from `id(item)` or a random value. B7 fails because the key changes between attempts.
- Appending to a shared list. B1 fails when workers finish out of order.

### Part C reference — `stream.py`

```python
import json


def assemble(events):
    blocks, stop_reason, finished = {}, None, False
    for ev in events:
        kind = ev["type"]
        if kind == "error":
            err = ev.get("error", {})
            raise RuntimeError(f"stream error {err.get('type')}: {err.get('message')}")
        if kind == "content_block_start":
            blocks[ev["index"]] = {"block": dict(ev["content_block"]), "json": ""}
        elif kind == "content_block_delta":
            slot, delta = blocks[ev["index"]], ev["delta"]
            if delta["type"] == "input_json_delta":
                slot["json"] += delta["partial_json"]
            elif delta["type"] == "text_delta":
                slot["block"]["text"] += delta["text"]
        elif kind == "content_block_stop":
            slot = blocks[ev["index"]]
            if slot["block"]["type"] == "tool_use":
                slot["block"]["input"] = json.loads(slot["json"] or "{}")
        elif kind == "message_delta":
            stop_reason = ev["delta"].get("stop_reason")
        elif kind == "message_stop":
            finished = True
        # ping and any unknown event type fall through and are ignored
    if not finished:
        raise ConnectionError("stream ended without message_stop")
    return [blocks[i]["block"] for i in sorted(blocks)], stop_reason


def trim_to_budget(messages, budget, count):
    first, rest = messages[0], messages[1:]
    if len(rest) % 2:
        raise ValueError("expected whole assistant/user pairs after the first message")
    pairs = [rest[i:i + 2] for i in range(0, len(rest), 2)]
    total = count(first) + sum(count(m) for pair in pairs for m in pair)
    while pairs and total > budget:
        dropped = pairs.pop(0)            # oldest pair first, never half a pair
        total -= sum(count(m) for m in dropped)
    return [first] + [m for pair in pairs for m in pair]
```

**Decision C1 — Join the pieces, parse once.** `partial_json` pieces are partial JSON strings, and only the final `tool_use.input` is an object. A piece such as `{"location": "San Fra` is not valid JSON, so parsing each delta fails. The parse is at `content_block_stop`. An empty string means no arguments, hence `or "{}"`.

**Decision C2 — The `message_stop` test comes after the loop and covers every cut.** A dropped connection sends no error event, so the only signal is that `message_stop` never arrived. Because a half-built block is only parsed at `content_block_stop`, a stream cut mid-block never reaches `json.loads`. Check C4 shows that: `ConnectionError`, not a JSON error. The docs say tool use and thinking blocks "cannot be partially recovered", so the caller discards the half-built block and makes the request again (the "discard and re-request" wording is team advice).

**Decision C3 — An `error` event raises its own exception.** An `event: error` means the API sent a 200 and then an error inside the stream, for example `overloaded_error`. With the Python SDK that surfaces as `anthropic.APIStatusError`, you check `e.type`, and the SDK does not retry it. A dropped connection is the other failure: no event at all (`httpx2.TransportError` in the SDK). Different signals, different handling, and your own code must retry both if you want a retry.

**Decision C4 — Unknown events fall through.** The docs say new event types may be added and to handle unknown ones gracefully. An `if` / `elif` chain with no `else` does that, and `ping` needs no special case.

**Decision C5 — `trim_to_budget` works on whole pairs.** Every `tool_use` needs its `tool_result` in the very next user message, so a trimmer may drop an assistant message and its result message together, never one. The first message (the task) is always kept. Raising `ValueError` on an odd tail is a choice: it surfaces a misaligned history early instead of silently orphaning a `tool_result`. Copying into `pairs` leaves the caller's list untouched.

**Cost.** `trim_to_budget` is O(n) for building the pairs and the total, plus O(n) for the drops (each `pop(0)` on the `pairs` list is O(p), so worst case O(n squared / 4) for many drops). A `collections.deque` with `popleft()` would make the drops O(1) each. Say that if asked for the cost of trimming.

**What I would add with more time.** Count real tokens with `count_tokens` or `usage` rather than a made-up `count`. A summary message in place of the dropped turns. Keeping `thinking` blocks unmodified when trimming within a message. A check that the budget leaves room for `max_tokens`.

---

## Part 4 — Debug Task 2 (added 2026-11, deepening)

### Fault 4 — `task_done()` is skipped when a call raises, so `join()` hangs

**Where:** `worker`. The `await call_with_retry(...)` has no `try` and `queue.task_done()` is a plain statement after it.

**Why it is a fault:** a non-retryable error (the `ValueError`), or a retryable error that runs out of attempts, propagates out of `worker`. The worker task ends with that exception. The item is never marked done, so `queue.join()` waits for ever. On a batch with no failures it works, which is why it "looks fine". The `Task exception was never retrieved` message appears because the dead task's exception was never collected: the final `gather` that would collect it is after `join()`, which never returns. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html); the trap in the official sample is the content team's observation.) Lesson mistake 14.

**Fix:**

```python
async def worker(queue, results, handle, sleep):
    while True:
        index, item = await queue.get()
        try:
            results[index] = await call_with_retry(lambda: handle(item), sleep=sleep)
        except Exception as exc:
            results[index] = f"error: {exc}"     # keep the failure; do not lose the item
        finally:
            queue.task_done()                     # always runs
```

`except Exception` leaves `CancelledError` alone, so the cancel at the end still works. The `lambda` reads `item` while it is awaited within the same loop turn, so the late-binding trap does not bite here.

**How to catch it in review:** in every worker, ask what happens to `task_done()` when the work raises. If it is not in a `finally`, it is a hang waiting to happen. A test with one failing item finds it in seconds.

### Fault 5 — a spend-cap 429 is retried like any other 429

**Where:** `call_with_retry`. `retryable` is true for every 429.

**Why it is a fault:** the spend-cap 429 (`error.details.error_code` of `enforced_spend_limit_reached`) never has `retry-after`, and "Retrying, including the SDK's automatic retries, fails until access resumes". The code waits 0.5, 1.0 and 2.0 seconds and makes four calls for nothing. At scale, every worker does the same. The docs say to limit your retries after a 429 for this reason. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors)) Lesson mistake 11. The check's `Err` carries the code as an attribute. In real code you would read it from the error body.

**Fix:** stop before the retry decision:

```python
        except Exception as exc:
            if getattr(exc, "error_code", None) == "enforced_spend_limit_reached":
                raise
            code = getattr(exc, "status_code", None)
            ...
```

**How to catch it in review:** a retry check that looks only at the status code. Ask: are all 429s alike? Also look for jitter and a total-time budget (this wrapper has neither).

### The fixed file

```python
import asyncio

SPEND_CAP = "enforced_spend_limit_reached"

def retry_after_seconds(exc):
    headers = getattr(getattr(exc, "response", None), "headers", None) or {}
    value = headers.get("retry-after")
    return float(value) if value is not None else None

async def call_with_retry(call, *, max_attempts=4, base=0.5, sleep=asyncio.sleep):
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            if getattr(exc, "error_code", None) == SPEND_CAP:
                raise
            code = getattr(exc, "status_code", None)
            retryable = code in (408, 409, 429) or (code is not None and code >= 500)
            if not retryable or attempt == max_attempts:
                raise
            delay = base * 2 ** (attempt - 1)
            hinted = retry_after_seconds(exc)
            if hinted is not None:
                delay = max(hinted, delay)
            await sleep(delay)

async def worker(queue, results, handle, sleep):
    while True:
        index, item = await queue.get()
        try:
            results[index] = await call_with_retry(lambda: handle(item), sleep=sleep)
        except Exception as exc:
            results[index] = f"error: {exc}"
        finally:
            queue.task_done()

async def run_batch(items, handle, workers=2, sleep=asyncio.sleep):
    queue, results = asyncio.Queue(maxsize=4), {}
    tasks = [asyncio.create_task(worker(queue, results, handle, sleep))
             for _ in range(workers)]
    for index, item in enumerate(items):
        await queue.put((index, item))
    await queue.join()
    for t in tasks:
        t.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    return [results.get(i) for i in range(len(items))]
```

The expected check output after the fix is `PASS` on lines 1 and 2, with `calls made: 1 | waits: []`. Not measured.

**Still missing for production** (the answer to "what is still lacking"): jitter (the waits are 0.5, 1.0, 2.0 for every client, so clients retry together), a total-time budget, an idempotency key for side-effecting handlers, a circuit breaker, a cap on the `retry-after` value, and parsing of the HTTP-date form of `retry-after`. The SDK's own retries are another layer: if `handle` used an SDK client with default retries, attempts would multiply unless `max_retries=0`.
