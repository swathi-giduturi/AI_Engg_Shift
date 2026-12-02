# Resource brief: 16.1 Python coding interviews for agent roles

Outcome: solve a timed coding problem of the kind asked for agent roles, talking through your reasoning, and fix a broken agent loop under time pressure. Prerequisites: 2.2, 1.4. JD: R1. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary. "(summary)" marks pages where only a summary of the page was returned. I found no official source that lists real interview questions for agent roles. The problem types in this lesson (loops, async, parsing, retries, tool handling) come from the topic title. The facts below are the building-block APIs those problems use. Interview format advice is in section 7 and is not from the docs.

## 1. Key facts

Agent loop and tool handling

1. An agent is "typically just LLMs using tools based on environmental feedback in a loop". The post also says "it's also common to include stopping conditions (such as a maximum number of iterations) to maintain control." https://www.anthropic.com/engineering/building-effective-agents (summary)
2. When Claude wants a tool, the response has `stop_reason` of `tool_use` and one or more `tool_use` content blocks. Each block has `id` (matches results later), `name`, and `input` (conforms to the tool's `input_schema`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
3. Steps for a client tool call: run each tool named by a `tool_use` block; add the response `content` unchanged as an `assistant` message; add a `user` message with one `tool_result` block per `tool_use` block, "even if the tool failed"; send the same `tools`; repeat if `stop_reason` is `tool_use` again. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
4. A `tool_result` block has `type: "tool_result"`, `tool_use_id` (the `id` of the `tool_use` block it answers), optional `content` (string or list of content blocks) and optional `is_error` ("Set to `true` if the tool failed or the call was invalid"). https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
5. Formatting rules (common bug in "fix the loop" tasks): the tool result message must immediately follow the assistant tool_use message, with no messages between. In the user message the `tool_result` blocks must come FIRST and any text AFTER them. Text before a `tool_result` causes a 400 error. The page names this error text: "tool_use ids were found without tool_result blocks immediately after". https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
6. There is no `tool` role. Messages contain arrays of `text`, `image`, `tool_use` and `tool_result` blocks. `user` messages hold client content and `tool_result`; `assistant` messages hold AI-generated content and `tool_use`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
7. Tool errors: send `tool_result` with `is_error: true`. "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." Write instructive messages, not "failed"; the page's example is `"Rate limit exceeded. Retry after 60 seconds."` https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
8. Invalid tool call example from the docs: `"content": "Error: Missing required 'location' parameter"` with `"is_error": true`. `strict: true` on a tool definition guarantees inputs match the schema. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
9. Parallel tool calls: one assistant turn can hold several `tool_use` blocks. "How you run those calls is your decision": concurrently (`asyncio.gather`), sequentially, or mixed. Independent read-only calls are usually safe in parallel; tools with side effects, shared state or ordering needs might be better sequential. https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
10. Whichever way you run them, return one `tool_result` per `tool_use` block, all together in the next user message, each matched by `tool_use_id`, all before any text. If you skip a call (for example an earlier sequential call failed), still return a `tool_result` for it with `is_error: true` and a brief explanation, such as `"Not executed: the preceding write_file call failed."` https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
11. Stop reasons (one-line meanings from the docs): `end_turn` Claude completed its response naturally; `max_tokens` the response reached your `max_tokens` limit; `stop_sequence` Claude emitted one of your `stop_sequences`; `tool_use` Claude is calling a tool; `pause_turn` a server-tool loop reached its iteration limit; `refusal` Claude declined to respond; `model_context_window_exceeded` the response filled the model's context window. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons (first 100,000 of 124,071 characters read)
12. If a response stops at `max_tokens` and the last content block is an incomplete `tool_use`, retry the request with a higher `max_tokens` (the docs example uses 4096). https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
13. Empty `end_turn` responses (2-3 tokens, no content) can follow tool results. Causes listed: adding text blocks right after tool results; sending Claude's completed response back with nothing added. Fix: send tool results with no extra text. Do not retry with the empty response. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
14. Tool results can carry untrusted content (webpages, email, uploads, third-party APIs), so keep it inside `tool_result` blocks and treat it as untrusted (indirect prompt injection). https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls

Async

15. `asyncio.gather(*aws, return_exceptions=False)`: with the default, "the first raised exception is immediately propagated to the task that awaits on `gather()`. Other awaitables in the _aws_ sequence **won't be cancelled** and will continue to run." With `return_exceptions=True`, exceptions are treated like successful results and put in the result list. https://docs.python.org/3/library/asyncio-task.html (summary)
16. `asyncio.TaskGroup` (added 3.11): "All tasks are awaited when the context manager exits." When one task fails with an exception other than `CancelledError`, the remaining tasks are cancelled. Failures are then combined in an `ExceptionGroup` (or `BaseExceptionGroup`) which is raised. https://docs.python.org/3/library/asyncio-task.html
17. `asyncio.timeout(delay)` (added 3.11) is an async context manager. On expiry it cancels the current task and turns the `CancelledError` into a `TimeoutError`, which "can only be caught _outside_ of the context manager". Pattern: `async with asyncio.timeout(10):` inside `try:` with `except TimeoutError:`. https://docs.python.org/3/library/asyncio-task.html
18. `asyncio.wait_for(aw, timeout)`: on timeout "it cancels _aw_ and raises TimeoutError"; to prevent the cancel, wrap in `shield()`. It waits until the future is actually cancelled, so total wait may exceed the timeout. Since 3.12 it is implemented with `asyncio.timeout()`. https://docs.python.org/3/library/asyncio-task.html
19. `asyncio.create_task(coro, *, name=None, context=None, ...)`: "Save a reference to the result of this function, to avoid a task disappearing mid-execution. The event loop only keeps weak references to tasks." https://docs.python.org/3/library/asyncio-task.html
20. `asyncio.CancelledError` subclasses `BaseException`. If you catch it, "it should generally be propagated when clean-up is complete"; swallowing it can make `TaskGroup` and `timeout()` misbehave. https://docs.python.org/3/library/asyncio-task.html
21. `asyncio.to_thread(func, /, *args, **kwargs)` (added 3.9) runs a function in a separate thread; because of the GIL it can typically only make IO-bound functions non-blocking. https://docs.python.org/3/library/asyncio-task.html
22. `asyncio.Semaphore(value=1)` limits concurrency: an internal counter that `acquire()` decrements and `release()` increments; `acquire()` blocks at zero. Preferred use is `async with sem:`. A negative `value` raises `ValueError`. `BoundedSemaphore` raises `ValueError` if `release()` pushes the counter above the initial value. https://docs.python.org/3/library/asyncio-sync.html (summary)

Parsing

23. `json.loads(s, ...)` accepts `str`, `bytes` or `bytearray`. Invalid JSON raises `json.JSONDecodeError`, a subclass of `ValueError`, with attributes `msg`, `doc`, `pos` (start index where parsing failed), `lineno`, `colno`. Example message from the page: `Expecting property name enclosed in double quotes: line 1 column 2 (char 1)`. https://docs.python.org/3/library/json.html (summary)
24. `json.dumps(obj, default=...)`: `default` is called for objects that cannot otherwise be serialized and "should return a JSON encodable version of the object or raise a `TypeError`"; with `None` a `TypeError` is raised. `ensure_ascii` is `True` by default (non-ASCII is escaped). https://docs.python.org/3/library/json.html (summary)

Retries in the SDK

25. The Anthropic Python SDK retries by default "up to two times (three attempts in all)": connection errors, timeouts, 408, 409, 429 and 5xx. It follows an `x-should-retry` header if present; waits per the `retry-after` header or a short exponential backoff. Configure with `Anthropic(max_retries=0)` or `client.with_options(max_retries=5)`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
26. SDK timeout: default 10 minutes; set `Anthropic(timeout=20.0)`; on timeout the SDK raises `APITimeoutError` (subclass of `APIConnectionError`). The SDK raises `anthropic.APIError` subclasses for 4xx/5xx; `APIStatusError` carries `status_code` and `response`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### 1A. Retries: retry-after, jitter, total-time budget, idempotency (added 2026-11, deepening)

Reading note for 1A to 1H: these pages were read through WebFetch (processed text). Quotes are as returned. Each audit bullet is closed here, or its gap is stated in section 8.

27. Anthropic rate limits: "When the response has a `retry-after` header, wait that many seconds before retrying." Header table says `retry-after` is "The number of seconds to wait until you can retry the request. Earlier retries might fail. Not every 429 carries it; the spend-cap 429 never does." https://platform.claude.com/docs/en/api/rate-limits
28. Generic HTTP form of `Retry-After` has two syntaxes, `Retry-After: <http-date>` (example `Wed, 21 Oct 2015 07:28:00 GMT`) and `Retry-After: <delay-seconds>` (example `120`, "A non-negative decimal integer"). It is used with 503, 429 and redirects such as 301. A hand-written retry that wants to be general should parse both forms; the Anthropic page describes only seconds. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After and https://platform.claude.com/docs/en/api/rate-limits
29. Spend-cap 429: error `type` is `rate_limit_error`, `error.details.error_code` is `enforced_spend_limit_reached`, and there is no `retry-after` header. "Retrying, including the SDK's automatic retries, fails until access resumes." The errors page says: "A spend-cap 429 keeps failing until access resumes, so limit your retries after a 429." https://platform.claude.com/docs/en/api/rate-limits and https://platform.claude.com/docs/en/api/errors
30. Ramp-limit 429: same `rate_limit_error` type, `error.details.error_code` is `ramp_limit_exceeded`. Advice: "Wait at least the number of seconds in the `retry-after` header before retrying", hold traffic where requests succeed, then "increase it by at most one step per minute"; start bulk jobs at a low rate and spread requests evenly. https://platform.claude.com/docs/en/api/rate-limits
31. How the official SDK decides to retry: if the response has an `x-should-retry` header (`true` or `false`) it follows it; otherwise it retries connection errors, timeouts and statuses 408, 409, 429 and 500 and above. Wait: the `retry-after` header if present, otherwise "exponential backoff from 0.5 to 8 seconds". For code without the SDK: "follow `x-should-retry` and `retry-after` in your own code and use backoff and a retry limit." https://platform.claude.com/docs/en/api/errors
32. The SDK does not retry an error that arrives inside a stream: "After a stream starts, the API has already returned a 200, so it sends an error as an error event. The SDK doesn't retry the request." https://platform.claude.com/docs/en/api/handle-errors
33. Why jitter: "When failures are caused by overload, retries that increase load can make matters significantly worse" and can "delay recovery by keeping the load high long after the original issue is resolved". "Jitter adds some amount of randomness to the backoff to spread the retries around in time." The page has no example jitter code (it links to an AWS blog post, which I could not read, see section 8). https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
34. Limiting retries: "We have found that we can mitigate this risk by limiting retries locally using a token bucket... This allows all calls to retry as long as there are tokens, and then retry at a fixed rate when the tokens are exhausted." https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
35. Idempotency in the same page: "a best practice is designing APIs to be idempotent, meaning they can be safely retried" and "APIs with side effects aren't safe to retry unless they provide idempotency." https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
36. Idempotency key mechanism (Stripe API v1, used as a real-world model): the client sends an `Idempotency-Key` header (docs wording: `IdempotencyKey` request option); the server saves the status code and body of the first request made with that key "after endpoint execution begins" and returns the saved response on retries, "including `500` errors". Keys are "up to 255 characters", V4 UUIDs suggested, may be removed once at least 24 hours old, and reuse with different parameters is an error. If parameters fail validation or the request conflicts with one running concurrently, nothing is saved and the request can be retried. All `POST` requests accept keys; `GET` and `DELETE` are "idempotent by definition". Do not use sensitive data as keys. https://docs.stripe.com/api/idempotent_requests
37. The tool-result side: the Claude docs say tools with side effects, shared state or ordering needs "might be better run sequentially" and that on a tool failure "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." So a model-driven re-call of a side-effecting tool is a second execution unless your tool is idempotent. https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use and https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
38. Python clock for deadlines: `asyncio.timeout(delay)` and `wait_for` (facts 17, 18) give a per-call limit. A total-time budget across retries is not a stdlib feature in these docs; wrap the whole retry loop in one `asyncio.timeout(...)` (this is team advice, section 7). https://docs.python.org/3/library/asyncio-task.html

### 1B. Circuit breaker and token-bucket rate limiter (added 2026-11, deepening)

39. Circuit breaker states (Azure Architecture Center): Closed = requests go through, a failure counter counts recent failures, and if failures "exceed a specified threshold within a given time period" the proxy goes Open and starts a time-out timer. Open = "The request from the application fails immediately and an exception is returned". Half-Open = "A limited number of requests" pass; if they succeed the breaker goes Closed and the failure counter resets; if any fails it returns to Open and restarts the timer. https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
40. Closed-state failure counter "is time based. It automatically resets at periodic intervals", so occasional failures do not open the breaker. Half-Open closes after "a specified number of successful, consecutive operation invocations". https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
41. Circuit breaker versus retry: they have different purposes; they can be combined, but "the retry logic should be sensitive to any exceptions that the circuit breaker returns and stop retry attempts if the circuit breaker indicates that a fault isn't transient." Other listed considerations: concurrency (should not block concurrent requests), resource differentiation (one breaker per independent provider or shard), accelerated breaking (an error response can say to try again later), and that the Open state can return a default value. https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
42. Token bucket as used by the Claude API: "The API uses the token bucket algorithm to do rate limiting. This means that your capacity is continuously replenished up to your maximum limit, rather than being reset at fixed intervals." Also "a rate of 60 requests per minute (RPM) might be enforced as 1 request per second", so short bursts can get 429s. https://platform.claude.com/docs/en/api/rate-limits
43. Limits measured: requests per minute (RPM), input tokens per minute (ITPM), output tokens per minute (OTPM). Only `input_tokens` and `cache_creation_input_tokens` count toward ITPM; `cache_read_input_tokens` does not. `max_tokens` does not factor into OTPM. Response headers include `anthropic-ratelimit-requests-remaining`, `anthropic-ratelimit-requests-reset` (RFC 3339), `anthropic-ratelimit-input-tokens-remaining`, `anthropic-ratelimit-output-tokens-remaining` and the matching `-limit` and `-reset` names. https://platform.claude.com/docs/en/api/rate-limits

### 1C. asyncio.Queue, worker pools, graceful shutdown, wait and as_completed (added 2026-11, deepening)

44. `asyncio.Queue(maxsize=0)`: "If maxsize is less than or equal to zero, the queue size is infinite." With `maxsize > 0`, `await put()` blocks when full until `get()` removes an item (this gives back-pressure). https://docs.python.org/3/library/asyncio-queue.html
45. `await get()` waits if empty. `put_nowait()` raises `QueueFull`; `get_nowait()` raises `QueueEmpty`. `task_done()` marks one item fully processed and raises `ValueError` "if called more times than there were items placed in the queue". `await join()` blocks until the unfinished-task count reaches zero. https://docs.python.org/3/library/asyncio-queue.html
46. `Queue.shutdown(immediate=False)` (added 3.13): later `put()` raises `QueueShutDown`; with `immediate` false, consumers can still `get()` items already queued; with `immediate` true the queue is drained and the unfinished count reduced, and the docs warn this "unblocks the join even when no work has been done on the tasks". `get()` raises `QueueShutDown` when the queue is shut down and empty. https://docs.python.org/3/library/asyncio-queue.html
47. The official worker-pool pattern: create N worker tasks that loop `await queue.get()` then `queue.task_done()`; `await queue.join()`; then `task.cancel()` each worker and `await asyncio.gather(*tasks, return_exceptions=True)` (see Reference code D). Before 3.13 there is no `shutdown()`, so cancelling workers after `join()` is the documented way to stop them. https://docs.python.org/3/library/asyncio-queue.html
48. `asyncio.wait(aws, *, timeout=None, return_when=ALL_COMPLETED)` returns `(done, pending)` sets. `return_when`: `FIRST_COMPLETED` returns when any future finishes or is cancelled; `FIRST_EXCEPTION` returns when any future finishes by raising (else same as `ALL_COMPLETED`); `ALL_COMPLETED` returns when all finish or are cancelled. It "does not raise `TimeoutError`", does not cancel pending futures on timeout, and does not cancel them if `wait()` itself is cancelled. Since 3.11, passing coroutine objects directly is forbidden (wrap in `create_task`). `aws` must not be empty. https://docs.python.org/3/library/asyncio-task.html
49. `asyncio.as_completed(aws, *, timeout=None)`: iterate to get results as they finish. Since 3.13 it works as an async iterator (`async for earliest in as_completed(tasks)`, which yields the original task objects so you can tell which one finished) or as a plain iterator (yields new coroutines you must await; works on older versions). `TimeoutError` is raised if the timeout passes before all are done, and the remaining tasks "continue to run" (not cancelled). https://docs.python.org/3/library/asyncio-task.html

### 1D. Streaming: events, input_json_delta, cut-off streams (added 2026-11, deepening)

50. Event flow: `message_start` (a `Message` with empty `content`); then per content block `content_block_start`, any number of `content_block_delta`, `content_block_stop` (each with an `index` matching the final `content` array); one or more `message_delta` (top-level changes such as `stop_reason`); final `message_stop`. `ping` events can appear anywhere. The `usage` token counts in `message_delta` are cumulative. New event types may be added, so handle unknown ones gracefully. https://platform.claude.com/docs/en/build-with-claude/streaming
51. Delta types: `text_delta` (a `text` field), `input_json_delta` (a `partial_json` string for `tool_use` blocks), `thinking_delta` (a `thinking` field), `signature_delta` (sent just before `content_block_stop` of a thinking block). https://platform.claude.com/docs/en/build-with-claude/streaming
52. `input_json_delta` rules: "the deltas are partial JSON strings, whereas the final `tool_use.input` is always an object." Accumulate the strings and parse once you get `content_block_stop`, using partial-JSON parsing (the page names Pydantic's) or the SDK helpers, which in Python and TypeScript also give the parsed `input` incrementally. By default the API buffers each key and value until complete, so there can be pauses; per-tool `eager_input_streaming` enables fine-grained streaming of parameter values. Example delta: `{"type": "input_json_delta","partial_json": "{\"location\": \"San Fra"}`. https://platform.claude.com/docs/en/build-with-claude/streaming
53. Errors inside a stream: the API sends `event: error` with data such as `{"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}` (normally HTTP 529 outside a stream). With the Python SDK this surfaces as `anthropic.APIStatusError`; its HTTP status is the stream's 200 or missing, so a status-specific `except` does not catch it. Check `e.type == "overloaded_error"` (or `e.error_code`). https://platform.claude.com/docs/en/api/handle-errors and https://platform.claude.com/docs/en/build-with-claude/streaming
54. A connection that drops mid-stream sends no error event. In Python the SDK error table lists `httpx2.TransportError` for "A connection that drops or stalls in mid-stream" (`httpx2` is the SDK's HTTP library); `APIConnectionError` covers failures before a response arrives. The PHP row of the same table says a server-closed connection ends the stream with no error and tells you to check that a `message_stop` event arrived. https://platform.claude.com/docs/en/api/errors
55. Recovering a cut-off stream: capture what was received, then continue. For Claude 4.5 and earlier, put the partial text in an assistant message; for Claude 4.6 and later, send a user message such as "Your previous response was interrupted and ended with [previous_response]. Continue from where you left off." Best practice: "Tool use and thinking blocks cannot be partially recovered. You can resume streaming from the most recent text block." https://platform.claude.com/docs/en/build-with-claude/streaming
56. Python helpers: `with client.messages.stream(...) as stream:` then `for text in stream.text_stream:` or `message = stream.get_final_message()` (async: `async with ... as stream`, `async for text in stream.text_stream`, `await stream.get_final_message()`). `client.messages.create(..., stream=True)` returns only the event iterable and uses less memory. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
57. The SDK "raises a `ValueError` if a non-streaming request is expected to take longer than approximately 10 minutes"; passing `stream=True` or overriding `timeout` disables that error. Large `max_tokens` without streaming risks idle-connection drops. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### 1E. Tool input validation, tool_choice, disable_parallel_tool_use (added 2026-11, deepening)

58. Without strict mode "Claude might return incompatible types (`"2"` instead of `2`) or omit required fields". `strict: true` is a top-level key on the tool definition (next to `name`, `description`, `input_schema`) and uses grammar-constrained sampling; guarantees: tool `input` follows `input_schema` and tool `name` is valid. The docs' example schema sets `"additionalProperties": false`. The `computer_toolset_20260801` and `browser_toolset_20260801` entries do not accept `strict`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
59. Strict mode supports only a JSON Schema subset. Not supported (from structured outputs page): recursive schemas, `oneOf` (use `anyOf`), `not`, `minimum`/`maximum`/`multipleOf`, `minLength`/`maxLength`, array constraints beyond `minItems` 0 or 1, `additionalProperties` other than `false`, external `$ref`. "If you use an unsupported feature, you'll receive a 400 error with details." So constraints such as ranges still need checking in your own code. (The last 12,853 characters of that page were not read.) https://platform.claude.com/docs/en/build-with-claude/structured-outputs
60. Tool definition fields: `name` must match `^[a-zA-Z0-9_-]{1,128}$`; `description`; `input_schema` (JSON Schema object); optional `input_examples`, each of which must be valid against `input_schema` (the API usually returns 400 for an invalid example, but with e.g. a `pattern` it may skip the check). https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
61. `tool_choice` values: `auto` (Claude decides; default when `tools` are given), `any` (must use one of the tools), `tool` (must use the named tool), `none` (no tools; default when no `tools`). With `any` or `tool`, "Claude doesn't emit a natural-language response or explanation before `tool_use` content blocks", and forced calls skip thinking. Changing `tool_choice` invalidates cached message blocks. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
62. Forced tool use fails on some models: Claude Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1 and Mythos 5.1 return HTTP 400 `invalid_request_error` with the message `tool_choice: type "tool" and "any" are not supported for this model.` `auto` and `none` still work; docs suggest `auto` plus strict tool use, or structured outputs. Manual extended thinking (`thinking: {type: "enabled"}`) also rejects `any` and `tool`. https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
63. `disable_parallel_tool_use` goes inside `tool_choice`, e.g. `tool_choice={"type": "any", "disable_parallel_tool_use": True}` (the page also shows `{ type: "auto", disable_parallel_tool_use: true }`). With `any` or `tool` it "means Claude calls exactly one tool". Parallel tool use is on by default. https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
64. Parallelism pitfalls from the parallel-tool-use page: putting each `tool_result` in a separate user message "teaches" Claude to avoid parallel calls (correct: one user message holding all results). If dependent calls arrive together and one fails because its prerequisite had not finished, return `is_error: true` with the natural error and Claude reissues it next turn; the page suggests the system prompt line "Only batch tool calls that are independent of each other." https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
65. The SDK has a tool runner: `@beta_tool` generates the schema from the function signature and docstring, and `client.beta.messages.tool_runner(max_tokens=..., model=..., tools=[...], messages=[...])` runs the loop (each iteration sends one API request and runs requested tools). Useful to know it exists; interview problems usually ask you to write the loop by hand. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### 1F. Context and token-budget problems (added 2026-11, deepening)

66. Count tokens before sending: `client.messages.count_tokens(model=..., system=..., messages=[...])` returns an object with `input_tokens`. It accepts `tools`. The count "is an estimate". Server tools (web search and others), the MCP connector, and `url`/`file` image or document sources are rejected with `invalid_request_error`. It is free but rate limited (RPM by tier: Start 5,000, Build 10,000, Scale 20,000) with limits separate from message creation. https://platform.claude.com/docs/en/build-with-claude/token-counting
67. Claude 4.7 and later use a newer tokenizer that produces "approximately 30 percent more tokens" for the same text, so recount with the model you will use. https://platform.claude.com/docs/en/build-with-claude/token-counting
68. Real usage after a call: `message.usage` (`input_tokens`, `output_tokens`; with caching also `cache_creation_input_tokens`, `cache_read_input_tokens`). Total input = `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. https://platform.claude.com/docs/en/api/rate-limits and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
69. Server-side trimming (beta): strategy type `clear_tool_uses_20250919` in `context_management={"edits": [...]}` on `client.beta.messages.create(..., betas=["context-management-2025-06-27"])`. Options: `trigger` (default 100,000 input tokens; may be `input_tokens` or `tool_uses`), `keep` (default 3 tool uses; "how many recent tool use/result pairs to keep... removes the oldest tool interactions first"), `clear_at_least`, `exclude_tools`, `clear_tool_inputs` (default `false`: only results cleared). Cleared results are replaced with placeholder text. It breaks the prompt cache when it clears, so use `clear_at_least`. The response reports `context_management.applied_edits` (`cleared_tool_uses`, `cleared_input_tokens`). The last 2,146 characters of the page were not read. https://platform.claude.com/docs/en/build-with-claude/context-editing
70. Constraint any hand-written trimmer must respect (from facts 3 and 5): every `tool_use` block needs a matching `tool_result` in the very next user message, and the API error for a violation includes "tool_use ids were found without tool_result blocks immediately after". So drop or summarise a whole assistant tool_use message together with its result message, never one half. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
71. Thinking blocks: if you resend history, "`thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified" (400 `invalid_request_error`); "pass back every `thinking` and `redacted_thinking` block from the assistant turn exactly as received". Relevant when trimming or filtering content blocks by type. https://platform.claude.com/docs/en/api/errors

### 1G. Robust JSON extraction: raw_decode, repair or re-ask, structured outputs (added 2026-11, deepening)

72. `json.JSONDecoder().raw_decode(s)`: "Decode a JSON document from s (a `str` beginning with a JSON document) and return a 2-tuple of the Python representation and the index in s where the document ended. This can be used to decode a JSON document from a string that may have extraneous data at the end." The page documents `JSONDecodeError` under `decode(s)`, not under `raw_decode`. Use: find the first `{`, call `raw_decode(text, idx)`. (Whether `raw_decode` accepts a start index argument is not stated in what I read; see section 8.) https://docs.python.org/3/library/json.html
73. `JSONDecoder(strict=...)`: with `strict` false, "control characters will be allowed inside strings" (codes 0 to 31, including tab, newline, carriage return and `\0`); default is `True`. `json.loads` itself does not list a `strict` parameter in its signature. https://docs.python.org/3/library/json.html
74. Structured outputs: request carries the schema as `output_config.format` with `type: "json_schema"`. Python: `client.messages.parse(model=..., max_tokens=..., messages=[...], output_format=ContactInfo)` where `ContactInfo` is a Pydantic `BaseModel`; the SDK sends the transformed schema, validates the response, and returns the object in `response.parsed_output`. Use nested models, not `dict`: "The SDK sends a `dict` field as an object with empty `properties`, so Claude can only return `{}` for it." For raw schemas use `transform_schema()` from `anthropic`. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
75. Prefill is gone on new models: Claude 4.6 and later reject a last assistant message with 400 `invalid_request_error` ("This model does not support assistant message prefill. The conversation must end with a user message."). The docs point to structured outputs, system prompt instructions or `output_config.format`. So "prefill `{` to force JSON" is not an option there. https://platform.claude.com/docs/en/api/errors
76. Truncated JSON: a response with `stop_reason` `max_tokens` is cut at the limit (fact 11); if the last block is an incomplete `tool_use`, retry with a higher `max_tokens` (fact 12). A cut-off JSON text is not repaired by the docs; whether to repair or re-ask is a design choice (section 7). https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
77. JSON Lines: the `json` docs mention it only as the CLI option `--json-lines` ("Parse every input line as separate JSON object", added 3.8); there is no library API. Reading a `.jsonl` file is one `json.loads(line)` per line. https://docs.python.org/3/library/json.html

### 1H. Testing, typing and generic Python screen topics, observability (added 2026-11, deepening)

78. `unittest.mock.AsyncMock`: "An asynchronous version of `MagicMock`... the result of a call is an awaitable." After awaiting: if `side_effect` is a function, returns its result; if an exception, raises it; if an iterable, returns the next value and "if the sequence of result is exhausted, `StopAsyncIteration` is raised immediately"; if no `side_effect`, returns `return_value`. Assertions: `assert_awaited_once_with(...)` (error text example: `AssertionError: Expected mock to have been awaited once. Awaited 2 times.`), attribute `await_count`. https://docs.python.org/3/library/unittest.mock.html
79. `patch()` target that is an async function is replaced with an `AsyncMock` automatically (changed in 3.8). Useful for a fake `client.messages.create`. https://docs.python.org/3/library/unittest.mock.html
80. `@pytest.mark.parametrize("test_input,expected", [("3+5", 8), ("2+4", 6), ("6*9", 42)])` runs the test once per tuple. `pytest.param("6*9", 42, marks=pytest.mark.xfail)` marks one case. Stacking two `parametrize` decorators runs all combinations. https://docs.pytest.org/en/stable/how-to/parametrize.html
81. pytest-asyncio: mark an `async def` test with `@pytest.mark.asyncio` so it can `await`. "If no asyncio mode is specified, the mode defaults to strict"; set `asyncio_mode = auto` in config or pass `--asyncio-mode=...` (command line wins). The meaning of each mode is given in fact 96 (concepts page, read 2026-11-27). Only the install command and the package versions were not on the pages I read. https://pytest-asyncio.readthedocs.io/en/stable/ and https://pytest-asyncio.readthedocs.io/en/stable/reference/configuration.html
82. `collections.deque(maxlen=N)`: when a bounded deque is full, adding items discards "a corresponding number of items... from the opposite end"; appends and pops at either end are O(1); indexing is O(1) at the ends but O(n) in the middle. Good for a sliding window of recent messages. https://docs.python.org/3/library/collections.html
83. `collections.Counter(...).most_common(n)` returns the n most common elements with counts, ties in first-seen order (`Counter('abracadabra').most_common(3)` gives `[('a', 5), ('b', 2), ('r', 2)]`). `defaultdict` is a `dict` subclass that overrides one method and adds one writable instance variable. https://docs.python.org/3/library/collections.html
84. Built-in complexities (docs page): `list.append` amortized O(1); `list.pop(k)` and `list.insert(k, x)` O(n - k) (O(n) in the middle or at index 0); `x in list` O(n); `x in set` O(1) average, O(n) worst; `dict[key]`/`dict.get(key)` O(1) average, O(n) worst when all keys collide. It recommends `collections.deque` for adding and removing at both ends. https://docs.python.org/3/builtins/time-complexity.html
85. Generators: written like functions but use `yield`; "Each time `next()` is called on it, the generator resumes where it left off (it remembers all the data values and which statement was last executed)"; `__iter__()` and `__next__()` are created automatically. Example `sum(i*i for i in range(10))` gives 285. https://docs.python.org/3/tutorial/classes.html
86. `@contextlib.contextmanager` turns a generator with one `yield` (acquire before, release in `finally`) into a `with` context manager; `@asynccontextmanager` does the same for `async with` and "must be applied to an asynchronous generator function"; `contextlib.suppress(*exceptions)` ignores listed exceptions; `AsyncExitStack` combines sync and async context managers. https://docs.python.org/3/library/contextlib.html
87. Typing: `class Proto(Protocol): def meth(self) -> int: ...` defines a structural type. `Callable` "cannot express complex signatures such as functions that take a variadic number of arguments, overloaded functions, or functions that have keyword-only parameters", but a `Protocol` with `__call__()` can. `object` vs `Any`: every type is a subtype of `object`, "unlike `Any`, the reverse is not true". The SDK's own request parameters are `TypedDict`s and responses are Pydantic models. https://docs.python.org/3/library/typing.html and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
88. Observability in the SDK: it uses the standard `logging` module; `export ANTHROPIC_LOG=debug` (or `info`). Every response object has a public `_request_id` (from the `request-id` header); error objects have `request_id`; `client.messages.with_raw_response.create(...)` gives `response.headers` (for example `response.headers.get("request-id")`) and `response.parse()`. If your app registers an OpenTelemetry tracer provider, "the SDK emits a span for each request that it sends". https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python and https://platform.claude.com/docs/en/api/errors
89. `APIConnectionError` carries the underlying exception in `__cause__`; `APIStatusError` has `status_code` and `response` (raw `httpx2.Response` with headers). Python classes by status: 400 `BadRequestError`, 401 `AuthenticationError`, 403 `PermissionDeniedError`, 404 `NotFoundError`, 409 `ConflictError`, 413 `ContentTooLargeError`, 422 `UnprocessableEntityError`, 429 `RateLimitError`, 504 `GatewayTimeoutError`, 529 `OverloadedError`, any 5xx `InternalServerError`. "A class also catches its subclasses, so put the narrower class first." https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### 1I. pytest fixtures, functools.wraps, pytest-asyncio strict mode (added 2026-11, deepening)

Read 2026-11-27 through WebFetch (processed text; quotes as returned).

90. Declare a fixture with the `@pytest.fixture` decorator on a function, e.g. `@pytest.fixture` then `def first_entry(): return "a"`. https://docs.pytest.org/en/stable/how-to/fixtures.html
91. Request a fixture by argument name: test functions "request fixtures they require by declaring them as arguments", and pytest "searches for fixtures that have the same names as those parameters" (example: `def test_fruit_salad(fruit_bowl):`). https://docs.pytest.org/en/stable/how-to/fixtures.html
92. Yield-style teardown is listed as the recommended option ("1. `yield` fixtures (recommended)"): "`yield` fixtures `yield` instead of `return`", and "Any teardown code for that fixture is placed *after* the `yield`". Docs example: `user = mail_admin.create_user()`, `yield user`, `mail_admin.delete_user(user)`. https://docs.pytest.org/en/stable/how-to/fixtures.html
93. `scope` parameter, allowed values `function`, `class`, `module`, `package`, `session`; default is `function`. `function`: destroyed at the end of each test. `class`: destroyed during teardown of the last test in the class. `module`: during teardown of the last test in the module. `package`: during teardown of the last test in the package where it is defined (including sub-packages and sub-directories). `session`: at the end of the test session. Example: `@pytest.fixture(scope="session") def smtp_connection():` with the comment "the returned fixture value will be shared for all tests requesting it". https://docs.pytest.org/en/stable/how-to/fixtures.html
94. `functools.wraps(wrapped, assigned=WRAPPER_ASSIGNMENTS, updated=WRAPPER_UPDATES)` is "a convenience function for invoking `update_wrapper()` as a function decorator when defining a wrapper function". By default it copies `__module__`, `__name__`, `__qualname__`, `__annotations__`, `__type_params__` (3.12) and `__doc__`, updates the wrapper's `__dict__`, and adds a `__wrapped__` attribute pointing to the original. Without it "the metadata of the returned function will reflect the wrapper definition rather than the original". https://docs.python.org/3/library/functools.html
95. Docs decorator shape: `def my_decorator(f):` then `@wraps(f)` on `def wrapper(*args, **kwds):` which does `return f(*args, **kwds)`, then `return wrapper`. After decoration `example.__name__` is `'example'` and `example.__doc__` is `'Docstring'`; without `wraps` the name would be `'wrapper'` and the docstring lost. The page has no retry decorator; a retry decorator is this shape plus a loop (team advice, section 7). https://docs.python.org/3/library/functools.html
96. pytest-asyncio strict mode: "In strict mode pytest-asyncio will only run tests that have the asyncio marker" and "will only evaluate async fixtures decorated with @pytest_asyncio.fixture". "Test functions and fixtures without these markers and decorators will not be handled by pytest-asyncio." Auto mode: "automatically adds the asyncio marker to all asynchronous test functions" and takes ownership of all async fixtures. The page names no warning, skip or failure text for an unmarked async test, so what pytest itself reports is unverified (section 8). https://pytest-asyncio.readthedocs.io/en/stable/concepts.html
97. Async (belongs with facts 15 to 22): `asyncio.gather` result order. On the `gather` entry the page says: "The order of result values corresponds to the order of awaitables in _aws_." It follows "If all awaitables are completed successfully, the result is an aggregate list of returned values." So pairing `zip(calls, done)` keeps each `tool_use` id matched to its own result, whatever order the calls finish in. (The `zip` pairing is the lesson's use; the page states only the ordering.) Re-opened 2026-12-02 through WebFetch (processed text). https://docs.python.org/3/library/asyncio-task.html

## 2. Setup facts

- Python 3.10 or later is required by the `anthropic` package. `asyncio.TaskGroup` and `asyncio.timeout` need Python 3.11 or later. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python and https://docs.python.org/3/library/asyncio-task.html
- Install: `pip install anthropic`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Environment variable: `ANTHROPIC_API_KEY` (the client reads it by default). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Async client: `from anthropic import AsyncAnthropic`, then `await client.messages.create(...)`, run with `asyncio.run(main())`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Model IDs: the SDK page and tool-use docs samples use `claude-opus-5-5`. The parallel-tool-use page lists `claude-sonnet-5-5` and `claude-haiku-5-5` as supported. Prices not checked. https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
- Cost and account: real calls need an Anthropic API account and key and cost a small amount. Interview-style practice needs no API: the lesson can use a fake client that returns scripted `stop_reason` and `tool_use` objects (see section 7). The standard library (`asyncio`, `json`) needs no install.
- Optional logging: `export ANTHROPIC_LOG=debug` (or `info`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

Added 2026-11, deepening:

- The SDK sends requests with `httpx2` (an API-compatible fork of `httpx`), not `httpx`. Pass `DefaultHttpxClient`/`DefaultAsyncHttpxClient` as `http_client`; a client from the separate `httpx` package raises `TypeError`. Mocking tools that patch `httpx` (`respx`, `pytest-httpx`) "do not see the SDK's requests by default"; call `httpx2.alias_httpx()` once at startup. Easier for drills: fake the client object itself. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Optional faster async backend: `pip install "anthropic[aiohttp]"` and `AsyncAnthropic(http_client=DefaultAioHttpClient())`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Tool-use beta features need the `betas` list on `client.beta.messages.create(...)`; context editing uses `betas=["context-management-2025-06-27"]`. https://platform.claude.com/docs/en/build-with-claude/context-editing
- Forced `tool_choice` (`any`/`tool`) returns 400 on Sonnet 5.5, Opus 5.5 and other listed models, so drills that use `claude-sonnet-5-5` must use `auto`. https://platform.claude.com/docs/en/api/errors
- Token counting needs the same API key; it is free but rate limited. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Testing packages: `unittest.mock` is standard library (no install). `pytest` and `pytest-asyncio` are third-party; I read their usage docs but no install command or version, so use `pip install pytest pytest-asyncio` only after checking those pages (section 8). https://docs.pytest.org/en/stable/how-to/parametrize.html and https://pytest-asyncio.readthedocs.io/en/stable/
- `asyncio.Queue.shutdown()` and `QueueShutDown` need Python 3.13 or later; `asyncio.as_completed` as an async iterator needs 3.13. https://docs.python.org/3/library/asyncio-queue.html and https://docs.python.org/3/library/asyncio-task.html
- No account or cost for the stdlib, pytest and mock drills. Real API calls cost money; count tokens first with the free count endpoint. https://platform.claude.com/docs/en/build-with-claude/token-counting

## 3. Reference code

### A. Async client call (official)

Source: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

```python
import os
import asyncio
from anthropic import AsyncAnthropic

client = AsyncAnthropic(
    api_key=os.environ.get("ANTHROPIC_API_KEY"),
)


async def main() -> None:
    message = await client.messages.create(
        max_tokens=1024,
        messages=[
            {
                "role": "user",
                "content": "Hello, Claude",
            }
        ],
        model="claude-opus-5-5",
    )
    print(message.content)


asyncio.run(main())
```

Unchanged.

### B. Timeout pattern (official)

Source: https://docs.python.org/3/library/asyncio-task.html

```python
async def main():
    try:
        async with asyncio.timeout(10):
            await long_running_task()
    except TimeoutError:
        print("The long operation timed out, but we've handled it.")
```

Unchanged (as reproduced in the fetched summary; `long_running_task` is a placeholder in the docs).

### C. Error result and skipped-call result (official JSON)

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

### D. Worker pool with asyncio.Queue (official) (added 2026-11, deepening)

Source: https://docs.python.org/3/library/asyncio-queue.html

```python
import asyncio
import random
import time

async def worker(name, queue):
    while True:
        # Get a "work item" out of the queue.
        sleep_for = await queue.get()

        # Sleep for the "sleep_for" seconds.
        await asyncio.sleep(sleep_for)

        # Notify the queue that the "work item" has been processed.
        queue.task_done()

        print(f'{name} has slept for {sleep_for:.2f} seconds')

async def main():
    # Create a queue that we will use to store our "workload".
    queue = asyncio.Queue()

    # Generate random timings and put them into the queue.
    total_sleep_time = 0
    for _ in range(20):
        sleep_for = random.uniform(0.05, 1.0)
        total_sleep_time += sleep_for
        queue.put_nowait(sleep_for)

    # Create three worker tasks to process the queue concurrently.
    tasks = []
    for i in range(3):
        task = asyncio.create_task(worker(f'worker-{i}', queue))
        tasks.append(task)

    # Wait until the queue is fully processed.
    started_at = time.monotonic()
    await queue.join()
    total_slept_for = time.monotonic() - started_at

    # Cancel our worker tasks.
    for task in tasks:
        task.cancel()
    # Wait until all worker tasks are cancelled.
    await asyncio.gather(*tasks, return_exceptions=True)

    print('====')
    print(f'3 workers slept in parallel for {total_slept_for:.2f} seconds')
    print(f'total expected sleep time: {total_sleep_time:.2f} seconds')

asyncio.run(main())
```

Changes: Unchanged (the fetched page showed markdown escapes such as `\#` and `\_`, which I removed; the code is otherwise as shown). Note for the lesson: in this sample, if the work inside a worker raised, `task_done()` would never run and `join()` would hang. That is an observation about the sample, not stated by the page.

### E. Error inside a stream (official) (added 2026-11, deepening)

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

### F. Exactly one tool call with disable_parallel_tool_use (official) (added 2026-11, deepening)

Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use

```python
client = Anthropic()

response = client.messages.create(
    model="claude-opus-5",
    max_tokens=1024,
    tools=[
        {
            "name": "get_weather",
            "description": "Get the current weather in a given location",
            "input_schema": {
                "type": "object",
                "properties": {
                    "location": {
                        "type": "string",
                        "description": "The city and state, e.g. San Francisco, CA",
                    }
                },
                "required": ["location"],
            },
        }
    ],
    tool_choice={"type": "any", "disable_parallel_tool_use": True},
    messages=[
        {
            "role": "user",
            "content": "What is the weather in San Francisco and New York?",
        }
    ],
)
print(response.content)
```

Unchanged. Caveat from the same page: `any` and `tool` are not supported on Sonnet 5.5, Opus 5.5 and other listed models, so use model `claude-opus-5` as the page does, or use `auto` instead.

### G. Test cases and async mock (official) (added 2026-11, deepening)

Sources: https://docs.pytest.org/en/stable/how-to/parametrize.html and https://docs.python.org/3/library/unittest.mock.html

```python
# content of test_expectation.py
import pytest


@pytest.mark.parametrize("test_input,expected", [("3+5", 8), ("2+4", 6), ("6*9", 42)])
def test_eval(test_input, expected):
    assert eval(test_input) == expected
```

```python
>>> mock = AsyncMock()
>>> async def main(*args, **kwargs):
...     await mock(*args, **kwargs)
...
>>> asyncio.run(main('foo', bar='bar'))
>>> mock.assert_awaited_once_with('foo', bar='bar')
```

Unchanged (the second block is the first call of the docs' `assert_awaited_once_with` example, without the second call that triggers the `AssertionError`; I cut that part).

### H. Yield fixture (official) (added 2026-11, deepening)

Source: https://docs.pytest.org/en/stable/how-to/fixtures.html

```python
@pytest.fixture
def sending_user(mail_admin):
    user = mail_admin.create_user()
    yield user
    mail_admin.delete_user(user)
```

Unchanged (as reproduced in the fetched summary; `mail_admin` is another fixture defined elsewhere in the docs). A fresh fake client or fake clock per test is my adaptation, see section 7.

### I. functools.wraps decorator (official) (added 2026-11, deepening)

Source: https://docs.python.org/3/library/functools.html

```python
>>> from functools import wraps
>>> def my_decorator(f):
...     @wraps(f)
...     def wrapper(*args, **kwds):
...         print('Calling decorated function')
...         return f(*args, **kwds)
...     return wrapper
...
>>> @my_decorator
... def example():
...     """Docstring"""
...     print('Called example function')
...
>>> example()
Calling decorated function
Called example function
>>> example.__name__
'example'
>>> example.__doc__
'Docstring'
```

Changes: the docstring line was shown unindented in the fetched summary; I indented it so it is valid Python. Otherwise unchanged.

## 4. Versions (checked 2026-11-25)

- `anthropic` Python package: 2.14.0, released 2026-11-24, Python >=3.10. https://pypi.org/project/anthropic/ (summary)
- API version: SDK 2.0.0 "is the first to use `2026-10-21`". https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Python language features used: TaskGroup and timeout added in 3.11; to_thread in 3.9; the docs page also mentions 3.14 and 3.15 changes. https://docs.python.org/3/library/asyncio-task.html

Re-checked 2026-11-27 (added, deepening):
- `anthropic` on PyPI: latest 2.14.0, released 2026-11-24, Requires-Python >=3.10. Unchanged from the earlier check. https://pypi.org/project/anthropic/
- API version header value in current samples: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/streaming
- Context editing beta header: `context-management-2025-06-27`; strategy `clear_tool_uses_20250919`. https://platform.claude.com/docs/en/build-with-claude/context-editing
- `asyncio.Queue.shutdown()` / `QueueShutDown`: added in Python 3.13. `as_completed` async-iterator form: 3.13. `asyncio.wait` rejects bare coroutines since 3.11. https://docs.python.org/3/library/asyncio-queue.html and https://docs.python.org/3/library/asyncio-task.html
- `AsyncMock` and auto `AsyncMock` from `patch()`: Python 3.8 or later. https://docs.python.org/3/library/unittest.mock.html
- pytest-asyncio default mode is `strict`. Version numbers of pytest and pytest-asyncio not read. https://pytest-asyncio.readthedocs.io/en/stable/reference/configuration.html

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Handle tool calls | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls | tool_use/tool_result shape, ordering rules, is_error | 2.2 | 20 min | Essential |
| Parallel tool use | https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use | Running several tool calls, one result message, skipped-call results | 2.2, 1.4 | 20 min | Essential |
| Handling stop reasons | https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons | All stop_reason values, max_tokens with tool_use, empty end_turn | 2.2 | 15 min | Essential |
| Python docs: Coroutines and Tasks | https://docs.python.org/3/library/asyncio-task.html | gather, TaskGroup, timeout, wait_for, create_task, CancelledError | 1.4 | 40 min | Essential |
| Anthropic Python SDK page | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | Async client, retries, timeouts, error classes | 1.4 | 20 min | Optional |
| Building effective agents | https://www.anthropic.com/engineering/building-effective-agents | Agent as a loop, stopping conditions, tool design | 2.2 | 30 min | Optional |
| Claude API errors and Handle errors (added 2026-11, deepening) | https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/api/handle-errors | Status to error type table, SDK retry rules, exception classes, errors inside streams | 2.2 | 25 min | Essential |
| Rate limits (added 2026-11, deepening) | https://platform.claude.com/docs/en/api/rate-limits | Token bucket, retry-after, spend-cap and ramp-limit 429s, rate-limit headers | 2.2 | 20 min | Essential |
| Streaming messages (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/streaming | Event flow, input_json_delta, error events, recovery from a cut-off stream | 2.2, 1.4 | 25 min | Essential |
| asyncio Queues (added 2026-11, deepening) | https://docs.python.org/3/library/asyncio-queue.html | Queue, join/task_done, worker pool, shutdown | 1.4 | 15 min | Essential |
| Circuit Breaker pattern, Azure Architecture Center (added 2026-11, deepening) | https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker | Closed/Open/Half-Open states, counters, combining with retry | none | 15 min | Optional |
| Timeouts, retries and backoff with jitter, AWS Builders' Library (added 2026-11, deepening) | https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter | Why retries amplify load, jitter, token bucket for retries, idempotency | none | 20 min | Optional |
| Strict tool use and Define tools (added 2026-11, deepening) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use and https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools | strict:true, tool_choice, forced-tool limits | 2.2 | 25 min | Optional |
| pytest fixtures how-to (added 2026-11, deepening) | https://docs.pytest.org/en/stable/how-to/fixtures.html | @pytest.fixture, request by argument name, yield teardown, scope | 1.4 | 20 min | Essential |
| functools.wraps (added 2026-11, deepening) | https://docs.python.org/3/library/functools.html | wraps/update_wrapper, __wrapped__, decorator example | 1.4 | 10 min | Optional |
| unittest.mock AsyncMock and pytest parametrize (added 2026-11, deepening) | https://docs.python.org/3/library/unittest.mock.html and https://docs.pytest.org/en/stable/how-to/parametrize.html | Faking async clients, table-driven tests | 1.4 | 30 min | Optional |

## 6. Maturity

Established for the core skills: the tool-use loop on `stop_reason`, asyncio timeouts and concurrency, JSON parsing, retry with backoff. Python's `TaskGroup` and `timeout` are stable since 3.11. Model IDs and some model-specific tool-use limits change often, so check them before use. Interview formats vary by company and I found no official source for them (see sections 7 and 8).

Added 2026-11, deepening: per topic. Established: retry with backoff and retry-after, token bucket, circuit breaker (a 2025-dated Azure pattern page, updated 2026-11), idempotency keys, asyncio.Queue worker pools, asyncio.wait/as_completed, SSE stream events, raw_decode, pytest/AsyncMock. Emerging: strict tool use and structured outputs (stable status on the docs but model-specific limits such as no forced `tool_choice` on some models change often); server-side context editing (`clear_tool_uses_20250919`) is a beta feature behind a beta header, so treat as Experimental for production reliance. `Queue.shutdown()` is new (3.13).

## 7. Team advice, not from the docs

- Practice on a fake client (a class whose `messages.create` returns scripted objects with `stop_reason`, `content` and `.type` blocks). It keeps drills free, offline and deterministic, and mirrors how interviewers avoid live API calls.
- Typical "fix the broken loop" bugs to plant in debug tasks: no iteration cap; results appended as `assistant` instead of `user`; missing `tool_result` for one of several `tool_use` blocks; text placed before `tool_result` blocks; `response.content` not appended before the results; `is_error` never set so failures look like success; loop exits only on `end_turn` and spins on `max_tokens`; unknown tool name crashes; `tool_use_id` mismatch.
- Typical async bugs: sequential `await` in a loop where `gather` was meant; `gather` without `return_exceptions` hiding which call failed; swallowed `CancelledError`; no timeout; blocking `time.sleep` inside a coroutine; unbounded concurrency with no `Semaphore`; a `create_task` result not stored.
- Retry problem checklist: retry only retryable errors (429, 5xx, timeouts); never retry bad input (400); exponential backoff with jitter; cap attempts and total time; make it testable by injecting the sleep function.
- Parsing drills: JSON that is wrapped in prose or code fences, trailing commas, truncated JSON after `max_tokens`. Say out loud what you would do on failure: return an error to the model, retry once, or give up.
- Interview habits: restate the problem, ask about edge cases, state the plan and complexity before coding, write a first working version, then test with one failing input. Say aloud what you would add with more time (tests, logging, limits). A 20 to 45 minute timer is a reasonable drill size.
- Keep the loop code small enough to write from memory in about 10 minutes.

Added 2026-11, deepening (all of this is my own judgement, not from a source):
- Full-jitter retry shape to teach: `delay = random.uniform(0, min(cap, base * 2 ** attempt))`; if a `retry-after` value exists use `max(retry_after, delay)`. Track `deadline = time.monotonic() + budget` and stop when `now + delay > deadline`; inject `sleep`, `now` and `rng` so tests are instant. The formula is the common "full jitter" idea; I could not open the AWS blog that defines it (section 8), so verify before quoting it as AWS's.
- Retry only what is safe: never auto-retry a side-effecting tool without an idempotency key; choose the key on purpose. A key built from the `tool_use` `id` stops a network retry of the same call, but not a model re-issue, because a re-issued call is "a new `tool_use` block" with a new `id` (fact 37; lesson 3.10, Sample 8 gives `key_by_id 2`). A key built from the arguments alone stops both, but also blocks a deliberate repeat of the same write. Say which you chose and why, and say aloud that the downstream service must honour the key (save the first response and return it on a repeat); the key alone prevents nothing.
- Circuit breaker drill: class with `state`, `failures`, `opened_at`, `half_open_successes`; inject a clock; only count retryable failures; in Half-Open allow one probe at a time (use a lock or a flag).
- Token bucket drill: `tokens = min(capacity, tokens + (now - last) * rate)` on each call, then spend one; offer both a non-blocking `try_acquire()` and an async `acquire()` that sleeps for the missing time. Test with a fake clock.
- Worker-pool drill: bounded queue for back-pressure, N workers, `try/finally: queue.task_done()` in the worker so a failure cannot hang `join()`, sentinel values or cancellation for shutdown, `gather(..., return_exceptions=True)` to collect worker results. Graceful shutdown order: stop producing, `await queue.join()`, cancel workers, gather.
- Streaming drill: accumulate `partial_json` per block `index` in a dict, parse only at `content_block_stop`, and treat a stream that ends without `message_stop` as failed. Decide aloud what happens to a half-built `tool_use` (discard and re-request, since the docs say it cannot be partially recovered).
- Validation before dispatch: even with `strict: true`, check the tool name against a registry, check business rules the schema subset cannot express (ranges, lengths), and return `is_error: true` with a message that names the bad field. A third-party validator (the `jsonschema` package) is a common choice, but I did not open its docs.
- History trimming drill: operate on whole turns, never split a `tool_use` message from its `tool_result` message; always keep the first user message; keep thinking blocks unmodified. Check size with the count-tokens endpoint or `usage`.
- JSON extraction order of preference: structured outputs or strict tools when available; else `raw_decode` from the first `{`; else one re-ask that includes the parse error text; repair heuristics (strip fences, trailing commas) only as a last resort and logged.
- Review checklist for the timed round: type hints on public functions, small pure helpers, no bare `except:`, timeouts on every await that touches the network, logging with request ids, a Big-O sentence for any loop over messages.
- Generic screen warm-ups worth 10 minutes each: sliding window with `deque(maxlen=...)`, frequency count with `Counter`, grouping with `defaultdict(list)`, a generator that yields chunks, a `@contextmanager` that times a block, a retry decorator using `functools.wraps` (the `functools` page is now opened, see fact 94 to 95; it gives the `wraps` shape, not a retry decorator).

Added 2026-11-27, deepening (my own judgement):
- Fixture for tests: `@pytest.fixture def fake_clock(): return FakeClock()` (and likewise a `fake_client` returning a new scripted client) so each test gets fresh state. Failure modes to teach: (a) a module-level `CLIENT = FakeClient()` shared by all tests, so call counts and scripted replies from one test leak into the next and results depend on test order; (b) `scope="module"` or `"session"` on a stateful fake, which has the same leak because the object is shared (facts 93). Use the default function scope for anything with mutable state; reserve wider scopes for costly, read-only setup.
- Warm-up failure modes: a generator is exhausted after one pass (a second `list(gen)` gives `[]`); a `@contextmanager` without `try/finally` around `yield` skips the cleanup when the block raises; `deque(maxlen=N)` silently drops the oldest item, so do not use it where loss matters. Retry decorator: wrap with `@wraps(fn)`, loop attempts, re-raise the last error, and never wrap a non-idempotent call.
- Cost note for the lesson: only the official stream-error pattern (Reference code E) needs `anthropic`, a real key and a paid call; everything else can use a fake client. Sample drills with pytest need `pip install pytest pytest-asyncio` (see section 8).

## 8. Could not verify

- No official or maintainer source listing real coding-interview questions for agent roles was found or opened. The problem types and habits in section 7 are my own judgment, not sourced.
- The `handling-stop-reasons` page was cut off after 100,000 of 124,071 characters; the tail was not read.
- The asyncio, JSON, Semaphore, PyPI and Anthropic blog pages were read as WebFetch summaries, not raw text. The anthropic-sdk-python GitHub README gave only the install command and a sample, not retries or errors.
- The `tenacity` library or other retry packages were not opened, so none are recommended here.
- Pricing of `claude-sonnet-5-5` and the current model table page were not opened.
- No code in this brief was run.

Added 2026-11, deepening:
- AWS "Exponential Backoff and Jitter" blog (the source for Full, Equal and Decorrelated Jitter formulas): the page returned only navigation text, so those formulas are not sourced. The Builders' Library page confirms the idea of jitter but gives no code.
- Idempotency keys on the Claude Messages API: none of the Anthropic pages I read mention an idempotency header, so I do not claim one exists. The Stripe page is used only as a model of the pattern.
- RFC 9110 section 10.2.3 (`Retry-After`) could not be read (the fetch was cut off); MDN was used instead for the two syntaxes.
- `JSONDecoder.raw_decode` start-index argument (`raw_decode(s, idx)`) and its error type are not stated on what I read of the page; verify in an interpreter before teaching.
- Structured outputs page: the last 12,853 characters (including any text on refusals or `max_tokens` with schema output) were not read. Context-editing page: last 2,146 characters not read. Streaming page was read from its saved copy up to the thinking example and from the "Error recovery" section; the middle (web search and tool-use example bodies) was not needed.
- `asyncio.shield` definition: not in the section I read; only the `wait_for` mention (fact 18).
- `disable_parallel_tool_use` with `auto` meaning "at most one tool call": the sample uses it, but the sentence defining it for `auto` was not in what I read, so only the `any`/`tool` meaning ("exactly one tool") is stated.
- `anthropic` SDK docs on Message Batches as a rate-limit lever were seen only as the Python usage snippet (not summarised here).
- pytest and pytest-asyncio install commands and versions, `TypedDict` description, and any circuit-breaker or rate-limiter library were not opened. (The `strict`/`auto` meaning and `functools.wraps` were opened on 2026-11-27: facts 94 to 96.)
- pytest-asyncio strict mode, unmarked `async def` test: the docs say it is "not handled by pytest-asyncio" but name no outcome; what pytest reports (skip, warning, failure) is unverified. Observe it in lab Step 16. Do not state "it passes".
- pytest fixtures page (https://docs.pytest.org/en/stable/how-to/fixtures.html) was read as a processed summary; fixture finalization order, `autouse`, `conftest.py` sharing and async fixtures (`@pytest_asyncio.fixture` examples) were not taken from it.
- Status 2026-11-27: the lesson, lab, quiz, debug and solution files already carry the added fixture, warm-up, decorator and idempotency-key material, and the lab has Steps 17 and 18. Nothing is open in this brief. (The older fix-list note that used to be here was removed because the learner cannot see that list.)
- Real interview question banks for agent roles remain unverified (see first bullet above).
