# 16.1 Python coding interviews for agent roles

**Outcome:** you can solve a timed coding problem of the kind asked for agent roles, talking through your reasoning, and fix a broken agent loop under time pressure.

**Maturity:** the coding skills in this lesson are **Established**: the tool-use loop on `stop_reason`, asyncio timeouts and concurrency, JSON parsing, and retry with backoff. `asyncio.TaskGroup` and `asyncio.timeout` have been stable since Python 3.11. Model IDs and some model-specific tool-use limits change often, so check them before use. (Brief, section 6; [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls), [asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**Maturity of the added material (added 2026-11, deepening).** Per topic. **Established:** retry with `retry-after`, token bucket, circuit breaker, idempotency keys, `asyncio.Queue` worker pools, `asyncio.wait` and `as_completed`, stream events, `raw_decode`, pytest and `AsyncMock`. **Emerging:** strict tool use and structured outputs (the docs are stable, but model-specific limits such as no forced `tool_choice` on some models change often). **Experimental for production reliance:** server-side context editing (`clear_tool_uses_20250919`), which is a beta feature behind a beta header. `Queue.shutdown()` is new (Python 3.13). (resources.md, section 6)

**An honest warning about the interview side.** The content team found no official source that lists real interview questions for agent roles. Interview formats vary by company. The five problem types come from this topic's title. Every statement in this lesson about what interviewers ask, how long a round is, or how to behave in one is **content team advice, not from the docs**. It is marked that way each time. The Python and API facts are sourced.

**Cost note:** all samples except the official stream-error pattern in 5B use a fake client, so they need no API key, no account and cost nothing. The official stream-error pattern needs the `anthropic` package and a real key, and running it makes a paid call; it is optional. The samples need only the standard library, except the pytest samples (16 and 18), which need `pytest` and `pytest-asyncio`.

**Python version:** 3.11 or newer, because `asyncio.timeout` needs it. The added samples use nothing newer. Two 3.13 features are only mentioned, never used: `Queue.shutdown()` and the async-iterator form of `as_completed`. (Added 2026-11, deepening; [asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html).) Pytest samples need `pytest` and `pytest-asyncio`; the brief did not read their install commands or versions, so check those pages before installing. Everything else is standard library. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." A coding interview is where an employer checks that you can do this with your own hands, with no framework and no assistant.

**In real systems**

The five problem types are not interview tricks. They are the five things that go wrong in a running agent.

| Problem type | The production failure behind it |
|---|---|
| Loops | An agent that never stops, or stops and reports success when it was cut off. |
| Tool handling | A 400 error from the API because a tool result is missing or misplaced. |
| Async code | Tool calls that run one after another when they could run together, or that hang for ever. |
| Retries | One rate-limit error that kills a long task, or a retry storm that makes it worse. |
| Parsing | Model output that is almost JSON, and code that crashes on it. |

An agent is "typically just LLMs using tools based on environmental feedback in a loop", and "it's also common to include stopping conditions (such as a maximum number of iterations) to maintain control." ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) That one sentence contains the loop, the tools and the stop. The rest of this lesson is the detail.

Topic 16.3 (mock interviews) and Lab 16 (a full mock interview loop) build on this topic.

---

## 2. Prerequisites

You need two earlier topics.

- **2.2 Tool use and the hand-written agent loop.** You must know what `tool_use` and `tool_result` blocks are, why there is no `tool` role, and how the loop appends an assistant message and then a user message each round. This lesson reuses that loop and its names (`run_tool`, `messages` and a `max_turns` turn cap).
- **1.4 Async code.** You must know `async def`, `await`, `asyncio.run`, `asyncio.timeout`, `asyncio.gather` with `return_exceptions=True`, and `asyncio.Semaphore`. This lesson reuses the "return an error record instead of raising" pattern from Sample C of 1.4.

Two ideas are used here that those topics do not teach. Both are taught from zero in section 3: retry with backoff, and parsing JSON out of messy text.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a timed coding problem is

A **timed coding problem** is a small programming task you solve in a fixed time while someone watches. You are judged on two things: whether the code works, and whether your reasoning can be followed. That description, and all of 3.2, is content team advice, not from the docs.

### 3.2 The routine: six steps, every time

Use the same routine for every problem. It stops you from freezing.

1. **Restate** the problem in one or two sentences.
2. **Ask** about edge cases. An **edge case** is an unusual input, such as an empty list, a failing tool, or two tool calls in one reply.
3. **State the plan** and its cost before you type. For agent problems, "cost" usually means how many model calls and how long you wait, not algorithm complexity.
4. **Write a first working version.** Small and plain. No cleverness.
5. **Test it with one failing input.** Not only the happy path. The **happy path** is the run where nothing goes wrong.
6. **Say what you would add with more time:** tests, logging, limits.

A drill of 20 to 45 minutes is a reasonable size. (All six steps and the drill size: brief, section 7, team advice.)

### 3.3 The fake client: how you practise with no API

A **fake client** is a small class that looks like the real Anthropic client from the outside. Its `messages.create` method does not call a model. It returns the next item from a list you wrote in advance. That list is called a **script**.

Each scripted reply has the three things your loop reads: `stop_reason`, `content`, and blocks with a `.type`.

Why use one: drills become free, offline and **deterministic**, which means the same run gives the same result every time. (Brief, section 7, team advice.)

### 3.4 Problem type 1 — the loop

You wrote this loop in 2.2. The interview version asks you to write it from memory, or to find what is wrong with someone else's. Aim to write it in about 10 minutes. (Brief, section 7, team advice.)

Six facts the loop rests on:

- The model asks for a tool by returning `stop_reason` equal to `tool_use` and one or more `tool_use` blocks. Each block has `id`, `name` and `input`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- You run each tool. You append the response `content` unchanged as an `assistant` message. You append a `user` message with one `tool_result` block per `tool_use` block, "even if the tool failed". You send the same `tools` again. You repeat while `stop_reason` is `tool_use`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- A `tool_result` block has `type`, `tool_use_id`, optional `content`, and optional `is_error`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- There is no `tool` role. Results go in a `user` message. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- The result message must immediately follow the assistant message. Inside it, `tool_result` blocks come first and any text after. Text before a `tool_result` causes a 400 error. The docs name this error text: "tool_use ids were found without tool_result blocks immediately after". ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- Stop reasons are not all "finished". The docs list seven. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

| `stop_reason` | Meaning in the docs |
|---|---|
| `end_turn` | Claude completed its response naturally. |
| `tool_use` | Claude is calling a tool. |
| `max_tokens` | The response reached your `max_tokens` limit. |
| `stop_sequence` | Claude emitted one of your `stop_sequences`. |
| `pause_turn` | A server-tool loop reached its iteration limit. |
| `refusal` | Claude declined to respond. |
| `model_context_window_exceeded` | The response filled the model's context window. |

Source: [stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)

### 3.5 Problem type 2 — tool handling

**Tool handling** is everything between "the model asked" and "the model got an answer": finding the function, running it, and reporting the outcome honestly.

Three rules:

- **A failed tool is still answered.** Send a `tool_result` with `is_error: true`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- **Write instructive error text.** Not "failed". The docs' examples are `"Rate limit exceeded. Retry after 60 seconds."` and `"Error: Missing required 'location' parameter"`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- **Cap the retries.** After an error, "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

One more rule, for when you skip a call on purpose. If you run calls in order and an early one fails, you may decide not to run the later ones. You still return a `tool_result` for each skipped call, with `is_error: true` and a short reason such as `"Not executed: the preceding write_file call failed."` ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

### 3.6 Problem type 3 — async code

One assistant turn can hold several `tool_use` blocks. "How you run those calls is your decision": at the same time with `asyncio.gather`, one after another, or a mix. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

How to decide, in the docs' words: independent read-only calls are usually safe in parallel. Tools with side effects, shared state or ordering needs might be better sequential. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)) A **side effect** is a change the tool makes to the outside world, such as writing a file.

Whichever way you run them, the output rule is the same: one `tool_result` per `tool_use` block, all together in the next user message, each matched by `tool_use_id`, all before any text. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

The asyncio facts you need, all from 1.4:

- `gather` with the default: the first exception goes to the awaiter, and the others "**won't be cancelled** and will continue to run." With `return_exceptions=True`, exceptions are put in the result list like successful results. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `asyncio.timeout(delay)` cancels the current task on expiry and turns the `CancelledError` into a `TimeoutError`, which "can only be caught *outside* of the context manager". ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `asyncio.Semaphore(value)` limits how many tasks are inside a block at once. Preferred use is `async with sem:`. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))
- `asyncio.CancelledError` subclasses `BaseException`, not `Exception`. If you catch it, "it should generally be propagated when clean-up is complete". Swallowing it can make `TaskGroup` and `timeout()` misbehave. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `asyncio.to_thread(func, *args)` runs a blocking function in a separate thread. Because of the GIL it typically helps only IO-bound functions. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 3.7 Problem type 4 — retries

A **retry** is calling again after a failure. **Backoff** is waiting before the retry. **Exponential backoff** means each wait is longer than the last, usually double. A **retryable error** is one that might succeed if you try again, such as a busy server. A non-retryable error will fail the same way every time, such as bad input.

The Anthropic Python SDK is a worked example of the policy. By default it retries "up to two times (three attempts in all)". It retries connection errors, timeouts, and the HTTP status codes 408, 409, 429 and 5xx (any code from 500 up). It waits as the `retry-after` header says, or uses a short exponential backoff. You change it with `Anthropic(max_retries=0)` or `client.with_options(max_retries=5)`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

The interview checklist (brief, section 7, team advice):

1. Retry only retryable errors: 429, 5xx, timeouts.
2. Never retry bad input (400).
3. Use exponential backoff with **jitter**. Jitter is a small random amount added to each wait, so that many clients do not all retry at the same instant.
4. Cap the number of attempts and the total time.
5. Make it testable by passing the sleep function in as a parameter. A test then passes a fake sleep and runs instantly.

### 3.8 Problem type 5 — parsing

**Parsing** is turning text into data your code can use. `json.loads(s)` does this for JSON. It accepts `str`, `bytes` or `bytearray`. On invalid JSON it raises `json.JSONDecodeError`, which is a subclass of `ValueError`. The error object has `msg`, `doc`, `pos`, `lineno` and `colno`. An example message from the docs: `Expecting property name enclosed in double quotes: line 1 column 2 (char 1)`. ([json](https://docs.python.org/3/library/json.html))

The opposite direction is `json.dumps(obj)`. If an object cannot be turned into JSON, a `TypeError` is raised, unless you pass `default=`, a function that returns a JSON-friendly version of the object. ([json](https://docs.python.org/3/library/json.html))

The usual drills (brief, section 7, team advice): JSON wrapped in prose or in code fences, JSON with a trailing comma, and JSON cut off in the middle after a `max_tokens` stop. For each, say out loud what your code does on failure: return an error to the model, retry once, or give up.

### 3.9 Retries done properly: retry-after, jitter and a time budget (added 2026-11, deepening)

Section 3.7 gave the basic policy. Real services add four more rules.

**Honour `retry-after`.** The Anthropic rate-limits page says: "When the response has a `retry-after` header, wait that many seconds before retrying." The header is "the number of seconds to wait until you can retry the request. Earlier retries might fail. Not every 429 carries it; the spend-cap 429 never does." ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) In general HTTP, `Retry-After` has two forms: a date (`Wed, 21 Oct 2015 07:28:00 GMT`) or a delay in seconds (`120`, a non-negative integer). A general retry function should parse both. The Anthropic page describes only seconds. ([MDN Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After))

**Follow `x-should-retry`.** The SDK's rule: if the response has an `x-should-retry` header (`true` or `false`), follow it. If not, retry connection errors, timeouts and statuses 408, 409, 429 and 500 and above. Wait for the `retry-after` header if there is one; otherwise use "exponential backoff from 0.5 to 8 seconds". For code that does not use the SDK, the docs say: "follow `x-should-retry` and `retry-after` in your own code and use backoff and a retry limit." ([errors](https://platform.claude.com/docs/en/api/errors))

**Not every 429 is worth retrying.** Two kinds are named in the docs. Both have error `type` `rate_limit_error`; look at `error.details.error_code`.

- `enforced_spend_limit_reached` is the spend-cap 429. It has no `retry-after`. "Retrying, including the SDK's automatic retries, fails until access resumes." The errors page says: "A spend-cap 429 keeps failing until access resumes, so limit your retries after a 429." ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors))
- `ramp_limit_exceeded` is the ramp-limit 429. Wait at least the `retry-after` seconds. Then hold traffic at a rate where requests succeed and "increase it by at most one step per minute". Start bulk jobs at a low rate and spread requests evenly. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**Add jitter.** The AWS Builders' Library explains why: "When failures are caused by overload, retries that increase load can make matters significantly worse" and can "delay recovery by keeping the load high long after the original issue is resolved". "Jitter adds some amount of randomness to the backoff to spread the retries around in time." ([AWS jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter)) The same page limits retries with a **token bucket**: "This allows all calls to retry as long as there are tokens, and then retry at a fixed rate when the tokens are exhausted." (Same source; the bucket is built in 3.11.)

**Add a total-time budget.** A per-call timeout (`asyncio.timeout`, `wait_for`) limits one attempt. A total budget across all attempts is not a standard-library feature in these docs. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) The content team's way: record `deadline = time.monotonic() + budget` and stop retrying when `now + delay` would pass it, or wrap the whole retry loop in one `asyncio.timeout(...)`. (Team advice.)

**The "full jitter" shape** the content team teaches: `delay = random.uniform(0, min(cap, base * 2 ** attempt))`. If a `retry-after` value exists, use `max(retry_after, delay)`. This is team judgement. The AWS article that defines the named jitter formulas could not be read, so do not quote the formula as AWS's. (resources.md, section 7)

**One gap in the SDK.** If an error arrives inside a stream, the SDK does not retry: "After a stream starts, the API has already returned a 200, so it sends an error as an error event. The SDK doesn't retry the request." ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors)) Your own code must decide (see 3.13).

### 3.10 Idempotency: retrying tools that change things (added 2026-11, deepening)

