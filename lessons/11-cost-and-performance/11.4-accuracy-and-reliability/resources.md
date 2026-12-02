# Resources for 11.4: Improving accuracy and reliability from evaluation results

Built 2026-11-25; fixes applied 2026-11-26; deepened 2026-11-27 (facts 41 to 94 and sections marked "added 2026-11, deepening"). Every URL below was opened by the author of this lesson when this file was written. Topic row: prerequisites 9.4 (evaluation trajectories and traces) and 11.1 (measuring cost); JD IDs R6, R8. No note in TOPICS.md "Notes for the content team" names 11.4.

## 1. Key facts

### A. Diagnose before you change anything
1. Read the transcripts and grades from many trials. "You won't know if your graders are working well unless you read the transcripts and grades from many trials." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
2. A failed task's transcript shows whether the agent made a genuine mistake. Failures should seem fair: it is clear what the agent got wrong and why. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
3. Low scores can come from grading bugs, agent harness constraints or ambiguity, not only a weak agent. A 0% pass rate across many trials is "most often a signal of a broken task, not an incapable agent." Fix the task or grader first. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
4. Use a reference solution that passes all graders to confirm a task is solvable and the graders are set up correctly. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
5. Grade the outcome, not the path. Rigid step-sequence checks are described as "overly brittle." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
6. Model output varies between runs, so run multiple trials. pass@k = probability of at least one correct solution in k attempts (rises with k). pass^k = probability all k trials succeed (falls with k). Example from the page: 75% per-trial success over 3 trials gives about 42% (0.75^3). Use pass@k where one success matters and pass^k where consistency is essential. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
7. Trials that fail from the same shared environment limit are not independent, so results become unreliable. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
8. Capability evals start at a low pass rate and can "graduate" into regression suites. Saturation (the agent passes all solvable tasks) means the eval needs harder tasks. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
9. Eval design principles: be task-specific (include edge cases); automate grading where possible; "More questions with slightly lower signal automated grading is better than fewer questions with high-quality human hand-graded evals." Use specific, measurable criteria (example: "an F1 score of at least 0.85"). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
10. When an LLM grades, the page's code comment says it is generally best practice to use a different model from the one that generated the output. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests (only the first 100,000 of 151,306 characters were read)

