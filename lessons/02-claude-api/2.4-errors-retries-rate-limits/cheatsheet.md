# 2.4 Cheat sheet: Errors, retries and rate limits

**What it is:** make the agent loop survive failed API calls, bad tool input and rate limits, using retries that wait longer each time and hard stops that end the work. Maturity: **Established** (check tier limits, model names and error codes each time; the set of codes "can grow").

Labels: facts with a docs link are from the official docs. **Team advice** = the content team's own advice, not the docs. Code is a **learning prototype**, **not run by the content team**; you verify it in the lab.

---

## 1. Key terms

| Term | Meaning |
|---|---|
| Transient error | May go away if you wait and resend (529, dropped connection). Our label, not the docs'. |
| Permanent error | Fails the same way every time (400, 401). Fix the request, key or account. |
| `request_id` | Unique label of one request. Same as the `request-id` header. Give it to support. |
| Backoff | Waiting before a retry. Exponential = the wait doubles each time. |
| Cap | Longest wait you allow. |
| Jitter | Small random extra wait so many clients do not retry together. |
| `retry-after` | Response header: seconds to wait. Not every 429 has it. |
| `x-should-retry` | Response header (`true`/`false`). The SDK follows it. |
| RPM / ITPM / OTPM | Requests / input tokens / output tokens per minute, per model class. |
| Token bucket | Allowance refills continuously, not reset each minute. Bursts can 429. |
| Ramp limit | 429 from a sharp rise in usage. `error_code` = `ramp_limit_exceeded`. |
| Spend-cap 429 | Monthly cap. `error_code` = `enforced_spend_limit_reached`. No `retry-after`. |
| Hard stop | A limit that ends the work whatever happens. |
| Design A / B | A: `max_retries=0`, you own the policy. B: SDK owns retries, you add only loop hard stops. |

## 2. How it works (Design A loop)

1. Loop checks the time budget; over it, raise `LoopBudgetExceeded`.
2. `call_with_retry` sends one request (client has `max_retries=0`, so one attempt).
3. Success: go to step 8.
4. Error: spend cap, never retry. Connection error or timeout, retry. Else `x-should-retry: false`, never retry. Then 408/409/429/5xx, retry. Anything else is permanent.
5. Permanent: re-raise at once, original exception kept.
6. Retryable on the last attempt: raise `RetriesExhausted`.
7. Otherwise log attempt, status, request ID, delay; wait (`retry-after`, else backoff plus jitter); go to step 2.
8. Read `stop_reason`; if not `tool_use`, exit.
9. For each `tool_use`: check input, run tool. Failure gives a `tool_result` with `is_error: true`.
10. Count tool failures in a row (success resets). Too many: `LoopBudgetExceeded`.
11. Append both messages; next turn, up to `MAX_TURNS`.

```text
attempt 1 fails -> wait 0.5 s + jitter
attempt 2 fails -> wait 1.0 s + jitter
attempt 3 fails -> wait 2.0 s + jitter
attempt 4 fails -> no wait: raise RetriesExhausted
```

## 3. Syntax and commands

Error classes (`anthropic` package): 400 `BadRequestError`, 401 `AuthenticationError`, 403 `PermissionDeniedError`, 404 `NotFoundError`, 409 `ConflictError`, 413 `ContentTooLargeError`, 422 `UnprocessableEntityError`, 429 `RateLimitError`, 504 `GatewayTimeoutError`, 529 `OverloadedError`, every 5xx `InternalServerError`, any error response `APIStatusError`, `APITimeoutError`, `APIConnectionError` (no response at all), `APIError` (all but a dropped stream). No class for 402: catch `APIStatusError`, check `status_code`.

Catch by kind (narrow first):

```python
except anthropic.EnforcedSpendLimitReachedError as e: ...
except anthropic.RateLimitError as e:
    print("Rate limited. Request ID:", e.request_id)
except anthropic.APIConnectionError: ...
except anthropic.APIStatusError as e:
    e.status_code; e.type; e.api_message; e.error_code; e.details; e.request_id
```

SDK retries and timeouts:

```python
client = Anthropic(max_retries=0)   # default is 2
client.with_options(max_retries=5).messages.create(...)
client = anthropic.Anthropic(max_retries=0, timeout=60.0)  # we own the retries
```

