# 2.4 Rubric — grade your own exercise

Use this on your `reorder_agent.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every check line starts with `PASS` | Run it |
| M2 | Transient errors are retried: connection errors, timeouts, 408, 409, 429 and 5xx | Checks 1a, 2a |
| M3 | Permanent errors are raised again at once, unchanged: one request, no wait | Checks 1b, 2b |
| M4 | The spend cap is never retried, and it is tested before the general 429 rule | Checks 1c, 2c; read the order of checks in `is_retryable` |
| M5 | `x-should-retry: false` stops a retry | Check 1d |
| M6 | `retry-after` is used when present. Backoff is used only when it is absent or unreadable | Checks 1e, 1j, 2a |
| M7 | The backoff doubles, has a cap and has jitter | Checks 1f, 1g, 1h |
| M8 | Hard stop 1: at most `MAX_ATTEMPTS` attempts per call, then `RetriesExhausted` with the last real error as its cause | Check 2d |
| M9 | Hard stop 2: at most `MAX_TURNS` turns, then `LoopBudgetExceeded` | Check 2j |
| M10 | Hard stop 3: the time budget is checked at the top of each turn and before each wait | Checks 2e, 2f; read the top of your loop |
| M11 | Bad tool input is caught by schema validation before the tool runs, and goes back as a `tool_result` with `is_error` set to true. The API call is not retried for it | Checks 1k, 1l, 2g |
| M12 | Tool failures are capped per tool, and a success resets only that tool | Checks 2h, 2i |
| M13 | Only SDK errors are caught by the retry code. A `TypeError` is not retried | Check 2k; no `except Exception` around the API call |
| M14 | The script's client is built with the SDK's retries off (`max_retries=0`) | Read the line that creates the client |
| M15 | The API key is read from the environment only. It is in no file, no print, no log entry and no error text | Search your folder for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M16 | The real run in check 3 creates one reorder, for SKU-100 | Output of that run |

**Part B must-haves (added 2026-11, deepening).** Grade these on your `resilience_kit.py`.

| # | Item | How to prove it |
|---|---|---|
| M17 | `check_kit.py` runs to the end with 45 `PASS` lines and no `FAIL` | Run it |
| M18 | The retry budget is spent once per real retry, not on the last attempt and not on a permanent error, and it refills on success | Checks 1a to 1c, 2c, 2e, 2g, 2h |
| M19 | Budget exhaustion and attempts exhaustion are different named exceptions, each with the last real error as its cause | Checks 2d, 2f, 2g |
| M20 | The token bucket returns the wait, takes nothing on a refusal, never refills above capacity, and has a floor and a ceiling on the rate | Checks 3a to 3i |
| M21 | A write tool never runs twice for the same `tool_use` id (a replay), a read-only tool is never stored, and a failed write is not stored. Your notes also say that `block_id` covers replays only: a model re-issue arrives with a NEW id, so a production write tool also needs a business key (lesson 3.11) | Checks 4a to 4g, plus your written answer to question 3 |
| M22 | State is saved by temporary file and rename, and loads back after a restore | Checks 5a to 5d, 4g |
| M23 | The router branches on `stop_reason`, including `refusal` and a `tool_use` cut off by `max_tokens`. Overflow is told from a 413 | Checks 6a to 6h, 7a to 7d |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Failure log | One entry for every failed attempt, including the last one and the non-retryable ones, with all six keys, including `error_code` (checks 2a, 2b, 2c, 2d, 2e) |
| Q2 | Log content | Entries hold error_code, attempt, status, request ID, delay and action only. No task text, no messages, no headers |
| Q3 | Named exceptions | Each hard stop raises a named exception whose message says which limit was hit and its value |
| Q4 | Cause kept | `raise ... from exc` is used wherever a real error is replaced by a named one |
| Q5 | Validation message | Names the tool, lists every problem, and says what to do next. Built from your own text, not raw library output alone |
| Q6 | Valid state on stop | The tool-failure check comes after both `append` lines, so every `tool_use` has its `tool_result` when the exception is raised |
| Q7 | Injection | `client`, `sleep` and `clock` are used everywhere inside `run_agent`. There is no direct `time.sleep` or `time.monotonic` call in the loop or the retry code |
| Q8 | Unknown errors | An error the code does not recognise is treated as permanent (a final `return False`) |
| Q9 | Script exit | The two named exceptions give one clear line and a non-zero exit status. Permanent API errors are not hidden |
| Q10 | Readability | The policy (`is_retryable`, `wait_seconds`), the retrying call, the validation and the loop are separate functions, and each fits on one screen |

**Part B quality items (added 2026-11, deepening).** Score each 0, 1 or 2. Maximum 8. Keep it separate from the Part A score below.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Testability | Nothing in the kit sleeps or reads a real clock except as a default argument. Every check runs in milliseconds |
| Q12 | Independence | Two objects of the same class never share state. No module-level dict, list or counter used by a class |
| Q13 | Honest naming | Each exception and return value says which limit or branch was hit, so a caller needs no message text to tell them apart |
| Q14 | Written answers | The three written questions are answered, and question 3 names a real failure the runner cannot see (a timeout inside a write, or a crash before the save) |

Part B reading: 7 to 8 with all Part B must-haves is strong. 4 to 6: re-check the zeros. 3 or below: redo lesson sections 3.11 to 3.14 and 3.19.

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is it clear which design you chose? Design A means `max_retries=0` and your own policy. If your client keeps the SDK's default retries and you also retry, the attempts multiply: 4 of yours times 3 of the SDK's is up to 12 real requests for one call.
- Is the retry decision in one place? If status codes are tested in several functions, they will drift apart.
- Does the retry code know anything about tools, or the loop anything about status codes? The retrying call should not know what the loop is doing, and the loop should see only a response or a named exception.
- Are API failures and bad tool input handled by different mechanisms? A retry of the API call for bad tool input is the wrong tool for the job. A `tool_result` with `is_error` for an API failure is also wrong.
- Can a caller tell the three hard stops apart, and tell them from a permanent API error, without reading message text?
- Is there a global client or a global clock that a test cannot replace?
- Is `RETRY_LOG` or `REORDERS` reassigned somewhere (`RETRY_LOG = []`)? Then other code that holds the old list sees stale data.

### Code

- `except Exception:` around `client.messages.create`. This retries your own bugs.
- The spend-cap test placed after the 429 test, or a broad class placed before a narrow one in a chain of `except` lines. The narrow branch never runs.
- `while True:` around the call, or a retry loop with no counter.
- `time.sleep(1)` or another fixed wait. No doubling, no cap or no jitter.
- The jitter added before the cap, or the cap applied to the `retry-after` value.
- `exc.status_code` or `exc.response` read without `getattr` on an error that may be a connection error. A connection error has no response.
- `float(...)` on the `retry-after` header with no fallback. Lesson 3.10 lists three header forms the SDK source reads (`retry-after-ms`, `retry-after` as float seconds, an HTTP date). A reader of plain seconds only must still fall back to backoff when the value is unreadable.
- A bare `raise` replaced by `raise SomeNewError(...)` for a permanent error. The caller then loses the status and request ID.
- `raise RetriesExhausted(...)` without `from exc`.
- An off-by-one: `MAX_ATTEMPTS + 1` requests, or a wait after the last failed attempt.
- A single counter for tool failures, shared by all tools (check 2i shows this).
- The tool-failure check placed before the `append` lines, or inside the block loop, so that some `tool_use` blocks get no `tool_result`.
- `validate_input` that lets the library's own exception escape. It works, because the loop catches everything, but the model then reads text you did not write.

### Security

- The API key, the task text or message content in a log line, a print or an exception message. Logs are read by many people and kept for a long time.
- Raw exception text sent to the model for every failure. Here it is safe. Ask yourself what a real tool's exception might contain: a file path, a connection string, a token.
- Model-written input passed to `run_tool` without validation. The schema check is the first gate. `run_tool` still has to check values, because a schema describes a shape and cannot say whether a value is safe.
- No cap on tool failures, so a confused model can keep calling a tool that changes state.
- A retried call that changes state. In this exercise the retried thing is the model call, which changes nothing by itself. Note where that would stop being true: if your code ever retried `run_tool("stock_create_reorder", ...)` after an unclear failure, it could create two reorders.
- A permanent error swallowed and replaced with a friendly message. A revoked key or a permission error is a security-relevant event, and someone needs to see it with its request ID.
- Following `retry-after` with no upper bound. A very large value would hold your process for as long as it says. Your time budget is what bounds it. Check that it does.

### Performance (cost and speed)

- Stacked retries (see Architecture). Each hidden attempt is a request, and each wait is time a user spends waiting.
- Retrying permanent errors. Four requests and several seconds for an error that the first attempt already explained.
- Retrying the spend cap. Every attempt fails until access resumes.
- Total waiting time per call. With these settings one call can wait about 3.5 to 4.25 seconds before it gives up, and a loop of 6 turns can do that 6 times. Is your time budget smaller than the worst case you would accept?
- The client timeout left at the default of 10 minutes, so one stuck call can hold the loop far longer than `MAX_SECONDS`.
- No jitter, so many copies of your job that failed together retry together.
- A turn cap or a failure cap so high that it does not limit cost in practice. Remember that each turn resends the whole `messages` list.
- Sending requests in bursts. The limit works as a token bucket that refills continuously, so a burst can get a 429 even when the total for the minute is under the limit.
- No look at the rate-limit headers. `anthropic-ratelimit-requests-remaining` tells you how close you are before you get a 429.

---

### Gaps to look for in Part B (added 2026-11, deepening)

**Architecture**

- Is it clear which parts are per call (attempts) and which are shared across the process (the budget, the bucket)? Mixing them gives either unlimited retries or one slow job starving the others.
- Does the code say where state lives? A kit that is correct in one process is still wrong for ten workers each holding their own budget, bucket and breaker. Is that limit written down?
- Does a fallback or a degraded path exist anywhere? A budget that only raises tells the caller to stop but offers nothing to do next.
- Are refusals, overflow and truncation handled by separate branches, or does everything funnel into a retry?
- Could the pieces be wired into the Part A loop without rewriting them?

**Code**

- Spending a token before the last-attempt check, or on a permanent error.
- A bucket that consumes tokens on a refused `take`.
- No refill cap, so a long idle time stores unlimited credit and allows a huge burst.
- No floor in `slow_down` (a rate near zero), or `speed_up` by a factor with no ceiling.
- `ToolRunner` that stores a result before the tool returns, stores reads, or stores a failed write.
- A key built from something that changes between repeats (a new random value, a timestamp, an object identity). This is the planted fault in the debug task. The opposite fault also exists: a key with a missing field (`None`) or too few fields merges different writes into one, so real writes are skipped. A business key must include every field that makes two writes different.
- `save_state` that opens the real path for writing directly, so a crash leaves half a file.
- `next_action` that tests only `stop_reason == "max_tokens"` and ignores whether a `tool_use` block was cut off.
- `is_context_overflow` that matches the text alone, or treats every 400 or every 413 as an overflow.

**Security**

- State files hold tool results. Do they hold anything secret? A checkpoint is a readable copy of what the tools returned.
- Raw exception text passed on to the model or written to a log from a tool or a retry wrapper.
- A write tool that can run twice. Name which tools in your design are write tools and show how each is protected.
- A `retry-after` or a budget with no upper bound, so a hostile or faulty server can hold the process.
- A checkpoint that replays a side effect that was never recorded in `done`.
- Logging prompts or keys when you add structured logging to these pieces.

**Performance**

- A budget so large that it does not limit retries in practice, or so small that one blip uses it up. Is the refill rate chosen with a reason?
- A bucket rate set above your tier's limit, or set without headroom for other users of the same key.
- Waiting inside the bucket instead of returning the wait, which holds a thread or task idle for no reason.
- Truncating tool results only after they are in `messages`, so every later turn still pays for them.
- Fallback to another model with a cold prompt cache, counted as free.
- Bulk work sent through a hand-built throttle when the Batches API would do, at half the price and in a separate limit pool.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
