# Cheat sheet 16.1 — Python coding interviews for agent roles

**What it is:** solving timed problems on the five things that break in a running agent (loops, tool handling, async, retries, parsing) while talking through your reasoning. Maturity: coding skills **Established**; interview format and advice are content team advice, not from the docs. All code is a learning prototype, **not run by the content team**.

## 1. Key terms

| Term | Meaning |
|---|---|
| Fake client | Class whose `messages.create` returns the next scripted reply; free, offline, deterministic |
| `tool_use` block | Model's tool request: `id`, `name`, `input` |
| `tool_result` block | Your answer: `type`, `tool_use_id`, optional `content`, optional `is_error` |
| `is_error: true` | Marks a failed or invalid tool call; still must be answered |
| Edge case | Unusual input: empty list, failing tool, two tool calls in one reply |
| Happy path | The run where nothing goes wrong |
| Exponential backoff | Each wait longer than the last, usually double |
| Jitter | Small random addition to each wait so clients do not retry together |
| Retryable error | May succeed on retry (429, 5xx, timeout); a 400 never will |
| Side effect | A change to the outside world, such as writing a file |

## 2. How it works (one hardened turn)

```text
turn cap? -> call model (retries wrap this) -> read stop_reason
  end_turn  -> return text (parse JSON if needed)
  other     -> stop, report reason (not a final answer)
  tool_use  -> collect EVERY tool_use block
            -> run each under timeout (gather + Semaphore)
            -> one tool_result per block (is_error on failure)
            -> append assistant msg (response.content unchanged)
            -> append ONE user msg (tool_results first, no text before)
            -> next turn
```

Interview routine (team advice): 1 restate, 2 ask edge cases, 3 state plan and cost, 4 first working version, 5 test with one failing input, 6 say what you would add. Drill size 20 to 45 min; loop should be writable from memory in about 10 min.

## 3. Syntax and commands

Loop skeleton (Sample 2):
```python
for _ in range(max_turns):
    response = client.messages.create(
        model=MODEL, max_tokens=1024, tools=tool_defs, messages=messages)
    if response.stop_reason != "tool_use":
        return response.stop_reason, text
    ...
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": results})
return "max_turns", ""
```

Timeout inside semaphore, catch outside (Sample 3):
```python
try:
    async with sem:
        async with asyncio.timeout(limit):
            value = await tools[block.name](**block.input)
except TimeoutError:
    return error(block, f"Timed out after {limit}s. Try a narrower request.")
except Exception as exc:
    return error(block, f"{type(exc).__name__}: {exc}")
```

Run together, one result per call (Sample 3):
```python
done = await asyncio.gather(
    *(run_one(b, tools, sem, limit) for b in calls), return_exceptions=True)
```

Retry with injected sleep (Sample 4):
```python
async def call_with_retry(call, max_attempts=3, base_delay=0.5, sleep=asyncio.sleep):
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            if not is_retryable(exc) or attempt == max_attempts:
                raise
            await sleep(base_delay * 2 ** (attempt - 1))
```

Parse messy JSON (Sample 5):
```python
start, end = text.find("{"), text.rfind("}")
try:
    return json.loads(text[start:end + 1]), None
except json.JSONDecodeError as exc:
    return None, f"Invalid JSON: {exc.msg} at line {exc.lineno} column {exc.colno}."
```

Other names: `asyncio.TaskGroup`, `asyncio.wait_for`, `asyncio.to_thread(func, *args)`, `json.dumps(obj, default=...)`, `AsyncAnthropic`, `Anthropic(max_retries=0)`, `client.with_options(max_retries=5)`, `Anthropic(timeout=20.0)`, `export ANTHROPIC_LOG=debug`. File: `fake.py` (practice kit, Sample 1). Python 3.11+.

## 4. Decision rules