### B. Fix 1: tool descriptions and tool design
11. Tool-error patterns in transcripts point to fixes. "Lots of tool errors for invalid parameters might suggest tools could use clearer descriptions or better examples." Redundant calls can point to pagination or token-limit settings. (Paraphrase of the page's advice; the quoted sentence is exact.) https://www.anthropic.com/engineering/writing-tools-for-agents
12. "Even small refinements to tool descriptions can yield dramatic improvements." Example from the page: Claude "was needlessly appending `2025` to the tool's `query` parameter" of a web search tool, and the fix was improving the tool description. Use unambiguous parameter names, such as `user_id` rather than `user`. (Quotes re-checked against the page on 2026-11-26.) https://www.anthropic.com/engineering/writing-tools-for-agents
13. API docs: "Provide extremely detailed descriptions. This is by far the most important factor in tool performance." A description should say what the tool does, when to use it (and when not), what each parameter means, and caveats or limits. Aim for at least 3 to 4 sentences per tool. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
14. A tool definition has `name` (regex `^[a-zA-Z0-9_-]{1,128}$`), `description`, `input_schema`, and optional `input_examples` (each example must be valid against `input_schema`; each adds about 100 input tokens for flat values or about 200 for nested objects). Use `input_examples` for complex or format-sensitive inputs, but descriptions come first. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
15. Other tool-design advice from the docs: consolidate related operations into fewer tools with an `action` parameter; namespace tool names by service (for example `github_list_prs`, `slack_send_message`); return only high-signal fields. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
16. Namespacing prefix versus suffix can have non-trivial effects on evaluations, so test which works for your model. Expose a response-format parameter (`DETAILED` / `CONCISE`): on the page, a detailed tool response is 206 tokens and a concise one is 72 tokens (about one-third). The surrounding text is about Slack threads (`thread_ts`, `channel_id`, `user_id`), but the page's captions do not name the service, so do not call it a "Slack example" as a quote. https://www.anthropic.com/engineering/writing-tools-for-agents
17. Make tool errors actionable: instead of `"failed"`, say what went wrong and what to try next (the docs' example: `"Rate limit exceeded. Retry after 60 seconds."`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
18. Invalid tool call (for example, missing a required parameter): "The best approach during development is to try the request again with more-detailed `description` values in your tool definitions." Or return a `tool_result` with `is_error` set to `true`, for example `"Error: Missing required 'location' parameter"`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
19. `strict: true` on a tool definition guarantees inputs match the `input_schema` (grammar-constrained sampling). Without it, a model might send `"2"` instead of `2` or omit required fields. Put `"additionalProperties": false` in the schema, as the docs' example does. https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
20. Forced tool use: `tool_choice` options are `auto` (default when tools are given), `any` (must use one tool), `tool` (force a named tool), `none` (no tools). On Claude Fable 5.2, Claude Mythos 5.2, Claude Opus 5.5, Claude Sonnet 5.5, Claude Fable 5.1 and Claude Mythos 5.1, `any` and `tool` return a 400 error; use `auto` with strict tool use instead. With manual extended thinking (`thinking: {type: "enabled"}`), `any` and `tool` also result in an error. Changing `tool_choice` invalidates cached message blocks. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools

### C. Fix 2: retries
21. The SDK retries a failed request up to two times (three attempts in all). `max_retries` on the client sets this; `0` turns retries off. https://platform.claude.com/docs/en/api/errors
22. If the response has an `x-should-retry` header, the SDK follows it. Otherwise it retries connection errors, timeouts, and statuses 408, 409, 429 and 500 and above. https://platform.claude.com/docs/en/api/errors
23. Wait time: the SDK honours a `retry-after` header; otherwise exponential backoff from 0.5 to 8 seconds. Without the SDK, follow `x-should-retry` and `retry-after` yourself, with backoff and a retry limit. https://platform.claude.com/docs/en/api/errors
24. A 429 caused by the tier monthly spend cap has no `retry-after` header and keeps failing; retrying will not help. The code is `enforced_spend_limit_reached`, and the SDK class `anthropic.EnforcedSpendLimitReachedError` must be caught before the broader `anthropic.RateLimitError`. https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/api/handle-errors
25. HTTP error types: 400 `invalid_request_error` (bad request; also spend limit you set), 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 404 `not_found_error`, 409 `conflict_error`, 413 `request_too_large`, 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error` (API temporarily overloaded). https://platform.claude.com/docs/en/api/errors
26. Errors reach your code only after the SDK's own retries failed. Python catch order on the page: `anthropic.EnforcedSpendLimitReachedError`, `anthropic.RateLimitError`, `anthropic.APIConnectionError` (page comment: "An error with no response, such as a network failure or a timeout"), then `anthropic.APIStatusError` (fields `status_code`, `type`, `api_message`, `error_code`, `details`, `request_id`). Keep a narrow case before a broad one. The SDK does not retry an error that arrives inside a stream. https://platform.claude.com/docs/en/api/handle-errors
26b. `APIConnectionError` is raised when "The SDK can't reach the API, or the request times out (the subclass `APITimeoutError`)"; `__cause__` holds the underlying exception. `APIStatusError` holds `status_code` and the raw `response`. (This subclass statement is on the Python SDK page, not on handle-errors; moved here 2026-11-27 after review.) https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
27. Timeouts: default request timeout is 10 minutes; configure with `timeout=`; `timeout` accepts a float or an `httpx2.Timeout` object; on timeout the SDK raises `APITimeoutError`, and requests that time out are retried twice by default. The page shows three forms: client-level `client = Anthropic(timeout=20.0)  # 20 seconds (default is 10 minutes)`; granular `client = Anthropic(timeout=httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0))` (after `import httpx2`); and per-request `client.with_options(timeout=5.0).messages.create(...)`. (Re-opened 2026-11-26.) https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
28. Tool-level retry loop: after an `is_error` result "Claude might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows." https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
29. Every successful response has `_request_id` (from the `request-id` header). Log it for failing requests. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### D. Cost surprise
30. Token cost of tools: the `tools` parameter (names, descriptions, schemas), `tool_use` blocks and `tool_result` blocks all count as input tokens, plus a tool-use system prompt (286 tokens for Sonnet 5.5 with `auto` or `none`). So longer descriptions and `input_examples` raise cost on every request. https://platform.claude.com/docs/en/about-claude/pricing
31. Pricing per million tokens (MTok): Claude Sonnet 5.5 $2 input, $10 output, cache read $0.10; Claude Haiku 5.5 (prompts up to 100,000 tokens) $0.10 input, $0.50 output; Haiku 5.5 over 100,000 tokens $0.50 / $2.50. Prompt cache: 5-minute write is 1.25x base input, 1-hour write is 2x. https://platform.claude.com/docs/en/about-claude/pricing
32. Usage is measured per response: `message.usage` (for example `Usage(input_tokens=25, output_tokens=13)`); count before sending with `client.messages.count_tokens(model=..., messages=[...])`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### E. Fix 3: refusals and model fallback
33. Claude Fable 5.2, Fable 5.1, Fable 5, Opus 5.5, Opus 5, Sonnet 5.5 and Haiku 5.5 "include safety classifiers that can decline a request. When that happens, you receive a normal response, not an error, with `stop_reason: "refusal"`." You can usually still get an answer by sending the same request to another Claude model. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
34. A refusal is a successful HTTP 200 response with `stop_reason: "refusal"`, empty `content`, and a `stop_details` object: `category` (policy area), `explanation` (human-readable; "The text is not stable, so display it rather than parse it"), and `recommended_model` (only on requests that set `fallbacks`). `category` and `explanation` are `null` when no named category applies; `stop_details` is `null` for every other stop reason. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
35. `category` values: `"cyber"` (could enable cyber harm; not billed before output), `"bio"` (biological harm; billed), `"frontier_llm"` (helping develop competing AI models; billed), `"reasoning_extraction"` (asks the model to reproduce its internal reasoning in the response text; billed; no recommended fallback, so change the prompt), `"general_harms"` (other usage-policy areas; not billed). "Billed" here means billed when the refusal arrives before any output. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
36. A refusal can arrive before any output or mid-stream; treat any partial output as incomplete and discard it. A mid-stream refusal bills the input tokens and the output already streamed at normal rates. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
37. Fallback billing: when you use fallback, the refusal that triggered it is billed, in addition to the fallback request, when it arrived mid-stream or is in one of the billed categories. "Fallback credit" compensates for the fallback request's prompt-cache miss. A refusal still counts against your rate limits. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
38. Three ways to retry a refused request on another model: server-side fallback (set `fallbacks` to `"default"` with beta header `server-side-fallback-2026-07-01`; beta on the Claude API; the response names the model that answered), client-side fallback with the SDK middleware, or a manual retry. Claude Haiku 5.5 has no server-side fallback; with `fallbacks: "default"` a declined request stays declined. `fallbacks` is not supported on the Message Batches API. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
39. To see whether a fallback served a response, the page's Python example checks `usage.iterations` for an entry whose `type == "fallback_message"` and pairs it with `stop_reason != "refusal"`. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
40. Prompt-fix link from the define-tools page: a tool parameter that asks for the model's thinking or step-by-step reasoning might lead to a `reasoning_extraction` refusal; ask for a short explanation or supporting evidence instead. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools

### F. Prompt fixes (added 2026-11, deepening)
All facts in this subsection: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices (opened 2026-11-27; the fetch output was saved and read to about line 490 of roughly 77 KB, so later sections were not read).
41. Be clear and direct. "Key test: Show your prompt to a colleague with minimal context on the task and ask them to follow it. If they'd be confused, Claude will be too." Be specific about output format and constraints; use numbered steps when order or completeness matters.
42. Give the reason behind an instruction. The page's pair: "NEVER use ellipses" (less effective) versus "Your response will be read aloud by a text-to-speech engine, so never use ellipses since the text-to-speech engine will not know how to pronounce them." "Claude can generalize from the explanation."
43. Examples: make them relevant, diverse (cover edge cases) and structured (wrap in `<example>` tags, several inside `<examples>`). "Include 3–5 examples for best results."
44. Use XML tags (for example `<instructions>`, `<context>`, `<input>`) to separate instruction, context, examples and variable input; use consistent, descriptive tag names; nest tags for hierarchy.
45. Format control: tell Claude what to do instead of what not to do (instead of "Do not use markdown", try "Your response should be composed of smoothly flowing prose paragraphs"); match the prompt's own style to the output style you want.
46. Tool triggering is a prompt fix: "Can you suggest some changes to improve this function?" makes Claude only suggest; "Change this function to improve its performance." makes it act. A `<default_to_action>` block in the system prompt makes it implement by default; a `<do_not_act_before_instructions>` block does the opposite.
47. Over-triggering: Claude Opus 4.5 and Opus 4.6 "are also more responsive to the system prompt than previous models", so prompts written to fix under-triggering can now over-trigger. "The fix is to soften any aggressive language": replace "CRITICAL: You MUST use this tool when..." with "Use this tool when...".
48. Long inputs (20k+ tokens): put long documents at the top, the query at the end ("can improve response quality by up to 30 percent in tests"); ask Claude to quote the relevant parts first.
49. Prefilled responses on the last assistant turn are no longer supported from Claude 4.6 and Claude Mythos Preview; such a request "return[s] a 400 error". Migration advice on the page: for format control use structured outputs ("newer models can reliably match complex schemas when told to, especially if implemented with retries"); for continuations "Move the continuation to the user message" with "Your previous response was interrupted and ended with `[previous_response]`. Continue from where you left off."; "If this is part of error-handling or incomplete-response-handling and there is no UX penalty, retry the request."
50. "Where a technique names a specific model, treat it as measured on that model and re-check it against your own evals before applying it to another." Each current model has its own prompting page (for example Prompting Claude Sonnet 5.5, Haiku 5.5, Opus 5.5) listing what differs, including safeguard refusals and tool-call handling.

### G. Retry rules, error classes and rate limits in more depth (added 2026-11, deepening)
51. Statuses 402, 404 and 413: the errors page https://platform.claude.com/docs/en/api/errors gives only a fix, no retry advice. 402 `billing_error`: check payment details in the Claude Console. 404 `not_found_error`: "Check the endpoint path and any resource IDs". 413 `request_too_large`: Messages API 128 MB, Token Counting API 128 MB, Batch API 256 MB, Files API 500 MB; on the first-party API Cloudflare returns the 413 before the request reaches the API servers. None of 402, 404 or 413 is in the SDK's retry list (facts 21 to 22), so the SDK does not retry them by that rule (our reading of the list).
52. 409 `conflict_error`: "Resolve the conflict, then retry the request." 500 `api_error`: "Retry only if the response's `x-should-retry` header isn't `false`." 504 `timeout_error` can also come with other status codes, "such as a 500 when a request reaches the server's time limit before the response starts"; for long requests use streaming. 529 `overloaded_error`: "The API is temporarily overloaded", and "can occur when the API experiences high traffic across all users". https://platform.claude.com/docs/en/api/errors
53. Python classes by status (narrower first; a class also catches its subclasses): 400 `BadRequestError`, 401 `AuthenticationError`, 403 `PermissionDeniedError`, 404 `NotFoundError`, 409 `ConflictError`, 413 `ContentTooLargeError`, 422 `UnprocessableEntityError`, 429 `RateLimitError` (also catches `EnforcedSpendLimitReachedError`), 504 `GatewayTimeoutError`, 529 `OverloadedError`, every 5xx `InternalServerError`, any error response `APIStatusError`, client timeout `APITimeoutError`, connection failure before a response `APIConnectionError`. "For a status that has no row, such as 402, catch `APIStatusError` and compare its `status_code`." The table goes by status and code, not `error.type`: "A 503 with `overloaded_error` counts as a 5xx, not as a 529." https://platform.claude.com/docs/en/api/errors
54. Error body: top-level `type: "error"`, an `error` object with `type` and `message`, and `request_id`; some errors add `error.details.error_code`. "The set of codes can grow. If an error has no code or has a code that you don't recognize, handle it by its `type` or HTTP status." Codes seen on opened pages: `enforced_spend_limit_reached` and `ramp_limit_exceeded`. https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/api/rate-limits
55. Rate limits are measured in RPM, ITPM and OTPM per model class and use the token bucket algorithm ("capacity is continuously replenished ... rather than being reset at fixed intervals"). Short bursts can trip a limit: "a rate of 60 requests per minute (RPM) might be enforced as 1 request per second." "When the response has a `retry-after` header, wait that many seconds before retrying." Cached reads (`cache_read_input_tokens`) do not count toward ITPM; `input_tokens` and `cache_creation_input_tokens` do; `max_tokens` is not part of OTPM. https://platform.claude.com/docs/en/api/rate-limits
56. Ramp limits: a sharp rise in usage can give a 429 while under ITPM and OTPM; `error.details.error_code` is `ramp_limit_exceeded`. Advice on the page: wait at least `retry-after`; "Hold your traffic at a level where requests succeed, then increase it by at most one step per minute"; "Start scheduled or bulk jobs at a low rate and spread requests evenly, rather than sending everything at once." The Message Batches API "isn't subject to ramp limits". Definition (re-opened 2026-12-02): "A ramp limit caps how fast your organization's token usage on a model can grow." "Your ramp limit is your organization's highest per-minute usage of the model in the recent past, plus a step. Each minute you can go up to a step above that peak, so the limit rises as your successful usage grows. It stops rising at your rate limit. After a period of lower usage, the ramp limit comes back down. The limit never drops below a starting amount". "A burst of requests within a few seconds can also count as a sharp increase." "Input tokens and output tokens are counted separately." Tokens read from the cache do not count toward a ramp limit; uncached input tokens and tokens written to the cache do. "The step and the starting amount vary by model and can change. The error message usually states your current ramp limit, the step, and your rate limit." The page does give the mechanism, but gives no numeric step. The limit is measured in tokens per minute, not in requests or in-flight calls (our reading of the page: a concurrency cap is only a stand-in; see section 7). https://platform.claude.com/docs/en/api/rate-limits
57. Rate-limit response headers: `retry-after`, `anthropic-ratelimit-requests-limit|remaining|reset`, `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*` (reset times in RFC 3339). `retry-after` is "Not every 429 carries it; the spend-cap 429 never does." https://platform.claude.com/docs/en/api/rate-limits
58. Spend caps (cost surprise): tier monthly caps Start $500, Build $1,000, Scale $200,000 USD; at the cap, usage pauses until 00:00 UTC on the first day of the next month and requests get 429 with no `retry-after` ("Retrying, including the SDK's automatic retries, fails until access resumes"). A spend limit you set yourself returns HTTP 400 `invalid_request_error` whose message starts "You have reached your specified API usage limits". https://platform.claude.com/docs/en/api/rate-limits
59. Agent SDK cost and turn caps. The Agent SDK option `max_budget_usd` (`float | None`, default `None`) says: "Stop the query when the client-side cost estimate reaches this USD value. The estimate can pass this value, so leave headroom." `max_turns` (`int | None`) caps agentic turns. https://code.claude.com/docs/en/agent-sdk/python (only the first 100,000 of 165,705 characters were read)

### H. Fallbacks for failures other than refusals, circuit breakers and retry budgets (added 2026-11, deepening)
60. Circuit breaker as a state machine. Closed: requests go through; the proxy counts recent failures; over a threshold within a period it moves to Open and starts a time-out timer. Open: "The request from the application fails immediately and an exception is returned." Half-Open: a limited number of requests pass; if they succeed it goes back to Closed and resets the counter, if any fails it returns to Open and restarts the timer. The Closed failure counter is time based and resets periodically. https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
61. Retry versus breaker: the Retry pattern expects eventual success; the breaker "prevents an application from performing an operation that's likely to fail". They can be combined, but "the retry logic should be sensitive to any exceptions that the circuit breaker returns and stop retry attempts if the circuit breaker indicates that a fault isn't transient." https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
62. What to do while a breaker is open (same page): "temporarily degrade its functionality, invoke an alternative operation to try to perform the same task or obtain the same data, or report the exception to the user and ask them to try again later"; the Open state "can return a default value that's meaningful to the application"; its worked example returns "default or cached responses" and tells users about the degradation. A failure response (for example 429 or 503 with a delay hint) can trip the breaker at once ("accelerated circuit breaking"). It may not suit message-driven systems that already use a dead letter queue, or cases where "Well-known retry algorithms are sufficient". Log and raise an event on state changes. https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
63. Retries amplify overload: "When failures are caused by overload, retries that increase load can make matters significantly worse." Nested retries multiply (the page's example: three retries at each of five layers gives about 243 times the load on a failing database; paraphrased from the fetch). Exponential backoff raises the wait after each attempt and is capped at a maximum; "Jitter adds some amount of randomness to the backoff to spread the retries around in time." https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter (the old aws.amazon.com/builders-library URL redirects here)
64. Limit retries locally: "We have found that we can mitigate this risk by limiting retries locally using a token bucket." The bucket "allows all calls to retry as long as there are tokens, and then retry at a fixed rate when the tokens are exhausted." The article also warns that circuit breakers "introduce modal behavior into systems that can be difficult to test". It picks timeouts from a latency percentile: choose "an acceptable rate of false timeouts (such as 0.1%)" and use the matching percentile (p99.9). The page gives no jitter formula; it points to a separate AWS blog post, which was not opened. https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
65. Model fallback in the Agent SDK: `fallback_model: str | None = None`, "Fallback model to use if the primary model fails. Accepts a comma-separated list." The page does not say which failures trigger it. `ResultMessage.subtype` is one of `"success"`, `"error_during_execution"`, `"error_max_turns"`, `"error_max_budget_usd"`, `"error_max_structured_output_retries"`; `is_error` is "Always `True` on the `error_*` subtypes." https://code.claude.com/docs/en/agent-sdk/python
66. Stop reasons are successes, errors are not: "Stop reasons appear in successful responses (HTTP 200). Failed requests return 4xx or 5xx status codes". Seven values: `end_turn` (finished), `max_tokens` (hit your limit; raise it or continue), `stop_sequence`, `tool_use` (run the tool), `pause_turn` (server-tool loop hit its iteration limit, default 10 per request; send content back), `refusal` (read `stop_details`, retry on a fallback model), `model_context_window_exceeded` ("Treat the response as truncated"). https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons (first 100,000 of 124,071 characters read)
67. Empty responses: "Sometimes Claude returns an empty response (exactly 2–3 tokens with no content) with `stop_reason: "end_turn"`." Guidance: "Never add text blocks immediately after tool results", "Don't retry empty responses without modification". https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
68. No official page opened in this run describes a human-handoff or cached-answer fallback for the Claude API. The only documented "cached or default response" and "ask the user to try later" are in the circuit-breaker page above (fact 62).

### I. Idempotency and retry safety for side-effect tools (added 2026-11, deepening)
69. "In general, our view is that APIs with side effects aren't safe to retry unless they provide idempotency." Read-only calls are typically idempotent; creation calls may not be. https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
70. Idempotency key mechanics (Stripe API, a well-known third-party example, not Anthropic): send an `Idempotency-Key` header; for API v1 "all `POST` requests accept idempotency keys"; GET and DELETE are "idempotent by definition", so do not send keys there. Stripe saves the status code and body of the first request with a key "including `500` errors" and returns it on retry. The client generates the key: "we suggest using V4 UUIDs, or another random string with enough entropy"; keys are up to 255 characters; avoid sensitive data in keys. https://docs.stripe.com/api/idempotent_requests
71. Same page: keys can be pruned once at least 24 hours old (a reused key then makes a new request); incoming parameters are compared to the original and an error is returned if they differ; results are saved only after execution begins, so a request that fails validation or conflicts with a concurrent request can be retried. https://docs.stripe.com/api/idempotent_requests
72. Where retries come from in an agent: the SDK retries a failed request (facts 21 to 23), and after a tool returns `is_error` Claude "might then call the tool again with a new `tool_use` block, so limit how many retries your loop allows" (fact 28). A response cut off by `max_tokens` can end in an incomplete `tool_use` block; the docs say to retry the request with a higher `max_tokens` "to get the full tool use" (see Sample 5). https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
73. Not found in any opened Anthropic page: an idempotency-key header for the Messages API. Do not teach that Claude calls are deduplicated by key. See section 8.

### J. Retrying on invalid model output (added 2026-11, deepening)
74. Structured outputs use constrained decoding (`output_config.format` with `type: "json_schema"`, or `strict: true` on tools). The page lists: "Always valid: No JSON parsing errors", "Type safe", "Reliable: No retries needed for schema violations". https://platform.claude.com/docs/en/build-with-claude/structured-outputs (first 100,000 of 112,853 characters, then the tail from offset 100,000, were read)
75. But the same page lists "Invalid outputs" cases. Refusal (`stop_reason: "refusal"`): HTTP 200, billed, "The output might not match your schema because the refusal message takes precedence over schema constraints." Token limit (`stop_reason: "max_tokens"`): "The output might be incomplete and not match your schema"; retry with a higher `max_tokens`. Enum casing: capitalization of `enum` and `const` strings is not guaranteed; "Compare enum values case-insensitively". https://platform.claude.com/docs/en/build-with-claude/structured-outputs
76. Unsupported schema features give "a 400 error with details" (recursive schemas, `oneOf`, `not`, external `$ref`, numerical constraints such as `minimum`, string length constraints, `additionalProperties` other than `false`; partial regex support). Limits: 20 strict tools per request, 24 optional parameters, 16 parameters with union types (`anyOf` or type arrays); beyond internal limits "Schema is too complex for compilation"; compilation timeout 180 seconds. First request with a new schema has extra latency; compiled grammars are cached "for 24 hours from last use". https://platform.claude.com/docs/en/build-with-claude/structured-outputs
77. SDK helper: `client.messages.parse(..., output_format=PydanticModel)` validates the response and returns `parsed_output` (Sample 6). Incompatible with citations (400) and with message prefilling. Works with batch processing at a 50 percent discount. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
78. Without schema enforcement, the prompting page says newer models "can reliably match complex schemas when told to, especially if implemented with retries" (fact 49). The page does not describe a validate-then-re-ask loop, its message format or a retry count; that design is team advice (section 7). https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices

### K. Streaming error handling (added 2026-11, deepening)
79. After a stream starts the API "has already returned a 200, so it sends an error as an error event. The SDK doesn't retry the request." In Python the event arrives as `anthropic.APIStatusError`; its HTTP status "is the stream's 200 or is missing", so a branch for one status or one code's class does not catch it. Check `e.type` (the page's example: `e.type == "overloaded_error"`); an error event can also carry an `error_code`. https://platform.claude.com/docs/en/api/handle-errors
80. A stream can fail three ways: the request fails before the stream starts (normal errors); an error event arrives mid-stream (above); or "The connection drops in mid-stream: No error event arrives". In Python a dropped or stalled stream is `httpx2.TransportError`, which is not an `APIError`; (PHP: the stream ends with no error, so "Check that a `message_stop` event arrived"). https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/api/handle-errors
81. Resume or restart. Claude 4.5 and earlier: capture the partial response, send a new request with it as the start of an assistant message, resume. Claude 4.6 and later: put the partial text in a user message: "Your previous response was interrupted and ended with [previous_response]. Continue from where you left off." "Tool use and thinking blocks cannot be partially recovered. You can resume streaming from the most recent text block." Rely on the SDK's message accumulation. https://platform.claude.com/docs/en/build-with-claude/streaming
82. A stream that ends in a `refusal` must be discarded, not resumed (fact 36). The streaming page's sample stream shows tool input arriving as `input_json_delta` events with a `partial_json` field; the page says tool use blocks cannot be partially recovered (fact 81). https://platform.claude.com/docs/en/build-with-claude/streaming

### L. Statistical significance of before and after (added 2026-11, deepening)
83. Anthropic's statistical-evals article recommends reporting the standard error of the mean (SEM, from the Central Limit Theorem) with each eval score: "we encourage researchers to report the SEM ... alongside each calculated eval score". "A 95% confidence interval can be calculated from the SEM by adding and subtracting 1.96 × SEM from the mean score." https://www.anthropic.com/research/statistical-approach-to-model-evals
84. For comparing two systems: "conducting a paired-differences test lets us eliminate the variance in question difficulty"; report "mean differences, standard errors, confidence intervals, and correlations". For related questions (several about one passage) "we recommend clustering standard errors on the unit of randomization." Resample the same question several times and use question-level averages. Power analysis tells you "the number of questions that an eval should have". The fetched text gives no formulas; the paper has them. https://www.anthropic.com/research/statistical-approach-to-model-evals
85. Agent evals vary run to run, so trials are needed, and trials sharing an environment limit are not independent (facts 6 and 7, same sources as above). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents

### M. LLM-as-judge grader failures and calibration (added 2026-11, deepening)
86. Model-based graders: strengths "Flexible", "Scalable", "Captures nuance", "Handles open-ended tasks"; weaknesses "Non-deterministic", "More expensive than code", "Requires calibration with human graders for accuracy." "Vague rubrics produce inconsistent judgments"; use "clear, structured rubrics". https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (read through a summarising fetch)
87. Reduce judge errors: grade "each dimension with an isolated LLM-as-judge rather than using one to grade all dimensions"; give the judge a way out, "like providing an instruction to return 'Unknown'"; "LLM-as-judge graders should be closely calibrated with human experts"; human review is used "to calibrate model-based graders" and can be occasional once the system is robust. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
88. The develop-tests page's grader samples ask for constrained output ("Output only the number." for a 1-5 Likert rating; "Output only 'yes' or 'no'." for a binary check) and carry the comment "Generally best practice to evaluate with a different model from the one used to generate the evaluated output". The fetch reported that the page's own samples use the same model ID for grader and generator, so apply the advice yourself. https://platform.claude.com/docs/en/test-and-evaluate/develop-tests

### N. Regression gating (added 2026-11, deepening)
89. Regression evals "should have a nearly 100% pass rate" and "protect against backsliding"; capability evals can "graduate" into a regression suite "run continuously to catch any drift". "Automated evals are especially useful pre-launch and in CI/CD, running on each agent change and model upgrade." Production monitoring "kicks in post-launch to detect distribution drift", but lacks ground truth. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
90. The CI mechanics (workflow files, required checks, thresholds, a paths-filter defect noted in the depth audit) belong to 13.10; no GitHub or CI page was opened in this run, so this file makes no claim about them.

### O. Production reliability metrics (added 2026-11, deepening)
91. Google SRE book definitions: SLI is "a carefully defined quantitative measure of some aspect of the level of service that is provided"; SLO is "a target value or range of values for a service level that is measured by an SLI"; SLA is "an explicit or implicit contract with your users that includes consequences of meeting (or missing) the SLOs". Common indicators: availability (fraction of well-formed requests that succeed), request latency, error rate (fraction of all requests). https://sre.google/sre-book/service-level-objectives/
92. Same page: "It's both unrealistic and undesirable to insist that SLOs will be met 100% of the time"; allow "an error budget—a rate at which the SLOs can be missed—and track that on a daily or weekly basis"; "It's better to start with a loose target that you tighten than to choose an overly strict target that has to be relaxed." https://sre.google/sre-book/service-level-objectives/
93. Request-ID correlation: every API response has a `request-id` header (for example `req_018EeWyXxfu5pfWkrYcMdjWG`), repeated as `request_id` in error bodies; Python and TypeScript expose `_request_id` on responses; read `e.request_id` from an SDK error; include it when contacting support. https://platform.claude.com/docs/en/api/errors
94. Signals the docs give for a fallback-rate metric: `usage.iterations` entries with `type == "fallback_message"` (fact 39) and `stop_details.category` on refusals (fact 34). The circuit-breaker page says to give "clear observability into both failed and successful requests". No opened page defines an alert threshold for fallback rate; alert configuration is 13.8 and was not opened. https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback and https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker

## 2. Setup facts

- Install: `pip install anthropic` (package `anthropic` on PyPI). Python 3.10 or later is required. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Key: environment variable `ANTHROPIC_API_KEY` (the client reads it by default). A paid API account in the Claude Console is needed; the pricing page says new users receive free credits to test the API. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python and https://platform.claude.com/docs/en/about-claude/pricing
- Model IDs seen in official docs this run: `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5`, `claude-haiku-4-5-20251001` (supported-model list on the define-tools page). The SDK docs' own examples use `claude-opus-5-5`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- Optional debug logging: `export ANTHROPIC_LOG=debug` (or `info`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Cost: every eval run calls the model. Repeated trials multiply cost (trials x tasks x turns). Check numbers on the pricing page before a run. https://platform.claude.com/docs/en/about-claude/pricing
- The learner needs their own eval set from 9.4 (or Lab 9 kit) and their 2.2 loop or Lab 6 agent; neither folder had a lesson.md when this file was first written (lessons/11-cost-and-performance was empty), so a fallback starter is needed (see section 7).

- Added 2026-11-27 (deepening): no new package is needed for facts 41 to 94. Samples 4 to 6 use `anthropic` (and `pydantic` for Sample 6; the structured-outputs page imports `from pydantic import BaseModel` and links https://docs.pydantic.dev/ ; the install command was not shown on that page). https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Agent SDK options `fallback_model`, `max_turns`, `max_budget_usd` are fields of `ClaudeAgentOptions` on https://code.claude.com/docs/en/agent-sdk/python (the old platform.claude.com/docs/en/agent-sdk/python address redirects there). The package install command for the Agent SDK was not read in this run; see module 6.
- Account and cost: spend caps and rate limits depend on your usage tier and are shown at platform.claude.com/usage/limits and platform.claude.com/settings/spend-limits (Console pages, not opened). Set your own monthly spend limit below your tier cap before a repeated-trial eval run. https://platform.claude.com/docs/en/api/rate-limits
- Current model IDs in the code samples opened on 2026-11-27: `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` appear in the supported-model lists; the streaming page also lists `claude-sonnet-5`, `claude-opus-5`, `claude-haiku-4-5-20251001`. https://platform.claude.com/docs/en/build-with-claude/streaming

## 3. Reference code

### Sample 1: retries and timeout settings (Python SDK)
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
Changed: nothing in the code. Unchanged. (Learner should substitute a current model ID such as `claude-sonnet-5-5`; that substitution is not applied here.)

### Sample 2: catch errors by kind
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
Unchanged.

### Sample 3: good versus poor tool description, and an is_error result
Sources: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools and https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
```json
{
  "name": "get_stock_price",
  "description": "Gets the stock price for a ticker.",
  "input_schema": {
    "type": "object",
    "properties": { "ticker": { "type": "string" } },
    "required": ["ticker"]
  }
}
```
(poor version, from define-tools), then the improved version from the same page:
```json
{
  "name": "get_stock_price",
  "description": "Retrieves the current stock price for a given ticker symbol. The ticker symbol must be a valid symbol for a publicly traded company on a major US stock exchange like NYSE or NASDAQ. The tool will return the latest trade price in USD. It should be used when the user asks about the current or most recent price of a specific stock. It will not provide any other information about the stock or company.",
  "input_schema": {
    "type": "object",
    "properties": {
      "ticker": { "type": "string", "description": "The stock ticker symbol, e.g. AAPL for Apple Inc." }
    },
    "required": ["ticker"]
  }
}
```
and the error result from handle-tool-calls:
```json
{
  "role": "user",
  "content": [
    {
      "type": "tool_result",
      "tool_use_id": "toolu_01A09q90qw90lq917835lq9",
      "content": "Error: Missing required 'location' parameter",
      "is_error": true
    }
  ]
}
```
Changed: the poor and good descriptions are shown on the docs page in collapsed sections and are copied with the whitespace of the `input_schema` compacted onto fewer lines (content identical). The `tool_result` block is Unchanged except that the docs show it as a bare JSON object.

### Samples 4 to 6 (added 2026-11, deepening)

Sample 4: handle an error that arrives inside a stream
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

Sample 5: retry a response cut off by max_tokens that ends in an incomplete tool_use block
Source: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
```python
if response.stop_reason == "max_tokens":
    last_block = response.content[-1]
    if last_block.type == "tool_use":
        response = client.messages.create(
            model="claude-opus-5-5",
            max_tokens=4096,  # Increased limit
            messages=messages,
            tools=tools,
        )
```
Unchanged. (Copied from the fetch output, which may have reformatted whitespace; `response`, `messages` and `tools` come from earlier code on the page.)

Sample 6: parse a Pydantic-validated structured output
Source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
```python
from pydantic import BaseModel

class ContactInfo(BaseModel):
    name: str
    email: str
    plan_interest: str
    demo_requested: bool

client = Anthropic()

response = client.messages.parse(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Extract the key information from this email: ..."}],
    output_format=ContactInfo,
)

print(response.parsed_output)
```
Unchanged. (The page's message text is shortened with "..."; a real email body goes there.)

## 4. Versions (as shown in official docs, date checked 2026-11-25)

- Python SDK `anthropic`: 2.14.0 (TypeScript 1.14.0; ant CLI 2.14.0). https://platform.claude.com/docs/en/cli-sdks-libraries/overview
- API version header: `anthropic-version: 2026-10-21` (Python SDK 2.0.0 was the first to use it). https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Python 3.10 or later. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Pricing page figures above are as shown on 2026-11-25. https://platform.claude.com/docs/en/about-claude/pricing
- Re-seen 2026-11-27 (deepening): API version header `anthropic-version: 2026-10-21` in the cURL examples on https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/build-with-claude/streaming. The SDK version numbers were not re-checked on 2026-11-27 (overview page not re-opened). Structured outputs: `output_format` is deprecated in favour of `output_config.format`; beta headers no longer required (https://platform.claude.com/docs/en/build-with-claude/structured-outputs). Server-side fallback header `server-side-fallback-2026-07-01` was not re-opened.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Demystifying evals for AI agents (Anthropic Engineering) | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Reading transcripts, agent versus grader failures, non-determinism, pass@k and pass^k, graduating evals | 9.4 | 30 min | Essential |
| Writing tools for agents (Anthropic Engineering) | https://www.anthropic.com/engineering/writing-tools-for-agents | Using eval transcripts to improve tool descriptions, namespacing, response formats, token efficiency, actionable errors | 2.2 | 30 min | Essential |
| Define tools (Claude API docs) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools | Best practices for descriptions, `input_examples`, `tool_choice` | 2.2 | 20 min | Essential |
| Handle tool calls (Claude API docs) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls | `tool_result`, `is_error`, invalid calls, retry limits in the loop | 2.2 | 15 min | Essential |
| Claude API errors, and Handle errors | https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/api/handle-errors | Error types, SDK retry rules, `x-should-retry`, `retry-after`, exception classes | 2.4 | 25 min | Essential |
| Strict tool use | https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use | `strict: true`, schema-guaranteed inputs | 1.3, 2.2 | 15 min | Optional |
| Pricing | https://platform.claude.com/docs/en/about-claude/pricing | Per-token prices, tool-use token overhead, caching multipliers | 11.1 | 15 min | Essential |
| Refusals and fallback (Claude API docs) | https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback | `stop_reason: "refusal"`, `stop_details`, categories, fallback approaches, how refusals and fallbacks are billed | 2.2 | 20 min | Essential |

Rows added 2026-11-27 (deepening); all opened this run; time estimates are the author's own:

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Prompting best practices (Claude API docs) | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices | Prompt fixes: clarity, motivation, examples, XML, format control, tool triggering, prefill migration | 1.9 | 30 min | Essential |
| Rate limits (Claude API docs) | https://platform.claude.com/docs/en/api/rate-limits | Token bucket, RPM/ITPM/OTPM, ramp limits, `retry-after`, headers, spend caps | 2.4 | 20 min | Essential |
| Circuit Breaker pattern (Azure Architecture Center) | https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker | Closed/Open/Half-Open, degraded and cached responses, retry interaction | 2.4 | 15 min | Essential |
| Timeouts, retries and backoff with jitter (AWS Builders' Library) | https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter | Retry amplification, jitter, token-bucket retry limits, idempotency, timeout choice | 2.4 | 25 min | Essential |
| Idempotent requests (Stripe API docs) | https://docs.stripe.com/api/idempotent_requests | `Idempotency-Key` mechanics, as a pattern example | none | 10 min | Optional |
| Adding error bars to evals (Anthropic Research) | https://www.anthropic.com/research/statistical-approach-to-model-evals | SEM, 95% CI, paired differences, clustering, power | 9.4 | 25 min | Essential |
| Structured outputs (Claude API docs) | https://platform.claude.com/docs/en/build-with-claude/structured-outputs | Schema-guaranteed output, invalid-output cases, limits, `messages.parse` | 1.3, 2.2 | 25 min | Optional |
| Stop reason values (Claude API docs) | https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons | Seven stop reasons, `max_tokens` retry, empty responses | 2.2 | 15 min | Essential |
| Streaming messages, Error recovery section | https://platform.claude.com/docs/en/build-with-claude/streaming | Resume an interrupted stream; mid-stream errors | 2.5 | 10 min | Essential |
| Service Level Objectives (Google SRE book) | https://sre.google/sre-book/service-level-objectives/ | SLI, SLO, SLA, error budget | none | 20 min | Optional |
| Agent SDK Python reference | https://code.claude.com/docs/en/agent-sdk/python | `fallback_model`, `max_turns`, `max_budget_usd`, `ResultMessage` subtypes | 6.1 | 15 min (relevant fields only) | Optional |

(Eight rows in the first table because the errors page and the handle-errors page are one combined row. The second table exceeds the usual 3 to 6 rows because the deepening task covers eleven audit gaps.)

## 6. Maturity

Established for the core loop: read transcripts, change one thing, re-run the eval, compare. Tool-description work, SDK retries and `is_error` results are documented, stable API features (the `define-tools` and `strict-tool-use` pages show `status: stable`). Model fallback on refusal is documented, but server-side fallback (`fallbacks`, beta header `server-side-fallback-2026-07-01`) is labelled beta on the refusals-and-fallback page, so treat it as Emerging; a hand-written retry on another model is plain client code. Fallback for other failures (overload, wrong answers) is not covered by that page. Model names, prices and the API version change often; re-check them before teaching.

Added 2026-11-27 (deepening): Established for backoff with jitter, retry budgets, circuit breakers, idempotency keys and SLOs (long-standing distributed-systems patterns documented by AWS, Microsoft, Stripe and Google), and for reporting confidence intervals and paired comparisons on evals (Anthropic Research article). Established for prompt techniques on the Claude prompting page, but the page itself says model-specific techniques must be re-checked against your own evals. Emerging for agent-specific use: the Agent SDK `fallback_model` option (the page does not say which failures trigger it), LLM-as-judge graders (the Anthropic article says they need calibration), and any fallback-rate alert design (no official source opened). Resuming a stream after a mid-stream failure is documented but model-version dependent (4.5 and earlier versus 4.6 and later).

## 7. Team advice, not from the docs

- One change per experiment. If prompt, description and model all change together, the learner cannot say which one helped. Keep a log row per change: hypothesis, change, pass rate before and after, cost per task before and after, latency.
- Freeze the eval set and the grader before the experiment. Use the same tasks and the same number of trials before and after. With few trials, a difference of a few points can be noise; show the per-task results and repeat the run before claiming an improvement.
- Report cost on the same table as accuracy. Longer descriptions, `input_examples`, more retries and more trials all raise tokens; compute cost per task from `message.usage` and the pricing page, and set a hard cap on the loop's turns and on the retry count so a bad change cannot cause a bill spike.
- Retries multiply cost and latency (our arithmetic: worst-case time is attempts x timeout; the Python SDK page gives only the defaults of 10 minutes and two retries). Lower `timeout` and `max_retries` together, deliberately, and set them from your measured latency.
- Retry only what is transient (connection errors, 408, 429 with `retry-after`, 5xx, 529). Do not retry a 400, 401, 403 or a spend-cap 429. Add jitter and a total time budget. A retry cannot fix a wrong answer; it only fixes a failed call, so a retry change will not move accuracy on an accuracy-failing task.
- A fallback is a second path (for example a cheaper or different model, a cached answer, or "I could not do this" plus a handoff). Measure it separately: how often it triggers, its accuracy, its cost. Do not let it hide the primary failure rate.
- Fallback starter for the exercise: if the learner has no usable 9.4 or Lab 6 output, supply a small eval of about 10 tasks for a two-tool agent with one planted bad description (for example a tool whose `description` does not say which date format to use), a script that runs each task 3 times, and a grader that checks the final answer by string match.
- Plant the cause so it is findable: for example an ambiguous tool name or a missing "when not to use" line, so the transcript shows the wrong tool or an invalid parameter.

### Added 2026-11-27 (added 2026-11, deepening): team advice, not from the docs
All code below is our own illustration, not from any official page, and has not been run.
- Prompt fixes: treat a prompt edit like any other single change. Edit one instruction, keep the tool descriptions fixed, re-run the same frozen eval. Facts 41 to 50 are the menu; the order to try them (clarity and motivation, then examples, then format) is our suggestion.
- Jitter, total time budget and retry-after in a hand-written retry (the SDK already does backoff for you; use this only around non-SDK calls or to cap total time):
```python
import random, time

def call_with_budget(fn, max_attempts=4, total_budget_s=30.0, base=0.5, cap=8.0):
    start = time.monotonic()
    for attempt in range(max_attempts):
        try:
            return fn()
        except TransientError as e:  # your own class: 408, 429 with retry-after, 5xx, 529, connection errors
            delay = e.retry_after if e.retry_after else random.uniform(0, min(cap, base * 2 ** attempt))  # full jitter
            if time.monotonic() - start + delay > total_budget_s or attempt == max_attempts - 1:
                raise
            time.sleep(delay)
```
- A tiny circuit breaker (closed, open, half-open) is about 20 lines: count failures in a window, open for N seconds, then allow one trial call. Keep it per dependency (per model), and when it is open go straight to the fallback rather than waiting on timeouts. Test the open state explicitly; the AWS article warns it is hard to test.
- Fallback ladder for the exercise, in this order: retry same model (transient errors only), then another model, then a cached or default answer, then "I could not do this" plus a human handoff. Count each rung separately; never let a rung hide the primary failure rate.
- Idempotency for tools: give every write tool a caller-supplied idempotency key (a UUID made once per tool call, reused on retry) and have the tool store the first result against the key. A read-only tool needs none. Never let the loop retry a write tool after a timeout without that key, because the first attempt may have succeeded.
- Validate-then-re-ask for invalid output: parse and validate (for example with Pydantic); on failure send one more turn containing the validation error text; allow one or two re-asks, then fall back. Count re-asks as retries in the cost table, since each is a paid call. Where schema enforcement is available, prefer it and keep the re-ask for the cases in fact 75.
- Statistics for the exercise: the same tasks before and after makes the data paired, so compare per-task pass counts rather than two overall percentages. With few tasks and trials (for example 10 tasks x 3 trials) a CI from fact 83 will usually be wide enough to hide a few points of difference; say so in the report and repeat the run before claiming a win. A rough calculation: with a pass rate p over n independent trials, SEM is about sqrt(p(1-p)/n); the article gives the 1.96 multiplier but this formula for pass rates is our own application.
- Judge calibration: grade 20 to 30 outputs by hand, run the judge on the same outputs, and report the agreement rate before trusting the judge for a before/after claim. Do not use the model under test as the judge.
- Regression gate: freeze a small suite, record the baseline pass rate and cost per task, and fail the build if either moves past a tolerance you chose in advance. Mechanics belong in 13.10.
- Ramp limits (added 2026-12-02, review item 2): the page measures the ramp in tokens per minute, so a client-side limiter that counts trials in flight (such as RampedLimiter in the lesson) is only a stand-in. Read the step and current ramp limit from the `ramp_limit_exceeded` error message rather than hard-coding them. Trials with very different token sizes can break the ramp even when the in-flight count rises slowly (our reasoning, not on the page).
- Production metrics to name in the lesson: error rate by `error.type`, 529 and 429 share, fallback rate, retries per request, p95 latency, cost per request, and the `request_id` of every failed call. The thresholds are a team choice; no opened source gives numbers.

## 8. Could not verify

- Now confirmed (2026-11-26): refusal and model fallback (facts 33 to 39, from the refusals-and-fallback page, read in full for the sections cited; the later sections on client-side middleware, manual retry and naming your own fallback models were not read, so no claim is made about them). Also confirmed on re-reading the sources: the `tool_choice` model list and manual-thinking row (fact 20), the exact wording in facts 11 and 12 (writing-tools-for-agents), and the 10-minute timeout, `APITimeoutError` and retry-twice statements (fact 27). Where `timeout=` is set is also confirmed: the Python SDK page's Timeouts section shows `Anthropic(timeout=20.0)`, `Anthropic(timeout=httpx2.Timeout(...))` and `client.with_options(timeout=5.0)`. Only the value `60.0` used in the lesson is the author's own choice.
- Still not confirmed: the writing-tools-for-agents article does not name Slack in the 72 and 206 token captions (fact 16), and the page was read through a summarising fetch, not raw text, so the quotes were checked only against that fetch output.
- Superseded 2026-11-27: Non-refusal fallback (overload, wrong answers, timeouts) now draws on the Microsoft circuit-breaker and AWS pattern pages (facts 60 to 64), but no Anthropic page covers it. Team advice in section 7 still applies.
- The `develop-tests` page was read only for its first 100,000 of 151,306 characters; later sections may hold more on grading.
- Superseded 2026-11-27: the rate-limits page (https://platform.claude.com/docs/en/api/rate-limits) and the prompting best-practices page were opened (facts 41 to 58). Still not opened: the prompt-caching page.
- The author did not open the 9.4 or 11.1 lesson files (they did not exist). Names and example tasks may need aligning later.
- The `error_code` for the spend cap is stated as `enforced_spend_limit_reached` on the handle-errors page; the full list of error codes was not read.

### Added 2026-11-27 (added 2026-11, deepening): could not verify
- Full `ErrorDetails` code list (https://platform.claude.com/docs/en/api/$shared#error_details) was not opened; only `enforced_spend_limit_reached` and `ramp_limit_exceeded` are confirmed.
- Whether Anthropic's Messages API supports an idempotency key: not found on any opened page. RFC 9110 section 9.2.2 (idempotent methods) was requested but the fetch cut off before it, so no claim about HTTP method semantics is made.
- Which failures trigger the Agent SDK `fallback_model` option: the page says only "if the primary model fails". Only the first 100,000 of 165,705 characters of that page were read.
- Server-side fallback for overload (529) or timeouts: the refusals page documents fallback for refusals only; no official page opened describes automatic model fallback on 529. Human-handoff fallback: no official source.
- Review item 1 (lesson.md section 6 and interview.md Q6 stacking two retry layers) is a lesson wording issue, not a sourced fact; not edited here because this file is the only one the researcher writes. Facts 21 to 23 and 63 support one retry layer (nested retries multiply load).
- A jitter formula: the AWS article refers to a separate blog post that was not opened.
- Streaming: the "Error events" section of the streaming page and fine-grained tool streaming were not read; only the Error recovery section and the error-handling pages were.
- Prompting page: read only to about line 490 of the saved text (about the first third); the sections on thinking, agentic systems and hallucination reduction were not read. Per-model prompting pages (for example Sonnet 5.5) were not opened.
- The develop-tests page: the claim that its samples use the same model ID for grader and generator comes from the fetch tool's summary, not a raw read. Only the first 100,000 characters were read.
- Anthropic statistics article: the fetch gave summarised sentences, no formulas; the paper itself was not opened.
- CI regression gating mechanics (GitHub required checks, paths filters) and alerting configuration: no page opened (13.10 and 13.8).
- Retry behaviour of 402, 404, 413: the statements in fact 51 rely on the SDK's listed retry rule; the page gives no explicit "do not retry" for them.
