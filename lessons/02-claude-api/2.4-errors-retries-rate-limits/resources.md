# Resource brief: 2.4 Errors, retries and rate limits

Outcome: make the loop survive failed calls, bad tool input and rate limits, with retries that wait longer each time and a hard stop. Prerequisites: 2.2, 1.5. JD: R1, R8. Brief built 2026-11-25.

Reading note: pages were read through WebFetch (processed text). The errors page was read from a saved copy of the full output; two Python-irrelevant tab sections (C#/Go, lines ~200-225) were skipped.

## 1. Key facts

1. The API returns errors as JSON with a top-level `error` object that always has `type` and `message`, plus a top-level `request_id`. Example: `{"type":"error","error":{"type":"not_found_error","message":"The requested resource could not be found."},"request_id":"req_011CSHoEeqs5C35K2UUqR7Fy"}`. https://platform.claude.com/docs/en/api/errors
2. HTTP error types and meanings (https://platform.claude.com/docs/en/api/errors):
   - 400 `invalid_request_error`: problem with the format or content of the request. Also returned when usage reaches an organization or workspace spend limit you set yourself, except limits on the Claude Code workspace, which "can return a 429 instead" (errors page, re-read 2026-12-01).
   - 401 `authentication_error`: problem with the API key (malformed, revoked, expired).
   - 402 `billing_error`: problem with billing or payment information.
   - 403 `permission_error`: the key lacks permission for the resource.
   - 404 `not_found_error`: resource not found.
   - 409 `conflict_error`: request conflicts with the current state of a resource. The page says: "Resolve the conflict, then retry the request." (The SDK still retries 409 by default, fact 4, so an unchanged resend may keep failing.)
   - 413 `request_too_large`: request exceeds the maximum bytes (Messages API 128 MB).
   - 429 `rate_limit_error`: hit a rate limit, hit the monthly spend cap, or a ramp limit.
   - 500 `api_error`: unexpected internal error. Retry only if the `x-should-retry` header is not `false`.
   - 504 `timeout_error`: request timed out while processing (the type can also appear with other codes, such as a 500).
   - 529 `overloaded_error`: API temporarily overloaded, can happen under high traffic across all users.
3. SDK default retry: "By default, the SDK retries a failed request up to two times (three attempts in all)." Set `max_retries` on the client; `0` turns retries off. https://platform.claude.com/docs/en/api/errors
4. Whether the SDK retries: if the response has an `x-should-retry` header (`true`/`false`) the SDK follows it. Otherwise it retries connection errors, timeouts, and statuses 408, 409, 429 and 500 and above. https://platform.claude.com/docs/en/api/errors
5. How long the SDK waits: if the response has a `retry-after` header it waits as long as the header says. Otherwise it uses "exponential backoff from 0.5 to 8 seconds". https://platform.claude.com/docs/en/api/errors
6. "Without the SDK, follow `x-should-retry` and `retry-after` in your own code and use backoff and a retry limit." https://platform.claude.com/docs/en/api/errors
7. Python `max_retries` can be set per client (`Anthropic(max_retries=0)`, "default is 2") or per request (`client.with_options(max_retries=5).messages.create(...)`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
8. Default client timeout is 10 minutes. The `timeout` option takes a float or an `httpx2.Timeout`; on timeout the SDK raises `APITimeoutError`. Timed-out requests are retried twice by default. Per-request: `client.with_options(timeout=5.0)`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
9. The SDK raises `ValueError` if a non-streaming request is expected to take longer than about 10 minutes; `stream=True` or overriding `timeout` disables this. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
10. Python exception classes (in the `anthropic` package) (https://platform.claude.com/docs/en/api/errors):
    - 400 `BadRequestError`; 401 `AuthenticationError`; 403 `PermissionDeniedError`; 404 `NotFoundError`; 409 `ConflictError`; 413 `ContentTooLargeError`; 422 `UnprocessableEntityError`; 429 `RateLimitError`; 504 `GatewayTimeoutError`; 529 `OverloadedError`.
    - Every 5xx (500, 504, 529) `InternalServerError`. Every error response `APIStatusError`.
    - Client timeout `APITimeoutError`. Every connection failure before a response (including client timeout) `APIConnectionError`. Every error except a dropped stream `APIError`.
    - No row for 402: catch `APIStatusError` and compare `status_code`.
11. A class also catches its subclasses, so put the narrower class first. Example from the page: `RateLimitError` also catches `EnforcedSpendLimitReachedError`. https://platform.claude.com/docs/en/api/errors
12. The table goes by HTTP status and code, not `error.type`: a 503 with `overloaded_error` counts as a 5xx, not as a 529. https://platform.claude.com/docs/en/api/errors
13. `APIStatusError` fields in the docs sample: `status_code`, `type` (error.type), `api_message` (error.message), `error_code` (error.details.error_code), `details`, `request_id`. https://platform.claude.com/docs/en/api/handle-errors
14. `APIConnectionError` keeps the underlying exception in `__cause__`; `APIStatusError` keeps the raw `httpx2.Response` (with headers) in `response`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
15. An error reaches your code only after the SDK's own retries have failed. https://platform.claude.com/docs/en/api/handle-errors
16. Spend-cap 429: same `rate_limit_error` type, but NO `retry-after` header, and `error.details.error_code` is `enforced_spend_limit_reached` (class `anthropic.EnforcedSpendLimitReachedError`). "Retrying, including the SDK's automatic retries, fails until access resumes." Message text starts "You have reached your API usage limits". https://platform.claude.com/docs/en/api/rate-limits and https://platform.claude.com/docs/en/api/errors ("A spend-cap 429 keeps failing until access resumes, so limit your retries after a 429.")
17. A spend limit you set yourself returns HTTP 400 `invalid_request_error`, message starting `You have reached your specified API usage limits` (or `...specified workspace API usage limits`). Exception: "Limits on the Claude Code workspace are the exception: they can return a 429 instead." https://platform.claude.com/docs/en/api/rate-limits (message text) and https://platform.claude.com/docs/en/api/errors (400 entry and Claude Code workspace exception; the 429 entry also lists "a spend limit on the Claude Code workspace")
18. Rate limits are measured in RPM (requests per minute), ITPM (input tokens per minute) and OTPM (output tokens per minute) per model class. Exceeding any gives a 429 saying which limit. "When the response has a `retry-after` header, wait that many seconds before retrying." https://platform.claude.com/docs/en/api/rate-limits
19. Rate limiting uses the token bucket algorithm: capacity is replenished continuously up to the maximum, not reset at fixed intervals. Short bursts can trigger 429 even below the per-minute average (60 RPM may be enforced as 1 per second). https://platform.claude.com/docs/en/api/rate-limits
20. Ramp limits: a sharp increase in usage can give a 429 even under ITPM/OTPM; `error.details.error_code` is `ramp_limit_exceeded`. Advice on the page: wait at least `retry-after`, hold traffic where requests succeed, increase by at most one step per minute, start bulk jobs at a low rate and spread requests evenly. https://platform.claude.com/docs/en/api/rate-limits
21. Cache-aware ITPM: only `input_tokens` and `cache_creation_input_tokens` count toward ITPM; `cache_read_input_tokens` do not. OTPM counts actual generated tokens, and `max_tokens` is not part of the OTPM calculation. https://platform.claude.com/docs/en/api/rate-limits
22. Rate-limit response headers: `retry-after` (seconds to wait; not every 429 carries it), `anthropic-ratelimit-requests-limit`, `-requests-remaining`, `-requests-reset`, and the same three suffixes for `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*`. The `-reset` values are RFC 3339 times. https://platform.claude.com/docs/en/api/rate-limits
23. Every response has a `request-id` header (example `req_018EeWyXxfu5pfWkrYcMdjWG`), the same value as `request_id` in error bodies. Include it when contacting support. On success read `message._request_id` (public property); on error read `e.request_id`. https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
24. Read other headers with `client.messages.with_raw_response.create(...)`, then `response.headers.get(...)` and `response.parse()` for the message. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
25. Streaming: an error can arrive after a 200 as an error event; the SDK does NOT retry an error in a stream. It arrives as `APIStatusError`; check `e.type` (for example `"overloaded_error"`). https://platform.claude.com/docs/en/api/handle-errors
26. For long requests, use streaming rather than a large `max_tokens` without streaming, because networks may drop idle connections. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
27. Enable SDK logging with `export ANTHROPIC_LOG=debug` (or `info`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
28. Stream error events: "After a stream starts, the API has already returned a 200, so it sends an error as an error event." Every error event reaches you as `APIStatusError`, and "Its HTTP status is the stream's 200 or is missing. So a branch for one status or for one code's class doesn't catch it." Check `error.type` instead; an error event can also carry `error_code`. A mid-stream connection drop sends no error event. https://platform.claude.com/docs/en/api/handle-errors (consequence for 2.5: code that compares `status_code` on such an error may see 200 or `None`; see section 7.)
29. jsonschema validation (used for bad tool input): `Draft202012Validator(schema).iter_errors(instance)` "Lazily yield[s] each of the validation errors in the given instance"; the docs example collects them with `sorted(v.iter_errors([2, 3, 4]), key=str)` and prints each `error.message`. `Draft202012Validator(schema).validate(instance)` is the single-error form. https://python-jsonschema.readthedocs.io/en/stable/validate/
30. In jsonschema, `format` is not enforced by default: "By default, as per the specification, no validation is enforced"; without a format checker "the presence of format within schemas is strictly informational". Turn it on with `format_checker=Draft202012Validator.FORMAT_CHECKER`. https://python-jsonschema.readthedocs.io/en/stable/validate/

### 1b. Retry internals, idempotency and where retries stop (added 2026-11, deepening)

Read 2026-11-27. The Python SDK source files were read through WebFetch (processed text, not a clone), so quotes marked "source" are as the fetch tool reported them.

31. SDK constants (source): `DEFAULT_TIMEOUT = httpx2.Timeout(timeout=10 * 60, connect=5.0)`, `MAX_RETRY_DELAY = 8.0`, `INITIAL_RETRY_DELAY = 0.5`, `DEFAULT_MAX_RETRIES = 2`, `DEFAULT_CONNECTION_LIMITS = httpx2.Limits(max_connections=1000, max_keepalive_connections=100)`. https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_constants.py
32. SDK backoff formula (source, `_calculate_retry_timeout` in `_base_client.py`): `sleep_seconds = min(INITIAL_RETRY_DELAY * pow(2.0, nb_retries), MAX_RETRY_DELAY)`, then multiplied by `jitter = 1 - 0.25 * random()`, so the SDK DOES add jitter (it shortens the delay by up to 25 percent). The code comment says "plus-or-minus half a second", which does not match the math; trust the formula. https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_base_client.py
33. SDK reads `retry-after-ms` first (milliseconds, divided by 1000), then `retry-after` (float seconds), then tries an HTTP date. No 60-second cap; the only cap is `min(retry_after, 4_294_967.0)`. When a header is present its value is used instead of the exponential formula. `_should_retry` follows `x-should-retry` ("true"/"false") first, else retries 408, 409, 429 and any status >= 500. The SDK sends `x-stainless-retry-count` with the number of retries taken. https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_base_client.py (the last 8,094 characters of this file were not read)
34. Idempotency on the Messages API: none of the pages opened (errors, rate limits, Python SDK) documents an idempotency key for `messages.create`. In the SDK source, `self._idempotency_header = None` in `BaseClient.__init__`, so no `Idempotency-Key` header is set by default (a generated `stainless-python-retry-<uuid>` key is built for non-GET requests but only sent if a header name is configured; the excerpt did not show any subclass setting one). A retried `messages.create` is therefore a NEW generation request and is billed again if it completes. https://raw.githubusercontent.com/anthropics/anthropic-sdk-python/main/src/anthropic/_base_client.py
35. Idempotency for side effects (general principle, AWS Builders' Library): "APIs with side effects aren't safe to retry unless they provide idempotency." Idempotency "guarantees that the side effects happen only once no matter how often you retry." Read-only APIs are typically idempotent; resource-creation APIs may not be and some use token-based mechanisms. https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter (redirected from https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/)
36. Retries multiply across layers: "If each layer retries independently, the load on the database will increase 243x, making it unlikely to ever recover." Jitter "adds some amount of randomness to the backoff to spread the retries around in time" because "If all the failed calls back off to the same time, they cause contention or overload again when they are retried." Implementations "typically cap their backoff to a maximum value", and Amazon generally limits the number of retries. The page says (re-read 2026-12-01; the fetch tool truncated the quote, so the wording is as it reported it): "client errors should not be retried with the same request because they aren't going to succeed later". The string "4xx" does not appear on the page. (Team reading, not on the page: 408, 409 and 429 are 4xx codes the SDK still retries, because they report timing, conflict or load rather than a bad request; see fact 4.) https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter (the page has no formula or code)
37. Retry budget with a token bucket (AWS Builders' Library): retries are limited locally with a token bucket: "This allows all calls to retry as long as there are tokens, and then retry at a fixed rate when the tokens are exhausted." The article prefers this to circuit breakers, which "introduce modal behavior into systems that can be difficult to test." https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
38. The `tool_result` block has optional `is_error`: "Set to `true` if the tool failed or the call was invalid." "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." Send a `tool_result` for every `tool_use` block "even if the tool failed". Error messages should say what went wrong and what to try next (docs example: `"Rate limit exceeded. Retry after 60 seconds."`). For server tools you do NOT send `is_error`; the API puts the error inside the tool's result block. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
39. Tool-result formatting errors: results must immediately follow their `tool_use` message, `tool_result` blocks must come first in the user content, text after. A bad shape gives a 400 containing "tool_use ids were found without tool_result blocks immediately after". https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls

### 1c. Rate-limit shaping on the client (added 2026-11, deepening)

40. Official guidance for staying under limits: limits are token-bucket, so a burst can 429 below the per-minute average; for ramp limits "Start scheduled or bulk jobs at a low rate and spread requests evenly, rather than sending everything at once", hold at a successful level and increase by at most one step per minute. https://platform.claude.com/docs/en/api/rate-limits
41. Prompt caching raises effective throughput: `cache_read_input_tokens` do not count toward ITPM, so with 2,000,000 ITPM and an 80 percent cache hit rate "you could effectively process 10,000,000 total input tokens per minute". Cache reads also do not count toward a ramp limit. https://platform.claude.com/docs/en/api/rate-limits
42. Workspace limits: you can set lower rate and spend limits per workspace ("Organization-wide limits always apply"), read or set them with the Rate Limits API. The Console Usage page has Rate Limit - Input Tokens and Rate Limit - Output Tokens charts. https://platform.claude.com/docs/en/api/rate-limits
43. Message Batches API has its own limits, shared across models and separate from Messages API limits: Start tier 1,000 RPM, 200,000 batch requests in the processing queue, 100,000 requests per batch; Build 2,000 / 300,000 / 100,000; Scale 4,000 / 500,000 / 100,000. "Usage of the Batches API does not affect rate limits in the Messages API." Batches are not subject to ramp limits. https://platform.claude.com/docs/en/api/rate-limits and https://platform.claude.com/docs/en/build-with-claude/batch-processing
44. Batch mechanics for bulk work: 100,000 requests or 256 MB per batch (a larger body gives 413 `request_too_large`); results within 24 hours or the batch expires; results kept 29 days; 50 percent price; `custom_id` must match `^[a-zA-Z0-9_-]{1,64}$` and be unique; result types `succeeded`, `errored`, `canceled`, `expired`; results come back as `.jsonl` in ANY order, so match on `custom_id`; "the failure of one request in a batch does not affect the processing of other requests". Not allowed in a batch: `stream: true`, `speed`, `fallbacks`, `max_tokens: 0`. Docs' sample code for result types (Java comment): an `invalid_request_error` result means "Request body must be fixed before re-sending request"; other errored results "can be retried directly"; `expired` results need resubmitting. https://platform.claude.com/docs/en/build-with-claude/batch-processing
45. `asyncio.Semaphore(value=1)` "manages an internal counter which is decremented by each `acquire()` call and incremented by each `release()` call"; it blocks at zero; prefer `async with sem:`. "Not thread-safe." `BoundedSemaphore` raises `ValueError` if `release()` pushes the counter above the initial value. A semaphore caps concurrent requests, not requests per second (see section 7). https://docs.python.org/3/library/asyncio-sync.html

### 1d. Fallback to another model, refusals and graceful degradation (added 2026-11, deepening)

46. A refusal is NOT an error: it is a normal HTTP 200 with `stop_reason: "refusal"` and a `stop_details` object (`type`, `category`, `explanation`; `category` and `explanation` can be `null`). Categories: `cyber`, `bio`, `frontier_llm`, `reasoning_extraction`, `general_harms`. "The text is not stable, so display it rather than parse it." Partial output: "A refusal can arrive before any output, or mid-stream after partial output. In either case, treat any partial output as incomplete and discard it." (documented, not team advice; re-read 2026-12-01). https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
47. Handling table for `stop_reason` (the loop must branch on each): `end_turn` use the response; `max_tokens` raise `max_tokens` or continue; `stop_sequence` read which fired; `tool_use` run tools; `pause_turn` send the assistant content back unchanged (server-tool loop hit its iteration limit, default 10); `refusal` "Read `stop_details` and retry on a fallback model"; `model_context_window_exceeded` treat the response as truncated. A truncated `tool_use` block (stopped by `max_tokens`) needs a retry with a higher `max_tokens`. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
48. Refusal billing: a refusal before any output is billed only for categories `bio`, `frontier_llm`, `reasoning_extraction` (as of the page, "as of September 2026"); `cyber` and `general_harms` before output are not billed. A mid-stream refusal bills input and the streamed output. Every attempt counts against its own model's rate limits. `reasoning_extraction` has no recommended fallback: change the prompt (do not ask for reasoning in tags/fields); use `thinking: {"type": "adaptive", "display": "summarized"}` instead. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
49. Three ways to fall back on a refusal: (a) server-side: `fallbacks="default"` (or a list of up to three `{"model": ...}` entries) plus beta header `server-side-fallback-2026-07-01` (beta; Claude API and Claude Models on Google Cloud, Anthropic managed; Claude Haiku 5.5 has no server-side fallback); (b) SDK middleware `BetaRefusalFallbackMiddleware([{"model": ...}])` with a shared `BetaFallbackState()`; (c) manual retry using `fallback_credit_token` and beta header `fallback-credit-2026-07-01`. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
50. Server-side fallback fires ONLY on a safety-classifier decline: "A rate limit, overload, or server error on the requested model is returned to you as-is." So a fallback on 529, 5xx or 429 must be written in your own code (catch `anthropic.OverloadedError`/`InternalServerError`, then call another model). If the fallback model is itself rate limited or overloaded, the API returns the preceding refusal and `stop_details.recommended_model` names a model to retry directly. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
51. Fallback response shape: top-level `model` is the model that answered; a `fallback` content block `{"type": "fallback", "from": {...}, "to": {...}, "trigger": {"type": "refusal", "category": ...}}` marks the handoff; `usage.iterations` lists each attempt (`type` `message` for a model that declined, `fallback_message` for the one that served). Echo the `fallback` block unchanged on the next turn. "Sticky routing" keeps a conversation on the fallback model for about 1 hour. `fallbacks` is not supported on Message Batches. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
52. Fallback credit (manual retry): prompt caches are per model, so a retry on another model re-writes the cache. On a refusal read `stop_details.fallback_credit_token` and `stop_details.fallback_has_prefill_claim`; retry with top-level `fallback_credit_token`, same beta header, and the same `system`, `messages`, `tools`, `tool_choice`, `thinking`, `cache_control`. Token expires 5 minutes after the refusal; a 400 containing "redemption temporarily unavailable" is transient (retry the same request with the same token); if the token is rejected, retry without it. Haiku 5.5 and batch refusals carry no token. Permitted targets are listed per model in `allowed_fallback_models` (Models API, beta header `server-side-fallback-2026-07-01`). https://platform.claude.com/docs/en/build-with-claude/fallback-credit
53. SDK middleware hook: `client = Anthropic(middleware=[fn])` where `fn(request: APIRequest, call_next: CallNext) -> APIResponse[Any]`; code before `call_next(request)` runs on the way out, after it on the way back. Documented uses: "logging, custom retries, request annotation". Middleware on the client runs before per-request middleware; the custom HTTP client receives requests after all middleware. https://platform.claude.com/docs/en/cli-sdks-libraries/middleware
54. Circuit breaker states (Microsoft): Closed (calls go through; failures counted; crossing the threshold within a time period moves to Open and starts a time-out timer), Open (calls "fail immediately and an exception is returned"), Half-Open (a limited number of trial calls; success moves back to Closed and resets the failure counter; any failure returns to Open and restarts the timer). The Open state "can return a default value that's meaningful to the application". Retry logic should stop when the breaker indicates a non-transient fault. Not suitable as "a substitute for handling exceptions in the business logic". https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
55. Circuit-breaker design notes from the same page: examine exception types (a larger number of time-outs may be required to trip than for hard failures); log every state change; a breaker can use a periodic ping or health check instead of a timer; keep one breaker per independent resource (shards example); "Accelerated circuit breaking": an overload response that says retry in a few minutes can trip it immediately. https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
55a. Refusals in Message Batches (page section "Refusals in Message Batches", re-read 2026-12-01): "A refused request in a Message Batch comes back as `result.type: "succeeded"` with `stop_reason: "refusal"`." Batch results carry the same `stop_details` object, so detect a refusal through either `stop_reason` or `stop_details.type`. "batch refusals don't mint fallback credits, so `stop_details` on a batch result never includes a `fallback_credit_token`." Server-side fallback is not available for batches (a request with `fallbacks` gives a per-item errored result). To retry: collect the refused items; leave thinking blocks in multi-turn histories or strip them; if an item sent `thinking: {"type": "between_tools"}`, omit `thinking` or set a value the fallback model accepts (only Claude Sonnet 5.5 accepts `between_tools`); "Resubmit them on a fallback model as a new batch or as direct requests." So a `succeeded` batch result is not automatically a usable answer: check `stop_reason` first. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback

### 1e. Async clients, timeouts and context overflow (added 2026-11, deepening)

56. Async client: `from anthropic import AsyncAnthropic`; `await client.messages.create(...)`; `asyncio.run(main())`. Async streaming uses `async with client.messages.stream(...) as stream:` and `async for text in stream.text_stream`, then `await stream.get_final_message()`. The page says "The async client uses the exact same interface" only under "Streaming responses" (stream=True example) and under "File uploads"; it does NOT say that retries, `max_retries`, `timeout` or errors behave the same on `AsyncAnthropic`. That is unverified here (team inference only, section 7; the SDK source `_base_client.py` AsyncAPIClient was not read). No sample on the page shows `AsyncAnthropic(max_retries=..., timeout=...)`; sample E combines them. On the async client raw responses return `AsyncAPIResponse` and you must await `.parse()`, `.read()`, `.text()`, `.json()` (section "Accessing raw response data"). Re-checked 2026-12-01. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
57. Better async concurrency: `pip install "anthropic[aiohttp]"`, then `AsyncAnthropic(http_client=DefaultAioHttpClient())` used as `async with` (import `DefaultAioHttpClient` from `anthropic`). Default backend is `httpx2`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
58. Separate timeouts: `Anthropic(timeout=httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0))`; the SDK default is `Timeout(timeout=600, connect=5.0)` (fact 31). `APITimeoutError` is a subclass of `APIConnectionError`. When a custom `http_client` is needed use `DefaultHttpxClient` / `DefaultAsyncHttpxClient`, not raw `httpx2.Client`, so default timeouts and connection limits stay; a client from plain `httpx` raises `TypeError`. SDK sets TCP keep-alive. Section "Long requests" says: "An expected request latency longer than the timeout for a non-streaming request will result in the client ending the connection and retrying without receiving a response." The page says nothing about a read timeout on a quiet stream (that point, if taught, is team inference, section 7). Re-checked 2026-12-01. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
59. Context overflow is NOT a 413. "If the input alone already exceeds the model's context window, the API returns a 400 `invalid_request_error` ("prompt is too long") on every model." On Claude 4.5 and newer, input plus `max_tokens` over the window is accepted and generation stops with `stop_reason: "model_context_window_exceeded"`; on earlier models it is a validation error unless you send beta header `model-context-window-exceeded-2025-08-26`. Sources for the overflow lines above: https://platform.claude.com/docs/en/build-with-claude/context-windows.
    - 413 `request_too_large` is about bytes (errors page, section "Request size limits", re-read 2026-12-01): Messages API 128 MB, Token Counting API 128 MB, Batch API 256 MB, Files API 500 MB. "If you exceed these limits, you'll receive a 413 `request_too_large` error. On the first-party Claude API, Cloudflare returns this error before the request reaches the API servers." https://platform.claude.com/docs/en/api/errors (only; the context-windows page has no 413 or byte-limit content)
    - Window size (context-windows page, re-read 2026-12-01): "Claude Sonnet 5.5, Claude Sonnet 5, and Claude Sonnet 4.6" are in the list of models that "have a 1M-token context window"; "A single Messages API request to a model with a 1M-token context window can generate up to 128k output tokens (`max_tokens`)." https://platform.claude.com/docs/en/build-with-claude/context-windows
60. Pre-flight size check: `client.messages.count_tokens(model=..., messages=[...])` returns an object with `.input_tokens`. Everything counts toward the window: system prompt, every message including tool results, images and documents, tool definitions, and output including thinking; `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens` all count toward the window. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python and https://platform.claude.com/docs/en/build-with-claude/context-windows
60a. `count_tokens` accepts tools and a system prompt (token-counting page, opened 2026-12-02): "The token counting endpoint accepts the same structured list of inputs for creating a message, including support for system prompts, tools, images, and PDFs." The page's Python sample is `client.messages.count_tokens(model=..., tools=[...], messages=[...])` for tools and `client.messages.count_tokens(model=..., system="You are a scientist", messages=[...])` for a system prompt; the response has `input_tokens`. "Token counting supports client tools and the advisor tool. Requests that include other server tools return an error." "The token count is an **estimate**" and can differ "by a small amount" from actual usage. It is free, with its own RPM limit (Start 5,000), separate from message creation. So a pre-flight check must pass the same `tools` and `system` the real request sends, or it undercounts. https://platform.claude.com/docs/en/build-with-claude/token-counting
61. Server-side ways to shrink context instead of hand-trimming: server-side compaction (beta, Claude 4.6 and later, "the primary strategy" for long conversations) and context editing. Context editing: beta header `context-management-2025-06-27`; `context_management={"edits": [{"type": "clear_tool_uses_20250919", "trigger": {...}, "keep": {...}, "clear_at_least": {...}, "exclude_tools": [...]}]}`. Defaults: `trigger` 100,000 input tokens, `keep` 3 tool uses, `clear_tool_inputs` false. Cleared results are replaced by placeholder text. The response reports `context_management.applied_edits` with `cleared_tool_uses` and `cleared_input_tokens`. The token-counting endpoint accepts the same config and returns `context_management.original_input_tokens`. https://platform.claude.com/docs/en/build-with-claude/context-editing and https://platform.claude.com/docs/en/build-with-claude/context-windows
62. Resume a long run across sessions (Anthropic engineering): a progress file that logs what earlier agents did, git commits with descriptive messages ("allowed the model to use git to revert bad code changes and recover working states"), an `init.sh`, and a JSON feature list where only the `passes` status is edited; each session reads progress notes and git logs first and commits before ending. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
63. Interrupted streams: "Tool use and thinking blocks cannot be partially recovered. You can resume streaming from the most recent text block." Claude 4.5 and earlier: capture the partial text and send it as the start of a new assistant message. Claude 4.6 and later: instead send a user message such as "Your previous response was interrupted and ended with [previous_response]. Continue from where you left off." https://platform.claude.com/docs/en/build-with-claude/streaming (Error recovery section)
64. Observability hooks the docs provide: `ANTHROPIC_LOG=debug|info` (standard `logging`); request IDs (`_request_id`, `e.request_id`); `with_raw_response` for headers; the SDK emits an OpenTelemetry span per request when your app registers a tracer provider (setup page: https://platform.claude.com/docs/en/manage-claude/opentelemetry/sdk, linked but not opened); SDK middleware for per-request logging (fact 53). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### 1f. Total deadlines and saving responses as plain data (added 2026-12, fixes)

Read 2026-12-01.

65. `asyncio.timeout(delay)`: the page gives "Added in version 3.11" for the `Timeout` class and `timeout_at()`; `timeout()` has no separate note (fetch tool's reading), so the minimum Python is 3.11. On expiry the context manager cancels the current task and turns the `asyncio.CancelledError` into a `TimeoutError`, which "can only be caught *outside* of the context manager". Docs example: `try: async with asyncio.timeout(10): await long_running_task()` then `except TimeoutError:`. The SDK itself supports Python 3.10 (Setup facts), so Step 21 needs 3.11+ or the `wait_for` fallback. https://docs.python.org/3/library/asyncio-task.html
66. `async asyncio.wait_for(aw, timeout)`: `timeout` is "either `None` or a float or int number of seconds to wait for"; `None` blocks until the future completes. "If a timeout occurs, it cancels aw and raises `TimeoutError`." It waits for the cancellation to finish, so the total wait may exceed `timeout`. Version notes: 3.10 removed the `loop` parameter; 3.11 "Raises `TimeoutError` instead of `asyncio.TimeoutError`" (before 3.11 catch `asyncio.TimeoutError`; the page does not say they are the same class on 3.10, so catch both there to be safe: team advice); 3.12 re-implemented using `asyncio.timeout()`. https://docs.python.org/3/library/asyncio-task.html
67. Python SDK section "Response models": "To convert a Pydantic model to a dictionary, use the helper methods": `json_str = message.to_json()` ("Convert to JSON string") and `data = message.to_dict()` ("Convert to dictionary"). Section "Type system" says responses "are Pydantic models ... which also have helper methods for things such as serializing back into JSON". The page shows these on the `message` object only; it does not show `to_dict()` on a single content block, and does not say the dict can be sent back unchanged as an assistant turn (verify by a fake-client test; section 7). The streaming helper sample also calls `message.to_json()` on `await stream.get_final_message()`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

## 2. Setup facts

- Install: `pip install anthropic`. Python 3.10 or later. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Env var: `ANTHROPIC_API_KEY` (client reads it by default). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Model IDs (confirmed 2026-11-26 on the models overview page, row "Claude API ID"): Claude Sonnet 5.5 = `claude-sonnet-5-5`; Claude Opus 5.5 = `claude-opus-5-5`; Claude Haiku 5.5 = `claude-haiku-5-5`; Claude Fable 5.2 = `claude-fable-5-2`. Sonnet 5.5 retirement "Not sooner than September 28, 2027". Use `claude-sonnet-5-5`, matching 2.2. https://platform.claude.com/docs/en/models/overview (the page fetched from https://platform.claude.com/docs/en/about-claude/models/overview). The docs' error-handling code samples use `claude-opus-5-5`.
- jsonschema (for validating tool input): `pip install jsonschema`; latest 4.26.0, released January 7, 2026, Python >=3.10. https://pypi.org/project/jsonschema/ . Usage: `from jsonschema import Draft202012Validator`; `Draft202012Validator(schema).iter_errors(instance)`. https://python-jsonschema.readthedocs.io/en/stable/validate/
- Account/cost: needs an Anthropic Console API key; calls cost tokens. New organisations "may start in the Evaluation tier" with lower limits. Monthly spend caps by tier: Start $500, Build $1,000, Scale $200,000. https://platform.claude.com/docs/en/api/rate-limits
- Standard Messages API limits for Claude Sonnet 5.5 (Start tier): 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM. Claude Haiku 4.5 Start tier: 1,000 RPM. https://platform.claude.com/docs/en/api/rate-limits
- Testing failures without spending money or hitting real limits needs a fake/mock (see section 7). No doc page for this was opened.

### Setup facts added 2026-11, deepening

- Async: no extra install for `AsyncAnthropic`; for the aiohttp backend `pip install "anthropic[aiohttp]"`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Fallback features are beta: send `betas=["server-side-fallback-2026-07-01"]` (server-side) or `betas=["fallback-credit-2026-07-01"]` (manual retry) via `client.beta.messages.create`; the middleware `BetaRefusalFallbackMiddleware` sends the credit header itself. Fallback targets for Sonnet 5.5 are `claude-sonnet-5`; for Opus 5.5 / Fable models `claude-opus-4-8` and `claude-opus-5`. https://platform.claude.com/docs/en/build-with-claude/fallback-credit
- Context editing needs `betas=["context-management-2025-06-27"]`. https://platform.claude.com/docs/en/build-with-claude/context-editing
- No new accounts or packages are needed for circuit-breaker, semaphore or token-bucket code (standard library `asyncio`, `time`). Real refusals and 429s are hard to trigger on purpose; test with fakes (section 7). Refusals before output on `bio`, `frontier_llm`, `reasoning_extraction` cost tokens. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- Batch API pricing for the model used in this course: Claude Sonnet 5.5 batch $1 / MTok input and $5 / MTok output (50 percent of standard). https://platform.claude.com/docs/en/build-with-claude/batch-processing

## 3. Reference code

### A. Catch errors by kind (Python)
Source: https://platform.claude.com/docs/en/api/handle-errors

```python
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
Unchanged. (The page omits `import anthropic`; add it to run.)

### B. Retries and timeouts (Python)
Source: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

```python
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
Unchanged (the page's timeout sample `Anthropic(timeout=20.0)` and `client.with_options(timeout=5.0)` is a separate block, not copied).

### C. Handle an error in a stream (Python)
Source: https://platform.claude.com/docs/en/api/handle-errors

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
        # One error.type: overloaded_error
        print("\nOverloaded:", e.api_message)
    else:
        raise
```
Unchanged.

### D. Client-side refusal fallback with SDK middleware (Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback (section "Client-side fallback with the SDK middleware")

```python
from anthropic import Anthropic, BetaFallbackState, BetaRefusalFallbackMiddleware

# On a refusal, the middleware retries on the listed fallback model and
# automatically sends the fallback-credit beta header on every request it handles.
client = Anthropic(
    middleware=[BetaRefusalFallbackMiddleware([{"model": "claude-opus-4-8"}])],
)

state = BetaFallbackState()  # pins follow-ups to the model that accepted

# Non-streaming: reusing the state keeps the conversation pinned.
with state:
    message = client.beta.messages.create(
        max_tokens=1024,
        model="claude-fable-5",
        messages=[{"role": "user", "content": "Hello, Claude"}],
    )
print(f"served by: {message.model}")
```
Changed: removed the streaming `with (state, client.beta.messages.stream(...))` block from the page's sample; the non-streaming block is otherwise unchanged. Not run. The fallback model `claude-opus-4-8` is the docs' example for `claude-fable-5`; for `claude-sonnet-5-5` the permitted target is `claude-sonnet-5`.

### E. Async client with granular timeouts (Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (sections "Async usage" and "Timeouts")

```python
import os
import asyncio
import httpx2
from anthropic import AsyncAnthropic

client = AsyncAnthropic(
    api_key=os.environ.get("ANTHROPIC_API_KEY"),
    max_retries=2,  # default is 2
    timeout=httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0),
)


async def main() -> None:
    message = await client.messages.create(
        max_tokens=1024,
        messages=[{"role": "user", "content": "Hello, Claude"}],
        model="claude-opus-5-5",
    )
    print(message.content)


asyncio.run(main())
```
Changed: combined two docs samples. The async `main()` is the page's sample; `max_retries=2` and the `httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0)` argument come from the page's retry and timeout samples (the docs show the timeout on the sync `Anthropic` client; the page's "same interface" sentence covers only streaming and file uploads, so applying the timeout to `AsyncAnthropic` is unverified, fact 56). Added `import httpx2`. Not run.

### F. Context editing to clear old tool results (Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/context-editing

```python
response = client.beta.messages.create(
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=[
        {
            "role": "user",
            "content": "Create a simple command line calculator app using Python",
        }
    ],
    tools=[
        {
            "type": "text_editor_20250728",
            "name": "str_replace_based_edit_tool",
            "max_characters": 10000,
        },
        {"type": "web_search_20250305", "name": "web_search", "max_uses": 3},
    ],
    betas=["context-management-2025-06-27"],
    context_management={
        "edits": [
            {
                "type": "clear_tool_uses_20250919",
                # Trigger clearing when threshold is exceeded
                "trigger": {"type": "input_tokens", "value": 30000},
                # Number of tool uses to keep after clearing
                "keep": {"type": "tool_uses", "value": 3},
                # Optional: Clear at least this many tokens
                "clear_at_least": {"type": "input_tokens", "value": 5000},
                # Exclude these tools from being cleared
                "exclude_tools": ["web_search"],
            }
        ]
    },
)
```
Unchanged (as returned by the fetch tool; not run).

### G. Report a tool failure back to the model (JSON) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls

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
Unchanged.

## 4. Versions (checked 2026-11-25)

- `anthropic` (PyPI): 2.14.0, released Nov 24, 2026, Python >=3.10. https://pypi.org/project/anthropic/
- API version `anthropic-version: 2026-10-21` (cURL sample); SDK 2.0.0 is the first to use it. https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- `jsonschema` (PyPI): 4.26.0, released January 7, 2026, Python >=3.10; checked 2026-11-26. https://pypi.org/project/jsonschema/
- The SDK sends HTTP via `httpx2` (a fork of `httpx`); `import httpx2` is needed for `httpx2.Timeout`. A client from plain `httpx` raises `TypeError`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

- Added 2026-11-27 (deepening): beta identifiers seen in docs: `server-side-fallback-2026-07-01`, `fallback-credit-2026-07-01`, `context-management-2025-06-27`, `model-context-window-exceeded-2025-08-26`. SDK middleware is marked "Available" on the Messages API; the fallback features are marked beta. https://platform.claude.com/docs/en/build-with-claude/fallback-credit and https://platform.claude.com/docs/en/cli-sdks-libraries/middleware. SDK package version was not re-checked on PyPI in this pass.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Claude API errors | https://platform.claude.com/docs/en/api/errors | HTTP codes, error JSON, error codes, SDK exception table, retries, request ID | 1.5 | 20 min | Essential |
| Handle errors | https://platform.claude.com/docs/en/api/handle-errors | Python try/except by code, status, connection; errors in streams | 2.2 | 15 min | Essential |
| Rate limits | https://platform.claude.com/docs/en/api/rate-limits | RPM/ITPM/OTPM, token bucket, ramp limits, spend cap, response headers | 1.5 | 25 min | Essential |
| Python SDK | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | `max_retries`, `timeout`, exceptions, request IDs, raw responses | 2.1 | 20 min (sections Retries, Timeouts, Handling errors) | Essential |
| Refusals and fallback (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback | Refusal shape, categories, billing, server-side fallback, SDK middleware, sticky routing | 2.2 | 25 min | Essential |
| Fallback credit (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/fallback-credit | Manual retry on another model, token, 5-minute window, rejection ladder | refusals page | 15 min | Optional |
| Timeouts, retries and backoff with jitter, AWS Builders' Library (added 2026-11, deepening) | https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter | Retry amplification, jitter, retry token bucket, idempotency | none | 20 min | Essential |
| Circuit Breaker pattern, Microsoft (added 2026-11, deepening) | https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker | Closed / Open / Half-Open, when to use, design notes | none | 15 min | Optional |
| Batch processing (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/batch-processing | Bulk work without hitting Messages limits, result types, `custom_id` | 2.1 | 20 min | Optional |
| Handle tool calls, section "Handling errors with is_error" (added 2026-11, deepening) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls | `is_error`, bad tool input, formatting errors | 2.2 | 10 min | Essential |

## 6. Maturity

Established. HTTP status handling, retry with backoff, and honoring `retry-after` are standard practice and are built into the SDK. Details that change: tier limits, model names and error codes (the page says the set of codes "can grow"), so check each time.

Added 2026-11-27 (deepening): SDK retries, backoff, `retry-after` and the circuit breaker pattern are Established. Fallback on refusal (server-side `fallbacks`, `BetaRefusalFallbackMiddleware`, fallback credit) is Emerging: the docs mark it beta and the header names carry dates. A hand-written retry budget and client-side token-bucket throttle are Established ideas (AWS, Microsoft pages) but have no SDK feature, so they are your own code.

## 7. Team advice, not from the docs

- The SDK already retries twice. If the learner's loop adds its own retry around `client.messages.create`, attempts multiply (own attempts x 3). Either set `max_retries=0` on the client and own the policy, or keep SDK retries and only add a loop-level hard stop. Teach one of these clearly.
- Own backoff: delay = min(cap, base * 2**attempt) plus random jitter; prefer the `retry-after` value when present. Retry only 408/409/429/5xx/connection errors/timeouts. Never retry 400, 401, 403, 404, 413 or the spend-cap 429 (`enforced_spend_limit_reached`).
- Three separate hard stops: max retries per call, max loop turns, and a total time or token budget. Raise a named exception when one trips.
- Bad tool input: validate `block.input` against the tool's JSON schema (topic 1.3) and return a `tool_result` with `is_error: true` and a message saying what to fix (see the 2.2 brief for `tool_result`). Cap how many times the same tool may fail in a row.
- Make the retry code testable with a fake client that raises `RateLimitError` N times, with `time.sleep` injected so tests do not wait. Constructing SDK exceptions by hand needs an `httpx2.Response`; a simple stand-in class is easier for a learning exercise.
- Log `request_id`, attempt number, delay and status on every failure. Never log the API key or full prompts.
- An `is_retryable` that does `exc.status_code >= 500` would raise `TypeError` on a stream error event whose status is missing (`None`). Guard against `None`, or branch on `e.type` for stream errors. (Own conclusion from fact 28.)
- Mid-stream errors are not retried by the SDK; a loop that streams (topic 2.5) needs its own decision there.

### Team advice added 2026-11, deepening (own conclusions, not from the docs)

- Idempotency of write tools: the Messages API has no documented idempotency key (fact 34), and the model may re-issue a tool call after an error or after you resume a run. Make each write tool safe to repeat: for a write tool, build the key from a business key made of every field that makes two writes different (order number, sku plus date); the `tool_use` block `id` only catches a replay of the same block (resume, your own retry) and is enough for read-only tools, because a model re-issue arrives with a new id. Store results of completed calls (a dict or a table) and return the stored result on a repeat. Mark tools read-only or write in your registry and only auto-retry read-only ones. Do not retry a write tool after a timeout unless it is idempotent: the first call may have succeeded.
- Replay after a crash: if you resume from a saved transcript, the replay check is `tool_key(block) in done`, not `block.id in done`; a `tool_use` with a stored `tool_result` should not run again; one with none is the only candidate for a re-run.
- Client-side throttling: a semaphore (fact 45) limits concurrency, not rate; 4,000 RPM allows bursts the token bucket may still reject. Build a small token bucket (capacity, refill per second, `await acquire(cost)`), with separate buckets for requests and for estimated tokens, and shrink the refill rate when you see a 429 (read `retry-after` and the `anthropic-ratelimit-*-remaining` headers via `with_raw_response`). Keep the bucket below your tier limits, with headroom for other workloads sharing the key.
- Bulk work: for non-urgent jobs prefer the Batch API (fact 43, 44) over a hand-built throttle; for interactive bulk, ramp up slowly (fact 40), use a bounded worker pool, and give each job its own retry budget plus one global budget so one bad hour cannot spawn unlimited retries.
- Circuit breaker for the loop: count consecutive failures of retryable class (429 without spend-cap, 5xx, 529, timeouts) per model; when it opens, stop calling that model, fail fast with a named exception and run the degraded path (cached answer, smaller model, queue for later, human handoff). Half-open with one probe call. Do not count 400/401/403/404 or `refusal` as breaker failures: they are request bugs, not outages. State is per process unless you share it.
- Model fallback on 529 or 5xx is your code, not the API's (fact 50): pick a second model whose rate-limit bucket is separate (different model families have separate limits on the rate limits page), accept that its prompt cache is cold and its behaviour differs, and log `model` on every response so you can see who served what. Whether answer quality is acceptable on the fallback model is an eval question for module 9.
- Refusal in the loop: treat `stop_reason == "refusal"` as a branch next to `tool_use` and `end_turn`; never feed refusal content back as a tool result (own advice). Discarding partial output is NOT team advice: it is documented (fact 46).
- Context overflow: catch `BadRequestError` and check the message for "prompt is too long" (fact 59; match on `type`, and treat the message text as unstable) before blaming the request; fix by clearing old tool results first (fact 61), then summarising, and never drop a `tool_use` without its matching `tool_result` or the reverse (formatting 400, fact 39). Truncate individual tool results at the tool, before they enter `messages`.
- Checkpoints: after each completed turn, write the whole `messages` list, turn counter, token totals and the done store (completed write results, keyed by `tool_key`: a business key for writes, the block id for other tools) to disk (JSON, written atomically via temp file and rename). On restart, reload and continue from the last full turn. Keep the progress-file idea from fact 62 for multi-session runs.
- Observability beyond print: one structured log line per attempt with `request_id`, model, attempt number, status or exception class, delay chosen, tokens, elapsed time; counters for retries, fallbacks, breaker opens, 429s and 529s by model; middleware (fact 53) is one place to emit them for every call. Do not log prompts or keys.
- Async: set `max_retries` consciously; with your own async retry wrapper use `asyncio.sleep`, never `time.sleep`; cancel-safe code should re-raise `asyncio.CancelledError`. A total deadline per job needs your own `asyncio.timeout`, because SDK timeouts are per attempt.
- Jitter: the SDK only shortens waits by up to 25 percent (fact 32); in your own wrapper, full jitter (random between 0 and the capped exponential value) spreads retries more but is your choice, not a documented Anthropic recommendation.

### Team advice added 2026-12-01 (fixes; own conclusions)

- Checkpointing real transcripts: `response.to_dict()["content"]` (from fact 67) gives plain data for the assistant turn, so `json.dump` works. That the dict list can be sent back to the API unchanged is expected (request params are TypedDicts) but was not run or documented; test it with a fake client. If a block has extra response-only fields, the API may reject them: not verified.
- Retries and timeouts on `AsyncAnthropic` very likely follow the sync client, but no opened page states it; test or read the SDK source before telling learners it is documented. A read timeout on a quiet stream ending the connection is an inference, not a docs claim.
- Idempotency key: a replay of the same `tool_use` block (resume, your own retry) is caught by `block.id`; a model re-issue after an error comes with a NEW `tool_use` id (fact 38), so write tools need a business key (order number, sku plus date). 

## 8. Could not verify

- (2026-12-01) The fetch tool's reading of the asyncio page gave no separate "added in" note for `asyncio.timeout()` itself; 3.11 is inferred from the `Timeout` class note. Whether `to_dict()` works on an individual content block, and whether `anthropic.AsyncAnthropic` retries and timeouts match the sync client, were not confirmed from a source.

- (Resolved 2026-11-27, see facts 31-33: formula and jitter read from the SDK source via WebFetch.) The docs pages themselves do not state jitter.
- (Resolved 2026-11-26: `claude-sonnet-5-5` confirmed on the models overview page.)
- (Updated 2026-11-27) The errors page "Long requests" and "Common validation errors" sections and `_base_client.py` / `_constants.py` were read in the deepening pass; the last 8,094 characters of `_base_client.py` were not.
- The JSON shape of a streaming error event (`streaming#error-events`) was not located in the saved page text; only the "Error recovery" section was read.
- No code in this brief was run.

### Could not verify, added 2026-11, deepening

- A server-side idempotency key for `messages.create`: no opened Anthropic page documents one; a web search returned only third-party claims that conflict, none used. The SDK's idempotency header is `None` by default (fact 34), but whether the API honours an `Idempotency-Key` header was not confirmed.
- Retry status for 402 and 404: the errors page gives no retry rule beyond the SDK retrying 408, 409, 429, >= 500; "never retry 402/404" is team advice.
- The setup page for OpenTelemetry (`manage-claude/opentelemetry/sdk`) was not opened.
- Whether `BetaRefusalFallbackMiddleware` also handles 529: the page says it retries a refused request (`stop_reason: "refusal"`) only.
- Server-side compaction page (`build-with-claude/compaction`) was not opened; only its description on the context-windows page.
- Tenacity, aiolimiter and other third-party retry or limiter libraries were not opened.
- Circuit breaker and token bucket Python code: no official example exists in the pages read; the behaviour is documented, the code is team work.
