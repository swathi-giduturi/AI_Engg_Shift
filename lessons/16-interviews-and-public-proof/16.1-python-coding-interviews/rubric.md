# 16.1 Rubric — grade your own exercise

Use this on your `agent.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of check output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_agent.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | The loop is hand-written with no framework, no SDK and no third-party import | Read your imports |
| M3 | The loop stops after `max_turns` model calls and returns status `max_turns` | Check D1 |
| M4 | Only `tool_use` continues the loop. `end_turn`, `max_tokens`, `refusal` and any other stop reason each end it with the right status | Checks A1, E |
| M5 | Every `tool_use` block gets exactly one `tool_result` with the matching `tool_use_id`, in one `user` message with no text before the results | Checks A3, C1 |
| M6 | The assistant message appended is `response.content`, unchanged, and the result message follows it at once | Read the two `append` lines |
| M7 | Unknown tool, a raising tool and a timed-out tool each give an `is_error` result, and the run continues | Checks C1, C2 |
| M8 | Tools run together under `gather`, with a per-tool timeout and a semaphore | Checks A2, B1, C2 |
| M9 | Retry only on `TimeoutError` or status 408, 409, 429 or 5xx. No retry on 400. At most `max_attempts` attempts. Wait doubles. Uses the injected `sleep` | Checks G1 to G4 |
| M10 | The final JSON is extracted and parsed. A parse failure gives `bad_json` and a message. The parser never raises | Checks F1, F2 |
| M11 | `except TimeoutError` is outside `asyncio.timeout`. No `except BaseException`, no bare `except:` | Read the code |
| M12 | No secret anywhere in the files, and no use of `time.sleep` | Search the folder |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Separation | The dispatcher, the retry wrapper, the extractor and the loop are four separate functions, each fitting on one screen |
| Q2 | Error text | Each error result says what went wrong and what to try. None is just "failed" |
| Q3 | Return shape | Every exit returns the same four keys, built in one helper |
| Q4 | Timeout placement | You chose where the timeout sits relative to the semaphore and can say why |
| Q5 | Order | Results come back in the order of the calls, and you can say what guarantees it |
| Q6 | Gather choice | You can say why `gather(return_exceptions=True)` and not plain `gather` or `TaskGroup` |
| Q7 | Retry policy | One `is_retryable` function holds the whole policy |
| Q8 | Testability | The sleep is a parameter, and you tested a failing input of your own |
| Q9 | Explained aloud | You said the restatement, two edge-case questions and the plan before typing (content team advice) |
| Q10 | With more time | You named three additions with a reason each (for example jitter, a total-time cap, an error-retry cap, logging) |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros, then repeat the lab step for that problem type.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the retry code tied to one call, or does it take a callable? A wrapper that takes a callable can be reused for other calls.
- Does the retry wrap the tools as well as the model? Tool failures go back to the model as results. Retrying them inside the runner hides them and costs time.
- If this ran on top of the real SDK, which layer owns retries? The SDK already retries by default, so stacking a second layer multiplies the attempts (content team conclusion). Did you notice?
- Can the caller tell a finished run from a stopped run without reading the wording of the text?
- Did you choose `gather` for tools that might have side effects? The docs say those might be better sequential. A strong answer says when sequential is right.
- Is there one place that decides what each stop reason means?

### Code

- `next(...)` used to pick one `tool_use` block, so only the first call is handled.
- A `try` around the whole block loop, not around one call.
- An `except` branch that prints and appends no result.
- `await` inside a `for` over tool calls, so the waits add up.
- `except Exception: continue` or `while True` in the retry. A 400 gets retried, or the retry never ends.
- `time.sleep` or a hard-coded `asyncio.sleep` in the loop.
- A bare `except:` or `except BaseException`, which would swallow `CancelledError`.
- The off-by-one: `max_turns + 1` calls, or `turns` counting retries.
- A dictionary left in `content` instead of a string.
- `tool_use_id` set to the tool name.
- `create_task` used and its result not stored (the event loop keeps only weak references to tasks).
- `extract_json` raising on a cut-off string instead of returning an error.

### Security

- Model-supplied `block.input` passed to `**` without any check of the values. The schema describes a shape, not safe values. Here the tools are synthetic, but name the risk.
- Tool results are untrusted content. Text inside a result may try to instruct the model (indirect prompt injection). Keep results inside `tool_result` blocks and return only the fields the task needs.
- No cap on error retries by the model, so a confused model can call a failing tool for ever, up to `max_turns`.
- Error text is sent to the model and may be printed. It must never contain a secret. Does yours print exception details that could?
- A tool with side effects run in parallel with another that depends on it.

### Performance (cost and speed)

- Every retry and every extra turn is another model call, so the turn cap and the attempt cap are also cost caps. Is your `max_turns` sensible?
- No timeout, so one hung tool holds up the whole run.
- Unbounded concurrency: no semaphore on a large batch.
- A retry with no wait, or a fixed wait, so many clients retry at the same moment. Jitter and a total-time cap are the missing pieces here. The lesson has no source for the random-number call, so note this as a known gap.
- A timeout placed outside the semaphore, so queue time counts against the tool. Was that your intent?
- Returning large tool results. The whole `messages` list is resent each turn, so results cost money on every later call.
- Retrying on a `max_tokens` cut-off without raising `max_tokens`, or giving up when a retry with a higher limit was the docs' fix.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_agent.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Repeat the exercise from a blank file in 30 minutes, a few days later. Then read `solution.md` and compare decisions, not wording.

---

## 5. Parts B and C: batch processor and stream rebuild (added 2026-11, deepening)

Grade `batch.py` and `stream.py` the same way as Part A: strict, with a line of code or a check line as proof for every item.

### 5.1 Must-have items

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_batch.py` runs to the end and every line starts with `PASS` | Run it |
| M14 | Results come back in input order with the four required keys, whatever order the workers finish in | Checks B1a, B4 |
| M15 | The queue is bounded (`asyncio.Queue(maxsize=queue_size)`) and the workers are cancelled and gathered after `join()` | Check B8, read `process_batch` |
| M16 | `task_done()` is in a `finally`, and `handle` raising anything leaves the batch finishing | Checks B3, B4, B5 (they would hang otherwise) |
| M17 | Retry only on `TimeoutError`, 408, 409, 429, 5xx. A 400 or `ValueError` is not retried. A spend-cap 429 is not retried | Checks B3, B4 |
| M18 | The wait is jittered with `rng(0, min(cap, base * 2 ** (n - 1)))` and is at least the `retry-after` number when one is present | Checks B2, B5 |
| M19 | The budget is checked before sleeping, against a clock that moves | Check B6 |
| M20 | The idempotency key is stable per item and distinct across items | Check B7b |
| M21 | Time and randomness come only from `sleep`, `now` and `rng`. No `time.sleep`, no bare `except:`, no `except BaseException` | Read the code |
| M22 | `check_stream.py` runs to the end and every line starts with `PASS` | Run it |
| M23 | `assemble` joins `partial_json` per `index` and parses once, at `content_block_stop`; a half-built block never causes a JSON error | Checks C1, C4 |
| M24 | A missing `message_stop` raises `ConnectionError`; an `error` event raises with the error type in its text; `ping` and unknown events are ignored | Checks C1 to C3 |
| M25 | `trim_to_budget` never splits an assistant/user pair, keeps the first message, does not change its input, and raises `ValueError` on an odd tail | Checks C5 to C9 |