- Use `gather(return_exceptions=True)` when every tool_use needs an answer; not plain `gather` (first error surfaces, others keep running, hides which failed).
- Use `TaskGroup` only when all must succeed; not for tool calls (one failure cancels the rest, raises `ExceptionGroup`, model loses results).
- Run in parallel when calls are independent and read-only; run in order when side effects, shared state or ordering needs exist.
- Skipped call? Still return a `tool_result` with `is_error: true`, e.g. "Not executed: the preceding write_file call failed."
- Use `except Exception`, not `except BaseException`; `CancelledError` must propagate after clean-up.
- Use `asyncio.to_thread` for blocking IO-bound libraries; not for heavy calculation.
- Retry 429, 5xx, timeouts (and 408, 409); not 400.
- Own retries at one layer only: SDK already retries, so wrapping it multiplies attempts (content team conclusion). Your own retry is still needed for tools.
- Write the plain sequential loop first; offer async as the next step (team advice).
- `asyncio.timeout` for a block; `wait_for` for one awaitable (wrap in `shield()` to prevent cancel).

## 5. Common mistakes

- `tool_use` with no `tool_result` (400) → loop over all blocks, build result outside the `try`, set `is_error`.
- Wrong message shape (role `assistant`/`tool`, text first, no assistant append) → append `response.content` unchanged, then one `user` message, results first.
- `while True` or exit only on `end_turn` → fixed `for` range, leave on any non-`tool_use`, return the stop reason.
- Failures look like success → `is_error: true` plus instructive text; cap retries.
- `tool_use_id` set to `block.name` → use `block.id`.
- Sequential `await` in a `for` → `gather`; `time.sleep` in a coroutine → `await asyncio.sleep`.
- Bare `except:` swallows `CancelledError` → catch `Exception`.
- `create_task` result not stored → keep a reference (loop keeps only weak references).
- `except Exception: continue` retry loop → `is_retryable`, capped `for`, doubling wait, injected sleep.
- `json.loads` on raw text with no `except` → extract first, catch `JSONDecodeError`.
- Coding in silence / typing before restating / happy-path-only testing (team advice) → narrate, restate first, test one failing input.
- The fake client does not check roles, order or ids → inspect `client.messages.last_messages` against the rules.

Fix order when the clock runs (team advice): message shape, then every block answered, then exits and cap.

## 6. Numbers and limits

- SDK default retries: two retries, three attempts in all; codes 408, 409, 429, 5xx (sdk-python, resources.md).
- SDK default timeout: 10 minutes (sdk-python).
- Seven stop reasons: `end_turn`, `tool_use`, `max_tokens`, `stop_sequence`, `pause_turn`, `refusal`, `model_context_window_exceeded` (stop-reasons).
- `max_tokens` with an incomplete `tool_use`: retry with higher `max_tokens`; docs example uses 4096 (stop-reasons).
- Empty `end_turn` is 2 to 3 tokens, no content; do not retry with it, send tool results with no extra text (stop-reasons).
- Sample 4 waits: 0.5 s then 1.0 s; expected output `ok [0.5, 1.0]` (expectation, not measured).
- `asyncio.timeout` and `TaskGroup` need Python 3.11+; `anthropic` package needs 3.10+ (resources.md).
- 30-minute drill: 0-3 restate, 3-6 plan, 6-18 write, 18-24 test, 24-28 fix, 28-30 extras (team advice).

## 6B. Deeper facts (added 2026-11, deepening)

**Retries**
- Follow `x-should-retry` if present; else retry connection errors, timeouts, 408, 409, 429, 5xx. Wait `retry-after` seconds, else backoff 0.5 to 8 s. SDK does not retry an error event inside a stream.
- `retry-after` HTTP forms: seconds (`120`) or a date. Anthropic page describes seconds. Not every 429 has it; spend-cap 429 never does.
- 429 `rate_limit_error` has two special codes in `error.details.error_code`: `enforced_spend_limit_reached` (no retry-after, keeps failing: stop) and `ramp_limit_exceeded` (wait retry-after, raise traffic at most one step per minute).
- Full jitter (team judgement): `delay = rng(0, min(cap, base * 2 ** (attempt-1)))`; with a hint use `max(hint, delay)`; stop if `now + delay > deadline`. Inject `sleep`, `now`, `rng`.
- Idempotency key: server saves first response and replays it. Key from `tool_use` id stops a network retry, not a model re-issue (new id). Key from args stops both but blocks a deliberate repeat. Downstream must honour the key. No Anthropic idempotency header is documented in the pages read.

