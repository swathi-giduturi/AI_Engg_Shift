# 16.1 Interview questions — Python coding for agent roles

Five questions an interviewer may ask for an agent engineering role. They map to JD line R1 (design and develop agents and multi-agent workflows on the Claude API and Agent SDK).

**An honest note.** No official source lists real agent-role interview questions. These questions come from this topic's title and from content team judgement. Your interviewer may ask differently. The Python and API facts in the notes are sourced from the lesson.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words, before you read the notes. Where you can, use your own lab and exercise as the example: "in my runner I..." is stronger than a general statement.

---

## Question 1 — Write an agent loop on the whiteboard. It must handle several tool calls in one reply, a failing tool, and never run for ever.

*This is a timed coding question. Start by restating the problem and asking about edge cases.*

**A strong answer contains**

- A restatement and two edge-case questions before any code (for example, "what should happen when the cap is hit?" and "can one reply hold several calls?"). This habit is content team advice.
- A `for` over a fixed range, not `while True`, and a status returned when the cap is reached.
- `stop_reason` as the test. Only `tool_use` continues. The stop reason is returned with the text, because `max_tokens` and `refusal` are not final answers.
- The inner loop over every block, with one `tool_result` per `tool_use`, matched by `tool_use_id` (the block's `id`).
- Failures as `is_error: true` results with an instructive message, built outside the `try` so no block is skipped.
- The two appends in the right order: assistant message with `response.content` unchanged, then one `user` message with the results first and no text before them.
- Talking while writing, and one failing test (two calls, one unknown) at the end, then what you would add: logging, an error-retry cap, tests.

**A common weak answer**

A loop that works for one tool call and the happy path: `while True`, exit on `end_turn`, `next(...)` for the first block, no `except`. It is written in silence and tested with one input that succeeds. The candidate can write it but shows none of the production habits, and the interviewer cannot follow the reasoning.

---

## Question 2 — Here is a broken loop. You have five minutes. What is wrong?

*The interviewer shows a loop like Sample 6 in the lesson.*

**A strong answer contains**

- A scan in a stated order (content team advice): message shape first, then every block answered, then the exits and the cap. Saying the order aloud shows control under pressure.
- Named faults tied to rules: results appended as `assistant` instead of `user`; text before the `tool_result`; `response.content` never appended; `tool_use_id` set to the name; no `try` / `except` and no `is_error`; only the first block handled; exit only on `end_turn`; no cap.
- What each fault does against the real API: the 400 error whose text names tool_use ids found without tool_result blocks, a crash on an unknown tool, a cut-off reply treated as a tool call, a run that never ends.
- The point that a scripted fake client does not check message shape, so those faults need you to read the `messages` list against the rules.
- A fix of the smallest size that works, not a rewrite.

**A common weak answer**

Finding one or two faults (usually the missing cap), fixing them by rewriting the whole function from scratch, and not noticing that the message-shape faults break every run. Or fixing by trial and error, running it and reading the error, without a plan.

---

## Question 3 — Write a retry wrapper for an unreliable async call.

**A strong answer contains**

- Restating, then asking what counts as retryable and what the limits are.
- Retry only retryable errors: timeouts and status 408, 409, 429 and 5xx (the Anthropic SDK's documented set). Never retry bad input (400), because it fails the same way every time.
- A capped number of attempts (three in all is the SDK default) and a wait that doubles, for example 0.5 s then 1 s.
- Jitter and a cap on total time named as the missing pieces, even if the code does not have them (checklist from the lesson; lesson Sample 7 shows them: full jitter, the max with retry-after, and a deadline check before the sleep). Possibly the `retry-after` header too, which the SDK reads.
- `await sleep(...)` with the sleep passed as a parameter, so a test runs instantly. Never `time.sleep` inside a coroutine.
- Re-raising the last error with a bare `raise` when attempts run out.
- The layering point: the SDK already retries two times by default, so wrapping an SDK call in another retry multiplies the attempts. Pick one layer to own retries. Your own retry is still needed for tools, which the SDK knows nothing about. (This last point is content team's conclusion.)

**A common weak answer**

`while True: try: return call() except Exception: time.sleep(1)`. It retries everything, including a 400, never stops, waits a fixed time, blocks the event loop, and cannot be tested without waiting.

---

## Question 4 — The model asks for three tools in one reply. How do you run them?

**A strong answer contains**

- The docs leave the choice to you: concurrently, sequentially or mixed. It depends on the tools. Independent read-only calls are usually safe together with `asyncio.gather`. Tools with side effects, shared state or ordering needs might be better in order.
- The output rule is the same either way: one `tool_result` per `tool_use`, all in the next user message, matched by `tool_use_id`, before any text. If you skip a call because an earlier one failed, it still gets a result with `is_error: true` ("Not executed: ...").
- `gather(..., return_exceptions=True)` and why: every outcome lands in the list. Plain `gather` raises the first exception while the others keep running. `TaskGroup` cancels the rest on a failure and raises an `ExceptionGroup`, so the model loses results it needs.
- A timeout per call, with `except TimeoutError` outside the `asyncio.timeout` block, and a semaphore to cap concurrency.
- `except Exception`, not `except BaseException`, because `CancelledError` must propagate.
- A blocking library goes through `asyncio.to_thread`, which helps IO-bound work only.
- A stated design choice on where the timeout sits relative to the semaphore.

**A common weak answer**

"Use `asyncio.gather`." No mention of side effects or ordering, no timeout, no semaphore, no plan for a failed call, and no mention that the model needs exactly one result for each call. Or a sequential `await` in a `for` loop, chosen without a reason.

---

## Question 5 — The model's reply is supposed to be JSON, but it is sometimes wrapped in prose or cut off. How do you handle it?

**A strong answer contains**

- First, check `stop_reason`. A `max_tokens` stop means the reply was cut off, so do not parse it as complete. If the last block is an incomplete `tool_use`, the docs' fix is to retry with a higher `max_tokens`.
- Extract the JSON object from the text (for example from the first `{` to the last `}`), then `json.loads`, and catch `json.JSONDecodeError`, which has `msg`, `lineno` and `colno`.
- A function that returns data or an error message and never raises, so the caller decides: send the error back to the model, retry once, or give up. Say which and why.
- Known limits of the extraction: arrays, and stray braces in prose.
- Prevention: topic 2.3 (structured output) and `strict: true` on tools reduce the need to extract JSON from text. (From the lesson's trade-off table.)
- The `json.dumps` side: a `TypeError` for objects that are not serialisable, unless `default=` is given.

**A common weak answer**

`json.loads(response_text)` with no `except`, which crashes on a sentence around the JSON, a code fence, a trailing comma or a cut-off reply. A second weak answer is a retry loop that resends the same request forever without telling the model what was wrong.

---

## Added 2026-11 (deepening): senior-level questions 6 to 9

These four go further than the first five. As before, no official source lists real interview questions. They come from the deepened lesson (3.9 to 3.16) and content team judgement. The facts in the notes are from the lesson's sources.

---

## Question 6 — A batch job fires thousands of Claude calls and you see a wave of 429s. How do you design the retries?

*A senior answer separates the kinds of 429 and talks about load, not just code.*

**A strong answer contains**

- Two named kinds of 429 and different handling for each. A spend-cap 429 (`error.details.error_code` of `enforced_spend_limit_reached`) has no `retry-after` and fails until access resumes, so stop at once and surface it. A ramp-limit 429 (`ramp_limit_exceeded`): wait at least `retry-after`, hold traffic at a rate that works, then increase by at most one step per minute, and start bulk jobs low and evenly spread.
- The SDK's rule as the model: follow `x-should-retry`, else retry connection errors, timeouts, 408, 409, 429 and 5xx; wait per `retry-after`, else exponential backoff from 0.5 to 8 seconds. In your own code, follow `x-should-retry` and `retry-after`, and use backoff and a retry limit.
- Full jitter and a total-time budget, with the reason: retries add load during overload and can delay recovery; jitter spreads them in time. A budget stops a worker being held for minutes. A local retry token bucket limits retry volume.
- Pacing before failing: a client-side token bucket (the API itself uses one, so short bursts can 429 even under the per-minute figure), watching the `anthropic-ratelimit-*-remaining` headers. Limits are RPM, ITPM and OTPM, and cache reads do not count toward ITPM.
- One layer owns retries (SDK `max_retries=0` if you wrap it yourself), and a circuit breaker per provider so a dead service stops everyone.
- Testability: inject `sleep`, `now` and `rng`.
- Honesty about what is not sourced: the jitter formula is a common shape, not a quote.

**A common weak answer**

"Catch the error and retry with exponential backoff." It treats every 429 alike (so a spend-cap error is retried until attempts run out), ignores `retry-after`, has no jitter or budget, and does not say who owns retries when the SDK also retries.

---

## Question 7 — The model asked for a `write_file` call, it timed out, and the file now exists twice. How did that happen, and how do you stop it?

**A strong answer contains**

- The mechanism: after an error the docs say Claude "might then call the tool again with a new `tool_use` block". That is a second execution of a side-effecting tool, on top of any network retry your own code did. Tools with side effects might be better run sequentially.
- An idempotency key and the other half of the pattern: the downstream service must save the first response under the key and return it on a repeat. The key alone does nothing. (Stripe's behaviour is the model: keys up to 255 characters, saved response returned even for a 500, reuse with different parameters is an error.) A senior candidate says no idempotency header was found on the Claude Messages API, and does not claim one exists.
- The key choice with consequences: from the `tool_use` `id` stops a network retry but not a model re-issue (new `id`). From the arguments stops both but blocks a deliberate repeat write. Say which and why.
- Defence in depth: a turn cap and a cap on error retries bound duplicate attempts. An instructive `is_error` result ("the write may have succeeded, check before retrying") helps the model. Do not auto-retry a side-effecting tool without a key honoured downstream.
- Testing it: a fake service that records executions per key, a fake that executes and then loses the reply, and an assertion of one execution.

**A common weak answer**

"Add a retry with backoff." That is the cause of the duplicate, not the fix. Or: "Use an idempotency key" with no mention that the downstream service must honour it, and no thought about model re-issue.

---

## Question 8 — A streamed reply contained a tool call and the connection dropped. What does your code do?

**A strong answer contains**

- The event order: `message_start`, then per block `content_block_start`, `content_block_delta`s, `content_block_stop`, then `message_delta` (with `stop_reason`) and `message_stop`. `ping` can appear anywhere and unknown events must be handled gracefully.
- `input_json_delta` carries `partial_json` strings. Accumulate per `index` and parse once at `content_block_stop`; the final `tool_use.input` is an object. Parsing each piece fails.
- Two different failures: an `event: error` (for example `overloaded_error`), which in the Python SDK is `anthropic.APIStatusError` with a status that is the stream's 200 or missing, so check `e.type`; and a dropped connection with no event (`httpx2.TransportError` in the SDK). A stream with no `message_stop` has failed. The SDK does not retry an error inside a stream.
- Recovery: tool use and thinking blocks cannot be partially recovered. Discard the half-built `tool_use` and re-request. Text can be resumed (Claude 4.5 and earlier: partial text in an assistant message; 4.6 and later: a user message asking it to continue).
- Never execute a half-built tool call.
- Large non-streaming `max_tokens` risks idle-connection drops, which is a reason to stream.
- A testable design: pure function from a list of events to blocks, with a fake event list that is cut at each position.

**A common weak answer**

Parsing JSON on every delta, or executing whatever arrived. Or catching `RateLimitError` around a stream and never seeing the error event. Or "retry the whole call" with no mention of the half-built block or how the failure was detected.

---

## Question 9 — Design the concurrency for a pipeline that processes 10,000 documents, each needing a model call and two tool calls. Where does it break?

**A strong answer contains**

- A bounded `asyncio.Queue` with N workers, so memory and in-flight calls are bounded and the producer is slowed (back-pressure) when the queue is full.
- `try` / `except Exception` / `finally: queue.task_done()` in the worker, so one failure cannot hang `join()`. Shutdown order: stop producing, `await queue.join()`, cancel workers, `gather(..., return_exceptions=True)`. `Queue.shutdown()` exists only from Python 3.13.
- Results in finish order unless you carry an index. Failures kept as results, not dropped.
- Semaphore versus token bucket: workers cap calls in flight, not calls per second, so add a bucket for the API's rate limits. A breaker per provider.
- Inside one document, tool calls: independent read-only calls with `gather(return_exceptions=True)`, each under `asyncio.timeout` with `except TimeoutError` outside the block; side-effecting ones sequential or idempotent. `CancelledError` must propagate.
- `asyncio.wait` or `as_completed` when you want first-result or finish-order semantics, with the cleanup duties: neither cancels the rest on timeout.
- Cost and context: every retry and turn is a call; trim history in whole pairs, or consider server-side context editing, which is a beta and treated as Experimental.
- Observability: log request ids, turns, retries with their waits and breaker changes.
- Where it breaks, said honestly: the downstream rate limit, a poisoned item that fails every attempt (it needs a cap and a dead-letter list), a hung tool without timeouts, and a worker pool that never shuts down.

**A common weak answer**

`asyncio.gather(*[process(d) for d in docs])` over all 10,000 documents. It has no concurrency bound, no back-pressure, no timeouts, no rate pacing, and with the default `gather` the first exception reaches the caller while the rest keep running.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, spoke while you wrote, and used one example from your own code.
- **Partial:** you gave two or three points, or you did not explain your reasoning aloud.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes, with a timer. Topic 16.3 (mock interviews) and Lab 16 build on these five questions.