Retry decision and wait:

```python
def is_retryable(exc):
    if isinstance(exc, anthropic.EnforcedSpendLimitReachedError):
        return False                      # spend cap first
    if isinstance(exc, anthropic.APIConnectionError):
        return True
    if isinstance(exc, anthropic.APIStatusError):
        if exc.response.headers.get("x-should-retry") == "false":
            return False
        status = exc.status_code
        if status is None:
            return False
        return status in (408, 409, 429) or status >= 500
    return False
```

```python
return min(MAX_DELAY, BASE_DELAY * 2 ** attempt) + random.uniform(0, 0.25)
```

Retry wrapper core and hard stops:

```python
for attempt in range(MAX_ATTEMPTS):
    try:
        return client.messages.create(**request)
    except anthropic.APIError as exc:
        if not is_retryable(exc):
            raise
        if attempt == MAX_ATTEMPTS - 1:
            raise RetriesExhausted(f"Gave up after {MAX_ATTEMPTS} attempts") from exc
```

```python
MAX_ATTEMPTS, BASE_DELAY, MAX_DELAY = 4, 0.5, 8.0
MAX_TURNS, MAX_TOOL_FAILURES, MAX_SECONDS = 10, 3, 120
```

Other:

- Request ID: `e.request_id` on error; `message._request_id` on success (public).
- Read headers on success: `client.messages.with_raw_response.create(...)`, then `response.headers.get(...)`, `response.parse()`.
- SDK debug logging: `export ANTHROPIC_LOG=debug` (or `info`).
- Rate-limit headers: `anthropic-ratelimit-requests-*`, `-tokens-*`, `-input-tokens-*`, `-output-tokens-*` with `-limit`, `-remaining`, `-reset` (RFC 3339).
- Tool input check: validate with the schema validation from topic 1.3; the lesson's sources list `jsonschema` (`pip install jsonschema`, listed in Sources only): `Draft202012Validator(schema).iter_errors(instance)`. `format` is not enforced by default.

## 4. Decision rules

- Use **retry** for connection errors, timeouts, 408, 409, 429 (ordinary or ramp), 5xx. Not for 400, 401, 403, 404, 413, spend-cap 429, or a 500 with `x-should-retry: false`. (Team advice list; matches SDK default.)
- Use **`retry-after`** whenever present; use backoff only when it is absent.
- Use **Design B** (keep SDK retries) as the default outside learning. Use **Design A** when you need a log line per attempt or different rules per error. (Team advice.)
- Use **`max_retries=0`** if you write your own loop; never stack both.
- Use **`tool_result` with `is_error: true`**, not an API retry, for bad tool input.
- Use **`EnforcedSpendLimitReachedError` check first**, before any 429 check.
- Use **`error.type`**, not status, for stream error events; do not use `is_retryable` on them.
- Treat **unknown errors as permanent**.

## 5. Common mistakes

- Own retry on top of SDK retries (attempts multiply) -> `max_retries=0`, or delete own loop.
- `except Exception` then retry -> retry only the transient list; re-raise the rest.
- Retrying spend-cap 429 -> test it before general 429 and stop.
- `except` order wrong (broad first) -> narrow class first.
- Ignoring `retry-after` -> wait that many seconds.
- Fixed or no wait -> double, cap, add jitter.
- `while True` retry -> max attempts plus named exception.
- "Under per-minute limit is safe" -> spread requests evenly (token bucket).
- Self-set spend limit expected as 429 -> it is 400 `invalid_request_error`; do not retry.
- Bad tool input treated as API error -> validate, return `is_error: true`, cap failures.
- Request ID not logged -> log request ID, status, attempt, delay; never the key or full prompts.
- Expecting SDK to retry inside a stream -> it does not; handle `APIStatusError` yourself.

## 6. Numbers and limits