### 5.2 Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | One policy function | Everything that decides "retry or stop" for one item is in one place and returns a result, not an exception |
| Q12 | Safety net | The worker has its own `except Exception` so a bug in the policy cannot hang `join()` |
| Q13 | Idempotency reasoning | You said why the key comes from the index, what the downstream service must do, and what a model re-issue would do to a key built from a `tool_use` `id` |
| Q14 | Budget reasoning | You can say why a fixed fake clock cannot test the budget, and whether your budget is per item or per batch, and why |
| Q15 | Two stream failures | You can name the error event and the dropped connection, say how each shows up, and say neither is retried by the SDK |
| Q16 | Discard, do not repair | You said a half-built `tool_use` is discarded and the request made again, because tool use blocks cannot be partially recovered |
| Q17 | Pair rule | You can state the `tool_use` / `tool_result` pair rule and say which line of `trim_to_budget` respects it |
| Q18 | Cost sentences | You gave a Big-O sentence for `trim_to_budget` and a call-count sentence for `process_batch` |
| Q19 | Spoken | You said the restatement, two edge-case questions and the plan before typing, for Part B (content team advice) |
| Q20 | With more time | You named three additions with a reason each (for example breaker, token bucket, HTTP-date `retry-after`, per-batch deadline, logging) |

**Reading your score:** 16 to 20 with all must-haves is strong. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo lab Steps 9 to 14 and repeat the part from a blank file.

### 5.3 Gaps to look for

#### Architecture

- Does the retry policy take injected `sleep`, `now` and `rng`, or does it reach for the real ones? Injected ones are what make it testable.
- Is the budget per item or per batch? Did you choose, and can you defend it?
- Retry and a circuit breaker are different tools. A retry loop with no breaker keeps adding load to a service that is down. Did you notice? The breaker should come from one place per provider.
- If `handle` used the real SDK, which layer owns retries? Stacked layers multiply attempts unless the SDK client is built with `max_retries=0`.
- Semaphore versus token bucket: worker count limits calls in flight, not calls per second. Does your design need a bucket as well?
- Results in finish order versus input order: did you choose on purpose?

#### Code

- `task_done()` outside a `finally`, so one failure hangs `join()`.
- `except Exception` missing in the worker, so a bug in the policy kills the worker silently.
- `retry-after` read with `int(...)` or without a guard, which crashes on the HTTP-date form.
- The deadline checked after the sleep, or computed once for the whole run when you meant per item.
- The jitter ceiling computed from the attempt count wrongly (off by one gives 1.0 first, not 0.5).
- A key built from something that changes between attempts.
- `assemble` parsing every `input_json_delta` as it arrives.
- `assemble` returning blocks after a cut stream because `message_stop` was only checked when a `message_delta` existed.
- `trim_to_budget` building `rest[-0:]`-style slices, or editing the caller's list in place.

#### Security

- A key that contains sensitive data. Keys are stored by the downstream service, so build them from non-secret ids.
- Retrying a side-effecting `handle` with no key honoured downstream: a lost reply becomes a duplicate write, payment or message.
- Error strings returned to the caller (`error`) may contain details from the exception. Check they carry no secret before logging or sending them on.
- Model-supplied tool input reaching `handle` unvalidated. The schema subset cannot express range rules. Validate in code and return an `is_error` result that names the field.
- Tool results are untrusted. A rebuilt stream's text is untrusted too.

#### Performance (cost and speed)

- Every retry is another call. A spend-cap 429 retried is pure waste, and at scale it is a retry storm.
- No jitter: all clients retry at the same instants.
- No budget: a long `retry-after` or many attempts can hold a worker for minutes. The workers are a fixed pool, so one slow item can starve the batch.
- Unbounded queue: a large input is all queued at once. The bound gives back-pressure.
- `pop(0)` on a list in a loop: fine for small histories, quadratic for large ones. A `deque` fixes it.
- Trimming costs context: the model loses early tool results. Did you say so?