**Breaker and bucket**
- Breaker: Closed (count failures) -> Open (fail at once, timer) -> Half-Open (few probes) -> Closed on success, Open on any failure. One breaker per provider. Retry must stop when the breaker says the fault is not transient.
- Token bucket: `tokens = min(cap, tokens + elapsed * rate)`, spend 1. Claude API limits RPM, ITPM, OTPM this way; cache reads do not count toward ITPM; `max_tokens` not in OTPM. Headers `anthropic-ratelimit-*-remaining`. Semaphore caps in-flight, bucket caps per second.

**asyncio**
- `Queue(maxsize>0)`: `put` blocks when full (back-pressure). `task_done()` after every item, in `finally`, or `join()` hangs. Stop: stop producing, `join()`, cancel workers, `gather(..., return_exceptions=True)`. `shutdown()` is 3.13.
- `wait(aws, timeout, return_when=FIRST_COMPLETED|FIRST_EXCEPTION|ALL_COMPLETED)` -> `(done, pending)`; no `TimeoutError`; never cancels; no bare coroutines (3.11+).
- `as_completed(aws, timeout)`: plain form yields coroutines to await; on timeout raises `TimeoutError`, rest keep running; async-iterator form 3.13.

**Streaming**
- Events: `message_start`, per block (`content_block_start`, `content_block_delta`*, `content_block_stop`), `message_delta` (stop_reason), `message_stop`; `ping` anywhere. Deltas: `text_delta`, `input_json_delta` (`partial_json`), `thinking_delta`, `signature_delta`.
- Join `partial_json` per `index`, parse at `content_block_stop`. No `message_stop` = failed. Error event -> `APIStatusError`, check `e.type == "overloaded_error"`. Dropped connection: no event (`httpx2.TransportError`). Tool and thinking blocks cannot be partially recovered.

**Tools**
- `strict: true` (top-level on the tool): input matches `input_schema`; subset only (no `minimum`/`maximum`, `minLength`, recursive, `oneOf`, external `$ref`); still check ranges in code.
- `tool_choice`: `auto` (default with tools), `any`, `tool`, `none`. `any`/`tool` give 400 on Sonnet 5.5, Opus 5.5 and others: use `auto`. `disable_parallel_tool_use` sits inside `tool_choice`; with `any`/`tool` it means exactly one tool.
- One user message with all results; separate messages teach Claude to avoid parallel calls.

**Context**
- `count_tokens(model=, system=, messages=)` -> `input_tokens`; an estimate; free, rate limited; rejects server tools and `url`/`file` sources. Claude 4.7+ tokenizer: about 30 percent more tokens.
- Trim whole assistant+user pairs, keep first user message, never edit thinking blocks. Beta: `clear_tool_uses_20250919`, beta header `context-management-2025-06-27` (Experimental).

**JSON**
- `raw_decode(s)` returns `(obj, end_index)`; pass a string that begins with the document (slice from `{`); catch `ValueError`. What it raises and a start-index argument: not verified.
- Order: structured outputs / strict tools, then `raw_decode`, then one re-ask with the error text, then repair (logged). Prefill is rejected (400) on Claude 4.6+.