| Fact | Source |
|---|---|
| SDK retries: 2 (3 attempts in all); `max_retries=0` turns off | errors, python-sdk |
| SDK backoff: `min(0.5 * 2**n, 8.0)` times `1 - 0.25 * random()` (jitter shortens up to 25 percent); `retry-after-ms`, then `retry-after`, then HTTP date replace it; no 60 s cap | errors, SDK source |
| Default client timeout: 10 minutes; timeouts retried twice | python-sdk |
| Stacking: 4 own x 3 SDK = up to 12 real requests | lesson section 4 |
| Max request size, Messages API: 128 MB (413) | errors |
| Lesson example values: 4 attempts, 0.5 s base, 8 s cap, jitter up to 0.25 s, 60 s timeout. Base and cap copy the SDK's stated 0.5 to 8 s range (errors); attempts, jitter and timeout are our choices | lesson section 5, errors |
| Monthly spend caps: Start $500, Build $1,000, Scale $200,000 | rate-limits |
| Sonnet 5.5, Start tier example: 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM (changes; check page) | rate-limits |
| ITPM counts `input_tokens` + `cache_creation_input_tokens`, not cache reads; OTPM counts generated tokens, not `max_tokens` | rate-limits |
| Ramp limit: increase by at most one step per minute | rate-limits |
| Errors: 400 invalid_request, 401 authentication, 402 billing, 403 permission, 404 not_found, 409 conflict, 413 request_too_large, 429 rate_limit, 500 api_error, 504 timeout, 529 overloaded | errors |

Not verified in the lesson: any Anthropic idempotency key for `messages.create`, retry rules for 402/404, whether the fallback middleware handles 529, and that no code was run.

## 7. Interview one-liners

1. **Retry or not?** Retry transient: connection errors, timeouts, 408, 409, 429, 5xx. Never 400, 401, 403, 404, 413 or the spend-cap 429. Retry a 500 only if `x-should-retry` is not `false`. Unknown means permanent.
2. **Your retry policy?** `min(cap, base * 2**attempt)` plus jitter, `retry-after` first, max attempts, then a named exception with the last error attached. Retries add delay.
3. **Own retry vs SDK?** SDK already does 3 attempts; stacking multiplies them. Pick `max_retries=0` and own it, or keep the SDK's and add only loop hard stops. Neither bounds your loop.
4. **429s in production?** Find which of three: ordinary (wait, `retry-after`), ramp (`ramp_limit_exceeded`, hold and step up), spend cap (`enforced_spend_limit_reached`, stop). Spread bursts; check for stacked retries.
5. **Stop an agent running forever?** Three hard stops: attempts per call, loop turns, time or token budget, each with a named exception. Validate tool input, return `is_error: true`, cap failures per tool, set a short client timeout.

## 8. Deepening additions (added 2026-11, deepening)

Labels: SDK retries, backoff, breaker = Established. Refusal fallback features = Emerging (beta). Throttle, budget, idempotent wrapper, checkpoint = your own code (team advice).

**Idempotency**
- No documented idempotency key for `messages.create`; SDK idempotency header is `None` by default. A retried model call is a new request, billed again if it completes.
- Write tools: business key (every distinguishing field); `tool_use` id only stops a replay of the same block. Store the result, return it on a repeat. Auto-retry read-only tools only. No retry of a write tool after a timeout unless idempotent. On replay, a `tool_use` with a stored `tool_result` must not run again.

**Retry budget**
- Layers multiply (AWS: 243x). Cap the backoff, limit attempts, no retry of 4xx. A shared retry token bucket limits retries across the process.

**Throttle**
- `asyncio.Semaphore` caps concurrent requests, not rate. API limits are a token bucket, so bursts 429 below the per-minute average.
- Own bucket: capacity, refill per second, `await acquire(cost)`. Separate buckets for requests and tokens. Shrink the refill rate on a 429. Cost counts `input_tokens` + `cache_creation_input_tokens`, not cache reads.
- Cache reads are free for ITPM: 80 percent hit rate on 2,000,000 ITPM is about 10,000,000 effective.

**Circuit breaker** (Microsoft): Closed (count failures) -> Open (fail fast, optional default value) -> Half-Open (trial calls; success closes, failure reopens). Count only retryable failures per model. Do not count 400/401/403/404 or refusals.