An **idempotent** operation can be safely repeated. The AWS page: "a best practice is designing APIs to be idempotent, meaning they can be safely retried" and "APIs with side effects aren't safe to retry unless they provide idempotency." ([AWS jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

**How an idempotency key works** (Stripe's API, used here only as a real-world model). The client sends an `Idempotency-Key` header. The server saves the status code and body of the first request made with that key, "after endpoint execution begins", and returns the saved response on retries, "including `500` errors". Keys are "up to 255 characters", V4 UUIDs are suggested, a key may be removed once at least 24 hours old, and reusing a key with different parameters is an error. If the parameters fail validation, or the request conflicts with one still running, nothing is saved and the request can be retried. All `POST` requests accept keys. `GET` and `DELETE` are "idempotent by definition". Do not use sensitive data as keys. ([Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests)) None of the Anthropic pages read mention an idempotency header on the Messages API, so this lesson does not claim one exists.

**Why this matters for agents.** The Claude docs say tools with side effects "might be better run sequentially", and that after a tool error "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use), [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) So a model-driven re-call of a side-effecting tool is a second execution, unless the tool is idempotent.

**How to choose a key** (team advice, with the content team's own analysis). The brief's advice is to derive the key from the `tool_use` `id` plus the arguments, and to say aloud that the downstream service must honour the key. One consequence follows from the docs' own wording: a re-issued call is "a new `tool_use` block", so it has a new `id`. A key built from the `id` stops a **network retry** of the same call, but not a **model re-issue**. A key built from the arguments alone stops both, but also blocks a legitimate second write with the same arguments. There is no free answer. Say which one you chose and why. Sample 8 shows both.

### 3.11 Circuit breaker and token bucket (added 2026-11, deepening)

A **circuit breaker** stops you from calling a service that is already failing. It has three states. ([Azure circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker))

- **Closed:** requests go through. A failure counter counts recent failures. If failures "exceed a specified threshold within a given time period", the breaker goes Open and starts a time-out timer.
- **Open:** "The request from the application fails immediately and an exception is returned".
- **Half-Open:** "A limited number of requests" pass. If they succeed, the breaker goes Closed and the counter resets. If any fails, it returns to Open and restarts the timer.

More from the same page: the Closed counter "is time based. It automatically resets at periodic intervals", so a rare failure does not open the breaker. Half-Open closes after "a specified number of successful, consecutive operation invocations". Circuit breaker and retry have different purposes and can be combined, but "the retry logic should be sensitive to any exceptions that the circuit breaker returns and stop retry attempts if the circuit breaker indicates that a fault isn't transient." Other listed points: do not block concurrent requests; use one breaker per independent provider or shard; an error response can say "try again later"; the Open state can return a default value. ([Azure circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)) Team advice for a drill: inject a clock, count only retryable failures, and let one probe at a time through in Half-Open.

A **token bucket** is a rate limiter. The Claude API uses it: "your capacity is continuously replenished up to your maximum limit, rather than being reset at fixed intervals." A limit of 60 requests per minute "might be enforced as 1 request per second", so short bursts can get 429s. Limits are counted as requests per minute (RPM), input tokens per minute (ITPM) and output tokens per minute (OTPM). Only `input_tokens` and `cache_creation_input_tokens` count toward ITPM; `cache_read_input_tokens` does not. `max_tokens` does not count toward OTPM. Response headers include `anthropic-ratelimit-requests-remaining`, `anthropic-ratelimit-requests-reset` (RFC 3339), `anthropic-ratelimit-input-tokens-remaining`, `anthropic-ratelimit-output-tokens-remaining` and the matching `-limit` and `-reset` names. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

A **semaphore** (3.6) limits how many calls are in flight. A token bucket limits how many start per second. They answer different questions; a client may need both. (Content team conclusion.) Team drill: `tokens = min(capacity, tokens + (now - last) * rate)` on each call, then spend one token. Offer a non-blocking `try_acquire()` and an async `acquire()` that sleeps for the missing time. Test with a fake clock.

### 3.12 Queues, worker pools, `wait` and `as_completed` (added 2026-11, deepening)

An **`asyncio.Queue`** hands work from producers to consumers. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

- `asyncio.Queue(maxsize=0)`: "If maxsize is less than or equal to zero, the queue size is infinite." With `maxsize > 0`, `await put()` blocks while the queue is full, until `get()` removes an item. That blocking is **back-pressure**: a fast producer is slowed down.
- `await get()` waits when the queue is empty. `put_nowait()` raises `QueueFull`. `get_nowait()` raises `QueueEmpty`.
- `task_done()` marks one item fully processed. It raises `ValueError` "if called more times than there were items placed in the queue". `await join()` blocks until the count of unfinished items reaches zero.
- `Queue.shutdown(immediate=False)` (3.13): later `put()` raises `QueueShutDown`. With `immediate` false, consumers can still `get()` items already queued. With `immediate` true the queue is drained, and the docs warn this "unblocks the join even when no work has been done on the tasks". `get()` raises `QueueShutDown` when the queue is shut down and empty.

The official **worker-pool pattern**: start N worker tasks that loop on `await queue.get()` then `queue.task_done()`. Call `await queue.join()`. Then `task.cancel()` each worker and `await asyncio.gather(*tasks, return_exceptions=True)`. Before 3.13 there is no `shutdown()`, so cancelling workers after `join()` is the documented way to stop them. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html)) **A trap in the official sample** (the content team's observation, not stated by the page): if the work inside a worker raises, `task_done()` never runs and `join()` hangs. The fix is `try` / `finally: queue.task_done()`. Graceful shutdown order (team advice): stop producing, `await queue.join()`, cancel workers, gather.

**`asyncio.wait(aws, *, timeout=None, return_when=ALL_COMPLETED)`** returns two sets, `(done, pending)`. `FIRST_COMPLETED` returns when any future finishes or is cancelled. `FIRST_EXCEPTION` returns when any future finishes by raising (otherwise it acts like `ALL_COMPLETED`). `ALL_COMPLETED` returns when all finish or are cancelled. It "does not raise `TimeoutError`", does not cancel pending futures on timeout, and does not cancel them if `wait()` itself is cancelled. Since 3.11 you cannot pass bare coroutines; wrap them in `create_task`. `aws` must not be empty. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**`asyncio.as_completed(aws, *, timeout=None)`** gives results as they finish. Since 3.13 it works as an async iterator (`async for earliest in as_completed(tasks)`), which yields the original task objects, so you can tell which one finished. As a plain iterator it yields new coroutines you must await, and that form works on older versions. If the timeout passes before all are done, `TimeoutError` is raised, and the remaining tasks "continue to run" (they are not cancelled). ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 3.13 Streaming: events, partial JSON and cut-off streams (added 2026-11, deepening)

A **stream** sends the reply in small pieces as **server-sent events**, instead of one big response. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**Event order.** `message_start` (a `Message` with empty `content`). Then, for each content block: `content_block_start`, any number of `content_block_delta`, `content_block_stop`. Each carries an `index` matching the final `content` array. Then one or more `message_delta` events (top-level changes such as `stop_reason`). Last, `message_stop`. `ping` events can appear anywhere. Token counts in `message_delta` are cumulative. New event types may be added, so handle unknown ones gracefully.

**Delta types.** `text_delta` (a `text` field). `input_json_delta` (a `partial_json` string, for `tool_use` blocks). `thinking_delta` (a `thinking` field). `signature_delta` (sent just before `content_block_stop` of a thinking block). ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**Partial JSON.** "The deltas are partial JSON strings, whereas the final `tool_use.input` is always an object." So accumulate the strings and parse once, at `content_block_stop`. You can use partial-JSON parsing (the page names Pydantic's) or the SDK helpers, which in Python and TypeScript also give the parsed `input` step by step. By default the API buffers each key and value until it is complete, so there can be pauses. A per-tool `eager_input_streaming` setting turns on fine-grained streaming of parameter values. Example delta: `{"type": "input_json_delta","partial_json": "{\"location\": \"San Fra"}`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**Python helpers.** `with client.messages.stream(...) as stream:` then `for text in stream.text_stream:` or `message = stream.get_final_message()`. Async form: `async with ... as stream`, `async for text in stream.text_stream`, `await stream.get_final_message()`. `client.messages.create(..., stream=True)` returns only the event iterable and uses less memory. The SDK "raises a `ValueError` if a non-streaming request is expected to take longer than approximately 10 minutes"; passing `stream=True` or overriding `timeout` turns that error off. Large `max_tokens` without streaming risks idle-connection drops. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Two ways a stream fails.**

1. *An error event.* The API sends `event: error` with data such as `{"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}` (normally HTTP 529 outside a stream). With the Python SDK this surfaces as `anthropic.APIStatusError`. Its HTTP status is the stream's 200 or missing, so a status-specific `except` does not catch it. Check `e.type == "overloaded_error"` (or `e.error_code`). ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors), [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
2. *A dropped connection.* No error event is sent. In Python the SDK error table lists `httpx2.TransportError` for "A connection that drops or stalls in mid-stream" (`httpx2` is the SDK's HTTP library). `APIConnectionError` covers failures before a response arrives. The PHP row of the same table says a server-closed connection ends the stream with no error, and tells you to check that a `message_stop` event arrived. ([errors](https://platform.claude.com/docs/en/api/errors)) The content team's rule from that: a stream that ends without `message_stop` has failed.

**Recovering a cut-off stream.** Capture what was received, then continue. For Claude 4.5 and earlier, put the partial text in an assistant message. For Claude 4.6 and later, send a user message such as "Your previous response was interrupted and ended with [previous_response]. Continue from where you left off." The docs' best practice: "Tool use and thinking blocks cannot be partially recovered. You can resume streaming from the most recent text block." ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) So a half-built `tool_use` is discarded and the request is made again. (The "discard and re-request" wording is team advice.)

### 3.14 Validating tool input, `tool_choice` and parallel calls (added 2026-11, deepening)

**Tool definition fields.** `name` must match `^[a-zA-Z0-9_-]{1,128}$`. Then `description`, and `input_schema` (a JSON Schema object). Optional `input_examples` must each be valid against `input_schema`; the API usually returns 400 for an invalid example, but with something like a `pattern` it may skip the check. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

**Strict mode.** Without it, "Claude might return incompatible types (`"2"` instead of `2`) or omit required fields". `strict: true` is a top-level key on the tool definition, next to `name`, `description` and `input_schema`. It uses grammar-constrained sampling. The guarantees: tool `input` follows `input_schema`, and the tool `name` is valid. The docs' example schema sets `"additionalProperties": false`. The `computer_toolset_20260801` and `browser_toolset_20260801` entries do not accept `strict`. ([strict-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use))

**Strict mode supports only a subset of JSON Schema.** Not supported: recursive schemas, `oneOf` (use `anyOf`), `not`, `minimum` / `maximum` / `multipleOf`, `minLength` / `maxLength`, array constraints beyond `minItems` 0 or 1, `additionalProperties` other than `false`, external `$ref`. "If you use an unsupported feature, you'll receive a 400 error with details." ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs); the last 12,853 characters of that page were not read.) So range checks still belong in your own code.

**Validate before you dispatch.** Team advice: even with `strict: true`, check the tool name against a registry, check business rules the schema subset cannot express (ranges, lengths), and return `is_error: true` with a message that names the bad field. A third-party validator such as the `jsonschema` package is common, but its docs were not opened. Sample 14 uses a small hand-written check instead.

**`tool_choice`** has four values. ([define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools))

| Value | Meaning |
|---|---|
| `auto` | Claude decides. The default when `tools` are given. |
| `any` | Claude must use one of the tools. |
| `tool` | Claude must use the named tool. |
| `none` | No tools. The default when no `tools` are given. |

With `any` or `tool`, "Claude doesn't emit a natural-language response or explanation before `tool_use` content blocks", and forced calls skip thinking. Changing `tool_choice` invalidates cached message blocks. **Warning:** on Claude Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1 and Mythos 5.1, `any` and `tool` return HTTP 400 `invalid_request_error` with `tool_choice: type "tool" and "any" are not supported for this model.` `auto` and `none` still work. The docs suggest `auto` plus strict tool use, or structured outputs. Manual extended thinking (`thinking: {type: "enabled"}`) also rejects `any` and `tool`. ([errors](https://platform.claude.com/docs/en/api/errors), [define-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)) This lesson's samples use `claude-sonnet-5-5`, so they would have to use `auto`.

**`disable_parallel_tool_use`** goes inside `tool_choice`, for example `tool_choice={"type": "any", "disable_parallel_tool_use": True}`. With `any` or `tool` it "means Claude calls exactly one tool". Parallel tool use is on by default. The page also shows `{ type: "auto", disable_parallel_tool_use: true }`, but the sentence that defines it for `auto` was not in what the brief read, so this lesson states only the `any` / `tool` meaning. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**Two parallel-call pitfalls from the same page.** (1) Putting each `tool_result` in a separate user message "teaches" Claude to avoid parallel calls. The right way is one user message holding all results. (2) If dependent calls arrive together and one fails because its prerequisite had not finished, return `is_error: true` with the natural error. Claude reissues it next turn. The page suggests the system prompt line "Only batch tool calls that are independent of each other." ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**A tool runner exists.** The SDK has `@beta_tool`, which builds the schema from the function signature and docstring, and `client.beta.messages.tool_runner(max_tokens=..., model=..., tools=[...], messages=[...])`, which runs the loop. Interview problems usually ask for the hand-written loop. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### 3.15 Token budgets and trimming history (added 2026-11, deepening)

- **Count before sending.** `client.messages.count_tokens(model=..., system=..., messages=[...])` returns an object with `input_tokens`. It accepts `tools`. The count "is an estimate". Server tools, the MCP connector, and `url` / `file` image or document sources are rejected with `invalid_request_error`. It is free but rate limited (RPM by tier: Start 5,000, Build 10,000, Scale 20,000), with limits separate from message creation. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **Tokenizer changes.** Claude 4.7 and later use a newer tokenizer that produces "approximately 30 percent more tokens" for the same text, so recount with the model you will use. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **Real usage after a call.** `message.usage` has `input_tokens` and `output_tokens`, and with caching also `cache_creation_input_tokens` and `cache_read_input_tokens`. Total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- **Server-side trimming (beta).** Strategy type `clear_tool_uses_20250919` in `context_management={"edits": [...]}`, on `client.beta.messages.create(..., betas=["context-management-2025-06-27"])`. Options: `trigger` (default 100,000 input tokens; may be `input_tokens` or `tool_uses`), `keep` (default 3 tool uses; "removes the oldest tool interactions first"), `clear_at_least`, `exclude_tools`, `clear_tool_inputs` (default `false`: only results are cleared). Cleared results become placeholder text. Clearing breaks the prompt cache, so use `clear_at_least`. The response reports `context_management.applied_edits` (`cleared_tool_uses`, `cleared_input_tokens`). ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing); the last 2,146 characters were not read.)
- **The rule any hand-written trimmer must respect.** Every `tool_use` block needs a matching `tool_result` in the very next user message, and breaking that gives the error that includes "tool_use ids were found without tool_result blocks immediately after". So drop or summarise a whole assistant `tool_use` message together with its result message, never one half. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- **Thinking blocks.** If you resend history, "`thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified" (400 `invalid_request_error`). "Pass back every `thinking` and `redacted_thinking` block from the assistant turn exactly as received". This matters when you filter content blocks by type. ([errors](https://platform.claude.com/docs/en/api/errors))
- **Team advice for a trimming drill:** work on whole turns, always keep the first user message, keep thinking blocks unmodified, and check size with the count endpoint or `usage`.

### 3.16 Robust JSON extraction (added 2026-11, deepening)

Sample 5 slices from the first `{` to the last `}`. A sturdier tool is `json.JSONDecoder().raw_decode(s)`: "Decode a JSON document from s (a `str` beginning with a JSON document) and return a 2-tuple of the Python representation and the index in s where the document ended. This can be used to decode a JSON document from a string that may have extraneous data at the end." ([json](https://docs.python.org/3/library/json.html)) **What could not be verified:** the page documents `JSONDecodeError` under `decode(s)`, not under `raw_decode`, and the brief did not confirm that `raw_decode` takes a start index. So Sample 15 slices the string (`text[start:]`) so that it "begins with a JSON document", and it catches `ValueError`, the documented parent class of `JSONDecodeError`. Check in an interpreter exactly what `raw_decode` raises.

Other verified facts:

- `JSONDecoder(strict=False)` allows control characters (codes 0 to 31, including tab, newline, carriage return and `\0`) inside strings. The default is `True`. `json.loads` itself does not list a `strict` parameter in its signature. ([json](https://docs.python.org/3/library/json.html))
- JSON Lines: the `json` docs mention it only as the CLI option `--json-lines` ("Parse every input line as separate JSON object", added 3.8). There is no library API. Reading a `.jsonl` file is one `json.loads(line)` per line. ([json](https://docs.python.org/3/library/json.html))
- **Structured outputs.** The request carries the schema as `output_config.format` with `type: "json_schema"`. In Python: `client.messages.parse(model=..., max_tokens=..., messages=[...], output_format=ContactInfo)`, where `ContactInfo` is a Pydantic `BaseModel`. The SDK sends the transformed schema, validates the response, and returns the object in `response.parsed_output`. Use nested models, not `dict`: "The SDK sends a `dict` field as an object with empty `properties`, so Claude can only return `{}` for it." For raw schemas use `transform_schema()` from `anthropic`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- **Prefill is gone on new models.** Claude 4.6 and later reject a last assistant message with 400 `invalid_request_error` ("This model does not support assistant message prefill. The conversation must end with a user message."). The docs point to structured outputs, system prompt instructions or `output_config.format`. So "prefill `{` to force JSON" is not an option there. ([errors](https://platform.claude.com/docs/en/api/errors))
- **Truncated JSON.** A `max_tokens` stop cuts the text at the limit. For an incomplete `tool_use` the docs say retry with a higher `max_tokens`. They do not repair cut-off JSON text. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

**Order of preference** (team advice): structured outputs or strict tools when available. Else `raw_decode` from the first `{`. Else one re-ask that includes the parse error text. Repair tricks (strip fences, trailing commas) only as a last resort, and log them. "Repair or re-ask" is a design choice. Say which you pick, and why.

### 3.17 Testing, typing and generic Python screen topics (added 2026-11, deepening)

**Testing async code with mocks.**

- `unittest.mock.AsyncMock` is "an asynchronous version of `MagicMock`... the result of a call is an awaitable." After awaiting: if `side_effect` is a function, the call returns its result (a function that raises, raises). If it is an exception, that is raised. If it is an iterable, the call returns the next value, and "if the sequence of result is exhausted, `StopAsyncIteration` is raised immediately". With no `side_effect`, it returns `return_value`. Assertions: `assert_awaited_once_with(...)` (an example failure text: `AssertionError: Expected mock to have been awaited once. Awaited 2 times.`) and the attribute `await_count`. ([unittest.mock](https://docs.python.org/3/library/unittest.mock.html))
- `patch()` on an async function installs an `AsyncMock` automatically (since 3.8). Useful for a fake `client.messages.create`. (Same source.) The brief did not say what happens when an iterable `side_effect` holds exception objects, so Sample 16 uses a function.
- `@pytest.mark.parametrize("test_input,expected", [("3+5", 8), ("2+4", 6), ("6*9", 42)])` runs the test once per tuple. `pytest.param("6*9", 42, marks=pytest.mark.xfail)` marks one case. Stacking two `parametrize` decorators runs all combinations. ([pytest parametrize](https://docs.pytest.org/en/stable/how-to/parametrize.html))
- pytest-asyncio: mark an `async def` test with `@pytest.mark.asyncio` so it can `await`. "If no asyncio mode is specified, the mode defaults to strict". Set `asyncio_mode = auto` in config or pass `--asyncio-mode=...` (the command line wins). The meaning of each mode is given in 3.18 and in the concepts page (strict mode runs only marked tests; auto mode adds the marker to every async test). Only the install command and the package versions were not on the pages read. ([pytest-asyncio](https://pytest-asyncio.readthedocs.io/en/stable/), [configuration](https://pytest-asyncio.readthedocs.io/en/stable/reference/configuration.html))
- Faking the SDK's HTTP layer is harder than faking the client object. The SDK uses `httpx2`, so mocking tools that patch `httpx` (`respx`, `pytest-httpx`) "do not see the SDK's requests by default"; call `httpx2.alias_httpx()` once at startup. For drills, fake the client object itself, as Sample 1 does. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Typing signals.** `class Proto(Protocol): def meth(self) -> int: ...` defines a structural type. `Callable` "cannot express complex signatures such as functions that take a variadic number of arguments, overloaded functions, or functions that have keyword-only parameters", but a `Protocol` with `__call__()` can. Every type is a subtype of `object`; "unlike `Any`, the reverse is not true". The SDK's own request parameters are `TypedDict`s and its responses are Pydantic models. ([typing](https://docs.python.org/3/library/typing.html), [sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Complexity facts for a Big-O sentence.** `list.append` is amortized O(1). `list.pop(k)` and `list.insert(k, x)` are O(n - k) (O(n) at index 0). `x in list` is O(n). `x in set` is O(1) on average, O(n) worst case. `dict[key]` and `dict.get(key)` are O(1) on average, O(n) worst case when all keys collide. The docs recommend `collections.deque` for adding and removing at both ends. ([time-complexity](https://docs.python.org/3/builtins/time-complexity.html))

**Warm-ups worth ten minutes each** (team advice for which to practise; the facts are sourced):

- Sliding window of recent messages: `collections.deque(maxlen=N)`. When a bounded deque is full, adding items discards "a corresponding number of items... from the opposite end". Appends and pops at either end are O(1). Indexing is O(1) at the ends but O(n) in the middle. ([collections](https://docs.python.org/3/library/collections.html))
- Frequency count: `Counter(...).most_common(n)`, with ties in first-seen order (`Counter('abracadabra').most_common(3)` gives `[('a', 5), ('b', 2), ('r', 2)]`). Grouping: `defaultdict(list)`, a `dict` subclass that overrides one method and adds one writable instance variable. ([collections](https://docs.python.org/3/library/collections.html))
- A generator that yields chunks. Generators are written like functions but use `yield`; "Each time `next()` is called on it, the generator resumes where it left off (it remembers all the data values and which statement was last executed)". `sum(i*i for i in range(10))` gives 285. ([tutorial](https://docs.python.org/3/tutorial/classes.html))
- A timing context manager. `@contextlib.contextmanager` turns a generator with one `yield` (acquire before, release in `finally`) into a `with` manager. `@asynccontextmanager` does the same for `async with` and "must be applied to an asynchronous generator function". `contextlib.suppress(*exceptions)` ignores listed exceptions. `AsyncExitStack` combines sync and async managers. ([contextlib](https://docs.python.org/3/library/contextlib.html))
- A retry decorator with `functools.wraps` (opened 2026-11-27). `functools.wraps(wrapped, assigned=WRAPPER_ASSIGNMENTS, updated=WRAPPER_UPDATES)` is "a convenience function for invoking `update_wrapper()` as a function decorator when defining a wrapper function". By default it copies `__module__`, `__name__`, `__qualname__`, `__annotations__`, `__type_params__` (3.12) and `__doc__`, updates the wrapper's `__dict__`, and adds a `__wrapped__` attribute that points to the original. Without it "the metadata of the returned function will reflect the wrapper definition rather than the original". The docs' decorator shape is `def my_decorator(f):`, then `@wraps(f)` on `def wrapper(*args, **kwds):` which returns `f(*args, **kwds)`, then `return wrapper`. After decoration `example.__name__` is `'example'` and `example.__doc__` is `'Docstring'`. The page has no retry decorator: a retry decorator is this shape plus a loop (team advice), shown in Sample 19. ([functools](https://docs.python.org/3/library/functools.html))

**Worked warm-ups (added 2026-11, deepening).** Sample 17 gives a chunking generator, a timing context manager and a sliding window, each with an expected output and one failure mode. Sample 19 gives the retry decorator. Practise them on a timer, ten minutes each.

**Type hints: model them, do not just state them (added 2026-11, deepening).** Sample 7 now carries type hints, including a `Protocol` with `__call__` for the injected `sleep`. That is the case the typing docs name: `Callable` "cannot express complex signatures such as functions that take a variadic number of arguments, overloaded functions, or functions that have keyword-only parameters", but a `Protocol` with `__call__()` can. For the simple injected clock, `Callable[[], float]` is enough. The brief did not read a type checker's docs, so the hints in Sample 7 were not checked by one; run `mypy` or `pyright` yourself if you have it. ([typing](https://docs.python.org/3/library/typing.html))

**Pytest fixtures: a fresh fake per test (added 2026-11-27, deepening).** See 3.18 and Sample 18.

**Review checklist for the timed round** (team advice): type hints on public functions, small pure helpers, no bare `except:`, timeouts on every await that touches the network, logging with request ids, and a Big-O sentence for any loop over messages.

### 3.18 pytest fixtures: a fresh fake per test (added 2026-11-27, deepening)

A **fixture** is a function that builds something a test needs, such as a fake client or a fake clock. pytest hands it to the test for you. (Facts below: [pytest fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html), read as a processed summary.)

- **Declare** one with the `@pytest.fixture` decorator on a function, for example `@pytest.fixture` then `def first_entry(): return "a"`.
- **Request** one by argument name. Test functions "request fixtures they require by declaring them as arguments", and pytest "searches for fixtures that have the same names as those parameters" (docs example: `def test_fruit_salad(fruit_bowl):`).
- **Teardown** with `yield`. The docs list `yield` fixtures as the recommended option: they `yield` instead of `return`, and "any teardown code for that fixture is placed *after* the `yield`". Docs example: `user = mail_admin.create_user()`, `yield user`, `mail_admin.delete_user(user)`.
- **Scope** decides how long one fixture value lives. Allowed values are `function`, `class`, `module`, `package` and `session`. The default is `function`: the fixture is destroyed at the end of each test. `module` lasts until the last test in the module; `session` until the end of the test session. The docs' session example (`@pytest.fixture(scope="session") def smtp_connection():`) comments that "the returned fixture value will be shared for all tests requesting it".
- **Async fixtures are different.** In pytest-asyncio strict mode, only async fixtures decorated with `@pytest_asyncio.fixture` are handled. A plain `@pytest.fixture` on an `async def` is not. ([pytest-asyncio concepts](https://pytest-asyncio.readthedocs.io/en/stable/concepts.html)) Sample 18 uses a plain, synchronous fixture for this reason.

**Failure mode: shared state.** Suppose you write `CLOCK = FakeClock()` at the top of the test file and every test uses `CLOCK`. The first test appends to `CLOCK.sleeps`. The second test sees those leftovers, so it passes or fails depending on test order. A fixture with the default `function` scope builds a new `FakeClock()` for each test, so nothing leaks. A `module` or `session` scope on a stateful fake brings the same leak back, because the one object is shared ("shared for all tests requesting it"). Reserve wide scopes for costly, read-only setup. The two failure modes are the content team's reading of the scope facts above (resources.md section 7).

**What the docs did not give.** `autouse`, `conftest.py` sharing, fixture finalization order and async fixture examples were not taken from the page. Look them up before using them.

---

## 4. Architecture and execution flow

### Diagram: where the five problem types sit in one agent

```mermaid
flowchart TD
    A[Start: messages = one user task] --> B{Turn cap reached?}
    B -- yes --> Z1[Stop. Report 'max_turns'. LOOPS]
    B -- no --> C[Call the model. RETRIES wrap this call]
    C --> D{stop_reason?}
    D -- end_turn --> Z2[Return the final text]
    D -- max_tokens / refusal / other --> Z3[Stop. Report the reason. Not a final answer]
    D -- tool_use --> E[Collect every tool_use block]
    E --> F[Run each tool with a timeout. ASYNC]
    F --> G[Build one tool_result per block. is_error on failure. TOOL HANDLING]
    G --> H[Append assistant message: response.content unchanged]
    H --> I[Append ONE user message: all tool_result blocks first]
    I --> B
    Z2 --> P[If the answer should be JSON: extract and json.loads. PARSING]
```

### Diagram: one interview round on a clock

```text
A 30-minute drill (content team advice, not from the docs)

 0-3   Restate the problem. Ask about edge cases.
 3-6   State the plan and its cost. Say which stop reasons and failures you will handle.
 6-18  Write the first working version. Talk while typing.
18-24  Test with the fake client: one happy input, one failing input.
24-28  Fix what the test showed.
28-30  Say what you would add with more time.
```

### Step by step: what happens inside one hardened turn

1. **The loop checks its turn cap.** If the cap is reached, it stops and says so. A stopping condition such as a maximum number of iterations keeps control. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
2. **The loop calls the model.** A retry wrapper sits around this call. Retryable failures (timeouts, 408, 409, 429, 5xx) are tried again after a wait. Other failures are raised at once. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
3. **The loop reads `stop_reason`.** Only `tool_use` continues the loop. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
4. **If `stop_reason` is `max_tokens`,** the reply was cut off. If the last block is an incomplete `tool_use`, the docs' fix is to retry the request with a higher `max_tokens`. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
5. **The loop collects every `tool_use` block,** not only the first. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
6. **Each tool runs under a time limit.** Read-only tools can run together with `asyncio.gather`. A semaphore caps how many run at once. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use), [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))
7. **Each outcome becomes a `tool_result`.** A success carries the result as a string. A failure, a timeout, an unknown tool name or a skipped call carries `is_error: true` and an instructive message. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
8. **The loop appends the assistant message,** with `response.content` unchanged. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
9. **The loop appends one user message** holding all the `tool_result` blocks and no text before them. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
10. **Back to step 1.**
11. **After the loop, if the final answer should be data,** the code pulls the JSON out of the text and parses it. A `JSONDecodeError` is caught and turned into a clear message. ([json](https://docs.python.org/3/library/json.html))

### Added 2026-11, deepening: three more diagrams and the extra steps they imply

**Diagram: circuit breaker states** ([Azure circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker))

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open: failures exceed threshold in the time window
    Open --> HalfOpen: time-out timer ends
    HalfOpen --> Closed: probe calls succeed, counter resets
    HalfOpen --> Open: any probe fails, timer restarts
```

**Diagram: one stream, and where each failure shows up** ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming), [errors](https://platform.claude.com/docs/en/api/errors))

```text
message_start
  content_block_start (index 0)
    content_block_delta ... (text_delta or input_json_delta, many)
  content_block_stop  (index 0)   <- parse the accumulated partial_json HERE
message_delta (stop_reason, cumulative usage)
message_stop                      <- if this never arrives, the stream failed

event: error      -> APIStatusError, check e.type == "overloaded_error"; SDK does not retry
connection drops  -> no event; httpx2.TransportError in Python; no message_stop
```

**Diagram: worker pool with back-pressure** ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

```text
producer --await put()--> [ Queue(maxsize=N) ] --await get()--> worker 1 \
 (blocks when full)                                             worker 2  > try: handle  finally: task_done()
                                                                worker 3 /
after the last put: await queue.join() -> cancel workers -> gather(..., return_exceptions=True)
```

**Extra steps inside the hardened turn** (these slot into the eleven steps above):

- **Before step 2,** count tokens if the history may be large, and trim whole turns only (3.15). A client-side token bucket can pace the call (3.11).
- **Inside step 2,** the retry wrapper reads `x-should-retry` and `retry-after`, adds jitter, and stops at a total deadline. A breaker can refuse the call at once if the service is known to be down (3.9, 3.11).
- **Before step 6,** validate each `tool_use` input: tool name in the registry, required fields present, business rules hold. A failure becomes an `is_error` result (3.14).
- **Inside step 6,** a side-effecting tool is called with an idempotency key (3.10).
- **If you stream,** accumulate `partial_json` per block `index`, parse at `content_block_stop`, and treat a missing `message_stop` as failure (3.13).

---

## 5. Small working example

Six short samples. Sample 1 is the practice kit. Samples 2 to 5 each solve one problem type. Sample 6 is a broken loop for you to read. Samples 7 to 19 (added 2026-11, deepening) go deeper: retry with jitter, idempotency, circuit breaker, token bucket, worker pool, `asyncio.wait`, stream assembly, validation and trimming, robust JSON extraction, and tests (Sample 16), then three generic warm-ups (Sample 17: generator, context manager, sliding window), a pytest fixture (Sample 18) and a retry decorator with `functools.wraps` (Sample 19). Lab Steps 9 to 18 practise them.

All samples are **learning prototypes**. The fake client and all the sample code were written by the content team. The brief has no official code for them. Where a sample follows an official pattern, the source is named.

### Sample 1 — the fake client (learning prototype)

Save this as `fake.py`. The other samples import from it.

```python
class Block:
    """A tiny object with whatever fields you give it."""
    def __init__(self, **fields):
        self.__dict__.update(fields)

class FakeMessages:
    def __init__(self, script):
        self.script = list(script)      # the replies, in order
        self.last_messages = None       # what the loop sent on its latest call

    def create(self, **kwargs):
        self.last_messages = kwargs["messages"]
        return self.script.pop(0)       # IndexError here = the loop called too often

class FakeClient:
    def __init__(self, script):
        self.messages = FakeMessages(script)

def reply(stop_reason, *blocks):
    return Block(stop_reason=stop_reason, content=list(blocks))
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team from the description in the brief, section 7. Not from the docs.

**What each important part does**

- `Block` stands in for both a response and a content block. `self.__dict__.update(fields)` turns each keyword you pass into an attribute. So `Block(type="text", text="hi").text` gives `"hi"`. Your loop reads `.stop_reason`, `.content`, `.type`, `.id`, `.name` and `.input`, the same names as the real response. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- `FakeMessages.create(**kwargs)` accepts the same keyword arguments as the real call and ignores most of them.
- `self.script.pop(0)` returns the next scripted reply. If the script is empty, Python raises `IndexError`. That is useful: it tells you the loop made more calls than you planned.
- `self.last_messages` keeps the `messages` list the loop sent, so that a test can inspect it.
- `FakeClient` exists only so that `client.messages.create(...)` reads exactly like the real client. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### Sample 2 — the loop, written from memory (learning prototype)

Problem as an interviewer might put it: "Write an agent loop. It must handle several tool calls in one reply, a failing tool, and it must never run for ever."

```python
import json
from fake import Block, FakeClient, reply

MODEL = "claude-sonnet-5-5"   # the fake ignores it; a real client would not

def add(a, b):
    return a + b

TOOLS = {"add": add}

def run_tool(name, tool_input):
    if name not in TOOLS:
        raise ValueError(f"Unknown tool '{name}'. Available tools: {sorted(TOOLS)}")
    return TOOLS[name](**tool_input)

def run_agent(client, tool_defs, task, max_turns=5):
    messages = [{"role": "user", "content": task}]
    for _ in range(max_turns):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tool_defs, messages=messages)
        if response.stop_reason != "tool_use":
            text = next((b.text for b in response.content if b.type == "text"), "")
            return response.stop_reason, text
        results = []
        for block in response.content:
            if block.type != "tool_use":
                continue
            try:
                out = {"content": json.dumps(run_tool(block.name, block.input))}
            except Exception as exc:
                out = {"content": f"{type(exc).__name__}: {exc}", "is_error": True}
            results.append({"type": "tool_result", "tool_use_id": block.id, **out})
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    return "max_turns", ""

client = FakeClient([
    reply("tool_use", Block(type="tool_use", id="t1", name="add", input={"a": 2, "b": 3}),
                      Block(type="tool_use", id="t2", name="nope", input={})),
    reply("end_turn", Block(type="text", text="The sum is 5.")),
])
print(run_agent(client, [], "Add 2 and 3"))
print(client.messages.last_messages[-1])
```

Not run by the content team — you will run and verify it in the lab.

Based on the loop steps in the docs and on the 2.2 lesson's loop. The turn cap, the returned stop reason and the fake client are content team additions. Source for the steps: [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)

**What each important part does**

- `TOOLS` maps a tool name to a function. `run_tool` is the dispatcher from 2.2. An unknown name raises `ValueError` with a message that lists the real tool names, so the model can correct itself. Instructive error text is the docs' advice. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- `for _ in range(max_turns)` is the hard stop. If the cap runs out, the function returns `"max_turns"`, so the caller can tell a capped run from a finished one. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
- `if response.stop_reason != "tool_use"` is the only exit test. The function returns the stop reason **with** the text. The caller must check it. `max_tokens` and `refusal` are not final answers. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
- The inner `for` visits every block and skips those that are not `tool_use`. So two tool calls in one reply both get handled. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- The `try` / `except` turns any tool failure into `is_error: True`. The `results.append` line is outside the `try`, so every block gets exactly one result, pass or fail. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- `tool_use_id` is `block.id`, never `block.name`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- The two appends are in the required order: assistant message with `response.content` unchanged, then one user message with only `tool_result` blocks. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- The script at the bottom is your "one failing input". Its first reply holds a good call (`t1`) and a call to a tool that does not exist (`t2`).

**What to check in the lab.** The content team expects the first print to show `('end_turn', 'The sum is 5.')`. It expects the second print to show a user message with two `tool_result` blocks: `t1` with content `5`, and `t2` with `is_error` true. These are expectations, not measured results.

### Sample 3 — run tool calls together, with a time limit (learning prototype)

Problem: "The model asked for three read-only lookups at once. Run them together. One may hang and one may fail. The model must still get three answers."

```python
import asyncio, json

def error(block, text):
    return {"type": "tool_result", "tool_use_id": block.id, "content": text, "is_error": True}

async def run_one(block, tools, sem, limit):
    try:
        if block.name not in tools:
            raise ValueError(f"Unknown tool '{block.name}'. Available: {sorted(tools)}")
        async with sem:
            async with asyncio.timeout(limit):
                value = await tools[block.name](**block.input)
        return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(value)}
    except TimeoutError:
        return error(block, f"Timed out after {limit}s. Try a narrower request.")
    except Exception as exc:
        return error(block, f"{type(exc).__name__}: {exc}")

async def run_tools(content, tools, limit=2, max_at_once=3):
    sem = asyncio.Semaphore(max_at_once)
    calls = [b for b in content if b.type == "tool_use"]
    done = await asyncio.gather(
        *(run_one(b, tools, sem, limit) for b in calls), return_exceptions=True)
    return [r if isinstance(r, dict) else error(b, f"Not executed: {r!r}")
            for b, r in zip(calls, done)]
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team. The timeout placement follows the official timeout pattern (`try:` around `async with asyncio.timeout(...)`, then `except TimeoutError:`). The error-result shape follows the official JSON example. Sources: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)

**What each important part does**

- `tools` here maps names to **coroutine functions** (`async def`), because the code awaits them.
- `error(...)` builds a failed `tool_result`. One helper keeps all failures in the same shape. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- `async with sem:` lets at most `max_at_once` tools run at the same time. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))
- `async with asyncio.timeout(limit):` gives each tool its own limit. It sits inside the semaphore block, so time spent waiting for a free slot does not count against the limit. That placement is a design choice by the content team. Say your choice out loud in an interview.
- `except TimeoutError` is outside the `async with asyncio.timeout(...)`. That is the only place it can be caught. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `except Exception` does **not** catch `asyncio.CancelledError`, because that class subclasses `BaseException`. This is on purpose. A cancellation must pass through. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `asyncio.gather(..., return_exceptions=True)` runs the calls together and puts any stray exception in the result list instead of raising it. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- The last line pairs each call with its outcome using `zip`. It relies on `gather` returning results in the order the awaitables were passed. The docs say: "The order of result values corresponds to the order of awaitables in aws." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) If an outcome is not a dictionary, it becomes an error result. So the output always has one `tool_result` per `tool_use` block. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**To try it in the lab,** write two coroutine tools, one that awaits `asyncio.sleep(0.1)` and returns a value and one that awaits `asyncio.sleep(10)`. Build three `Block` objects, one of them with an unknown name, and call `asyncio.run(run_tools(blocks, tools))`. The content team expects three results in input order: one success, one timeout error, one unknown-tool error. Not measured.

### Sample 4 — retry with backoff (learning prototype)

Problem: "Write a function that calls an unreliable async function. Retry on rate limits and server errors. Do not retry bad requests. Make it testable."

```python
import asyncio

RETRYABLE_CODES = {408, 409, 429}

class ApiError(Exception):
    """Stand-in for a real API error that carries an HTTP status code."""
    def __init__(self, status_code):
        super().__init__(f"HTTP {status_code}")
        self.status_code = status_code

def is_retryable(exc):
    if isinstance(exc, TimeoutError):
        return True
    code = getattr(exc, "status_code", None)
    return code is not None and (code in RETRYABLE_CODES or code >= 500)

async def call_with_retry(call, max_attempts=3, base_delay=0.5, sleep=asyncio.sleep):
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            if not is_retryable(exc) or attempt == max_attempts:
                raise
            await sleep(base_delay * 2 ** (attempt - 1))

async def main():
    waits, outcomes = [], [ApiError(429), ApiError(500), "ok"]
    async def fake_sleep(seconds):
        waits.append(seconds)
    async def flaky():
        item = outcomes.pop(0)
        if isinstance(item, Exception):
            raise item
        return item
    print(await call_with_retry(flaky, sleep=fake_sleep), waits)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team. The set of retryable failures and the three-attempt default copy the Anthropic SDK's documented defaults. Source: [sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)

**What each important part does**

- `ApiError` is a practice stand-in. In the real SDK, `APIStatusError` carries `status_code` and `response`, and a timeout raises `APITimeoutError`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `is_retryable` holds the whole policy in one place: timeouts, 408, 409, 429 and any 5xx. A 400 returns `False`, so bad input is never retried. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `for attempt in range(1, max_attempts + 1)` caps the attempts. Three attempts in all matches the SDK default. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `raise` with no argument re-raises the same exception. It runs when the error is not retryable, or when the attempts are used up.
- `base_delay * 2 ** (attempt - 1)` is the exponential backoff: 0.5 seconds, then 1 second.
- `sleep=asyncio.sleep` is the injected sleep function. Real runs wait. The test passes `fake_sleep`, which records the wait and returns at once. (Brief, section 7, team advice.)
- `await sleep(...)` and never `time.sleep(...)`. A blocking sleep inside a coroutine is one of the typical planted async bugs. (Brief, section 7, team advice.)

**What to check in the lab.** The content team expects the output `ok [0.5, 1.0]`. Not measured.

**What this prototype leaves out.** It has no jitter and no cap on total time, both of which are on the checklist in 3.7. It also does not read a `retry-after` header, which the SDK does. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) Sample 7 (added 2026-11, deepening) adds jitter, a total-time budget and `retry-after`. In an interview, build Sample 4 first, then say you would add those.

### Sample 5 — pull JSON out of messy model text (learning prototype)

Problem: "The model was asked for a JSON object. Sometimes it wraps it in a sentence or a code fence. Sometimes the JSON is broken. Return the data, or a message we can send back to the model."

```python
import json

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

FENCE = "`" * 3
samples = [
    'Here you go: {"city": "Pune", "days": 3} Hope that helps.',
    FENCE + 'json\n{"city": "Pune", "days": 3}\n' + FENCE,
    '{"city": "Pune", "days": 3,}',
    '{"city": "Pune", "da',
]
for sample in samples:
    print(extract_json(sample))
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team from the documented behaviour of `json.loads` and `JSONDecodeError`. Source: [json](https://docs.python.org/3/library/json.html)

**What each important part does**

- `text.find("{")` gives the position of the first opening brace, or `-1` if there is none. `text.rfind("}")` gives the position of the last closing brace. Everything between them is the candidate JSON. This drops prose and code fences on both sides.
- The first `if` handles "no object at all" and "cut off before the closing brace".
- `json.loads(...)` does the real parsing. ([json](https://docs.python.org/3/library/json.html))
- `except json.JSONDecodeError as exc` catches invalid JSON. The message uses `exc.msg`, `exc.lineno` and `exc.colno`, so the model is told where the fault is. ([json](https://docs.python.org/3/library/json.html))
- The function returns a pair and never raises. The caller decides what to do with the error: send it back to the model, retry once, or give up. (Brief, section 7, team advice.)
- `FENCE` builds the three-backtick code fence in code, only so that this lesson's own formatting does not break.

**What to check in the lab.** The content team expects the first two samples to return the dictionary, and the last two to return an error message. Which exact message each broken sample gives is for you to observe. Not measured.

**Known limits.** It finds objects, not arrays. A stray `{` or `}` in the surrounding prose defeats it (Sample 15 handles that case). A truncated reply should really be detected earlier, from `stop_reason == "max_tokens"`. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

### Sample 6 — a broken loop to read (learning prototype, deliberately wrong)

This is the "fix the broken agent loop" task. It reuses `MODEL` and `run_tool` from Sample 2. Cover the table below it. Give yourself five minutes. Find as many faults as you can.

```python
def run_agent_broken(client, tool_defs, task):
    messages = [{"role": "user", "content": task}]
    while True:
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tool_defs, messages=messages)
        if response.stop_reason == "end_turn":
            return response.content[0].text
        block = next(b for b in response.content if b.type == "tool_use")
        result = run_tool(block.name, block.input)
        messages.append({"role": "assistant", "content": [
            {"type": "text", "text": "Here is the result:"},
            {"type": "tool_result", "tool_use_id": block.name, "content": str(result)},
        ]})
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the list of typical planted bugs in the brief, section 7. Do not copy this code.

| # | Fault | Rule it breaks |
|---|---|---|
| 1 | `while True` with no counter. | Keep a stopping condition such as a maximum number of iterations. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) |
| 2 | Exits only on `end_turn`. Any other stop reason, such as `max_tokens` or `refusal`, falls through into the tool code. | Stop reasons have different meanings. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) |
| 3 | `next(...)` handles only the first `tool_use` block. | One `tool_result` per `tool_use` block. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)) |
| 4 | No `try` / `except` around `run_tool`. An unknown tool name or a failing tool crashes the loop, and `is_error` is never set. | Return a result "even if the tool failed", with `is_error: true`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) |
| 5 | `response.content` is never appended. | Add the response `content` unchanged as an `assistant` message. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) |
| 6 | The results are appended with the `assistant` role. | `tool_result` blocks go in a `user` message. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) |
| 7 | A text block comes before the `tool_result`. | `tool_result` blocks first, text after. Text before causes a 400 error. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) |
| 8 | `tool_use_id` is set to `block.name`. | `tool_use_id` is the `id` of the `tool_use` block. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) |

One caution about practising this with the fake client. The fake does not enforce the API's rules, so faults 5 to 8 will not raise a 400 error there. You catch them by inspecting `client.messages.last_messages`, or by reading the code against the rules. That is also how you catch them in an interview.

**A fixing order for when the clock is running** (content team advice): first the shape of the two appended messages (faults 5 to 8), because those break every run. Then every block answered (3 and 4). Then the exits (1 and 2). Say the order out loud.

---

## 5B. Deeper samples (added 2026-11, deepening)

All of these are **learning prototypes**, written by the content team, runnable with the standard library alone (Samples 16 and 18 also need pytest and pytest-asyncio). They inject the clock, the sleep and the random source, so a test runs instantly. Expected outputs are expectations, not measured results.

### Sample 7 — retry with jitter, `retry-after` and a total budget (learning prototype)

Problem: "Extend your retry so that it honours `retry-after`, spreads retries with jitter and never runs past a deadline."

```python
import asyncio, random, time
from typing import Awaitable, Callable, Protocol, TypeVar

T = TypeVar("T")

class Sleeper(Protocol):
    """Structural type for the injected sleep: awaitable, one positional float."""
    def __call__(self, seconds: float, /) -> Awaitable[None]: ...

def retry_after_seconds(exc: Exception) -> float | None:
    headers = getattr(getattr(exc, "response", None), "headers", None) or {}
    value = headers.get("retry-after")
    try:
        return float(value) if value is not None else None
    except ValueError:
        return None          # the HTTP-date form is not parsed here

async def call_with_budget(call: Callable[[], Awaitable[T]],
                           is_retryable: Callable[[Exception], bool], *,
                           max_attempts: int = 4, base: float = 0.5, cap: float = 8.0,
                           budget: float = 30.0, sleep: Sleeper = asyncio.sleep,
                           now: Callable[[], float] = time.monotonic,
                           rng: Callable[[float, float], float] = random.uniform) -> T:
    deadline = now() + budget
    for attempt in range(1, max_attempts + 1):
        try:
            return await call()
        except Exception as exc:
            if not is_retryable(exc) or attempt == max_attempts:
                raise
            delay = rng(0, min(cap, base * 2 ** (attempt - 1)))
            hinted = retry_after_seconds(exc)
            if hinted is not None:
                delay = max(hinted, delay)
            if now() + delay > deadline:
                raise                    # the wait would pass the budget
            await sleep(delay)

class Err(Exception):
    def __init__(self, code, headers=None):
        super().__init__(f"HTTP {code}")
        self.status_code = code
        self.response = type("R", (), {"headers": headers or {}})()

async def main():
    outcomes, waits = [Err(429, {"retry-after": "3"}), Err(500), "ok"], []
    async def call():
        item = outcomes.pop(0)
        if isinstance(item, Exception):
            raise item
        return item
    async def fake_sleep(seconds):
        waits.append(seconds)
    retryable = lambda e: e.status_code in {408, 409, 429} or e.status_code >= 500
    print(await call_with_budget(call, retryable, sleep=fake_sleep,
                                 now=lambda: 0.0, rng=lambda lo, hi: hi), waits)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team from the full-jitter shape in resources.md section 7 (team judgement). The `retry-after` rule and the header read follow [rate-limits](https://platform.claude.com/docs/en/api/rate-limits); `random.uniform` is used the same way in the official queue sample ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html)).

**What each important part does**

- `retry_after_seconds` reads the header from `exc.response.headers`. `APIStatusError` carries `response`, so this shape matches the real SDK error. ([errors](https://platform.claude.com/docs/en/api/errors)) If the value is not a number (the HTTP-date form), it returns `None`. A fully general version would parse the date too. ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After))
- `rng(0, min(cap, base * 2 ** (attempt - 1)))` is full jitter: a random wait between zero and a growing, capped ceiling.
- `max(hinted, delay)` never waits less than the server asked.
- `now() + delay > deadline` is the total-time budget. It checks before sleeping, so the function never starts a wait it cannot finish.
- `sleep`, `now` and `rng` are parameters. The test uses `rng=lambda lo, hi: hi` (always the ceiling) and a fixed clock, so the output is fixed.
- The type hints (added 2026-11, deepening): `Callable[[], Awaitable[T]]` says `call` takes nothing and returns something awaitable, and `T` ties the return type to what `call` produces. `Sleeper` is a `Protocol` with `__call__`, the structural type the typing docs describe; any awaitable-returning function with one positional float fits, so `asyncio.sleep` and a fake both pass. ([typing](https://docs.python.org/3/library/typing.html)) The `/` marks the parameter as positional-only so the parameter name does not matter. This is the content team's typing, not checked by a type checker. The Python version needed for `float | None` is not in the brief; the lesson already requires 3.11 or newer.
- `is_retryable` is also a parameter here. It must say no to a spend-cap 429 (`enforced_spend_limit_reached`), which keeps failing. This sample's `retryable` lambda does not look at the error code; a real one should. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**What to check in the lab.** The content team expects `ok [3.0, 1.0]`: the first wait is raised from 0.5 to the hinted 3.0; the second is 1.0. Then pass `budget=1.0` and a fixed clock of `0.0`. The first wait of 3.0 passes the deadline, so the 429 should be raised at once with no sleep. Not measured.

**Know the limits.** Wrap the SDK and your own retry together and the attempts multiply (section 6). Your own wrapper belongs around tools, or around a client built with `max_retries=0`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### Sample 8 — idempotency keys: network retry versus model re-issue (learning prototype)

Problem: "A write tool may be called twice. How do you stop two writes?"

```python
from fake import Block

def key_by_id(block):
    return f"{block.id}:{sorted(block.input.items())}"

def key_by_args(block):
    return f"{block.name}:{sorted(block.input.items())}"

class Service:
    """Stand-in for a downstream service that honours an idempotency key."""
    def __init__(self):
        self.saved, self.executions = {}, 0
    def write(self, key, payload):
        if key not in self.saved:
            self.executions += 1
            self.saved[key] = f"wrote {payload}"
        return self.saved[key]        # a repeat gets the saved first response

args = {"path": "a.txt"}
first = Block(type="tool_use", id="t1", name="write_file", input=args)
network_retry = first                 # the same block sent a second time
model_reissue = Block(type="tool_use", id="t9", name="write_file", input=args)
for keyer in (key_by_id, key_by_args):
    svc = Service()
    for b in (first, network_retry, model_reissue):
        svc.write(keyer(b), "hello")
    print(keyer.__name__, svc.executions)
```

Not run by the content team — you will run and verify it in the lab.

The saved-response behaviour imitates the key mechanism described by Stripe. Source: [Stripe idempotent requests](https://docs.stripe.com/api/idempotent_requests). The two key choices are the content team's analysis (3.10).

**What each important part does**

- `Service.write` saves the response of the first call under the key, and returns the saved response on a repeat. That is the server side of the pattern. Idempotency only works if the real downstream service does this. Your key alone does nothing.
- `key_by_id` includes the `tool_use` `id`. `key_by_args` does not.
- A **network retry** resends the same block, so the `id` is the same. A **model re-issue** is "a new `tool_use` block", so its `id` differs. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**What to check in the lab.** The content team expects `key_by_id 2` and `key_by_args 1`. The `id` key stopped the network retry only. The args key stopped both, but would also block a deliberate second write of the same file. Which do you want? Say it out loud. Not measured.

### Sample 9 — a circuit breaker with an injected clock (learning prototype)

```python
import asyncio, time

class CircuitOpen(Exception):
    pass

class Breaker:
    def __init__(self, threshold=2, reset_after=10.0, now=time.monotonic):
        self.threshold, self.reset_after, self.now = threshold, reset_after, now
        self.failures, self.opened_at = 0, None

    @property
    def state(self):
        if self.opened_at is None:
            return "closed"
        if self.now() - self.opened_at >= self.reset_after:
            return "half_open"
        return "open"

    async def call(self, fn):
        if self.state == "open":
            raise CircuitOpen("circuit open: failing fast")
        try:
            result = await fn()
        except Exception:
            self.failures += 1
            if self.state == "half_open" or self.failures >= self.threshold:
                self.opened_at = self.now()      # (re)start the timer
            raise
        self.failures, self.opened_at = 0, None  # success closes the circuit
        return result

async def main():
    clock, flaky_ok = [0.0], [False]
    async def fn():
        if not flaky_ok[0]:
            raise RuntimeError("down")
        return "ok"
    b = Breaker(now=lambda: clock[0])
    for _ in range(3):
        try:
            await b.call(fn)
        except Exception as exc:
            print(type(exc).__name__, b.state)
    clock[0], flaky_ok[0] = 10.0, True
    print(b.state, await b.call(fn), b.state)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

States and transitions follow [Azure circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker). The code is the content team's.

**What each important part does**

- `state` is worked out from the clock, so there is no background timer to manage. `opened_at` is `None` when Closed.
- In `call`, Open fails at once, with no call to the service. That is the whole point: "The request from the application fails immediately".
- A failure in Half-Open reopens the circuit and restarts the timer. A success clears both fields, which closes it.
- `self.now` is a parameter, so the test moves time by changing `clock[0]`.

**What to check in the lab.** The content team expects: `RuntimeError closed`, `RuntimeError open`, `CircuitOpen open`, then `half_open ok closed`. Not measured.

**What it leaves out** (compare 3.11): the failure counter never resets over time, so rare failures far apart still add up. Half-Open lets every concurrent caller through, not one probe. It counts every exception, not only retryable ones. Say these three out loud in an interview, then fix whichever the interviewer picks.

### Sample 10 — a token-bucket rate limiter (learning prototype)

```python
import asyncio, time

class TokenBucket:
    def __init__(self, capacity, rate, now=time.monotonic, sleep=asyncio.sleep):
        self.capacity, self.rate, self.now, self.sleep = capacity, rate, now, sleep
        self.tokens, self.last = float(capacity), now()

    def _refill(self):
        t = self.now()
        self.tokens = min(self.capacity, self.tokens + (t - self.last) * self.rate)
        self.last = t

    def try_acquire(self):
        self._refill()
        if self.tokens >= 1:
            self.tokens -= 1
            return True
        return False

    async def acquire(self):
        while not self.try_acquire():
            await self.sleep((1 - self.tokens) / self.rate)

clock = [0.0]
bucket = TokenBucket(capacity=2, rate=1.0, now=lambda: clock[0])
got = [bucket.try_acquire() for _ in range(3)]
clock[0] = 1.0
got.append(bucket.try_acquire())
print(got)
```

Not run by the content team — you will run and verify it in the lab.

The refill formula is team advice (resources.md, section 7). The behaviour it copies, capacity "continuously replenished up to your maximum limit", is from [rate-limits](https://platform.claude.com/docs/en/api/rate-limits).

**What each important part does**

- `_refill` adds `elapsed * rate` tokens and clips at `capacity`. That is "replenished continuously", not reset at fixed intervals.
- `try_acquire` is the non-blocking form: it spends a token or says no.
- `acquire` is the waiting form. It sleeps for the time needed to earn the missing fraction of a token, then tries again. In a test, pass a fake `sleep` that moves the fake clock.
- A burst of `capacity` calls goes through at once; after that, calls pass at `rate` per second. This is why a limit of 60 per minute can still give 429s on a short burst. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**What to check in the lab.** The content team expects `[True, True, False, True]`. Not measured.

### Sample 11 — a worker pool that cannot hang `join()` (learning prototype)

```python
import asyncio

async def worker(queue, results, handle):
    while True:
        item = await queue.get()
        try:
            results.append(await handle(item))
        except Exception as exc:
            results.append(exc)          # keep the failure; do not lose the item
        finally:
            queue.task_done()            # always runs, so join() cannot hang

async def run_pool(items, handle, workers=3, maxsize=5):
    queue, results = asyncio.Queue(maxsize=maxsize), []
    tasks = [asyncio.create_task(worker(queue, results, handle))
             for _ in range(workers)]
    for item in items:
        await queue.put(item)            # blocks when full: back-pressure
    await queue.join()
    for t in tasks:
        t.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    return results

async def handle(n):
    await asyncio.sleep(0.05)
    if n == 3:
        raise ValueError("bad 3")
    return n * n

results = asyncio.run(run_pool(range(1, 6), handle))
print(len(results), sum(isinstance(r, Exception) for r in results))
```

Not run by the content team — you will run and verify it in the lab.

Based on the official worker-pool sample, with the `try` / `finally` added by the content team. Source: [asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html)

**What each important part does**

- `await queue.get()` waits when the queue is empty. Workers are started before the producer fills the queue, so they run as items arrive.
- `finally: queue.task_done()` is the fix for the official sample's hang. Without it, one failing item leaves the unfinished count above zero, and `join()` waits for ever. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))
- `except Exception` does not catch `CancelledError` (a `BaseException`), so cancelling a worker still works. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `Queue(maxsize=5)` makes `put` wait when five items are queued, so the producer cannot run far ahead.
- Cancel, then `gather(..., return_exceptions=True)`: the documented way to stop workers before Python 3.13. The tasks are kept in a list, so they are not lost. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- Results come back in finish order, not input order. If order matters, put `(index, item)` on the queue and sort at the end.

**What to check in the lab.** The content team expects `5 1`: five results, one of them an exception. Then, in a copy, delete the `try` / `except` / `finally` and write two plain lines in the loop: `results.append(await handle(item))` and `queue.task_done()` (the official sample's shape). Item 3 now kills its worker before `task_done()` runs. The content team expects the run to hang on `join()`; stop it with Ctrl+C. Not measured.

### Sample 12 — first result wins with `asyncio.wait` (learning prototype)

```python
import asyncio

async def fast():
    await asyncio.sleep(0.1)
    return "fast"

async def slow():
    await asyncio.sleep(5)
    return "slow"

async def main():
    tasks = [asyncio.create_task(fast()), asyncio.create_task(slow())]
    done, pending = await asyncio.wait(
        tasks, timeout=2, return_when=asyncio.FIRST_COMPLETED)
    for t in pending:
        t.cancel()                       # wait() never cancels for you
    await asyncio.gather(*pending, return_exceptions=True)
    print([t.result() for t in done], len(pending))

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Follows the `asyncio.wait` behaviour in [asyncio-task](https://docs.python.org/3/library/asyncio-task.html). The code is the content team's.

**What each important part does**

- The coroutines are wrapped in `create_task` first, because bare coroutines are not allowed since 3.11.
- `FIRST_COMPLETED` returns as soon as one finishes. `timeout=2` returns the two sets without raising `TimeoutError`.
- The explicit `cancel()` is needed: `wait()` leaves pending tasks running. The `gather` collects their cancellation so nothing is left dangling.
- When you want every result in finish order instead, use `as_completed`: `for coro in asyncio.as_completed(tasks, timeout=5): result = await coro`. That plain-iterator form works on older versions. On timeout it raises `TimeoutError` and leaves the rest running. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**What to check in the lab.** The content team expects `['fast'] 1`. Not measured.

### Sample 13 — assemble a streamed tool call from events (learning prototype)

Problem: "Here is a list of stream events. Rebuild the content blocks. Fail if the stream was cut off."

```python
import json

def assemble(events):
    blocks, stop_reason, finished = {}, None, False
    for ev in events:
        kind = ev["type"]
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
    if not finished:
        raise ConnectionError("stream ended without message_stop")
    return [blocks[i]["block"] for i in sorted(blocks)], stop_reason

events = [
    {"type": "content_block_start", "index": 0,
     "content_block": {"type": "tool_use", "id": "t1", "name": "get_weather", "input": {}}},
    {"type": "content_block_delta", "index": 0,
     "delta": {"type": "input_json_delta", "partial_json": "{\"location\": \"San Fra"}},
    {"type": "content_block_delta", "index": 0,
     "delta": {"type": "input_json_delta", "partial_json": "ncisco\"}"}},
    {"type": "content_block_stop", "index": 0},
    {"type": "message_delta", "delta": {"stop_reason": "tool_use"}},
    {"type": "message_stop"},
]
print(assemble(events))
```

Not run by the content team — you will run and verify it in the lab.

The event names, `index`, the delta type names and the `partial_json` field follow [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming). **Not verified:** the exact dictionary shape of `content_block_start` (the `content_block` key) and of `message_delta` (the `delta` key). The brief gives the event names and delta fields, not full event payloads. Check them against a real stream in the lab. The `ConnectionError` choice is the content team's.

**What each important part does**

- One slot per block `index`, holding the block and a string of JSON pieces. Several blocks can stream in one reply.
- `input_json_delta` pieces are only joined, never parsed. A piece such as `{"location": "San Fra` is not valid JSON on its own.
- Parsing happens once, at `content_block_stop`. The final `input` is an object, as the docs say.
- A stream with no `message_stop` raises. A dropped connection sends no error event, so this check is the only signal. ([errors](https://platform.claude.com/docs/en/api/errors))
- A half-built `tool_use` is never returned. The docs say such blocks "cannot be partially recovered". ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- Unknown event types are ignored by the `if` chain, as the docs advise.

**What to check in the lab.** The content team expects one `tool_use` block with `input` `{'location': 'San Francisco'}` and the stop reason `tool_use`. Then drop the last event. The content team expects a `ConnectionError`. Not measured.

**The official error-in-stream pattern** (for the first failure mode in 3.13):

**Running this makes a real API call that costs money; it is optional.** Every other sample in this lesson uses a fake client.

```python
client = anthropic.Anthropic()

try:
    with client.messages.stream(
        model="claude-opus-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": "Hello, Claude"}],
    ) as stream:
        for text in stream.text_stream:
            print(text, end="", flush=True)
except anthropic.APIStatusError as e:
    if e.type == "overloaded_error":
        print("\nOverloaded:", e.api_message)
    else:
        raise
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Copied from [handle-errors](https://platform.claude.com/docs/en/api/handle-errors) (needs `import anthropic` and a real key, so it is not a free drill). It checks `e.type`, not an HTTP status, because inside a stream the status is the stream's 200 or missing.

### Sample 14 — validate tool input, then trim history safely (learning prototype)

```python
SCHEMAS = {"plan_trip": {"city": str, "days": int}}   # field -> required type

def validate(name, tool_input):
    """Return None if fine, else an error message for the model."""
    if name not in SCHEMAS:
        return f"Unknown tool '{name}'. Available tools: {sorted(SCHEMAS)}"
    for field, kind in SCHEMAS[name].items():
        if field not in tool_input:
            return f"Error: Missing required '{field}' parameter"
        if not isinstance(tool_input[field], kind):
            return f"Error: '{field}' must be {kind.__name__}"
    if name == "plan_trip" and not 1 <= tool_input["days"] <= 14:
        return "Error: 'days' must be between 1 and 14"   # a range rule the schema subset cannot express
    return None

def trim_history(messages, max_turns=3):
    """Keep the first user message and the last max_turns assistant/user pairs."""
    first, rest = messages[0], messages[1:]
    keep = rest[-2 * max_turns:] if max_turns > 0 else []
    while keep and keep[0]["role"] != "assistant":
        keep = keep[1:]                  # never start on an orphaned tool_result
    return [first] + keep

print(validate("plan_trip", {"city": "Pune", "days": 30}))
print(validate("plan_trip", {"city": "Pune"}))
history = [{"role": "user", "content": "task"}]
for i in range(4):
    history += [{"role": "assistant", "content": f"tool_use {i}"},
                {"role": "user", "content": f"tool_result {i}"}]
print([m["role"] for m in trim_history(history, 2)])
```

Not run by the content team — you will run and verify it in the lab.

The error wording follows the docs' example `"Error: Missing required 'location' parameter"` ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)). The pair rule follows [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls). The rest is the content team's. A hand-written check keeps the sample free of third-party packages.

**What each important part does**

- `validate` returns a message, not an exception, so the loop can put it straight into an `is_error: true` result. Messages name the bad field, so the model can fix the call. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- The range rule (`days` from 1 to 14) is the kind of rule that strict mode's schema subset cannot express, because `minimum` and `maximum` are not supported. So it is checked in code. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))
- `trim_history` slices an even number of messages from the end. Because messages alternate assistant / user after the first, that slice starts on an assistant `tool_use` message and ends on its result message. A pair is never split.
- `max_turns > 0` guards a Python trap: `rest[-0:]` returns the whole list, not nothing.
- The `while` loop is a safety net in case the list was already misaligned.
- This trimmer works on whole messages and does not edit blocks, so `thinking` blocks are passed back as received. ([errors](https://platform.claude.com/docs/en/api/errors))
- Cost of trimming: the model loses the early tool results. Say so in an interview. The server-side alternative is context editing (3.15), which is a beta.

**What to check in the lab.** The content team expects: `Error: 'days' must be between 1 and 14`, then `Error: Missing required 'days' parameter`, then `['user', 'assistant', 'user', 'assistant', 'user']`. Not measured.

Worst-case cost of `trim_history`: O(n) for the slice, where n is the number of messages. (Team advice: say a Big-O sentence for any loop over messages.)

### Sample 15 — find every JSON object in messy text with `raw_decode` (learning prototype)

```python
import json

DECODER = json.JSONDecoder()

def extract_all(text):
    """Return every JSON object found in text, in order."""
    found, pos = [], 0
    while True:
        start = text.find("{", pos)
        if start == -1:
            return found
        try:
            obj, used = DECODER.raw_decode(text[start:])
            found.append(obj)
            pos = start + used           # continue after this document
        except ValueError:               # JSONDecodeError is a ValueError
            pos = start + 1              # that brace was not JSON; try the next

for sample in ['Note {braces} here: {"a": 1}',
               'Two: {"x": 1} and {"y": [1, 2]} done',
               '{"a": 1, "b":']:
    print(extract_all(sample))
```

Not run by the content team — you will run and verify it in the lab.

Built from the documented behaviour of `raw_decode` ("return a 2-tuple of the Python representation and the index in s where the document ended"). Source: [json](https://docs.python.org/3/library/json.html). The `ValueError` catch is the content team's safe choice, because what `raw_decode` raises is not documented on the page the brief read (3.16).

**What each important part does**

- `text.find("{", pos)` looks for the next candidate start.
- `text[start:]` makes a string that "begins with a JSON document", which is what `raw_decode` asks for. This also avoids relying on an unverified start-index argument.
- `used` is the end index of the document inside the slice, so `start + used` is the position in the original text.
- `except ValueError` skips a `{` that is prose (`{braces}`) and moves on one character.
- Text after a document is ignored: the docs say `raw_decode` "can be used to decode a JSON document from a string that may have extraneous data at the end".

**What to check in the lab.** The content team expects `[{'a': 1}]`, then `[{'x': 1}, {'y': [1, 2]}]`, then `[]`. Not measured.

**Limits.** It slices the text again for each candidate, so a very long text with many braces costs O(n squared) in the worst case. It finds objects only. A cut-off object (the third sample) gives nothing, so it should still be caught earlier by checking `stop_reason == "max_tokens"`. It does not repair anything. Prefer structured outputs or strict tools where you can (3.16).

### Sample 16 — table-driven and async tests for the retry code (learning prototype)

Save Sample 4 as `retry.py`, and delete its last line (`asyncio.run(main())`) or put it under `if __name__ == "__main__":`. Otherwise importing the file runs the demo. Then save this as `test_retry.py` and run `pytest`.

```python
import pytest
from unittest.mock import AsyncMock
from retry import ApiError, call_with_retry, is_retryable

@pytest.mark.parametrize("code, expected", [(429, True), (500, True), (400, False)])
def test_is_retryable(code, expected):
    assert is_retryable(ApiError(code)) is expected

@pytest.mark.asyncio
async def test_retries_then_succeeds():
    outcomes = [ApiError(429), "ok"]
    def step():
        item = outcomes.pop(0)
        if isinstance(item, Exception):
            raise item
        return item
    call, sleep = AsyncMock(side_effect=step), AsyncMock()
    assert await call_with_retry(call, sleep=sleep) == "ok"
    assert call.await_count == 2
    sleep.assert_awaited_once_with(0.5)

@pytest.mark.asyncio
async def test_bad_request_is_not_retried():
    call, sleep = AsyncMock(side_effect=ApiError(400)), AsyncMock()
    with pytest.raises(ApiError):
        await call_with_retry(call, sleep=sleep)
    assert call.await_count == 1
    sleep.assert_not_awaited()
```

Not run by the content team — you will run and verify it in the lab.

Built from the pytest `parametrize` and `AsyncMock` documentation. Sources: [pytest parametrize](https://docs.pytest.org/en/stable/how-to/parametrize.html), [unittest.mock](https://docs.python.org/3/library/unittest.mock.html), [pytest-asyncio](https://pytest-asyncio.readthedocs.io/en/stable/)

**What each important part does**

- `parametrize` runs `test_is_retryable` once per row. Adding a case is one more tuple.
- `AsyncMock(side_effect=step)`: when the mock is awaited, it calls `step`. If `step` returns a value, that is the result; if it raises, the mock raises. The docs describe the function form this way. The brief does not say how an iterable `side_effect` treats exception objects, so the function form is used.
- `AsyncMock()` as `sleep` records the wait and returns at once. This is the injected sleep from Sample 4. The test does not wait.
- `await_count` and `assert_awaited_once_with(0.5)` check how many times the mock was awaited and with what. `assert_not_awaited()` is the matching negative check. (The brief names `assert_awaited_once_with` and `await_count`; `assert_not_awaited` was not in what the brief read, so verify it in the lab.)
- `@pytest.mark.asyncio` lets the test `await`. In the default `strict` mode of pytest-asyncio, async tests need this marker.
- `pytest.raises` is standard pytest; the brief did not read its page, so check it in the lab.

**What to check in the lab.** The content team expects three test functions to pass, with the parametrized one counted as three, so 5 passed. This assumes `pytest` and `pytest-asyncio` are installed; the install commands were not on the pages the brief read. Not measured.

### Sample 17 — three generic warm-ups: generator, context manager, sliding window (added 2026-11, deepening) (learning prototype)

```python
from collections import deque
from contextlib import contextmanager
import time

def chunks(seq, n):
    for i in range(0, len(seq), n):
        yield seq[i:i + n]

@contextmanager
def timer(label, log):
    start = time.monotonic()
    try:
        yield
    finally:                      # runs even when the with-block raises
        log.append(f"{label} finished in {time.monotonic() - start:.1f}s")

gen = chunks([1, 2, 3, 4, 5], 2)
print(list(gen))                  # first pass
print(list(gen))                  # second pass over the same generator

log = []
try:
    with timer("risky", log):
        raise ValueError("boom")
except ValueError:
    print("caught:", log)

window = deque(maxlen=3)
for msg in ["m1", "m2", "m3", "m4"]:
    window.append(msg)
print(list(window))
```

Not run by the content team — you will run and verify it in the lab.

Built from the generator, `contextlib` and `deque` facts in 3.17. Sources: [tutorial](https://docs.python.org/3/tutorial/classes.html), [contextlib](https://docs.python.org/3/library/contextlib.html), [collections](https://docs.python.org/3/library/collections.html). The failure modes are content team judgement (resources.md section 7).

**What each important part does**

- `chunks` uses `yield`, so it is a generator: "each time `next()` is called on it, the generator resumes where it left off". Each pass takes the next slice of `seq`.
- `@contextmanager` turns the generator `timer` (one `yield`) into a `with` manager. Code before `yield` is the setup. Code after it, in `finally`, is the cleanup.
- `deque(maxlen=3)` keeps the last three items. The fourth `append` discards the oldest from the opposite end.

**Expected output** (the content team's expectation, not measured):

```
[[1, 2], [3, 4], [5]]
[]
caught: ['risky finished in 0.0s']
['m2', 'm3', 'm4']
```

**One failure mode per warm-up**

- *Generator:* it is used up after one pass, so the second `list(gen)` gives `[]`. Call `chunks(...)` again for a fresh generator. Also decide aloud what `n` of zero or less should do, and test it.
- *Context manager:* remove the `try` and `finally` and keep the log line after `yield`. When the block raises, the exception is thrown in at the `yield`, so the log line is skipped and `log` stays empty. Check this in lab Step 18a: expect `caught: []`. ([contextlib](https://docs.python.org/3/library/contextlib.html) says to release in `finally`; that the line is skipped is the content team's reading.)
- *Sliding window:* `m1` vanished with no error. That is the design of a bounded deque, so do not use it where losing the oldest item is not acceptable.

**Practice (lab Step 18a runs this sample and the no-`finally` variant).** (1) Write `chunks` for a generator input, where `len()` and slicing do not work. Hint: use `itertools`-free code with a list buffer. (2) Make `timer` also record the time when the block raises, and print it. (3) Explain why `deque` indexing in the middle is O(n) but `append` is O(1). ([collections](https://docs.python.org/3/library/collections.html))

### Sample 18 — a fixture that returns a fresh fake clock per test (added 2026-11-27, deepening) (learning prototype)

Save Sample 7 as `budget.py` and delete its last line (`asyncio.run(main())`). Save this as `test_budget.py`.

```python
import pytest
from budget import call_with_budget, Err

class FakeClock:
    def __init__(self):
        self.t, self.sleeps = 0.0, []
    def now(self):
        return self.t
    async def sleep(self, seconds):
        self.sleeps.append(seconds)
        self.t += seconds

@pytest.fixture
def fake_clock():
    clock = FakeClock()           # a new object for every test
    yield clock                   # the test runs here
    clock.sleeps.clear()          # teardown code goes after the yield

def make_call(outcomes):
    async def call():
        item = outcomes.pop(0)
        if isinstance(item, Exception):
            raise item
        return item
    return call

@pytest.mark.asyncio
async def test_one_wait_is_recorded(fake_clock):
    result = await call_with_budget(make_call([Err(500), "ok"]), lambda e: True,
                                    sleep=fake_clock.sleep, now=fake_clock.now,
                                    rng=lambda lo, hi: hi)
    assert result == "ok"
    assert fake_clock.sleeps == [0.5]

def test_clock_starts_fresh(fake_clock):
    assert fake_clock.sleeps == [] and fake_clock.now() == 0.0
```

Not run by the content team — you will run and verify it in the lab.

Built from the yield-fixture shape in the pytest docs (`yield` then teardown) with the fake clock idea from resources.md section 7 (team judgement). Source: [pytest fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html).

**What each important part does**

- `@pytest.fixture` declares `fake_clock`. Each test asks for it by argument name.
- The default scope is `function`, so every test gets its own `FakeClock`. `test_clock_starts_fresh` passes even if it runs after the test that slept.
- `yield clock` hands the object to the test. The line after it is teardown. Here it only clears a list, to show where teardown goes.
- `FakeClock.sleep` records the wait and moves the fake time forward, so `call_with_budget` also sees time pass for its deadline check.
- The first test is `async`, so it has the `asyncio` marker. The fixture is plain and synchronous, so no `@pytest_asyncio.fixture` is needed.

**Expected result:** `2 passed`. Not measured.

**Lab Step 17 variant.** After Sample 16 passes, add Sample 18 (lab Step 17 walks through it). Then break it on purpose: move `FakeClock()` to a module-level `CLOCK = FakeClock()`, make the fixture `return CLOCK`, and set `scope="module"`. Make `test_one_wait_is_recorded` run first and then run `test_clock_starts_fresh`. Expect the second test to fail because `sleeps` is `[0.5]`. Then restore the default scope. Also run pytest with the tests in the other order, and write down what you see.

### Sample 19 — a retry decorator that keeps the function's name (added 2026-11-27, deepening) (learning prototype)

```python
import asyncio, functools

def retry(max_attempts=3, retryable=(ConnectionError,), delay=0.0):
    def decorator(fn):
        @functools.wraps(fn)
        async def wrapper(*args, **kwargs):
            for attempt in range(1, max_attempts + 1):
                try:
                    return await fn(*args, **kwargs)
                except retryable:
                    if attempt == max_attempts:
                        raise             # re-raise the last error
                    await asyncio.sleep(delay)
        return wrapper
    return decorator

calls = []

@retry(max_attempts=3)
async def flaky():
    """Fails twice, then works."""
    calls.append(1)
    if len(calls) < 3:
        raise ConnectionError("drop")
    return "ok"

async def main():
    print(await flaky(), len(calls), flaky.__name__, flaky.__doc__)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Built from the docs' `wraps` shape plus a loop (team advice). Source: [functools](https://docs.python.org/3/library/functools.html).

**What each important part does**

- Three layers: `retry(...)` takes settings and returns `decorator`; `decorator(fn)` returns `wrapper`. The docs show one layer (`my_decorator(f)`); the extra one for settings is the content team's.
- `@functools.wraps(fn)` copies `__name__` and `__doc__` and sets `__wrapped__`. Without it `flaky.__name__` would be `'wrapper'` and the docstring lost, as the docs say for the plain case.
- The loop retries only the listed error types. Any other error escapes at once. After the last attempt, `raise` re-raises the last error.

**Expected output:** `ok 3 flaky Fails twice, then works.` Not measured. Remove the `wraps` line and expect `wrapper None` (lab Step 18b does both runs).

**Failure modes.** (1) Never wrap a non-idempotent call, such as a write tool, without an idempotency key (3.10); the decorator would run the write again. (2) The decorator has no deadline, jitter or `retry-after`; for those use Sample 7. (3) Keep it out of an SDK client that already retries, or the attempts multiply (section 6).

---

## 6. Real-world use

The same five skills appear in a production agent. Here is what changes.

**The model call**

- A production service that uses asyncio uses the async client: `from anthropic import AsyncAnthropic`, then `await client.messages.create(...)`, started with `asyncio.run(main())`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- The SDK already retries: two retries by default, on connection errors, timeouts, 408, 409, 429 and 5xx. You tune it with `max_retries`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- The SDK's default timeout is 10 minutes. You set a shorter one with `Anthropic(timeout=20.0)`. On timeout it raises `APITimeoutError`, a subclass of `APIConnectionError`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- For 4xx and 5xx responses the SDK raises subclasses of `anthropic.APIError`. `APIStatusError` carries `status_code` and `response`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Content team's conclusion, not from the docs: if you wrap an SDK call in your own retry function as well, the attempts multiply. Three of yours times three of the SDK's is nine calls. Pick one layer to own retries. Your own retry code is still needed for your tools, which the SDK knows nothing about.

**The tools**

- Read-only lookups run together. Tools with side effects, shared state or ordering needs run in order. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- When an ordered call fails and you skip the rest, each skipped call still gets a `tool_result` with `is_error: true`. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- A tool that uses a blocking library goes through `asyncio.to_thread`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `strict: true` on a tool definition guarantees that inputs match the schema. That removes one class of bad-input error. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**Security**

- Tool results can carry untrusted content: web pages, email, uploads, third-party APIs. Keep it inside `tool_result` blocks and treat it as untrusted. Text in it may try to instruct the model. This is indirect prompt injection. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**Observability**

- `export ANTHROPIC_LOG=debug` (or `info`) turns on SDK logging. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Content team advice: log each turn's `stop_reason`, each tool name, and whether its result was an error. In an interview, this is a strong answer to "what would you add with more time?"

**Cost**

- Every retry and every extra turn is another model call. A turn cap and an attempt cap are also cost caps. That link is the content team's conclusion.

**Added 2026-11, deepening: reliability in production**

- *Retries.* Follow `x-should-retry` and `retry-after`; use backoff from 0.5 to 8 seconds when there is no header; cap attempts; add jitter and a deadline; never keep retrying a spend-cap 429. Ramp traffic up by at most one step per minute after a ramp-limit 429. ([errors](https://platform.claude.com/docs/en/api/errors), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- *Pacing.* The API limits RPM, ITPM and OTPM with a token bucket, so a client-side bucket and the `anthropic-ratelimit-*-remaining` headers let you slow down before you get a 429. Cache reads do not count toward ITPM. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- *Breaker.* One breaker per independent provider or shard. The retry code must stop when the breaker says the fault is not transient. ([Azure circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker))
- *Side effects.* Never auto-retry a side-effecting tool without an idempotency key, and say aloud that the downstream service must honour it (3.10). The model can re-issue a failed call as a new `tool_use`, so a turn cap also limits duplicate writes. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- *Batch work.* Use a bounded `asyncio.Queue` and a fixed number of workers (Sample 11). Start bulk jobs at a low rate and spread requests evenly. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- *Streaming.* The SDK does not retry an error that arrives inside a stream, and a dropped connection sends no error. Detect both yourself (Sample 13). ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors), [errors](https://platform.claude.com/docs/en/api/errors))

**Added 2026-11, deepening: observability**

- The SDK uses the standard `logging` module. `export ANTHROPIC_LOG=debug` (or `info`) turns it on. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Every response object has a public `_request_id` (from the `request-id` header). Error objects have `request_id`. `client.messages.with_raw_response.create(...)` gives `response.headers` (for example `response.headers.get("request-id")`) and `response.parse()`. Log the request id with every turn: it is what support asks for. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [errors](https://platform.claude.com/docs/en/api/errors))
- If your app registers an OpenTelemetry tracer provider, "the SDK emits a span for each request that it sends". ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Exceptions: `APIConnectionError` carries the underlying exception in `__cause__`. `APIStatusError` has `status_code` and `response` (the raw `httpx2.Response`, with headers). Classes by status: 400 `BadRequestError`, 401 `AuthenticationError`, 403 `PermissionDeniedError`, 404 `NotFoundError`, 409 `ConflictError`, 413 `ContentTooLargeError`, 422 `UnprocessableEntityError`, 429 `RateLimitError`, 504 `GatewayTimeoutError`, 529 `OverloadedError`, any 5xx `InternalServerError`. "A class also catches its subclasses, so put the narrower class first." ([errors](https://platform.claude.com/docs/en/api/errors), [sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Team advice: also log the number of turns, each retry with its wait, and every breaker state change.

**Added 2026-11, deepening: SDK setup traps**

- The SDK sends requests with `httpx2`, an API-compatible fork of `httpx`. Pass `DefaultHttpxClient` or `DefaultAsyncHttpxClient` as `http_client`. A client from the separate `httpx` package raises `TypeError`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Optional faster async backend: `pip install "anthropic[aiohttp]"` and `AsyncAnthropic(http_client=DefaultAioHttpClient())`. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Beta features such as context editing need the `betas` list on `client.beta.messages.create(...)`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

---

## 7. Limits, alternatives and trade-offs

**Limits of what this lesson can promise**

- **The interview format is unsourced.** No official list of agent-role interview questions was found. Your interview may differ. The routine in 3.2 is general enough to survive that.
- **The fake client is not the API.** It does not check message order, roles or `tool_use_id`. Code that passes on the fake can still get a 400 from the real API. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))
- **A timeout is not always exact.** `asyncio.wait_for` waits until the awaitable is actually cancelled, so the total wait may exceed the timeout. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**Alternatives and trade-offs**

| Choice | Use it when | Trade-off |
|---|---|---|
| `gather(return_exceptions=True)` | You want every result and every failure. This fits tool calls, because every `tool_use` needs an answer. | You must inspect each result yourself. Nothing is cancelled for you. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| `asyncio.TaskGroup` (Python 3.11+) | All calls must succeed or the work is useless. | When one task fails, the rest are cancelled and an `ExceptionGroup` is raised. You would lose results the model still needs. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| Plain `gather()` | Rarely. | The first exception reaches you, and the other awaitables keep running. It hides which call failed. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| Sequential tool calls | Tools have side effects or must run in order. | Slower: the waits add up. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)) |
| `asyncio.timeout` | A limit on a block of code. | The `except TimeoutError` must sit outside the block. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| `asyncio.wait_for(aw, timeout)` | A limit on one awaitable. On timeout it cancels the awaitable and raises `TimeoutError`. | Wrap in `shield()` if the work must not be cancelled. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| SDK built-in retries | Model calls through the SDK. | Covers only SDK calls, not your tools. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) |
| Hand-written retry (Sample 4) | Your own tools, or when asked in an interview. | You own the policy and its faults. |
| Extracting JSON from text (Sample 5) | The model replied in free text. | Fragile. Topic 2.3 (structured output) and `strict: true` on tools reduce the need for it. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) |

Retry libraries exist, but the brief did not open any, so this lesson recommends none. The same holds for circuit-breaker and rate-limiter libraries: none was opened.

**Added 2026-11, deepening: more choices and their costs**

| Choice | Use it when | Trade-off |
|---|---|---|
| `asyncio.wait(..., FIRST_COMPLETED)` | You want the first result, or a timeout that does not raise. | It never cancels pending tasks and gives back two sets, so you cancel and collect yourself. Bare coroutines are not allowed (3.11+). ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| `asyncio.as_completed` | You want results in finish order. | On timeout it raises `TimeoutError` and the rest keep running. The async-iterator form needs 3.13. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| `Queue` plus workers | Many items, bounded concurrency, back-pressure. | You must write the shutdown. Without `try` / `finally: task_done()`, one failure hangs `join()`. `shutdown()` needs 3.13. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html)) |
| Semaphore | You cap calls in flight. | It does not cap calls per second; a token bucket does. (Team conclusion.) |
| Circuit breaker | A dependency is down and retries would add load. | A wrong threshold opens it too early or too late. It adds state to test. ([Azure circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)) |
| Idempotency key from `id` | Stop a network retry of the same call. | Does not stop a model re-issue, which has a new `id`. (Team analysis, 3.10.) |
| Idempotency key from arguments | Stop both. | Also blocks a deliberate repeat of the same write. (Team analysis, 3.10.) |
| Strict tool use | You want inputs to match the schema. | Supports only a JSON Schema subset; range checks stay in your code. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) |
| Forced `tool_choice` | You must get a tool call. | Returns 400 on Sonnet 5.5, Opus 5.5 and other listed models. Use `auto` plus strict tools. ([errors](https://platform.claude.com/docs/en/api/errors)) |
| Hand-written history trimming | You control what is kept. | You must keep `tool_use` / `tool_result` pairs whole. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)) |
| Server-side context editing | You want the API to clear old tool results. | Beta; clearing breaks the prompt cache, so set `clear_at_least`. Treat as Experimental. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)) |
| Structured outputs (`messages.parse`) | You want validated objects. | Needs Pydantic models, not `dict` fields. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) |
| `raw_decode` extraction | The model replied in free text with JSON in it. | Fragile and quadratic as written (Sample 15); the failure type of `raw_decode` was not verified. ([json](https://docs.python.org/3/library/json.html)) |

**When not to use these techniques**

- **Do not retry** bad input (400). It will fail the same way. (Brief, section 7, team advice.)
- **Do not retry with an empty response.** After tool results, the model can return an empty `end_turn` (2 to 3 tokens, no content). The causes listed in the docs are adding text blocks right after tool results, and sending the model's completed response back with nothing added. The fix is to send tool results with no extra text. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))
- **Do not run tools in parallel** when they have side effects, share state or depend on order. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- **Do not use `to_thread`** to speed up heavy calculation. It typically helps only IO-bound functions. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- **Do not reach for async in an interview** when the problem has one call at a time. Write the plain loop first. Offer async as the next step. (Content team advice.)
- **Do not retry a spend-cap 429** (`enforced_spend_limit_reached`). It has no `retry-after` and keeps failing until access resumes. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) *(Added 2026-11, deepening.)*
- **Do not retry a side-effecting tool** without an idempotency key honoured downstream. *(Added 2026-11, deepening; [AWS jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter).)*
- **Do not wrap SDK retries in your own** without setting the SDK's `max_retries` to 0, or attempts multiply. *(Added 2026-11, deepening; [sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python).)*
- **Do not use `any` or `tool` for `tool_choice` on models that reject it** (they return 400). Use `auto`. *(Added 2026-11, deepening; [errors](https://platform.claude.com/docs/en/api/errors).)*
- **Do not trust `count_tokens` as exact.** It is an estimate, and it rejects server tools and `url` / `file` sources. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting)) *(Added 2026-11, deepening.)*
- **Do not prefill `{` to force JSON** on Claude 4.6 and later: it returns 400. ([errors](https://platform.claude.com/docs/en/api/errors)) *(Added 2026-11, deepening.)*

---

## 8. Common mistakes

Mistakes 1 to 7 are code mistakes. Mistakes 8 to 10 are interview-habit mistakes, which are content team advice. Mistakes 11 to 20 are code mistakes added 2026-11 (deepening).

**1. A `tool_use` block with no `tool_result`**

- *How to spot it:* a 400 error with "tool_use ids were found without tool_result blocks immediately after". In code: `next(...)` picks one block, or the `append` is inside a `try` that can be skipped.
- *How to fix it:* loop over all blocks. Build the result outside the `try`, with `is_error: true` on failure. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**2. Wrong message shape: wrong role, text first, or the assistant message missing**

- *How to spot it:* the same 400 error. In code: `"role": "assistant"` or `"role": "tool"` on the results, a text block above the `tool_result` blocks, or no `append` of `response.content`.
- *How to fix it:* append `response.content` unchanged as `assistant`. Then append one `user` message with `tool_result` blocks first. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**3. The loop exits only on `end_turn`, or has no cap**

- *How to spot it:* `while True` or `while response.stop_reason != "end_turn"`. A run never ends, or a cut-off answer is treated as final.
- *How to fix it:* loop a fixed maximum number of times. Leave on any stop reason other than `tool_use`. Return the stop reason to the caller. If `max_tokens` cut off a `tool_use`, retry with a higher `max_tokens`. ([stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons), [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**4. Failures that look like success**

- *How to spot it:* `is_error` appears nowhere in the code. The error text is just "failed". The model repeats the same call.
- *How to fix it:* set `is_error: true`, write what went wrong and what to try, and limit how many retries the loop allows. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**5. Async that is not really concurrent, or not really safe**

- *How to spot it:* `await` inside a `for` loop over tool calls, so the waits add up. `time.sleep` inside a coroutine. No timeout anywhere. `gather` with no `return_exceptions`, so you cannot tell which call failed. `except BaseException` or a bare `except:` that swallows `CancelledError`. A `create_task` result that is not stored. No semaphore on a large batch.
- *How to fix it:* gather the calls with `return_exceptions=True`. Use `await asyncio.sleep`. Put each call under `asyncio.timeout`. Catch `Exception`, not `BaseException`, and propagate `CancelledError`. Save task references, because "the event loop only keeps weak references to tasks". Add a `Semaphore`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

**6. Retrying everything, for ever, and untestably**

- *How to spot it:* `except Exception: continue` in a `while True`. A 400 is retried. A real `sleep` is hard-coded, so the test takes seconds.
- *How to fix it:* one `is_retryable` function. A capped `for` loop. A wait that doubles. The sleep function passed in as a parameter. ([sdk-python](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python); the injected sleep is team advice.)

**7. Calling `json.loads` on raw model text with no `except`**

- *How to spot it:* a `JSONDecodeError` traceback when the reply has a sentence around the JSON or was cut off.
- *How to fix it:* extract first, catch `json.JSONDecodeError`, and decide what happens next. ([json](https://docs.python.org/3/library/json.html))

**8. Coding in silence**

- *How to spot it:* you have typed for two minutes and said nothing.
- *How to fix it:* say one sentence before each block of code: what it is for and which rule it follows. (Team advice.)

**9. Starting to type before restating the problem**

- *How to spot it:* ten minutes in, you learn that the tool calls were meant to run in order.
- *How to fix it:* restate, ask about edge cases, state the plan. Three minutes at most. (Team advice.)

**10. Testing only the happy path, or not testing at all**

- *How to spot it:* your only script entry ends with `end_turn` straight away.
- *How to fix it:* keep a ready-made failing script: two tool calls in one reply, one of them unknown. Sample 2 ends with one. (Team advice.)

**11. Retrying a spend-cap 429, or ignoring `retry-after` (added 2026-11, deepening)**

- *How to spot it:* a retry loop that treats every 429 alike; waits shorter than the header says; the same 429 repeated until attempts run out.
- *How to fix it:* read `error.details.error_code`; stop on `enforced_spend_limit_reached`; otherwise wait `max(retry_after, jittered backoff)`. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors))

**12. Backoff with no jitter and no budget (added 2026-11, deepening)**

- *How to spot it:* `base * 2 ** n` with no random part; no deadline; many clients retrying at the same instants.
- *How to fix it:* full jitter plus a `deadline` check before each sleep (Sample 7). ([AWS jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

**13. Retrying a write with no idempotency key (added 2026-11, deepening)**

- *How to spot it:* a retry wrapper around a tool that creates, sends or pays; a duplicate record after a timeout.
- *How to fix it:* send a key, make sure the downstream service honours it, and choose the key (by `id` or by arguments) on purpose (Sample 8). ([Stripe](https://docs.stripe.com/api/idempotent_requests))

**14. A worker pool whose `join()` never returns (added 2026-11, deepening)**

- *How to spot it:* the program hangs after one item raised; `task_done()` is not in a `finally`. A `ValueError` from `task_done()` means it was called more times than items were put.
- *How to fix it:* `try` / `except Exception` / `finally: queue.task_done()` in the worker (Sample 11). ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

**15. Waiting on `wait()` or `as_completed()` and leaking tasks (added 2026-11, deepening)**

- *How to spot it:* work still running after a timeout; passing bare coroutines to `wait()` (an error since 3.11); an empty `aws` set.
- *How to fix it:* wrap in `create_task`; cancel the `pending` set yourself and gather it (Sample 12). ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**16. Parsing each `input_json_delta` as it arrives, or trusting a stream that just stopped (added 2026-11, deepening)**

- *How to spot it:* `JSONDecodeError` on `{"location": "San Fra`; a half-built tool call executed after a dropped connection.
- *How to fix it:* join the strings per `index`, parse at `content_block_stop`, require `message_stop`, discard half-built `tool_use` blocks (Sample 13). ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**17. Catching a status code for an error that arrived inside a stream (added 2026-11, deepening)**

- *How to spot it:* `except RateLimitError` or a status check that never fires during streaming; overload errors go uncaught.
- *How to fix it:* catch `anthropic.APIStatusError` and check `e.type == "overloaded_error"`. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**18. Trusting the schema alone, or splitting a tool pair while trimming (added 2026-11, deepening)**

- *How to spot it:* a 400 with "tool_use ids were found without tool_result blocks immediately after" after you trimmed; a value the schema subset cannot limit (for example `days=500`) reaching the tool.
- *How to fix it:* trim whole assistant/user pairs and keep the first user message; check ranges in code and return `is_error: true` naming the field (Sample 14). ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls), [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

**19. Forcing `tool_choice` on a model that rejects it, or prefilling `{` (added 2026-11, deepening)**

- *How to spot it:* HTTP 400 `invalid_request_error`, with `tool_choice: type "tool" and "any" are not supported for this model.` or "This model does not support assistant message prefill."
- *How to fix it:* use `auto` with strict tools, or structured outputs. ([errors](https://platform.claude.com/docs/en/api/errors))

**20. Tests that sleep for real, or async tests that never run (added 2026-11, deepening)**

- *How to spot it:* a test that takes seconds; an `async def` test that does not actually run its body (the exact pytest-asyncio behaviour in strict mode was not verified; observe it in lab Step 16). The docs say only that in strict mode, tests without the marker are "not handled by pytest-asyncio". ([pytest-asyncio concepts](https://pytest-asyncio.readthedocs.io/en/stable/concepts.html))
- *How to fix it:* inject `sleep`, `now` and `rng`; use `AsyncMock`; mark async tests (Sample 16). ([pytest-asyncio](https://pytest-asyncio.readthedocs.io/en/stable/), [unittest.mock](https://docs.python.org/3/library/unittest.mock.html))

**21. Test state shared through a module-level fake, or a fixture with too wide a scope (added 2026-11-27, deepening)**

- *How to spot it:* a test passes alone but fails when run after another, or the results change when the order changes; a fake's call count or scripted replies include leftovers from an earlier test.
- *How to fix it:* build the fake inside a fixture with the default `function` scope, so each test gets a new one (Sample 18). Keep `module` or `session` scope for costly, read-only setup. ([pytest fixtures](https://docs.pytest.org/en/stable/how-to/fixtures.html); the failure mode itself is content team judgement, resources.md section 7)

**22. A generator reused, a `@contextmanager` without `try/finally`, a `deque` used where loss matters (added 2026-11-27, deepening)**

- *How to spot it:* a second `list(gen)` returns `[]`; cleanup code does not run when the `with` block raises; an old message vanishes from a window with no error.
- *How to fix it:* call the generator function again for a fresh generator; put the cleanup in `finally` around the `yield`; do not use `deque(maxlen=N)` where dropping the oldest item is not acceptable (Sample 17). (Content team judgement, resources.md section 7, built on [contextlib](https://docs.python.org/3/library/contextlib.html) and [collections](https://docs.python.org/3/library/collections.html).)

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Say the answers out loud, as you would in an interview, then write them down. Vague answers will be challenged.

1. You are handed Sample 6 and five minutes. Name four of its faults. For each, say which rule it breaks and what would happen at run time against the real API. Then say which faults the fake client would **not** reveal, and why.
2. The model returns three `tool_use` blocks in one reply: two read-only lookups and one file write. Explain how you would run them and why. Then explain exactly what the next user message contains if the second lookup times out. Say where the `except TimeoutError` goes, and why `except Exception` is safe but `except BaseException` is not.
3. An interviewer says: "Write a retry wrapper." Talk through your first three minutes: what you restate, which two questions you ask, and the plan you state. Then name the errors you retry, the errors you do not, how the wait grows, and how you make the function testable without waiting.
4. *(Added 2026-11, deepening.)* Your retry wrapper gets a 429 with `retry-after: 3`, then a 429 with no header and error code `enforced_spend_limit_reached`. What does each case do, and why? Then add jitter and a total deadline: write the delay line, say what `now`, `sleep` and `rng` are for, and explain how your retry layer and the SDK's own retries interact.
5. *(Added 2026-11, deepening.)* A `write_file` tool times out and the model issues the call again as a new `tool_use`. Explain how an idempotency key built from the `tool_use` `id` behaves, how one built from the arguments behaves, and what the downstream service must do for either to work. Then describe the three states of a circuit breaker and how a token bucket differs from a semaphore.
6. *(Added 2026-11, deepening.)* A streamed reply contains a `tool_use` block, and the connection drops. Say which events you saw, where you parse `partial_json`, how you know the stream failed, and what you do with the half-built block. Then say how you would validate a tool call's input before running it, and how you would trim a long history without causing a 400 error.
7. *(Added 2026-11-27, deepening.)* Two tests share one `FakeClock` created at module level, and the second passes alone but fails after the first. Explain why, and how a fixture with the default scope fixes it. Then say what each of these does wrong: a `@contextmanager` with no `try/finally`, a generator that is read twice, a `deque(maxlen=N)` used for an audit log, and a decorator written without `functools.wraps`.

---

## 10. Sources

All taken from this topic's `resources.md`.

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Handle tool calls | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls | `tool_use` / `tool_result` shape, ordering rules, `is_error` | 2.2 | 20 min | Essential |
| Parallel tool use | https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use | Running several tool calls, one result message, skipped-call results | 2.2, 1.4 | 20 min | Essential |
| Handling stop reasons | https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons | All `stop_reason` values, `max_tokens` with `tool_use`, empty `end_turn` | 2.2 | 15 min | Essential |
| Python docs: Coroutines and Tasks | https://docs.python.org/3/library/asyncio-task.html | gather, TaskGroup, timeout, wait_for, create_task, CancelledError | 1.4 | 40 min | Essential |
| Anthropic Python SDK page | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | Async client, retries, timeouts, error classes | 1.4 | 20 min | Optional |
| Building effective agents | https://www.anthropic.com/engineering/building-effective-agents | Agent as a loop, stopping conditions, tool design | 2.2 | 30 min | Optional |

Also used for single facts:

- Python docs: json — https://docs.python.org/3/library/json.html
- Python docs: Synchronization primitives (Semaphore) — https://docs.python.org/3/library/asyncio-sync.html

**Added 2026-11, deepening** (all from `resources.md`)

| Title | URL | Covers | Time | Rating |
|---|---|---|---|---|
| Claude API errors | https://platform.claude.com/docs/en/api/errors | Status to error type, SDK retry rule, exception classes, dropped streams, prefill and `tool_choice` 400s | 25 min | Essential |
| Handle errors | https://platform.claude.com/docs/en/api/handle-errors | Errors inside a stream, SDK does not retry them | (with the above) | Essential |
| Rate limits | https://platform.claude.com/docs/en/api/rate-limits | Token bucket, `retry-after`, spend-cap and ramp-limit 429s, rate-limit headers | 20 min | Essential |
| Streaming messages | https://platform.claude.com/docs/en/build-with-claude/streaming | Event flow, `input_json_delta`, error events, recovery | 25 min | Essential |
| asyncio Queues | https://docs.python.org/3/library/asyncio-queue.html | Queue, `join` / `task_done`, worker pool, `shutdown` | 15 min | Essential |
| Circuit Breaker pattern (Azure) | https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker | States, counters, combining with retry | 15 min | Optional |
| Timeouts, retries and backoff with jitter (AWS) | https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter | Why retries add load, jitter, token bucket for retries, idempotency | 20 min | Optional |
| Strict tool use | https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use | `strict: true` | 25 min (with next) | Optional |
| Define tools | https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools | Tool fields, `tool_choice`, forced-tool limits | (with above) | Optional |
| Structured outputs | https://platform.claude.com/docs/en/build-with-claude/structured-outputs | `output_config.format`, `messages.parse`, schema subset | n/a | Optional |
| Token counting | https://platform.claude.com/docs/en/build-with-claude/token-counting | `count_tokens`, estimate, limits, tokenizer change | n/a | Optional |
| Context editing | https://platform.claude.com/docs/en/build-with-claude/context-editing | `clear_tool_uses_20250919`, beta header | n/a | Optional |
| MDN Retry-After | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After | The two header forms | n/a | Optional |
| Stripe idempotent requests | https://docs.stripe.com/api/idempotent_requests | Idempotency key mechanism, used as a model only | n/a | Optional |
| unittest.mock | https://docs.python.org/3/library/unittest.mock.html | `AsyncMock`, `patch` | 30 min (with next) | Optional |
| pytest parametrize | https://docs.pytest.org/en/stable/how-to/parametrize.html | Table-driven tests | (with above) | Optional |
| pytest-asyncio | https://pytest-asyncio.readthedocs.io/en/stable/ and https://pytest-asyncio.readthedocs.io/en/stable/reference/configuration.html and https://pytest-asyncio.readthedocs.io/en/stable/concepts.html | `@pytest.mark.asyncio`, strict and auto mode | n/a | Optional |
| pytest fixtures how-to (added 2026-11-27) | https://docs.pytest.org/en/stable/how-to/fixtures.html | `@pytest.fixture`, request by name, `yield` teardown, scope | 20 min | Essential |
| functools.wraps (added 2026-11-27) | https://docs.python.org/3/library/functools.html | `wraps`, `update_wrapper`, `__wrapped__`, decorator shape | 10 min | Optional |
| Python docs: collections, time complexity, contextlib, typing, tutorial (classes) | https://docs.python.org/3/library/collections.html , https://docs.python.org/3/builtins/time-complexity.html , https://docs.python.org/3/library/contextlib.html , https://docs.python.org/3/library/typing.html , https://docs.python.org/3/tutorial/classes.html | Warm-up topics | n/a | Optional |

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson has been run. Every expected output is the content team's expectation.
- No official or maintainer source listing real coding-interview questions for agent roles was found. The problem types, the six-step routine, the 30-minute timeline, the fixing order and mistakes 8 to 10 are content team judgement.
- The fake client, and Samples 2 to 6, are content team code. The brief's only official code is the async client call, the timeout pattern and the error-result JSON.
- Sample 4 has no jitter or `retry-after`. Sample 7 (added 2026-11) adds both. The full-jitter formula in it is team judgement: the AWS "Exponential Backoff and Jitter" blog returned only navigation text, so its named formulas (Full, Equal, Decorrelated Jitter) are not sourced. The Builders' Library page confirms the idea of jitter but gives no code. `retry-after` in the HTTP-date form is not parsed; RFC 9110 section 10.2.3 could not be read (MDN was used).
- Added 2026-11 (deepening), could not verify: idempotency keys on the Claude Messages API (no Anthropic page read mentions one, so none is claimed); what `JSONDecoder.raw_decode` raises and whether it takes a start index; the exact dictionary shapes of `content_block_start` and `message_delta` events (Sample 13 assumes them); what an `AsyncMock` iterable `side_effect` does with exception objects; `assert_not_awaited` and `pytest.raises` (pytest pages for those were not read); what happens in pytest-asyncio strict mode when the marker is missing (the docs say only "not handled by pytest-asyncio"); pytest and pytest-asyncio install commands and versions; pytest `autouse`, `conftest.py` sharing, fixture finalization order and async fixture examples (the fixtures page was read 2026-11-27 as a processed summary, so `@pytest.fixture`, request by name, `yield` teardown and `scope` are sourced but nothing else about fixtures is); whether the type hints in Sample 7 pass a type checker; whether `Sample 17` to `Sample 19` behave as the expected outputs say (none run); the `jsonschema` package; any retry, breaker or rate-limiter library; `disable_parallel_tool_use` with `auto`; `asyncio.shield` beyond the `wait_for` mention; the last 12,853 characters of the structured-outputs page and the last 2,146 of the context-editing page; Message Batches as a rate-limit lever.
- Stream-handling and queue facts were read as processed text; the streaming page was read up to the thinking example and in its "Error recovery" section.
- That `gather` returns results in input order (Sample 3 relies on it) is now sourced: resources.md fact 97, quoting https://docs.python.org/3/library/asyncio-task.html, "The order of result values corresponds to the order of awaitables in aws."
- No retry library was opened, so none is recommended.
- The stop-reasons page was read only up to 100,000 of 124,071 characters. The asyncio, json, Semaphore and Anthropic blog pages were read as processed summaries, so quoted sentences are as the tool returned them.
- The model ID `claude-sonnet-5-5` is listed on the parallel-tool-use page as supported. Its pricing and the current model table were not opened. The samples never send it to a real API.
- The `anthropic` package version recorded in the brief is 2.14.0 (Python 3.10 or later), from a summary of https://pypi.org/project/anthropic/. This lesson's samples do not install it.
