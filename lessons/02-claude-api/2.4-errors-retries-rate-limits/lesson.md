# 2.4 Errors, retries and rate limits

**Outcome:** you can make the loop survive failed calls, bad tool input and rate limits, with retries that wait longer each time and a hard stop.

**Maturity:** **Established**. Handling HTTP status codes, retrying with backoff, and obeying the `retry-after` header are standard practice and are built into the SDK. Three details change often, so check them each time: tier limits, model names and error codes (the docs say the set of codes "can grow"). ([errors](https://platform.claude.com/docs/en/api/errors), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**Maturity of the added material (added 2026-11, deepening).** SDK retries, backoff, `retry-after` and the circuit breaker pattern are Established. Fallback on a refusal (server-side `fallbacks`, `BetaRefusalFallbackMiddleware`, fallback credit) is **Emerging**: the docs mark it beta and the header names carry dates. A retry budget, a client-side token-bucket throttle, idempotent tool wrappers and checkpoints are Established ideas ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter), [Microsoft circuit breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)), but the SDK has no feature for them, so the code is your own. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

**Cost note:** this topic calls a model, so running the lab has a small cost. Testing failures without spending money or hitting real limits needs a fake client. The lab provides that route.

**Two kinds of statement in this lesson.** Statements followed by a link come from the official docs. Statements marked **Team advice** are the content team's own engineering advice. They are not from the docs.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." The loop from topic 2.2 stops with a traceback the first time a call fails. An agent that cannot survive one failed call is not finished.
- **R8** — "Monitor agents in production, debug failures, and drive continuous improvement." To debug a failure you must know which error it was, which request it was, and what your code did about it. This lesson teaches you to read and log exactly that.

**In real systems**

An agent loop makes many API calls for one task. Each call can fail in several ways. The network can drop. The API can be overloaded, which "can happen under high traffic across all users". You can hit a rate limit. Your own request can be wrong. ([errors](https://platform.claude.com/docs/en/api/errors))

Some of these failures go away if you wait and try again. Others never will. Retrying the wrong kind wastes time and money. Not retrying the right kind makes the agent fragile. This lesson teaches you to tell them apart.

---

## 2. Prerequisites

You need two earlier topics for the core, and a third for the async parts.

- **2.2 Tool use and the hand-written agent loop.** You must have the loop that calls `client.messages.create`, runs tools through `run_tool`, sends back `tool_result` blocks (with `is_error` on failure) and stops at `MAX_TURNS`. This lesson changes that loop.
- **1.5 Calling HTTP APIs.** You must know what an HTTP status code is, what a response header is, what a timeout is, and how to handle an error code from an API.

- **1.4 Async code (added 2026-12, fix).** Needed for sections 3.13 and 3.17, Parts 5 and 6, the `run_bulk` sample in section 6, and lab steps 18 and 21. You must know `async def`, `await`, `async with`, `asyncio.run`, tasks and cancellation. If you have not done 1.4, you can skip those parts and still finish the core of this lesson (sections 3.1 to 3.9, Parts 1 to 4).

You also use `try` / `except` and custom exception classes, which are part of basic Python.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What an API error looks like

When a call fails, the API answers with an HTTP error status and a JSON body. The body has a top-level `error` object that always has a `type` and a `message`. It also has a top-level `request_id`. ([errors](https://platform.claude.com/docs/en/api/errors))

```json
{"type":"error","error":{"type":"not_found_error","message":"The requested resource could not be found."},"request_id":"req_011CSHoEeqs5C35K2UUqR7Fy"}
```

Error body copied from the docs, not a script. Source: [errors](https://platform.claude.com/docs/en/api/errors)

Not run by the content team — you will run and verify it in the lab.

The **request ID** is a unique label for one request. Every response carries it in a `request-id` header, and it is the same value as `request_id` in an error body. Include it when you contact support. ([errors](https://platform.claude.com/docs/en/api/errors))

### 3.2 The error types

Each error has an HTTP status and an `error.type`. ([errors](https://platform.claude.com/docs/en/api/errors))

| Status | `error.type` | Meaning |
|---|---|---|
| 400 | `invalid_request_error` | Problem with the format or content of the request. Also returned when usage reaches a spend limit you set yourself. |
| 401 | `authentication_error` | Problem with the API key (malformed, revoked, expired). |
| 402 | `billing_error` | Problem with billing or payment information. |
| 403 | `permission_error` | The key lacks permission for the resource. |
| 404 | `not_found_error` | Resource not found. |
| 409 | `conflict_error` | The request conflicts with the current state of a resource. |
| 413 | `request_too_large` | The request exceeds the maximum bytes (128 MB for the Messages API). |
| 429 | `rate_limit_error` | You hit a rate limit, the monthly spend cap, or a ramp limit. |
| 500 | `api_error` | Unexpected internal error. Retry only if the `x-should-retry` header is not `false`. |
| 504 | `timeout_error` | The request timed out while processing. This type can also appear with other codes, such as a 500. |
| 529 | `overloaded_error` | The API is temporarily overloaded. |

Source for the table: [errors](https://platform.claude.com/docs/en/api/errors)

### 3.3 Transient and permanent errors

These two words are our own labels. The docs do not use them.

- A **transient** error may go away by itself. An overloaded API (529) or a dropped connection is transient. Waiting and sending the same request again can work.
- A **permanent** error will fail the same way every time. A bad API key (401) or a malformed request (400) is permanent. Sending it again changes nothing. You must fix the request, the key or the account.

**Team advice:** retry only 408, 409, 429, 5xx, connection errors and timeouts. Never retry 400, 401, 403, 404 or 413. Never retry the spend-cap 429 (section 3.7).

**A note on 409 (added 2026-12).** The errors page says of 409: "Resolve the conflict, then retry the request." The SDK still retries 409 by default, but the docs say to resolve the conflict first, so an unchanged resend may keep failing. ([errors](https://platform.claude.com/docs/en/api/errors))

This list matches what the SDK does by default. Without a header telling it what to do, the SDK retries connection errors, timeouts, and statuses 408, 409, 429 and 500 and above. ([errors](https://platform.claude.com/docs/en/api/errors))

### 3.4 How errors reach your Python code

The SDK turns each error into a Python **exception class** from the `anthropic` package. ([errors](https://platform.claude.com/docs/en/api/errors))

| What happened | Exception class |
|---|---|
| 400 | `BadRequestError` |
| 401 | `AuthenticationError` |
| 403 | `PermissionDeniedError` |
| 404 | `NotFoundError` |
| 409 | `ConflictError` |
| 413 | `ContentTooLargeError` |
| 422 | `UnprocessableEntityError` |
| 429 | `RateLimitError` |
| 504 | `GatewayTimeoutError` |
| 529 | `OverloadedError` |
| Every 5xx (500, 504, 529) | `InternalServerError` |
| Every error response | `APIStatusError` |
| Client timeout | `APITimeoutError` |
| Every connection failure before a response, including a client timeout | `APIConnectionError` |
| Every error except a dropped stream | `APIError` |

Source for the table: [errors](https://platform.claude.com/docs/en/api/errors)

Four things to know about this table.

1. **Broad classes catch narrow ones.** A class also catches its subclasses. For example, `RateLimitError` also catches `EnforcedSpendLimitReachedError`. So in a chain of `except` lines, put the narrower class first. ([errors](https://platform.claude.com/docs/en/api/errors))
2. **There is no class for 402.** Catch `APIStatusError` and compare `status_code`. ([errors](https://platform.claude.com/docs/en/api/errors))
3. **The table goes by HTTP status, not by `error.type`.** A 503 with type `overloaded_error` counts as a 5xx, not as a 529. ([errors](https://platform.claude.com/docs/en/api/errors))
4. **Two families.** An `APIStatusError` means the API answered with an error. An `APIConnectionError` means no response arrived at all.

An `APIStatusError` gives you these fields: `status_code`, `type` (the `error.type`), `api_message` (the `error.message`), `error_code` (from `error.details.error_code`, if any), `details` and `request_id`. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors)) It also keeps the raw HTTP response, with its headers, in `response`. An `APIConnectionError` keeps the underlying exception in `__cause__`. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

Here is the docs' own sample for catching errors by kind.

**Learning prototype**

```python
import anthropic

client = anthropic.Anthropic()

try:
    client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": "Hello, Claude"}],
    )
except anthropic.EnforcedSpendLimitReachedError as e:
    # One error code: enforced_spend_limit_reached
    print("Monthly spend cap reached:", e.api_message)
except anthropic.RateLimitError as e:
    # One HTTP status: any other 429
    print("Rate limited. Request ID:", e.request_id)
except anthropic.APIConnectionError:
    # An error with no response, such as a network failure or a timeout
    print("Connection failed")
except anthropic.APIStatusError as e:
    # Every other error response
    print(e.status_code)  # HTTP status
    print(e.type)  # error.type
    print(e.api_message)  # error.message
    print(e.error_code)  # error.details.error_code if any
    print(e.details)  # error.details if any
    print(e.request_id)  # request_id
```

Not run by the content team — you will run and verify it in the lab.

Copied from the docs. The only change is the `import anthropic` line, which the page omits. Source: [handle-errors](https://platform.claude.com/docs/en/api/handle-errors)

Notice the order. `EnforcedSpendLimitReachedError` comes before `RateLimitError`, because the second also catches the first. `APIStatusError` comes last, because it catches every error response.

### 3.5 Retry, backoff and jitter

A **retry** is sending the same request again after it failed.

**Backoff** means waiting before a retry. **Exponential backoff** means the wait doubles each time: for example 0.5 seconds, then 1, then 2, then 4. The reason is simple. If the API is overloaded, hitting it again at once makes things worse. Waiting longer each time gives it room to recover.

A **cap** is the longest wait you allow, so the doubling does not grow without end.

**Jitter** is a small random amount added to each wait. Without it, many clients that failed at the same moment would all retry at the same moment.

**Team advice:** the formula is `delay = min(cap, base * 2**attempt)` plus random jitter. When the response has a `retry-after` value, use that instead.

### 3.6 What the SDK already does for you

The SDK retries some failures for you, so you may not have seen them yet.

- "By default, the SDK retries a failed request up to two times (three attempts in all)." ([errors](https://platform.claude.com/docs/en/api/errors))
- **Whether it retries:** if the response has an `x-should-retry` header (`true` or `false`), the SDK follows it. Otherwise it retries connection errors, timeouts, and statuses 408, 409, 429 and 500 and above. ([errors](https://platform.claude.com/docs/en/api/errors))
- **How long it waits:** if the response has a `retry-after` header, it waits as long as the header says. Otherwise it uses "exponential backoff from 0.5 to 8 seconds". ([errors](https://platform.claude.com/docs/en/api/errors)) Section 3.10 shows the exact formula, which the docs pages do not give.
- **An error reaches your code only after the SDK's own retries have failed.** ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

You control the number of retries with `max_retries`. Set it for the whole client or for one request. `0` turns retries off.

**Learning prototype**

```python
from anthropic import Anthropic

# Configure the default for all requests:
client = Anthropic(
    max_retries=0,  # default is 2
)

# Or, configure per-request:
client.with_options(max_retries=5).messages.create(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude"}],
    model="claude-opus-5-5",
)
```

Not run by the content team — you will run and verify it in the lab.

Copied from the docs. The only change is the added `from anthropic import Anthropic` line: the page's fragment omits it, and the code check found the fragment cannot run without it. Source: [python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)

**Timeouts.** The default client timeout is 10 minutes. The `timeout` option takes a number of seconds, set on the client (`Anthropic(timeout=20.0)`) or per request (`client.with_options(timeout=5.0)`). On a timeout the SDK raises `APITimeoutError`. Timed-out requests are retried twice by default. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### 3.7 Rate limits

A **rate limit** is a cap on how much you may use the API in a period of time. There are three measures, each per model class. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

- **RPM** — requests per minute.
- **ITPM** — input tokens per minute.
- **OTPM** — output tokens per minute.

Exceed any one and you get a 429 that says which limit you hit. "When the response has a `retry-after` header, wait that many seconds before retrying." ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**It is not a counter that resets each minute.** The API uses the **token bucket** algorithm. Picture a bucket that holds your allowance. Each request takes some out. The bucket refills continuously, up to its maximum. It does not jump back to full at fixed intervals. One result surprises people: a short burst can trigger a 429 even when your average is below the per-minute limit. A limit of 60 RPM may be enforced as 1 request per second. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**Three different things all arrive as a 429.** They need different reactions.

| Kind of 429 | How to tell | What to do |
|---|---|---|
| Ordinary rate limit (RPM, ITPM or OTPM) | The message says which limit. | Wait, then retry. Use `retry-after` when it is present. |
| Ramp limit | `error.details.error_code` is `ramp_limit_exceeded`. It comes from a sharp increase in usage, even when you are under ITPM and OTPM. | Wait at least `retry-after`. Hold traffic at a level where requests succeed. Increase by at most one step per minute. |
| Monthly spend cap | `error.details.error_code` is `enforced_spend_limit_reached`. There is NO `retry-after` header. The class is `anthropic.EnforcedSpendLimitReachedError`. The message starts "You have reached your API usage limits". | Do not retry. "Retrying, including the SDK's automatic retries, fails until access resumes." |

Source for the table: [rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors)

The docs add: "A spend-cap 429 keeps failing until access resumes, so limit your retries after a 429." ([errors](https://platform.claude.com/docs/en/api/errors))

One more trap. A spend limit **you set yourself** does not return a 429, except limits on the Claude Code workspace, which can return a 429 with a `retry-after` header. Otherwise it returns HTTP 400 `invalid_request_error`, with a message starting `You have reached your specified API usage limits`. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [errors](https://platform.claude.com/docs/en/api/errors))

### 3.8 Bad tool input is a different kind of failure

Everything above is about the API call failing. A second kind of failure happens inside your loop: the model asks for a tool with input your code cannot use.

This is not an API error. No exception comes from the SDK. The call succeeded and the model simply gave your tool something wrong.

So the answer is not a retry of the API call. The answer is the mechanism from topic 2.2: send a `tool_result` with `is_error: true` and let the model correct itself.

**Team advice:** check `block.input` against the tool's JSON schema (topic 1.3) before running the tool. If it fails, return a `tool_result` with `is_error: true` and a message that says what to fix. Cap how many times a tool may fail in a row.

### 3.9 The hard stop

A **hard stop** is a limit that ends the work no matter what. Retries and error results both mean "try again". Without a limit, "try again" can run forever and keep costing money.

**Team advice:** use three separate hard stops, and raise a named exception when one trips.

1. Maximum retries per call.
2. Maximum loop turns (you already have `MAX_TURNS` from 2.2).
3. A total time or token budget for the whole task.

### 3.10 What the SDK does inside a retry (added 2026-11, deepening)

Section 3.6 gave the docs' summary. The exact numbers below come from the SDK's Python source, read through a fetch tool that returns processed text. Treat quotes as "as the tool reported them". Part of the source file (the last 8,094 characters) was not read. ([constants](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_constants.py), [base client](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_base_client.py))

- **Constants:** `INITIAL_RETRY_DELAY = 0.5`, `MAX_RETRY_DELAY = 8.0`, `DEFAULT_MAX_RETRIES = 2`, and a default timeout of `Timeout(timeout=10 * 60, connect=5.0)`. So the connect step has its own 5-second limit even though the whole request may take up to 10 minutes.
- **The formula:** `sleep_seconds = min(0.5 * 2.0 ** nb_retries, 8.0)`, then multiplied by `jitter = 1 - 0.25 * random()`. So the SDK **does** add jitter. It shortens the wait by up to 25 percent. The raw values go 0.5, 1, 2, 4, 8 and then stay at 8. A code comment in the source says "plus-or-minus half a second", which does not match the maths. Trust the formula.
- **Header order:** the SDK reads `retry-after-ms` first (milliseconds, divided by 1000), then `retry-after` (float seconds), then tries to read an HTTP date. When a header is present its value is used **instead of** the formula.
- **No 60-second cap.** The only cap in the code is `min(retry_after, 4_294_967.0)`. If the server says "wait 300 seconds", the SDK is willing to wait 300 seconds. Your total time budget must cover that case. (Team advice.)
- **Should it retry?** `x-should-retry` ("true" or "false") is followed first. Otherwise the SDK retries 408, 409, 429 and any status of 500 or more.
- **Retry counter:** the SDK sends an `x-stainless-retry-count` header with the number of retries taken so far.

### 3.11 Idempotency: retrying calls that change the world (added 2026-11, deepening)

An **idempotent** operation is one where repeating it has the same effect as doing it once. The AWS Builders' Library says: "APIs with side effects aren't safe to retry unless they provide idempotency." Idempotency "guarantees that the side effects happen only once no matter how often you retry." Read-only calls are usually idempotent. Calls that create things may not be. ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

Two separate places need this thought.

1. **The model call itself.** None of the docs pages opened (errors, rate limits, Python SDK) describe an idempotency key for `messages.create`. In the SDK source, the idempotency header is `None` by default, so no `Idempotency-Key` header is sent. So a retried `messages.create` is a **new** generation request, and you are billed again if it completes. ([base client](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_base_client.py)) This lesson could not confirm whether the API honours such a header if you sent one. Do not rely on it.
2. **Your write tools.** The same write can be asked for twice in two different ways (fix added 2026-12). A timeout is the worst case in both: the first call may have succeeded even though you saw no answer.
   - **A replay of the same block.** You resume a run from a saved transcript, or your own code retries the same `tool_use` block. The block `id` is the same, so a block-id key catches it.
   - **The model re-issues the call after an error.** The tool-use docs say Claude "might then call the tool again with a new `tool_use` block" ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)). A new block has a NEW `id`. A block-id key cannot catch it. You need a business key, for example an order number, or sku plus date.

**Team advice** for write tools:

- Mark each tool in your registry as read-only or write. Auto-retry only read-only tools.
- Make each write tool safe to repeat. Build an idempotency key. For a write tool use a **business key** (for example an order number, or sku plus date), because it also catches a model re-issue with a new block `id`. The block `id` only stops a replay of the same block, so use it alone for read-only or harmless tools. Store the result of every completed call. If the same key comes again, return the stored result and do not run the tool.
- Do not retry a write tool after a timeout unless it is idempotent.
- After a crash, replay from the saved transcript: a `tool_use` that already has a stored `tool_result` must not run again. One with no stored result is the only candidate for a re-run.

Part 4 in section 5 shows this.

### 3.12 Retries multiply: retry amplification and the retry budget (added 2026-11, deepening)

Section 4 (below) shows that your retries times the SDK's retries multiply. The same thing happens across layers of a system. The AWS article gives the warning: "If each layer retries independently, the load on the database will increase 243x, making it unlikely to ever recover." ([AWS Builders' Library](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter))

The same article makes four points that apply to your loop:

- **Jitter** "adds some amount of randomness to the backoff to spread the retries around in time", because "If all the failed calls back off to the same time, they cause contention or overload again when they are retried."
- **Cap the backoff** to a maximum value, and generally limit the number of retries.
- **Client errors should not be retried with the same request, because they aren't going to succeed later.** (The page says "client errors", not "4xx".) *Team reading, not on the page:* 408, 409 and 429 are 4xx codes that the SDK still retries (section 3.3), because they report timing, conflict or load rather than a bad request.
- **A retry budget** limits retries locally with a token bucket: "This allows all calls to retry as long as there are tokens, and then retry at a fixed rate when the tokens are exhausted." The article prefers this to circuit breakers, which "introduce modal behavior into systems that can be difficult to test."

A **retry budget** is a shared allowance of retries for the whole process. Every retry takes one token. Successful calls slowly give tokens back. When the allowance is empty, a failing call is not retried. This stops one bad hour from creating unlimited retries.

**Team advice:** give each job its own attempts limit (`MAX_ATTEMPTS`) plus one global budget. The SDK has no feature for this. In your own wrapper, a full jitter (a random wait between 0 and the capped exponential value) spreads retries more than the SDK's 25 percent. That is your choice, not a documented Anthropic recommendation.

### 3.13 Client-side throttling: semaphore versus token bucket (added 2026-11, deepening)

Retrying after a 429 is a reaction. **Throttling** is staying under the limit so you do not get the 429. You do it in your own code, before you send.

A **semaphore** is a counter that limits how many things run at once. In Python, `asyncio.Semaphore(value=1)` "manages an internal counter which is decremented by each `acquire()` call and incremented by each `release()` call". It blocks at zero. Prefer `async with sem:`. It is "Not thread-safe." `BoundedSemaphore` raises `ValueError` if `release()` pushes the counter above its starting value. ([asyncio sync](https://docs.python.org/3/library/asyncio-sync.html))

A semaphore caps **concurrent** requests, not **requests per second**. Section 3.7 says the API uses a token bucket, and that 60 RPM may be enforced as 1 request per second. So 4,000 RPM allows bursts that the API's bucket may still reject. (Team conclusion from the two sources.) ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**Team advice:** build your own small token bucket with a capacity, a refill rate per second and an `await acquire(cost)` method.

- Use separate buckets for requests and for estimated tokens.
- Keep both below your tier limits, with headroom for other workloads that share the key.
- When you see a 429, shrink the refill rate. Read `retry-after` and the `anthropic-ratelimit-*-remaining` headers (through `with_raw_response`, section 6) to decide how far.
- Remember what counts: only `input_tokens` and `cache_creation_input_tokens` count toward ITPM, and OTPM counts generated tokens, not `max_tokens`. So estimate the cost from those. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

Prompt caching raises your real throughput. With 2,000,000 ITPM and an 80 percent cache hit rate, the docs say "you could effectively process 10,000,000 total input tokens per minute". Cache reads also do not count toward a ramp limit. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) Part 6 in section 5 shows the bucket.

### 3.14 Circuit breaker and graceful degradation (added 2026-11, deepening)

Retries help with short faults. If a service is down for minutes, retries only pile on load and make every caller wait. A **circuit breaker** is a small state machine that stops calling a failing service for a while. Microsoft's pattern page describes three states. ([circuit-breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker))

| State | What happens |
|---|---|
| Closed | Calls go through. Failures are counted. Crossing the threshold within a time period moves to Open and starts a time-out timer. |
| Open | Calls "fail immediately and an exception is returned". |
| Half-Open | A limited number of trial calls go through. A success moves back to Closed and resets the failure counter. Any failure returns to Open and restarts the timer. |

Design notes from the same page:

- The Open state "can return a default value that's meaningful to the application". That is **graceful degradation**: give a weaker answer instead of none.
- Retry logic should stop when the breaker says the fault is not transient.
- It is not "a substitute for handling exceptions in the business logic".
- Look at the exception type: more time-outs may be needed to trip it than hard failures. Log every state change. Keep one breaker per independent resource. An overload response that says "retry in a few minutes" can trip it at once ("accelerated circuit breaking").

**Team advice** for your loop:

- Count only retryable failures: 429 that is not the spend cap, 5xx, 529 and timeouts. Count them per model.
- Do **not** count 400, 401, 403, 404 or a `refusal`. Those are request bugs or policy decisions, not outages.
- When the breaker opens, stop calling that model, fail fast with a named exception, and run the degraded path: a cached answer, a smaller model, a queue for later, or a human handoff.
- Probe with one call in Half-Open. State is per process unless you share it.

Part 7 in section 5 shows a small breaker.

### 3.15 Falling back to another model: overload versus refusal (added 2026-11, deepening)

Two different events both make people say "fall back". They are handled differently.

**A refusal is not an error.** It is a normal HTTP 200 with `stop_reason: "refusal"` and a `stop_details` object with `type`, `category` and `explanation` (`category` and `explanation` can be `null`). The categories are `cyber`, `bio`, `frontier_llm`, `reasoning_extraction` and `general_harms`. "The text is not stable, so display it rather than parse it." ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

So your loop must branch on `stop_reason` next to `tool_use` and `end_turn`. The docs' handling table says: `end_turn` use the response; `max_tokens` raise `max_tokens` or continue; `stop_sequence` read which fired; `tool_use` run tools; `pause_turn` send the assistant content back unchanged; `refusal` "Read `stop_details` and retry on a fallback model"; `model_context_window_exceeded` treat the response as truncated. ([handling-stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) A refusal can arrive before any output or mid-stream, and the docs say: "treat any partial output as incomplete and discard it." ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)) **Team advice:** never feed refusal content back as a tool result.

Billing for refusals: a refusal before any output is billed only for the categories `bio`, `frontier_llm` and `reasoning_extraction` (as of the page, "as of September 2026"). `cyber` and `general_harms` before output are not billed. A mid-stream refusal bills input and the streamed output. Every attempt counts against its own model's rate limits. For `reasoning_extraction` there is no recommended fallback: change the prompt so it does not ask for reasoning in tags or fields, and use `thinking: {"type": "adaptive", "display": "summarized"}` instead. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

There are three ways to fall back on a refusal. All three are beta or marked as new, so this is **Emerging**.

1. **Server-side:** send `fallbacks="default"` (or a list of up to three `{"model": ...}` entries) with the beta header `server-side-fallback-2026-07-01`. It works on the Claude API and Claude Models on Google Cloud (Anthropic managed). Claude Haiku 5.5 has no server-side fallback. It is not supported on Message Batches. The response's top-level `model` is the model that answered. A `fallback` content block marks the handoff, and `usage.iterations` lists each attempt. You must echo the `fallback` block unchanged on the next turn. "Sticky routing" keeps a conversation on the fallback model for about 1 hour.
2. **SDK middleware:** `BetaRefusalFallbackMiddleware([{"model": ...}])` with a shared `BetaFallbackState()`.
3. **Manual retry with a credit token:** prompt caches are per model, so a retry on another model writes the cache again. On a refusal, read `stop_details.fallback_credit_token` and `stop_details.fallback_has_prefill_claim`. Retry with the top-level `fallback_credit_token`, the beta header `fallback-credit-2026-07-01`, and the same `system`, `messages`, `tools`, `tool_choice`, `thinking` and `cache_control`. The token expires 5 minutes after the refusal. A 400 containing "redemption temporarily unavailable" is transient: retry the same request with the same token. If the token is rejected, retry without it. Haiku 5.5 and batch refusals carry no token. The allowed targets are in `allowed_fallback_models` from the Models API. ([fallback-credit](https://platform.claude.com/docs/en/build-with-claude/fallback-credit))

**The key trap: none of this covers overload.** Server-side fallback fires only on a safety-classifier decline: "A rate limit, overload, or server error on the requested model is returned to you as-is." So a fallback on 529, 5xx or 429 is **your own code**: catch the error, then call another model. If the fallback model is itself rate limited or overloaded, the API returns the preceding refusal and `stop_details.recommended_model` names a model to retry directly. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)) The page says the middleware retries a refused request only. Whether it also handles 529 was not confirmed.

**Team advice** for your own overload fallback: choose a second model whose rate-limit bucket is separate (limits are per model class, section 3.7). Expect its prompt cache to be cold and its behaviour to differ. Log the `model` of every response. Whether the answers on the fallback model are good enough is an evaluation question for module 9.

### 3.16 Context overflow, 413 and truncated replies (added 2026-11, deepening)

A growing loop eventually sends too much. Two different errors are easy to mix up.

- **413 `request_too_large` is about bytes.** Limits: Messages API 128 MB, Token Counting 128 MB, Batch 256 MB, Files 500 MB. On the first-party API, Cloudflare can return it before the request reaches the API servers. ([errors](https://platform.claude.com/docs/en/api/errors), section "Request size limits")
- **Context overflow is NOT a 413.** "If the input alone already exceeds the model's context window, the API returns a 400 `invalid_request_error` ("prompt is too long") on every model." On Claude 4.5 and newer, input plus `max_tokens` over the window is accepted, and generation stops with `stop_reason: "model_context_window_exceeded"`. On earlier models it is a validation error unless you send the beta header `model-context-window-exceeded-2025-08-26`. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

So a context overflow shows up as `BadRequestError`, and a retry with the same messages cannot fix it. **Team advice:** match on the error type and treat the message text as unstable.

**Check before you send.** `client.messages.count_tokens(model=..., messages=[...])` returns an object with `.input_tokens`. Pass the same `tools` and `system` that the real request sends, because the endpoint accepts them and they count toward the window. The count is an estimate. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting)) Everything counts toward the window: the system prompt, every message including tool results, images and documents, tool definitions, and output including thinking. `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens` all count toward the window. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**How to shrink the context.**

1. **Truncate each tool result at the tool**, before it enters `messages`. (Team advice.)
2. **Context editing:** the server clears old tool results for you. Beta header `context-management-2025-06-27`, with `context_management={"edits": [{"type": "clear_tool_uses_20250919", ...}]}`. The options are `trigger`, `keep`, `clear_at_least` and `exclude_tools`. The defaults are a `trigger` of 100,000 input tokens, `keep` of 3 tool uses and `clear_tool_inputs` false. Cleared results are replaced by placeholder text. The response reports `context_management.applied_edits` with `cleared_tool_uses` and `cleared_input_tokens`. The token-counting endpoint accepts the same config and returns `context_management.original_input_tokens`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
3. **Server-side compaction** (beta, Claude 4.6 and later) is described as "the primary strategy" for long conversations. This lesson did not open its page, so it only names it. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
4. **Summarise or drop** older turns yourself. **Team advice:** never drop a `tool_use` without its matching `tool_result`, or the reverse. That gives the formatting 400 in section 3.18. Drop them as a pair. This is team code, not from the docs (added 2026-12, deepening):

   **Learning prototype**

   ```python
   def trim_oldest_pair(messages):
       # messages[0] is the first user message: keep it.
       # Then drop the oldest assistant tool_use message and the user
       # tool_result message right after it, together.
       for i in range(1, len(messages) - 1):
           m, nxt = messages[i], messages[i + 1]
           blocks = m["content"] if isinstance(m["content"], list) else []
           uses_tool = any(b.get("type") == "tool_use" for b in blocks)
           if m["role"] == "assistant" and uses_tool and nxt["role"] == "user":
               return messages[:i] + messages[i + 2:]
       return messages                    # nothing safe to drop

   while too_big(MODEL, messages, tools=tools):   # too_big is in Part 10; pass the same tools (and system) as the real request
       shorter = trim_oldest_pair(messages)
       if shorter is messages:
           raise LoopBudgetExceeded("cannot shrink the context")
       messages = shorter
   ```

   Not run by the content team — you will run and verify it in the lab.

   It works on plain dicts (the `to_dict()` form from Part 4), so use it on a transcript saved that way. The `while` loop re-checks the size with `count_tokens` after each drop. Dropping a pair can leave the next message as a user text message after the first one; check that roles still alternate as your API version requires (not verified here). Also, the model loses what that pair said, so for important results summarise instead of dropping.

A reply cut off by `max_tokens` is a related case. A truncated `tool_use` block needs a retry with a higher `max_tokens`. ([handling-stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons))

### 3.17 Async clients and separate timeouts (added 2026-11, deepening)

An **async** program can do other work while it waits for a network answer. The SDK has an async client that "uses the exact same interface" (the page says this under streaming and file uploads): `from anthropic import AsyncAnthropic`, then `await client.messages.create(...)`, run with `asyncio.run(main())`. **Team inference, not documented:** retries, `max_retries`, `timeout` and errors very likely work the same as on the sync client, but no page opened for this lesson says so, and the SDK source for the async client was not read. Test it in the lab before you rely on it. (Fix added 2026-12.) Async streaming uses `async with client.messages.stream(...) as stream:` and `async for text in stream.text_stream`. The default HTTP backend is `httpx2`. For better concurrency, `pip install "anthropic[aiohttp]"` and use `AsyncAnthropic(http_client=DefaultAioHttpClient())` as an `async with`. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Separate timeouts.** A single number is rarely right. `httpx2.Timeout` lets you set the pieces apart: `Anthropic(timeout=httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0))`. The SDK default is `Timeout(timeout=600, connect=5.0)`. `APITimeoutError` is a subclass of `APIConnectionError`. If you need your own HTTP client, use `DefaultHttpxClient` or `DefaultAsyncHttpxClient`, not a raw `httpx2.Client`, so the default timeouts and connection limits stay. A client from plain `httpx` raises `TypeError`. A warning from the docs (section "Long requests"): "An expected request latency longer than the timeout for a non-streaming request will result in the client ending the connection and retrying without receiving a response." ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) **Team inference, not in the docs:** a short `read` timeout on a quiet stream may end the connection in the same way. The page says nothing about that case. (Fix added 2026-12.)

**Team advice** for your own async retry:

- Use `asyncio.sleep`, never `time.sleep`. A blocking sleep freezes every other task.
- Re-raise `asyncio.CancelledError`. Do not swallow it.
- SDK timeouts are **per attempt**. A total deadline for a whole job needs your own `asyncio.timeout`.

### 3.18 Bad tool input and tool errors in more detail (added 2026-11, deepening)

Section 3.8 gave the idea. Here are the exact rules from the tool-use docs. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

- The `tool_result` block has an optional `is_error`: "Set to `true` if the tool failed or the call was invalid."
- "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows."
- Send a `tool_result` for every `tool_use` block "even if the tool failed".
- Error messages should say what went wrong and what to try next. The docs' example is `"Rate limit exceeded. Retry after 60 seconds."`
- For **server tools** you do not send `is_error`. The API puts the error inside the tool's result block.
- **Formatting rules:** results must immediately follow their `tool_use` message. `tool_result` blocks must come first in the user content, with any text after them. A bad shape gives a 400 containing "tool_use ids were found without tool_result blocks immediately after".

Here is the docs' example of reporting a failure.

**Learning prototype (JSON, copied from the docs)**

```json
{
  "role": "user",
  "content": [
    {
      "type": "tool_result",
      "tool_use_id": "toolu_01A09q90qw90lq917835lq9",
      "content": "ConnectionError: the weather service API is not available (HTTP 500)",
      "is_error": true
    }
  ]
}
```

Not run by the content team — you will run and verify it in the lab.

For checking the input itself, the `jsonschema` library gives `Draft202012Validator(schema).iter_errors(instance)`, which "Lazily yield[s] each of the validation errors". The docs example collects them with `sorted(v.iter_errors([2, 3, 4]), key=str)` and prints each `error.message`. `Draft202012Validator(schema).validate(instance)` raises on the first. `format` is not enforced unless you pass `format_checker=Draft202012Validator.FORMAT_CHECKER`. ([jsonschema](https://python-jsonschema.readthedocs.io/en/stable/validate/))

### 3.19 Checkpoints: resuming a long run (added 2026-11, deepening)

A **checkpoint** is a saved copy of the run's state, so a crash does not mean starting over.

**Team advice:** after each completed turn, write to disk the whole `messages` list, the turn counter, the token totals and the `done` store from Part 4. Use JSON. Write to a temporary file and rename it over the real one, so a crash never leaves half a file. On restart, load it and continue from the last full turn. Combine it with Part 4's stored tool results so finished tool calls do not run twice.

**One keying scheme (fix added 2026-12).** There is one `done` store, and it is keyed by `tool_key(block)` from Part 4: a business key for write tools, the block `id` for other tools. It is never keyed by the raw `tool_use` id alone. So the replay check after a restart is `tool_key(block) in state["done"]`, not `block.id in state["done"]`. A check on raw ids would find every write "still to run", because `done` holds business keys for writes. Read-only tools are not stored, so a replay may run them again, which is safe. (Team advice.)

For runs that span several sessions, Anthropic's engineering team describes a longer-term version: a progress file that logs what earlier agents did, git commits with descriptive messages (this "allowed the model to use git to revert bad code changes and recover working states"), an `init.sh`, and a JSON feature list where only the `passes` status is edited. Each session reads the progress notes and git logs first and commits before ending. ([effective harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents))

**A dropped stream** has its own rule. "Tool use and thinking blocks cannot be partially recovered. You can resume streaming from the most recent text block." On Claude 4.5 and earlier, capture the partial text and send it as the start of a new assistant message. On Claude 4.6 and later, send a user message such as "Your previous response was interrupted and ended with [previous_response]. Continue from where you left off." ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

---

## 4. Architecture and execution flow

### The one design decision

The SDK already retries twice. If you wrap `client.messages.create` in your own retry loop as well, the attempts multiply. Four attempts of your own times three SDK attempts is up to twelve real requests for one logical call.

**Team advice:** choose one of two designs and be clear which.

- **Design A — you own the policy.** Set `max_retries=0` on the client and write the retry yourself.
- **Design B — the SDK owns the policy.** Keep the SDK retries, write no retry of your own, and add only loop-level hard stops.

This lesson teaches Design A, because writing the policy yourself is how you learn it. Section 7 says when Design B is the better choice.

### Diagram

```mermaid
flowchart TD
    A[Loop turn starts] --> B{Time budget left?}
    B -- no --> X1[raise LoopBudgetExceeded]
    B -- yes --> C[call_with_retry: send the request]
    C --> D{Exception?}
    D -- no --> H[Response received]
    D -- yes --> E{Retryable?}
    E -- no: 400, 401, 403, 404, 413, spend cap --> X2[re-raise at once]
    E -- yes: 408, 409, 429, 5xx, connection, timeout --> F{Attempts left?}
    F -- no --> X3[raise RetriesExhausted]
    F -- yes --> G[wait: retry-after, or backoff plus jitter]
    G --> C
    H --> I{stop_reason is tool_use?}
    I -- no --> Z[Exit the loop]
    I -- yes --> J[Check each tool input, then run the tool]
    J --> K[Bad input or tool failure: tool_result with is_error true]
    K --> L{Too many tool failures in a row?}
    L -- yes --> X4[raise LoopBudgetExceeded]
    L -- no --> A
```

### What the waits look like

With a base of 0.5 seconds, a cap of 8 seconds and 4 attempts (the values in section 5):

```text
attempt 1  fails -> wait 0.5 s + jitter
attempt 2  fails -> wait 1.0 s + jitter
attempt 3  fails -> wait 2.0 s + jitter
attempt 4  fails -> no wait: raise RetriesExhausted
```

If a failed response has a `retry-after` header, that value replaces the computed wait for that attempt.

### Step by step

1. **The loop checks the time budget.** If the task has run too long, it raises `LoopBudgetExceeded`. (Team advice: hard stop 3.)
2. **The loop asks `call_with_retry` to send the request.** The client has `max_retries=0`, so the SDK makes exactly one attempt. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
3. **If the call succeeds**, the response goes back to the loop. Skip to step 8.
4. **If the call raises**, the code decides whether the error is retryable. It checks, in this order: is it the spend cap (never retry); is it a connection error or timeout (retry; there is no response, so there is no header to read); otherwise, for an error response, does the `x-should-retry` header say `false` (never retry); then is the status 408, 409, 429 or 5xx (retry). Anything else is permanent. ([errors](https://platform.claude.com/docs/en/api/errors))
5. **A permanent error is raised again at once.** No waiting. The caller sees the original exception with its `status_code` and `request_id`.
6. **A retryable error on the last attempt raises `RetriesExhausted`.** (Team advice: hard stop 1.)
7. **Otherwise the code waits, then goes back to step 2.** The wait is the `retry-after` value if the response has one. If not, it is the backoff formula plus jitter. ([errors](https://platform.claude.com/docs/en/api/errors)) The code logs the attempt number, status, request ID and delay first.
8. **The loop reads `stop_reason`**, exactly as in 2.2. If it is not `tool_use`, the loop exits.
9. **For each `tool_use` block, the loop checks the input and then runs the tool.** If the check or the tool fails, the block still gets a `tool_result`, with `is_error: true` and a message that says what to fix.
10. **The loop counts tool failures in a row.** A success resets the count. Too many in a row raises `LoopBudgetExceeded`.
11. **The loop appends the two messages and starts the next turn**, up to `MAX_TURNS`. (Hard stop 2.)

### The full production flow (added 2026-11, deepening)

The first diagram is the core. A production loop adds layers around the call and around the tool step. All of the layers below are team design. Each piece is explained in section 3.10 to 3.19.

```mermaid
flowchart TD
    A[Turn starts: load checkpoint if resuming] --> B{Deadline and token budget left?}
    B -- no --> X1[raise LoopBudgetExceeded]
    B -- yes --> C[Pre-flight: count_tokens, shrink context if over budget]
    C --> D[Throttle: semaphore, then token bucket acquire]
    D --> E{Breaker for this model open?}
    E -- yes --> F[Try fallback model, or degraded path]
    E -- no --> G[call_with_retry: backoff, retry-after, attempts limit]
    G -- RetriesExhausted --> H[Breaker counts a failure] --> F
    G -- permanent error --> X2[re-raise, no breaker count]
    G -- success --> I[Breaker resets]
    F -- both unavailable --> X3[raise DegradedMode]
    F -- success --> J
    I --> J{stop_reason}
    J -- refusal --> X4[Read stop_details, fallback or stop]
    J -- max_tokens with cut tool_use --> K[Retry with higher max_tokens]
    J -- tool_use --> L[Validate input, run each tool once by key]
    J -- end_turn --> Z[Exit the loop]
    L --> M[tool_result for every block, is_error on failure]
    M --> N[Save checkpoint] --> A
```

What the extra steps do, in order:

1. **Resume.** If a checkpoint file exists, load `messages`, the turn counter and the stored tool results, and continue from the last full turn. A `tool_use` that has a stored result does not run again.
2. **Budgets.** Check the time budget and the token budget before each turn.
3. **Pre-flight size check.** Count the tokens. If the context is over your budget, shrink it first (section 3.16). Sending it would only give a 400.
4. **Throttle.** Wait for a semaphore slot and a token-bucket token, so you stay under the limits and avoid the 429.
5. **Breaker check.** If the breaker for the model is open, do not call it. Go to the fallback model or the degraded path.
6. **Call with retry.** The same `call_with_retry` as before. A permanent error is re-raised and does not count against the breaker. `RetriesExhausted` counts as one breaker failure.
7. **Branch on `stop_reason`.** A refusal is handled, not retried blindly. A `tool_use` cut off by `max_tokens` is retried with a higher `max_tokens`.
8. **Run tools once.** Each tool call is keyed, and a repeated key returns the stored result.
9. **Checkpoint.** Save the state after the turn completes.

---

## 5. Small working example

The example changes your 2.2 script. It is shown in three parts. All three go in the same file, in this order, below the `tools` list and the `run_tool` function you already have. `MODEL`, `TASK`, `tools` and `run_tool` are reused from 2.2 unchanged.

The docs give no reference code for a hand-written retry loop. These three parts are written by the content team from the docs' rules and from team advice. They have not been run.

### Part 1 — the retry policy (learning prototype)

Replace the `client = anthropic.Anthropic()` line from 2.2 with this.

```python
import json
import random
import time
import anthropic

client = anthropic.Anthropic(max_retries=0, timeout=60.0)  # we own the retries
MAX_ATTEMPTS = 4     # hard stop 1: attempts per call
BASE_DELAY = 0.5     # seconds
MAX_DELAY = 8.0      # seconds: the cap

class RetriesExhausted(Exception):
    """A retryable error kept happening until attempts ran out."""

def is_retryable(exc):
    if isinstance(exc, anthropic.EnforcedSpendLimitReachedError):
        return False                      # spend cap: retrying cannot work
    if isinstance(exc, anthropic.APIConnectionError):
        return True                       # no response: network or timeout
    if isinstance(exc, anthropic.APIStatusError):
        if exc.response.headers.get("x-should-retry") == "false":
            return False
        status = exc.status_code
        if status is None:                # e.g. a stream error event
            return False
        return status in (408, 409, 429) or status >= 500
    return False

def wait_seconds(exc, attempt):
    response = getattr(exc, "response", None)
    if response is not None and response.headers.get("retry-after"):
        try:
            return float(response.headers["retry-after"])
        except (TypeError, ValueError):
            pass                          # unreadable value: use backoff
    return min(MAX_DELAY, BASE_DELAY * 2 ** attempt) + random.uniform(0, 0.25)
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `max_retries=0` turns the SDK's own retries off. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) Now one call to `messages.create` is exactly one request, and every failure reaches your code.
- `timeout=60.0` replaces the default of 10 minutes. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) The value 60 is our choice for a small example. Without it, one stuck call could hold the loop for 10 minutes.
- `RetriesExhausted` is a named exception. Code that calls yours can catch it by name and knows exactly what happened.
- `is_retryable` checks the spend cap **first**. `EnforcedSpendLimitReachedError` is a kind of `RateLimitError` with status 429, so a later check would wrongly say "retry". ([errors](https://platform.claude.com/docs/en/api/errors))
- `APIConnectionError` covers every failure before a response, including a client timeout. ([errors](https://platform.claude.com/docs/en/api/errors))
- `exc.response.headers` is the raw HTTP response that `APIStatusError` keeps. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) We read `x-should-retry` from it because the docs say: without the SDK's retries, "follow `x-should-retry` and `retry-after` in your own code and use backoff and a retry limit." ([errors](https://platform.claude.com/docs/en/api/errors))
- The status check `(408, 409, 429)` or `>= 500` is the SDK's own default list. ([errors](https://platform.claude.com/docs/en/api/errors))
- `wait_seconds` prefers `retry-after`. The header gives the seconds to wait, and not every 429 carries it. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) `getattr(exc, "response", None)` is there because a connection error has no response. The `try` / `except` around `float(...)` is there so that a value that is not a plain number falls back to backoff instead of crashing. The SDK's own source reads `retry-after-ms` first, then `retry-after` as float seconds, then tries an HTTP date (section 3.10). This Part 1 code reads only the plain-seconds form of `retry-after`, so it ignores the other two. It also does not cap the value (see section 7).
- The `status is None` guard is there because a stream error event can have a missing status (section 6).
- The last line is the backoff formula: double each time, stop at the cap, add jitter. The values 0.5 and 8 copy the SDK's stated range. ([errors](https://platform.claude.com/docs/en/api/errors)) The jitter size, up to 0.25 seconds, is our choice.

### Part 2 — the retrying call (learning prototype)

```python
def call_with_retry(sleep=time.sleep, **request):
    for attempt in range(MAX_ATTEMPTS):
        try:
            return client.messages.create(**request)
        except anthropic.APIError as exc:
            if not is_retryable(exc):
                raise
            if attempt == MAX_ATTEMPTS - 1:
                raise RetriesExhausted(
                    f"Gave up after {MAX_ATTEMPTS} attempts") from exc
            delay = wait_seconds(exc, attempt)
            print(f"attempt={attempt + 1} "
                  f"status={getattr(exc, 'status_code', None)} "
                  f"request_id={getattr(exc, 'request_id', None)} "
                  f"wait={delay:.2f}s")
            sleep(delay)
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `**request` collects the keyword arguments (`model`, `max_tokens`, `tools`, `messages`) and passes them through unchanged. The retry sends the same request again.
- `return client.messages.create(**request)` leaves the function on the first success.
- `except anthropic.APIError` catches every SDK error except a dropped stream. ([errors](https://platform.claude.com/docs/en/api/errors)) A bug in your own code, such as a `TypeError`, is not caught, which is what you want.
- `raise` on its own re-raises the permanent error unchanged, at once.
- `raise RetriesExhausted(...) from exc` is hard stop 1. `from exc` keeps the last real error attached, so you can still read its status and request ID.
- The `print` line logs the attempt number, status, request ID and delay. **Team advice:** log these four on every failure, and never log the API key or full prompts. `getattr(..., None)` is used because a connection error has no status.
- `sleep=time.sleep` makes the wait replaceable. **Team advice:** a test can pass a fake `sleep` so the test does not really wait.

### Part 3 — the loop with three hard stops (learning prototype)

Replace the loop from 2.2 with this.

```python
MAX_TURNS, MAX_TOOL_FAILURES, MAX_SECONDS = 10, 3, 120

class LoopBudgetExceeded(Exception):
    """The loop hit a hard stop before a final answer."""

def check_input(name, tool_input):
    tool = next((t for t in tools if t["name"] == name), None)
    if tool is None:
        raise ValueError(f"Unknown tool: {name}")
    needed = tool["input_schema"].get("required", [])
    missing = [key for key in needed if key not in tool_input]
    if missing:
        raise ValueError(f"Missing input {missing}. {name} needs {needed}.")

messages = [{"role": "user", "content": TASK}]
started, failures = time.monotonic(), 0
for _ in range(MAX_TURNS):
    if time.monotonic() - started > MAX_SECONDS:
        raise LoopBudgetExceeded(f"Over {MAX_SECONDS} seconds")
    response = call_with_retry(model=MODEL, max_tokens=1024,
                               tools=tools, messages=messages)
    if response.stop_reason != "tool_use":
        break
    tool_results = []
    for block in response.content:
        if block.type == "tool_use":
            try:
                check_input(block.name, block.input)
                content, is_error = json.dumps(run_tool(block.name, block.input)), False
                failures = 0
            except Exception as exc:
                content, is_error = str(exc), True
                failures += 1
            tool_results.append({"type": "tool_result", "tool_use_id": block.id,
                                 "content": content, "is_error": is_error})
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": tool_results})
    if failures >= MAX_TOOL_FAILURES:
        raise LoopBudgetExceeded(f"{failures} tool failures in a row")
if response.stop_reason == "tool_use":
    raise LoopBudgetExceeded(f"No final answer after {MAX_TURNS} turns")
print(next((b.text for b in response.content if b.type == "text"), ""))
```

Not run by the content team — you will run and verify it in the lab.

This sample is 39 lines, at the edge of our limit, because the loop must be shown whole.

**What each important part does**

- `check_input` runs before the tool. It finds the tool's definition by name and checks that every key in the schema's `required` list is present. This is a small hand-written check, not full schema validation. In the lab you replace it with the schema validation you learned in topic 1.3.
- The error text says what is missing and what the tool needs. The model reads this text, so it must tell the model how to correct the call.
- `time.monotonic()` is a clock that only moves forward. `started` records when the task began. The check at the top of each turn is hard stop 3, the total time budget.
- `call_with_retry(...)` replaces `client.messages.create(...)`. This is the only change to the API call. Hard stop 1 lives inside it.
- In the `try`, a good input and a successful tool give `is_error` false and reset `failures` to 0.
- In the `except`, a failed check or a failed tool gives `is_error` true and adds 1 to `failures`. Either way, exactly one `tool_result` is appended for the block. That rule from 2.2 still holds.
- `if failures >= MAX_TOOL_FAILURES` comes **after** the two `append` lines, so `messages` is left in a valid state when the exception is raised.
- The check after the loop is hard stop 2. In 2.2 it printed a message. Here it raises a named exception, so a caller cannot mistake a capped run for a finished one.

**Known simplifications**

- `failures` counts any tool failure in a row. Team advice is to cap failures of the *same* tool in a row. You refine this in the lab.
- The time budget is checked only between turns. One call can still take up to the client `timeout`.
- There is no token budget. Topic 2.6 teaches how to count tokens.
- Nothing catches `RetriesExhausted` or `LoopBudgetExceeded`. The script still ends with a traceback, but now it is a named one that states the cause.

### More parts (added 2026-11, deepening)

Parts 4 to 10 are written by the content team. They are separate small pieces, not one script. Each reuses names from Parts 1 to 3. They follow the behaviour in sections 3.10 to 3.19. The docs give no reference code for the retry, throttle, breaker or checkpoint pieces. Parts 8 and 10 are adapted from docs samples. All are learning prototypes and none has been run.

### Part 4 — run each tool once, and save a checkpoint (learning prototype) (added 2026-11, deepening)

```python
import os

WRITE_TOOLS = {"create_calendar_event"}   # example name: list your own write tools
done = {}                                 # idempotency key -> stored result text

def tool_key(block):
    if block.name in WRITE_TOOLS:         # business key: survives a model re-issue
        i = block.input                   # fields that identify THIS tool's write
        return f"{block.name}:{i.get('title')}:{i.get('start')}"
    return block.id                       # block id: catches only a replay of this block

def run_tool_once(block):
    key = tool_key(block)
    if key in done:
        return done[key]                  # repeat: return the stored result
    # For a write tool, also pass `key` to the service so it can ignore repeats.
    result = json.dumps(run_tool(block.name, block.input))
    if block.name in WRITE_TOOLS:
        done[key] = result                # remember only completed writes
    return result

def assistant_turn(response):
    # Plain data, so json.dump works. to_dict() is documented on the message object.
    return {"role": "assistant", "content": response.to_dict()["content"]}

def save_checkpoint(path, messages, turn, done):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        json.dump({"messages": messages, "turn": turn, "done": done}, f)
    os.replace(tmp, path)                 # temp file, then rename

def load_checkpoint(path):
    if not os.path.exists(path):
        return None
    with open(path) as f:
        return json.load(f)
```

Not run by the content team — you will run and verify it in the lab.

- `done` holds the result of every completed write call. On a repeat, the stored result comes back and the tool does not run. This is the team advice from section 3.11.
- `tool_key` returns a **business key** for write tools. The block-id branch only covers a replay of the same block (resume or your own retry). If the model re-issues the call after an error, the new block has a new `id`, and only the business key matches. (Fix added 2026-12.)
- **A business key must include every field that makes two writes different (fix added 2026-12).** For `create_calendar_event` the inputs are `title`, `start` and `end`. This example deliberately treats `title` plus `start` as the identity of one event, so the key uses those two. Two events with the same title and start but different `end` values count as one, and the second is skipped. That is a choice about what "the same event" means. If your service would treat them as different, add `end` to the key. If you build the key from fields the tool does not have (for example `sku` and `date`), `i.get(...)` returns `None` and every call gets the same key, `create_calendar_event:None:None`. Then the second, different event is silently skipped and the first event's stored result comes back. A key with a missing field merges different writes into one. Check that each field in the key exists in the tool's input schema.
- Read-only tools are not stored. They are safe to run again.
- **One store, one key (fix added 2026-12).** `done` is the only store. Its keys come from `tool_key(block)`, so for a write tool the key is the business key, not the `tool_use` id. After a restart, decide what still has to run with `tool_key(block) in state["done"]`. Do not compare raw ids against `done`: it holds business keys for writes, so every write would look new and run again. This matches section 3.19.
- A timeout inside a write tool is still dangerous: the write may have happened. That is why the comment says to pass the key to the service too. Whether your service supports that is up to the service.
- `save_checkpoint` writes a temporary file and renames it over the real one. (Team advice, section 3.19.)
- **Saving a real transcript (fix added 2026-12).** `response.content` holds SDK objects, so `json.dump` on the `messages` list from Part 3 fails. The Python SDK page says responses are Pydantic models (typed Python objects that the SDK uses for responses, not plain dicts) and, under "Response models", shows `message.to_dict()` ("Convert to dictionary") and `message.to_json()` ("Convert to JSON string"). ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) So in Part 3, append `assistant_turn(response)` instead of `{"role": "assistant", "content": response.content}`, then call `save_checkpoint(path, messages, turn, done)` after each turn.
- **What is not verified.** The page shows `to_dict()` on the `message` object only, not on a single content block, and it does not say the dict can be sent back unchanged as an assistant turn. Request parameters being plain dicts makes it likely (team inference), but test it with a fake client before you rely on it. If the API rejects a response-only field, strip it.

### Part 5 — an async retry with a total deadline (learning prototype) (added 2026-11, deepening)

```python
import asyncio

aclient = anthropic.AsyncAnthropic(max_retries=0, timeout=60.0)
DEADLINE = 120.0     # seconds for the whole job: our choice

async def acall_with_retry(on_rate_limit=None, **request):
    async with asyncio.timeout(DEADLINE):          # total deadline, not per attempt
        for attempt in range(MAX_ATTEMPTS):
            try:
                return await aclient.messages.create(**request)
            except anthropic.APIError as exc:      # CancelledError is not caught here
                if not is_retryable(exc):
                    raise
                if isinstance(exc, anthropic.RateLimitError) and on_rate_limit:
                    on_rate_limit()
                if attempt == MAX_ATTEMPTS - 1:
                    raise RetriesExhausted("Gave up") from exc
                await asyncio.sleep(wait_seconds(exc, attempt))   # never time.sleep
```

Not run by the content team — you will run and verify it in the lab.

- It reuses `is_retryable`, `wait_seconds`, `MAX_ATTEMPTS` and `RetriesExhausted` from Part 1. The async client very likely raises the same errors, but that is team inference: the Python SDK page does not say it. Check it in the lab.
- `asyncio.timeout(DEADLINE)` is the total deadline, because SDK timeouts are per attempt. (Team advice.) On expiry it cancels the current task and turns the `CancelledError` into a `TimeoutError`, which "can only be caught *outside* of the context manager". The page marks the `Timeout` class "Added in version 3.11"; it gives no separate note for `timeout()`, so read the minimum as **Python 3.11** (fetch tool's reading). ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) The SDK itself supports Python 3.10, so on 3.10 use the fallback `asyncio.wait_for(aw, timeout)`: it "cancels aw and raises `TimeoutError`", and waits for the cancellation to finish, so the total wait may exceed `timeout`. Before 3.11 it raised `asyncio.TimeoutError`, and the page does not say whether that is the same class on 3.10, so catch both there (team advice). ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) (Fix added 2026-12.)
- `asyncio.sleep` lets other tasks run while this one waits.
- The `except` names `anthropic.APIError`, not `Exception`, so a cancellation passes through. Do not add a bare `except` that swallows `asyncio.CancelledError`.
- `on_rate_limit` is a hook so the throttle in Part 6 can slow down after a 429.

### Part 6 — a token bucket and a semaphore (learning prototype) (added 2026-11, deepening)

```python
import asyncio
import time

class TokenBucket:
    def __init__(self, capacity, refill_per_sec):
        self.capacity, self.rate = capacity, refill_per_sec
        self.tokens, self.last = capacity, time.monotonic()
        self.lock = asyncio.Lock()

    async def acquire(self, cost=1):
        if cost > self.capacity:
            raise ValueError("cost is larger than the bucket")
        while True:
            async with self.lock:
                now = time.monotonic()
                self.tokens = min(self.capacity,
                                  self.tokens + (now - self.last) * self.rate)
                self.last = now
                if self.tokens >= cost:
                    self.tokens -= cost
                    return
                wait = (cost - self.tokens) / self.rate
            await asyncio.sleep(wait)

    def slow_down(self, factor=0.5):
        self.rate = max(self.rate * factor, 0.01)

requests_bucket = TokenBucket(capacity=5, refill_per_sec=1.0)  # about 60 RPM: our choice
slots = asyncio.Semaphore(4)                                   # at most 4 at once

async def throttled_call(**request):
    async with slots:
        await requests_bucket.acquire(1)
        return await acall_with_retry(on_rate_limit=requests_bucket.slow_down, **request)
```

Not run by the content team — you will run and verify it in the lab.

- The bucket refills continuously with elapsed time, the same idea as the API's own bucket (section 3.7). `acquire` waits until enough tokens exist.
- The numbers 5, 1.0 and 4 are our choices. Keep them below your tier limits, with headroom for other users of the key. (Team advice.)
- `slow_down` halves the refill rate after a 429. It never goes to zero, so the bucket cannot stall for ever. There is no speed-up code in this part. The `run_bulk` sample in section 6 adds one.
- For tokens, make a second bucket and pass an estimated cost to `acquire`. Estimate from `input_tokens` and `cache_creation_input_tokens`, because those are what count toward ITPM. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- The semaphore limits concurrency. The bucket limits rate. You need both ideas, because they answer different questions.
- **A limit of this sample (added 2026-12).** `throttled_call` takes a bucket token once, before `acall_with_retry`. Each retry inside that function sends a request without taking a token. So during a 429 storm the retries bypass the limiter they are meant to respect. `slow_down` only helps the next new calls. To close the gap, pass the bucket into the retry wrapper and call `await bucket.acquire(1)` before every attempt, not only the first. (Team advice.)

### Part 7 — a circuit breaker and a model fallback (learning prototype) (added 2026-11, deepening)

```python
import time

class CircuitOpen(Exception): """The breaker is open: failing fast."""
class DegradedMode(Exception): """Every model is unavailable."""

class CircuitBreaker:
    def __init__(self, threshold=5, reset_after=30.0, clock=time.monotonic):
        self.threshold, self.reset_after, self.clock = threshold, reset_after, clock
        self.failures, self.opened_at, self.state = 0, None, "closed"

    def before_call(self):
        if self.state == "open":
            if self.clock() - self.opened_at < self.reset_after:
                raise CircuitOpen("failing fast")
            self.state = "half_open"            # let a trial call through

    def on_success(self):
        self.failures, self.state = 0, "closed"

    def on_failure(self):
        self.failures += 1
        if self.state == "half_open" or self.failures >= self.threshold:
            self.state, self.opened_at = "open", self.clock()

PRIMARY, FALLBACK = "claude-sonnet-5-5", "claude-haiku-5-5"   # FALLBACK is our choice
breakers = {PRIMARY: CircuitBreaker(), FALLBACK: CircuitBreaker()}

def call_with_fallback(**request):
    last = None
    for model in (PRIMARY, FALLBACK):
        try:
            breakers[model].before_call()
            response = call_with_retry(**{**request, "model": model})
            breakers[model].on_success()
            print(f"served_by={response.model}")
            return response
        except CircuitOpen as exc:
            last = exc
        except RetriesExhausted as exc:           # retryable failures only
            breakers[model].on_failure()
            last = exc
    raise DegradedMode("no model available") from last
```

Not run by the content team — you will run and verify it in the lab.

- The states follow the Closed, Open and Half-Open table in section 3.14. The `clock` argument can be replaced in a test, the same trick as the fake `sleep`.
- Simplifications: it counts consecutive failures, not failures inside a time period, and Half-Open lets calls through until one result arrives, not "a limited number". That is fine for one sequential loop. A shared service needs more.
- **A stuck state (added 2026-12).** In Half-Open, a permanent error (for example a 400 re-raised by `call_with_retry`) calls neither `on_success` nor `on_failure`. The breaker then stays `half_open` for good and lets every later call through. Microsoft's description allows "a limited number of trial calls" with a result deciding the state. ([circuit-breaker](https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker)) A fix is to make a permanent error in `half_open` count as a probe result, either by calling `on_failure()` or by returning the state to `open`. Left as an exercise; if you change the code, add a matching check to lab Step 19.
- Only `RetriesExhausted` counts as a failure. A permanent error (400, 401, a spend-cap 429) is re-raised by `call_with_retry` and passes straight through `call_with_fallback`, without counting. That follows the team advice in section 3.14.
- A refusal is not an exception, so it never reaches the breaker.
- `claude-haiku-5-5` is a real model ID in the brief, but picking it as the fallback is our choice. Whether its answers are good enough is an evaluation question. ([models](https://platform.claude.com/docs/en/models/overview))
- The `DegradedMode` handler is where your degraded path goes: a cached answer, a queued job or a human handoff. This sample only raises it.
- State lives in this process only.

### Part 8 — refusal and context overflow inside the loop (learning prototype) (added 2026-11, deepening)

```python
import anthropic
from anthropic import Anthropic, BetaFallbackState, BetaRefusalFallbackMiddleware

class RefusedError(Exception): """The model refused and no fallback was used."""

def check_stop(response):
    if response.stop_reason == "refusal":
        details = getattr(response, "stop_details", None)
        raise RefusedError(f"category={getattr(details, 'category', None)}")
    return response

def is_context_overflow(exc):
    return (isinstance(exc, anthropic.BadRequestError)
            and "prompt is too long" in str(exc.api_message).lower())

# Docs sample: on a refusal, retry on the listed fallback model.
mw_client = Anthropic(
    middleware=[BetaRefusalFallbackMiddleware([{"model": "claude-opus-4-8"}])],
)
state = BetaFallbackState()               # pins follow-ups to the model that accepted
with state:
    message = mw_client.beta.messages.create(
        max_tokens=1024,
        model="claude-fable-5",
        messages=[{"role": "user", "content": "Hello, Claude"}],
    )
print(f"served by: {message.model}")
```

Not run by the content team — you will run and verify it in the lab.

- `check_stop` and `is_context_overflow` are team code. `getattr` is used because the exact attribute access on the SDK's `stop_details` object was not confirmed. The docs describe the fields `type`, `category` and `explanation`. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))
- `is_context_overflow` checks the error class and the text "prompt is too long". The text is unstable, so treat it as a hint. When it is true, shrink the context (section 3.16). Do not retry the same request.
- The middleware block is the docs' sample for `claude-fable-5`, with the streaming part removed. The docs list `claude-opus-4-8` as the fallback for that model. For `claude-sonnet-5-5` the brief lists `claude-sonnet-5` as the permitted target. Confirm the permitted targets for your model in `allowed_fallback_models` from the Models API. ([fallback-credit](https://platform.claude.com/docs/en/build-with-claude/fallback-credit))
- The middleware sends the fallback-credit beta header itself. It retries a refused request only, not a 529. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))
- `BetaFallbackState` pins follow-up calls to the model that accepted the request.

### Part 9 — one structured log line per attempt, and middleware (learning prototype) (added 2026-11, deepening)

```python
import json
import time
import anthropic

def log_attempt(**fields):
    print(json.dumps(fields, sort_keys=True))     # one JSON object per line

# Inside call_with_retry, replace the print with:
#   log_attempt(event="retry", attempt=attempt + 1, model=request.get("model"),
#               status=getattr(exc, "status_code", None),
#               error=type(exc).__name__,
#               request_id=getattr(exc, "request_id", None), delay=round(delay, 2))

def timing_middleware(request, call_next):
    started = time.monotonic()
    try:
        return call_next(request)                 # code after this runs on the way back
    finally:
        log_attempt(event="call", elapsed=round(time.monotonic() - started, 3))

timed_client = anthropic.Anthropic(max_retries=0, middleware=[timing_middleware])
```

Not run by the content team — you will run and verify it in the lab.

- One JSON object per line is easy to search and to count. Log the `request_id`, the model, the attempt number, the status or exception class and the delay. Add tokens when you have them. Never log the API key or full prompts. (Team advice.)
- The middleware shape is `fn(request, call_next)`. Code before `call_next(request)` runs on the way out and code after it on the way back. The docs name "logging, custom retries, request annotation" as uses. ([middleware](https://platform.claude.com/docs/en/cli-sdks-libraries/middleware))
- This sample reads nothing from `request` or from the response, because the fields of those objects were not seen. Check them in the lab before you read any.
- Whether an error raised by the call reaches the middleware's `finally` as shown was not confirmed. Test it in the lab.

### Part 10 — check the size first, and let the server clear old tool results (learning prototype) (added 2026-11, deepening)

```python
TOKEN_BUDGET = 150_000   # our choice: set it below the model's context window

def too_big(model, messages, **extra):   # extra: tools=..., system=... as in the real request
    count = client.messages.count_tokens(model=model, messages=messages, **extra)
    return count.input_tokens > TOKEN_BUDGET

# Use it with the same tools (and system prompt, if any) the real request sends:
#   too_big("claude-sonnet-5-5", messages, tools=tools)

response = client.beta.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=messages,
    tools=tools,
    betas=["context-management-2025-06-27"],
    context_management={
        "edits": [{
            "type": "clear_tool_uses_20250919",
            "trigger": {"type": "input_tokens", "value": 30000},  # docs default: 100,000
            "keep": {"type": "tool_uses", "value": 3},
            "clear_at_least": {"type": "input_tokens", "value": 5000},
        }]
    },
)
print(response.context_management)    # reports applied_edits when something was cleared
```

Not run by the content team — you will run and verify it in the lab.

- `count_tokens` accepts the same inputs as a message, "including support for system prompts, tools, images, and PDFs". So `too_big` passes through `tools=` (and `system=`) with `**extra`. If you leave them out, the count misses the tool definitions and system prompt, which also count toward the window, and the trim loop can stop too early and still get the 400. The count is an estimate, so keep `TOKEN_BUDGET` below the window with room to spare. Token counting supports client tools; a request with other server tools returns an error. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- `count_tokens` returns an object with `.input_tokens`. Everything in the request counts toward the window. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))
- `TOKEN_BUDGET` is our own number, our choice below 1M. The context-windows page lists Claude Sonnet 5.5 among the models with a 1M-token context window, and says one request to such a model can generate up to 128k output tokens (`max_tokens`). ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)) (Fix added 2026-12.)
- The `context_management` block is based on the docs' sample. The sample also had a text-editor tool, a web search tool and `exclude_tools`, which we left out. The docs sample uses `claude-opus-5-5`. Here the model is `claude-sonnet-5-5`, to match 2.2. Check that this model supports context editing. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- `trigger` says when clearing starts. `keep` says how many recent tool uses stay. `clear_at_least` says the minimum worth clearing. Cleared results become placeholder text, and the response reports what was cleared in `context_management.applied_edits`.
- This is an **Emerging** (beta) feature. Our `print` line is a guess at how to read the report. Check the real field access in the lab.

---

## 6. Real-world use

**Logging and debugging (R8)**

- Every failure is logged with request ID, attempt number, delay and status. (Team advice.) On an error, read `e.request_id`. On a success, read `message._request_id`, which is a public property despite the underscore. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- The request ID is what you give to support. ([errors](https://platform.claude.com/docs/en/api/errors))
- To see what the SDK itself is doing, turn on its logging with `export ANTHROPIC_LOG=debug` (or `info`). ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Logs never contain the API key or full prompts. (Team advice.)

**Watching the limits before you hit them**

Responses carry rate-limit headers. For requests there are `anthropic-ratelimit-requests-limit`, `-requests-remaining` and `-requests-reset`. The same three endings exist for `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*` and `anthropic-ratelimit-output-tokens-*`. The `-reset` values are RFC 3339 times, a standard written date-and-time format. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

To read headers on a successful call, use `client.messages.with_raw_response.create(...)`. Then call `response.headers.get(...)` for a header and `response.parse()` for the message. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Bulk work**

A job that sends many requests starts at a low rate and spreads requests evenly. After a ramp-limit 429 it waits at least `retry-after`, holds traffic where requests succeed, and increases by at most one step per minute. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**What counts toward the limits**

- For ITPM, only `input_tokens` and `cache_creation_input_tokens` count. `cache_read_input_tokens` do not. (Caching is topic 2.6.) ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- OTPM counts the tokens actually generated. `max_tokens` is not part of the OTPM calculation. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**Account limits to know**

- New organisations "may start in the Evaluation tier" with lower limits. Monthly spend caps by tier: Start $500, Build $1,000, Scale $200,000. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- Example limits for Claude Sonnet 5.5 on the Start tier: 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM. These numbers change, so check the page. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**Long requests and streaming**

- For long requests, use streaming rather than a large `max_tokens` without streaming, because networks may drop idle connections. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- The SDK raises `ValueError` if a non-streaming request is expected to take longer than about 10 minutes. Passing `stream=True` or overriding `timeout` disables this. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- In a stream, an error can arrive after a 200 status, as an error event. The SDK does NOT retry an error in a stream. It arrives as an `APIStatusError`, and you check `e.type`, for example `"overloaded_error"`. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors)) Topic 2.5 covers streaming. A loop that streams needs its own decision about what to do there. (Team advice.)
- The docs say a stream error event's HTTP status "is the stream's 200 or is missing", so a branch on one status does not catch it. Check `error.type` instead. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors)) So `is_retryable` as written is for ordinary calls. Do not use it on stream error events: it returns False for a missing status, and a status of 200 is not in its retry list. (Team advice, own conclusion from the docs.)

**Testing**

**Team advice:** make the retry code testable with a fake client that raises a rate-limit error a set number of times, and pass in a fake `sleep` so the tests do not wait. Building a real SDK exception by hand needs an HTTP response object, so a simple stand-in class is easier for a learning exercise.

### Shaping bulk work: rate limits in practice (added 2026-11, deepening)

The "Bulk work" paragraph above said to start low and spread requests evenly. Here is what that means in code and in settings.

- **Throttle in your own code.** Use the semaphore plus token bucket from Part 6. Keep the bucket below your tier limits. Give each job its own retry attempts and share one global retry budget (section 3.12), so a bad hour cannot spawn unlimited retries. (Team advice.)
- **Ramp up slowly.** For ramp limits the docs say: "Start scheduled or bulk jobs at a low rate and spread requests evenly, rather than sending everything at once", hold at a level that succeeds, and increase by at most one step per minute. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Use caching.** Cache reads do not count toward ITPM, so a high hit rate raises your real throughput (section 3.13).
- **Use workspace limits.** You can set lower rate and spend limits per workspace. "Organization-wide limits always apply." You can read or set them with the Rate Limits API. The Console Usage page has "Rate Limit - Input Tokens" and "Rate Limit - Output Tokens" charts. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- **For work that can wait, use the Message Batches API** instead of a hand-built throttle. Its limits are separate from the Messages API and shared across models. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

| Message Batches limit | Start | Build | Scale |
|---|---|---|---|
| Requests per minute (RPM) | 1,000 | 2,000 | 4,000 |
| Batch requests in the processing queue | 200,000 | 300,000 | 500,000 |
| Requests per batch | 100,000 | 100,000 | 100,000 |

"Usage of the Batches API does not affect rate limits in the Messages API." Batches are not subject to ramp limits. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

How batches work, from the docs ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)):

- A batch holds up to 100,000 requests or 256 MB. A larger body gives 413 `request_too_large`.
- Results arrive within 24 hours or the batch expires. Results are kept 29 days. The price is 50 percent of standard. For Claude Sonnet 5.5 that is $1 per million input tokens and $5 per million output tokens.
- Each request needs a `custom_id` that matches `^[a-zA-Z0-9_-]{1,64}$` and is unique.
- Results come back as `.jsonl` in **any order**, so match on `custom_id`.
- "The failure of one request in a batch does not affect the processing of other requests."
- Not allowed in a batch: `stream: true`, `speed`, `fallbacks`, `max_tokens: 0`.

What to do with each batch result type:

| Result type | What it means | What to do |
|---|---|---|
| `succeeded` with `stop_reason` other than `refusal` | The request worked. | Use the message. |
| `succeeded` with `stop_reason: "refusal"` (added 2026-12) | The model refused. A refused batch request still comes back as `succeeded`. | Check `stop_reason` first. Read `stop_details` and resubmit the item on a fallback model, as a new batch or as direct requests. Do not use it as an answer. |
| `errored` with `invalid_request_error` | The request body is wrong. | Fix the request before sending again. |
| `errored`, other | A transient or server problem. | "Can be retried directly". |
| `expired` | The 24 hours ran out. | Resubmit. |
| `canceled` | The batch was cancelled. | Resubmit if you still need it. (Team reading; the docs list the type only.) |

The rows for `errored` and `expired` come from a code comment in the docs' sample. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Refusals in batches (added 2026-12).** The refusals page says: "A refused request in a Message Batch comes back as `result.type: "succeeded"` with `stop_reason: "refusal"`." The result carries the same `stop_details`, so detect a refusal through `stop_reason` or `stop_details.type`. Batch refusals never include a `fallback_credit_token`, and server-side `fallbacks` do not work in a batch. To retry, collect the refused items and "resubmit them on a fallback model as a new batch or as direct requests". If an item sent `thinking: {"type": "between_tools"}`, omit `thinking` or use a value the fallback model accepts (only Claude Sonnet 5.5 accepts `between_tools`). This is the same rule as section 3.15 and mistake 18: a refusal is branched on, never used as an answer. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback), section "Refusals in Message Batches")

#### A bulk driver: `run_bulk` (added 2026-11, deepening)

This ties the pieces together: a bounded pool of workers, `throttled_call` from Part 6, a ramp-up of one step after a quiet minute, and one shared retry budget. The docs say to increase by "at most one step per minute" ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)). The docs do not define the size of a step, so `step=0.2` requests per second is our choice. The retry budget is team design, from the idea in section 3.12. Needs topic 1.4 and Parts 1, 5 and 6.

**Learning prototype**

```python
class RetryBudget:                           # one shared allowance for the whole job
    def __init__(self, tokens): self.tokens = tokens
    def take(self):
        if self.tokens < 1: return False
        self.tokens -= 1
        return True
    def give(self, n=0.1): self.tokens = min(self.tokens + n, 10)

def speed_up(bucket, step=0.2, ceiling=1.0):
    bucket.rate = min(bucket.rate + step, ceiling)   # keep ceiling below your tier

async def run_bulk(items, make_request, workers=4, quiet=60.0):
    budget, results, failed = RetryBudget(10), {}, {}
    trouble, slow = [time.monotonic()], requests_bucket.slow_down
    def noting(factor=0.5):                  # remember when the last 429 slowed us
        trouble[0] = time.monotonic(); slow(factor)
    requests_bucket.slow_down = noting
    queue = asyncio.Queue()
    for i in range(len(items)): queue.put_nowait(i)
    async def worker():
        while True:
            try: i = queue.get_nowait()
            except asyncio.QueueEmpty: return
            try:
                results[i] = await throttled_call(**make_request(items[i]))
                budget.give()                # successes slowly refill the budget
            except RetriesExhausted as exc:
                if budget.take(): queue.put_nowait(i)   # try the item once more
                else: failed[i] = exc        # budget empty: stop retrying
            except anthropic.APIError as exc:
                failed[i] = exc              # permanent error: never re-queue
    async def ramp():
        while True:
            await asyncio.sleep(quiet)       # at most one step per quiet period
            if time.monotonic() - trouble[0] >= quiet: speed_up(requests_bucket)
    ramp_task = asyncio.create_task(ramp())
    try: await asyncio.gather(*(worker() for _ in range(workers)))
    finally: ramp_task.cancel()
    return results, failed
```

Not run by the content team — you will run and verify it in the lab.

- The pool is the `workers` tasks plus the semaphore inside `throttled_call`. Start low: `requests_bucket` begins at 1 request per second, and `ramp` raises it by `step` only after `quiet` seconds with no 429 slowdown. Any 429 that `acall_with_retry` sees calls `slow_down` and restarts the quiet clock.
- `RetryBudget` is shared by all workers. Each re-queue takes one token and each success gives back a tenth, so one bad hour cannot create unlimited retries. This budget counts whole-item re-queues after `RetriesExhausted`. It does not count the inner attempts inside `acall_with_retry`. To limit those too, pass the budget into the retry wrapper and call `take()` before each retry.
- A permanent error (400, 401, a spend-cap 429) goes to `failed` and is never re-queued, the same rule as `is_retryable`.
- Limits: the `slow_down` patch on the shared global is a shortcut for a sketch. State is per process (section 6, "Sharing state across processes"). For work that can wait, the Batches API above is usually simpler.

**Observability in production (R8)**

- **Logs:** one structured line per attempt (Part 9): `request_id`, model, attempt number, status or exception class, delay chosen, tokens and elapsed time. Never log prompts or keys. (Team advice.)
- **Counters:** retries, fallbacks, breaker opens, 429s and 529s, by model. (Team advice.) Middleware is one place to emit them for every call. ([middleware](https://platform.claude.com/docs/en/cli-sdks-libraries/middleware))
- **Hooks the docs provide:** `ANTHROPIC_LOG=debug|info` (standard Python `logging`), request IDs (`_request_id`, `e.request_id`), `with_raw_response` for headers, and an OpenTelemetry span per request when your app registers a tracer provider. The setup page for that was linked from the docs but not opened for this lesson. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- **Alert on trends,** such as a rising fallback rate or a breaker that keeps opening. A fallback that works quietly can hide an outage. (Team advice.)

**Sharing state across processes**

The retry budget, token bucket and breaker in Parts 6 and 7 live inside one process. If you run ten workers, each has its own copy, and together they can still exceed the limits. Sharing the state needs a shared store, which this lesson does not cover. (Team conclusion.)

---

## 7. Limits, alternatives and trade-offs

**Limits of what you built**

- **Retries cannot fix permanent errors.** A wrong request fails the same way every time.
- **Retries cannot fix the spend cap.** It "fails until access resumes". ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Retries add delay.** With the values in section 5, one call can spend several seconds waiting before it gives up. A user waiting for an answer feels that.
- **`retry-after` is not always there.** Not every 429 carries it. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) Your code needs the backoff formula as a fallback.
- **The set of error codes can grow.** ([errors](https://platform.claude.com/docs/en/api/errors)) Do not write code that assumes it knows every code. Treat an unknown error as permanent, as `is_retryable` does with its final `return False`.

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Design B: keep the SDK's default retries, write none of your own | Less code. Retries, `x-should-retry`, `retry-after` and backoff are handled for you. ([errors](https://platform.claude.com/docs/en/api/errors)) | You see an error only after the SDK's retries have failed ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors)), so your own code does not log each attempt. You still must add the loop-level hard stops. |
| Raise `max_retries` (for example `with_options(max_retries=5)`) | More patience, with no code of your own. ([python-sdk](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) | More waiting before a failure reaches you. It does not help with a spend-cap 429. |
| Design A: `max_retries=0` and your own policy (this lesson) | Full control and a log line per attempt. | More code to write and test. You must follow `x-should-retry` and `retry-after` yourself. ([errors](https://platform.claude.com/docs/en/api/errors)) |

**When not to write your own retry**

Outside a learning exercise, Design B is the sensible default. The SDK's policy is already written and maintained. Write your own only when you need something it does not give you, such as a log line per attempt or different rules per error. This judgement is team advice, not from the docs.

**When not to retry at all**

- On 400, 401, 403, 404 and 413. (Team advice.)
- On the spend-cap 429. ([errors](https://platform.claude.com/docs/en/api/errors))
- On a 500 where the `x-should-retry` header is `false`. ([errors](https://platform.claude.com/docs/en/api/errors))
- On bad tool input. That is not an API failure. Send an error `tool_result` instead.
- On a context overflow (400 "prompt is too long"). The same messages fail the same way. Shrink them first.
- On a write tool after a timeout, unless the tool is idempotent (section 3.11).

### Limits and trade-offs of the added material (added 2026-11, deepening)

- **The Part 1 `wait_seconds` has no cap on `retry-after`.** The SDK's own code has no 60-second cap either (section 3.10). If the server asks for a long wait, your loop sleeps that long. Cap the value, or give up when it would pass your total deadline. (Team advice.)
- **There is no documented idempotency key for `messages.create`.** A retried model call is a new request and may be billed again if it completes (section 3.11). Whether the API honours an `Idempotency-Key` header was not confirmed.
- **Retries multiply across layers** (section 3.12). Count every layer that retries: your code, the SDK, a gateway, a queue.
- **Retries can bypass the Part 6 throttle.** The bucket token is taken once per `throttled_call`, not once per attempt, so retries after a 429 are not rate limited by it (Part 6). Take a token before each attempt to fix this.
- **A throttle is only as good as its numbers.** A bucket set above your tier limit does nothing. A bucket that ignores other users of the same key can still 429. A client-side token estimate can be wrong.
- **Breakers and buckets are per process** unless you share state (section 6). A shared breaker needs a shared store.
- **A breaker can hide a bug.** If you count the wrong errors, it opens for a request bug and blocks good traffic. Count only retryable failures.
- **Fallback models are not free.** The prompt cache is per model, so the fallback starts cold. Behaviour differs. Quality on the fallback is an evaluation question (module 9). Every attempt also counts against its own model's rate limits. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))
- **Server-side fallback is Emerging and covers refusals only.** It does not cover 429, overload or 5xx. It is not supported on Message Batches, and Claude Haiku 5.5 has no server-side fallback. Header names carry dates and can change.
- **Batches are slow by design.** Results can take up to 24 hours, so they do not suit an interactive agent. They also do not allow streaming.
- **Context editing is beta.** It clears old tool results. The model loses the cleared detail, which is a quality trade-off. (Team reading of the placeholder behaviour.)
- **Checkpoints store what you stored.** If you save a transcript that includes a side effect you did not record, a replay can repeat it. Pair checkpoints with stored tool results (Part 4).
- **No code was run.** All of the new parts are prototypes.

**Alternatives to hand-written resilience code (added 2026-11, deepening)**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Keep SDK retries (Design B) and add only loop hard stops | The least code. | No log per attempt, no budget, no breaker. |
| Message Batches API for bulk work | A separate limit pool, 50 percent price, no throttle code. | Up to 24 hours, no streaming. |
| `BetaRefusalFallbackMiddleware` or server-side `fallbacks` | A tested refusal fallback. | Emerging, beta, refusals only. |
| SDK middleware for logging and custom retries | One place to add behaviour for every call. | The `request` and response fields were not read in this lesson. |
| Third-party retry and limiter libraries | Less hand-written code. | Not opened for this lesson. Not evaluated. |

---

## 8. Common mistakes

**1. Retrying on top of the SDK's retries**

- *How to spot it:* your own retry loop wraps `client.messages.create`, and the client was built without `max_retries=0`. One failing call takes far longer than your delays add up to. With `ANTHROPIC_LOG=debug` you see more requests than your own attempt count.
- *How to fix it:* choose one design. Set `max_retries=0` and own the policy, or delete your retry loop and keep the SDK's. (Team advice.)

**2. Retrying every exception**

- *How to spot it:* `except Exception:` followed by a sleep and another try. A 401 from a bad key is retried several times before it fails.
- *How to fix it:* retry only connection errors, timeouts, 408, 409, 429 and 5xx. Re-raise everything else at once. ([errors](https://platform.claude.com/docs/en/api/errors))

**3. Retrying the spend-cap 429**

- *How to spot it:* every attempt fails with a 429 whose message starts "You have reached your API usage limits", and there is no `retry-after` header.
- *How to fix it:* check for `EnforcedSpendLimitReachedError` (or `error_code == "enforced_spend_limit_reached"`) before the general 429 check, and stop. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**4. `except` lines in the wrong order**

- *How to spot it:* the branch for `EnforcedSpendLimitReachedError` or `OverloadedError` never runs, because a broader class above it (`RateLimitError`, `InternalServerError` or `APIStatusError`) caught the error first.
- *How to fix it:* put the narrower class first. ([errors](https://platform.claude.com/docs/en/api/errors))

**5. Ignoring `retry-after`**

- *How to spot it:* the code always uses its own delay. After a 429 it retries too early and gets another 429.
- *How to fix it:* when the header is present, wait that many seconds. Use backoff only when it is absent. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**6. A fixed wait, or no wait**

- *How to spot it:* `time.sleep(1)` in the retry, or no sleep at all. Under overload, every retry fails the same way.
- *How to fix it:* double the wait each time, cap it, and add jitter. (Team advice. The SDK itself uses exponential backoff from 0.5 to 8 seconds: [errors](https://platform.claude.com/docs/en/api/errors).)

**7. No retry limit**

- *How to spot it:* `while True:` around the call. During an outage the script never ends.
- *How to fix it:* a maximum number of attempts, and a named exception when it is reached. The docs ask for "a retry limit". ([errors](https://platform.claude.com/docs/en/api/errors))

**8. Thinking "below the per-minute limit" means "safe"**

- *How to spot it:* 429s appear during a burst, although the total for the minute is under the limit.
- *How to fix it:* spread requests evenly. The token bucket refills continuously, so 60 RPM may be enforced as 1 per second. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**9. Looking for the self-set spend limit under 429**

- *How to spot it:* a 400 with a message starting `You have reached your specified API usage limits`, treated as a malformed request.
- *How to fix it:* know that a limit you set yourself returns 400 `invalid_request_error`, except limits on the Claude Code workspace, which can return a 429. Do not retry the 400 case: raise the limit or wait. The Claude Code workspace 429 carries a `retry-after` header, so your retry code treats it like an ordinary rate limit. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**10. Treating bad tool input as an API error**

- *How to spot it:* the script crashes with a `KeyError` inside a tool, or it re-sends the same API request hoping for a different tool call.
- *How to fix it:* check the input before running the tool. On failure send a `tool_result` with `is_error: true` and a message that says what to fix. Cap failures in a row. (Team advice.)

**11. Throwing away the request ID**

- *How to spot it:* the log says only "API call failed". Nobody can tell which request it was.
- *How to fix it:* log `e.request_id`, the status, the attempt number and the delay. ([errors](https://platform.claude.com/docs/en/api/errors)) Never log the API key or full prompts. (Team advice.)

**12. Expecting the SDK to retry inside a stream**

- *How to spot it:* a streamed response ends with an `APIStatusError` even though retries are on.
- *How to fix it:* the SDK does not retry an error in a stream. Catch it and decide yourself. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors)) Topic 2.5 returns to this.

**More mistakes (added 2026-11, deepening)**

**13. Retrying a write tool after a timeout**

- *How to spot it:* a duplicate row, email or calendar event after a slow tool call. The log shows the same `tool_use` id run twice (a replay), or two different `tool_use` ids with the same business fields (a model re-issue, section 3.11).
- *How to fix it:* mark write tools, store results by key, return the stored result on a repeat, and pass the key to the service. Do not auto-retry a write tool unless it is idempotent. (Team advice, section 3.11.)

**14. Assuming a retried model call is free**

- *How to spot it:* the bill shows more calls than the loop's turn count. Each retried `messages.create` that completed was billed.
- *How to fix it:* keep attempts low, avoid stacking retries, and log every attempt. The SDK sends no idempotency header by default. ([base client](https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_base_client.py))

**15. Believing a semaphore stops 429s**

- *How to spot it:* you cap concurrency at 4 and still get 429s on bursts.
- *How to fix it:* a semaphore limits how many run at once, not how fast they start. Add a token bucket for rate. (Team advice, section 3.13.)

**16. A circuit breaker that counts the wrong errors**

- *How to spot it:* the breaker opens after a run of 400s or refusals, and good requests are blocked.
- *How to fix it:* count only retryable failures per model: 429 without the spend cap, 5xx, 529, timeouts. (Team advice, section 3.14.)

**17. Expecting server-side fallback to cover overload**

- *How to spot it:* you set `fallbacks`, yet a 529 still reaches your code.
- *How to fix it:* server-side fallback fires only on a safety-classifier decline. "A rate limit, overload, or server error on the requested model is returned to you as-is." Write your own fallback for 529, 5xx and 429. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

**18. Treating a refusal as an error, or ignoring it**

- *How to spot it:* a refusal arrives as HTTP 200, no exception is raised, and the loop treats it as a normal answer or loops forever.
- *How to fix it:* branch on `stop_reason == "refusal"` next to `tool_use` and `end_turn`. Read `stop_details`, display the text, do not parse it. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

**19. Retrying a context overflow**

- *How to spot it:* a 400 "prompt is too long" repeats on every attempt.
- *How to fix it:* it is not a 413 and not transient. Count tokens first, clear old tool results, summarise, and never separate a `tool_use` from its `tool_result`. ([context-windows](https://platform.claude.com/docs/en/build-with-claude/context-windows))

**20. Using `time.sleep` in async code, or swallowing cancellation**

- *How to spot it:* every task in the program freezes during one retry wait, or a cancelled job keeps running.
- *How to fix it:* use `asyncio.sleep`, and let `asyncio.CancelledError` pass. (Team advice, section 3.17.)

**21. A total deadline made of per-attempt timeouts**

- *How to spot it:* a job runs far past the time you expected. Each attempt respected its timeout, but there were several attempts plus waits.
- *How to fix it:* SDK timeouts are per attempt. Add a total deadline of your own, such as `asyncio.timeout`. Remember also that a long `retry-after` can add a long wait. (Team advice.)

**22. Saving no state in a long run**

- *How to spot it:* a crash at turn 40 means starting from turn 1, and the whole bill is paid again.
- *How to fix it:* checkpoint after every completed turn, and keep stored tool results so finished tool calls are not repeated (section 3.19).

**23. Logging only a print line**

- *How to spot it:* you cannot answer "how many 529s did we see yesterday, and which model served them?".
- *How to fix it:* one structured line per attempt, with counters by model (section 6).

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Your loop gets three failures in one day: a 529, a 401, and a 429 with no `retry-after` header whose message starts "You have reached your API usage limits". For each one, say whether you retry and why. Then explain why the order of checks inside `is_retryable` matters for the third one.
2. A colleague wraps `client.messages.create` in a `for` loop of 4 attempts, using a client built with `anthropic.Anthropic()` and no options. How many real requests can one logical call now make, and why? Name the two ways to fix it and one trade-off of each.
3. The model calls `create_calendar_event` without an `end` value. Walk through what the Part 3 loop does, message by message. Why is this not handled by `call_with_retry`? Then name the three hard stops, say which exception each one raises, and say what could go wrong if each were missing.

**More prompts (added 2026-11, deepening)**

4. A tool called `send_invoice` times out. The loop's retry runs it again, and the customer gets two invoices. Explain what happened and why the first call may have succeeded. Describe two changes that make the tool safe to repeat, and say what you do after a crash with a saved transcript.
5. Your team has 4,000 RPM and still sees 429s in short bursts. Explain why, using the token bucket idea. Then say what a semaphore does and does not do, and sketch a client-side bucket that shrinks when a 429 arrives. Say why bulk work that can wait may be better sent through the Batches API.
6. The primary model returns 529 for ten minutes. Describe what your retry, circuit breaker and fallback do, in order. Which errors do you count against the breaker, and which do you not? Then explain why the server-side `fallbacks` setting would not have helped here, and what it is for.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Claude API errors — https://platform.claude.com/docs/en/api/errors
- Handle errors — https://platform.claude.com/docs/en/api/handle-errors
- Rate limits — https://platform.claude.com/docs/en/api/rate-limits
- Python SDK — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- `anthropic` on PyPI (version 2.14.0, Python 3.10 or later, checked 2026-11-25) — https://pypi.org/project/anthropic/
- `jsonschema` on PyPI (`pip install jsonschema`, version 4.26.0, Python 3.10 or later; used in the lab and exercise) — https://pypi.org/project/jsonschema/
- jsonschema validation docs (`Draft202012Validator(schema).iter_errors(instance)`; `format` is not enforced by default) — https://python-jsonschema.readthedocs.io/en/stable/validate/
- Models overview (model IDs, including `claude-sonnet-5-5`, confirmed 2026-11-26) — https://platform.claude.com/docs/en/models/overview

Added 2026-11-27 (deepening):

- SDK constants (source) — https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_constants.py
- SDK base client (retry formula, headers, idempotency header) — https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_base_client.py
- Timeouts, retries and backoff with jitter, AWS Builders' Library — https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
- Circuit Breaker pattern, Microsoft — https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
- Python asyncio synchronization primitives (semaphore) — https://docs.python.org/3/library/asyncio-sync.html
- Refusals and fallback — https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- Fallback credit — https://platform.claude.com/docs/en/build-with-claude/fallback-credit
- Handling stop reasons — https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
- SDK middleware — https://platform.claude.com/docs/en/cli-sdks-libraries/middleware
- Handle tool calls (`is_error`) — https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Batch processing — https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Context windows — https://platform.claude.com/docs/en/build-with-claude/context-windows
- Context editing — https://platform.claude.com/docs/en/build-with-claude/context-editing
- Token counting (`count_tokens` with tools and system) — https://platform.claude.com/docs/en/build-with-claude/token-counting
- Streaming (error recovery) — https://platform.claude.com/docs/en/build-with-claude/streaming
- Python asyncio tasks and timeouts (`asyncio.timeout`, `asyncio.wait_for`; added 2026-12) — https://docs.python.org/3/library/asyncio-task.html
- Effective harnesses for long-running agents — https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson was run. Parts 1 to 10 of section 5 are written or adapted by the content team. The docs have no reference code for a hand-written retry loop, throttle, breaker or checkpoint.
- (Resolved 2026-11-27) The SDK's backoff formula and jitter are now in section 3.10, read from the SDK source through a fetch tool that returns processed text. The last 8,094 characters of the base-client file were not read. The docs pages themselves do not state jitter.
- (Resolved 2026-11-27) The format of the `retry-after` value: the SDK source reads `retry-after-ms`, then `retry-after` as float seconds, then an HTTP date. Part 1 handles only plain seconds.
- Whether the API honours an `Idempotency-Key` header on `messages.create` was not confirmed. No opened Anthropic page documents one. A web search returned only third-party claims that conflict, and none was used.
- Retry rules for 402 and 404: the errors page gives none beyond the SDK retrying 408, 409, 429 and 500 and above. "Never retry 402 or 404" is team advice.
- Whether `BetaRefusalFallbackMiddleware` also handles 529: the page says it retries a refused request only.
- The server-side compaction page and the OpenTelemetry setup page (`manage-claude/opentelemetry/sdk`) were not opened.
- The JSON shape of a streaming error event was not located. Only the "Error recovery" section of the streaming page was read.
- The fields of the middleware `request` and response objects were not in the brief. (Updated 2026-12: `message.to_dict()` is documented; `to_dict()` on a single block, and sending the dict back as an assistant turn, are still unverified.) Also unverified: that retries, timeouts and errors on `AsyncAnthropic` match the sync client, and that `asyncio.timeout` needs 3.11 (inferred from the `Timeout` class note).
- Third-party retry and limiter libraries (Tenacity, aiolimiter) were not opened.
- No official Python example exists for a circuit breaker or a token bucket. The behaviour is documented, the code is team work.
- That `EnforcedSpendLimitReachedError` and `OverloadedError` exist as importable names in your installed SDK version. They come from the docs pages, not from an installed package.
- Model IDs change. `claude-sonnet-5-5` (the `MODEL` from topic 2.2) was confirmed on the models overview page on 2026-11-26. Recheck that page if a call says the model is not found.
- (Updated 2026-11-27) The errors page sections "Long requests" and "Common validation errors" were read in the deepening pass.
- No docs page on testing with a fake client was opened. The testing advice in section 6 is team advice only.
- The topic 1.5 lesson did not exist when this lesson was written. Section 2 relies on that topic's row in `curriculum/TOPICS.md`.