**Refusal and fallback**
- Refusal = HTTP 200, `stop_reason: "refusal"`, `stop_details` (`type`, `category`, `explanation`). Branch on it; display text, do not parse it.
- Categories: `cyber`, `bio`, `frontier_llm`, `reasoning_extraction`, `general_harms`. Billed before output only for `bio`, `frontier_llm`, `reasoning_extraction`.
- Fallback routes: server-side `fallbacks` + beta `server-side-fallback-2026-07-01`; `BetaRefusalFallbackMiddleware([{"model": ...}])` + `BetaFallbackState()`; manual `fallback_credit_token` + beta `fallback-credit-2026-07-01` (token valid 5 min).
- These fire on refusals only. 429, 529 and 5xx come back as-is: write your own fallback. Fallback model has a cold cache and its own rate limits.
- Other stop reasons: `max_tokens` (a cut `tool_use` needs a higher `max_tokens`), `pause_turn` (send content back unchanged), `model_context_window_exceeded` (truncated).

**Context overflow**
- 400 `invalid_request_error` "prompt is too long", not 413. 413 = bytes (Messages 128 MB, Batch 256 MB, Files 500 MB). Claude 4.5+: input + `max_tokens` over the window is accepted and stops with `model_context_window_exceeded`.
- Pre-flight: `client.messages.count_tokens(model=..., messages=[...]).input_tokens`.
- Shrink: truncate tool results at the tool; context editing (beta `context-management-2025-06-27`, `clear_tool_uses_20250919`; defaults trigger 100,000, keep 3); never orphan a `tool_use`/`tool_result` pair.

**Async and timeouts**
- `AsyncAnthropic`, same interface, same errors. `asyncio.sleep` not `time.sleep`; let `CancelledError` pass; SDK timeouts are per attempt, so add a total deadline.
- `httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0)`; default `Timeout(600, connect=5.0)`. Use `DefaultHttpxClient` / `DefaultAsyncHttpxClient`, not raw clients.

**Tool errors:** `is_error: true` on `tool_result`; send a result for every `tool_use`; say what to fix; cap repeats. Server tools: no `is_error`. Wrong order gives 400 "tool_use ids were found without tool_result blocks immediately after".

**Batches (bulk, can wait)**
- Own limits (Start 1,000 RPM, 200,000 queued, 100,000 per batch; Build 2,000/300,000; Scale 4,000/500,000), not counted against Messages limits, no ramp limits. 256 MB, 24 h, 29 days, 50 percent price.
- `custom_id` `^[a-zA-Z0-9_-]{1,64}$`, unique; results in any order, match on `custom_id`. Results: `succeeded`, `errored`, `canceled`, `expired`. `invalid_request_error`: fix then resend; other `errored`: retry; `expired`: resubmit. No `stream`, `speed`, `fallbacks`.

**Checkpoints:** after each turn save `messages`, turn, token totals, completed tool ids (JSON, temp file then rename). Convert SDK blocks to plain data first (not covered in the brief). Dropped stream: tool_use/thinking blocks cannot be recovered; resume from the last text block.

**Observability:** one JSON line per attempt (`request_id`, model, attempt, status/class, delay, tokens, elapsed); counters for retries, fallbacks, breaker opens, 429s, 529s by model. `ANTHROPIC_LOG=debug`, `with_raw_response`, SDK middleware `fn(request, call_next)`. State in breaker/bucket is per process.

**Common mistakes added:** retrying a write tool after a timeout; semaphore mistaken for a rate limiter; breaker counting 400s; expecting `fallbacks` to cover 529; retrying "prompt is too long"; `time.sleep` in async code; per-attempt timeouts instead of a total deadline; no checkpoint.

## 9. Links

- Claude API errors (Essential, 20 min): https://platform.claude.com/docs/en/api/errors
- Rate limits (Essential, 25 min): https://platform.claude.com/docs/en/api/rate-limits
- Python SDK, retries/timeouts/exceptions (Essential, 20 min): https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Refusals and fallback (Essential, 25 min): https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- AWS Builders' Library, retries and jitter (Essential, 20 min): https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
- Handle tool calls, is_error (Essential, 10 min): https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Circuit Breaker pattern (Optional, 15 min): https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
- Batch processing (Optional, 20 min): https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Fallback credit (Optional, 15 min): https://platform.claude.com/docs/en/build-with-claude/fallback-credit