**Tests and Python screen**
- `AsyncMock`: awaitable; `side_effect` function / exception / iterable; `await_count`, `assert_awaited_once_with`. `@pytest.mark.parametrize`. `@pytest.mark.asyncio` (default mode strict).
- `deque(maxlen=N)` window; `Counter.most_common`; `defaultdict(list)`; `list.pop(0)` and `x in list` are O(n); `x in set` O(1) average; `@contextmanager`; `Protocol` for callables with keyword-only args.
- Observability: `ANTHROPIC_LOG=debug`; `_request_id`; `with_raw_response`; error `request_id`; exception classes (narrower first: `RateLimitError` 429, `OverloadedError` 529, `InternalServerError` 5xx).

## 7. Interview one-liners

- **Which stop_reason continues the loop?** Only `tool_use`; every other value stops and is reported with its text.
- **How many tool_results for three tool_use blocks?** Exactly three, in one user message, matched by `tool_use_id`, before any text.
- **Where does `except TimeoutError` go?** Outside the `async with asyncio.timeout(...)` block; it can only be caught there.
- **Which errors do you retry?** Timeouts, 408, 409, 429, 5xx; never 400. Cap attempts, double the wait, add jitter, inject the sleep.
- **Why `return_exceptions=True`?** Every outcome lands in the list, so every call still gets a result; no cancellation of the others.

Added 2026-11, deepening:

- **What do you do with a 429 that has `retry-after: 3`?** Wait at least 3 s (max of hint and jittered backoff), within the deadline. If the code is `enforced_spend_limit_reached`, stop.
- **Why `finally: task_done()`?** One raising item otherwise leaves `join()` waiting for ever.
- **When do you parse streamed tool input?** Once, at `content_block_stop`, after joining the `partial_json` pieces for that `index`.
- **How do you trim history?** Whole assistant+user pairs, first user message kept; never split `tool_use` from its `tool_result`.
- **How do you stop a duplicate write?** Idempotency key honoured downstream; say whether it is built from `id` or from arguments, and why.

## 8. Links

- Handle tool calls (Essential, 20 min): https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Parallel tool use (Essential, 20 min): https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
- Python asyncio Coroutines and Tasks (Essential, 40 min): https://docs.python.org/3/library/asyncio-task.html

Added 2026-11, deepening:

- Rate limits (Essential, 20 min): https://platform.claude.com/docs/en/api/rate-limits
- API errors and Handle errors (Essential, 25 min): https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/api/handle-errors
- Streaming messages (Essential, 25 min): https://platform.claude.com/docs/en/build-with-claude/streaming
- asyncio Queues (Essential, 15 min): https://docs.python.org/3/library/asyncio-queue.html
- Circuit Breaker pattern (Optional, 15 min): https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
- AWS: timeouts, retries and backoff with jitter (Optional, 20 min): https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter

Maturity of added material: Established (retry-after, bucket, breaker, idempotency, Queue, wait, SSE, raw_decode, pytest/AsyncMock); Emerging (strict tools, structured outputs); Experimental for production reliance (context editing beta). Added samples 7 to 16 are learning prototypes, not run by the content team.

## 9. Self-check (explain it back)

Answer out loud, without looking, as in an interview (lesson section 9):

1. Sample 6 in five minutes: name four faults, the rule each breaks, and what happens against the real API. Which faults would the fake client not reveal, and why?
2. Three `tool_use` blocks (two read-only lookups, one file write): how do you run them and why? What does the next user message contain if the second lookup times out? Where does `except TimeoutError` go, and why is `except Exception` safe but `except BaseException` not?
3. "Write a retry wrapper": your first three minutes (what you restate, two questions, the plan), which errors you retry and which not, how the wait grows, and how you make it testable without waiting.
4. Added 2026-11: a 429 with `retry-after: 3`, then a spend-cap 429. What does each do? Write the jittered delay with a deadline, and say how your retries and the SDK's interact.
5. Added 2026-11: a write tool is re-issued by the model as a new `tool_use`. How do id-based and argument-based idempotency keys behave? What must the downstream service do? Breaker states? Bucket versus semaphore?
6. Added 2026-11: a streamed `tool_use` and a dropped connection. Which events, where do you parse, how do you know it failed, what happens to the half-built block? How do you validate input and trim history safely?
