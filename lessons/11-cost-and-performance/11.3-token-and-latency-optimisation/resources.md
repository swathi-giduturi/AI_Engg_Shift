# Resources: 11.3 Cutting tokens and latency: caching, context trimming, parallel work, batch work

Researched 2026-11-25. Prerequisites: 11.1 (measuring cost and latency per task), 8.1 (context engineering). Names matched against the 11.1 and 8.1 lessons on 2026-12-01 (review round 2); 11.1 `step_row` has no `tool_calls` argument, which Part 3 adds. Topic 2.6 (prompt caching and token counting) is a prerequisite of 11.1 and 8.1, so the learner has seen caching once; this topic must apply it with a measured before/after.

Outcome: apply two optimisations to an agent and report the measured effect of each.

Doc base: all "platform.claude.com" pages below were opened this run. (docs.claude.com redirects to platform.claude.com.)

## 1. Key facts

Prompt caching
1. Two ways to enable caching: automatic (one top-level `cache_control` field; the breakpoint moves forward as the conversation grows) or explicit (`cache_control` on individual content blocks, up to 4 breakpoints). https://platform.claude.com/docs/en/build-with-claude/prompt-caching
2. Syntax is `"cache_control": {"type": "ephemeral"}`. `ephemeral` is the only supported cache type. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
3. TTL: 5 minutes by default; refreshed at no cost each time the cache is used. 1 hour with `"cache_control": {"type": "ephemeral", "ttl": "1h"}`. When mixing TTLs in one request, 1-hour entries must come before 5-minute entries. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
4. Minimum cacheable prompt: 512 tokens for Opus 5.5, Sonnet 5.5, Haiku 5.5 (and Opus 5, Fable/Mythos 5 to 5.2); 1,024 for Sonnet 5, Sonnet 4.6/4.5, Opus 4.8; 2,048 for Opus 4.7; 4,096 for Opus 4.6, Opus 4.5, Haiku 4.5. Shorter prompts are processed without caching and no error is returned. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
5. Pricing multipliers on base input price: 5-minute write 1.25x; 1-hour write 2x; cache read 0.1x, except 0.05x on Opus 5.5 and Sonnet 5.5 (0.025x on Fable/Mythos 5.1 and 5.2). Example, Sonnet 5.5 per MTok: base $2, 5m write $2.50, 1h write $4, read $0.10, output $10. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
6. Usage fields in the response: `cache_creation_input_tokens` (written this request), `cache_read_input_tokens` (read from cache), `input_tokens` (uncached tokens after the last breakpoint), plus `cache_creation` with `ephemeral_5m_input_tokens` and `ephemeral_1h_input_tokens`. Total input = `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. If both cache fields are 0 the prompt was not cached, usually because it was below the minimum. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
7. Cache hierarchy is `tools` then `system` then `messages`. A change at one level invalidates that level and all later ones. Cache hits require 100% identical prefixes up to the breakpoint. The invalidation table on the same page (re-checked 2026-12-01): changing tool definitions invalidates the entire cache (tools, system, messages); toggling web search or citations invalidates system and messages but not tools; changing `tool_choice` ("only affect message blocks") or adding/removing images ("affects message blocks") invalidates the messages cache only, not tools or system. (`disable_parallel_tool_use` is in the same messages-only class per the tool-use-with-prompt-caching page, fact 51.) https://platform.claude.com/docs/en/build-with-claude/prompt-caching
8. Cache writes happen only at breakpoints. Put `cache_control` on the last block that stays identical across requests, not on a block with timestamps or per-request content. Lookback is at most 20 block positions per breakpoint. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
9. Automatic caching returns a 400 on Amazon Bedrock (`bedrock-runtime`); it uses one of the 4 breakpoint slots; a different TTL on the last block, or 4 existing explicit breakpoints, gives a 400. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
10. Pre-warming: send `max_tokens: 0` with the breakpoint on the shared prefix; response has empty `content`, `stop_reason: "max_tokens"`, zero output tokens billed. Rejected with `invalid_request_error` with streaming, extended thinking, structured outputs, forced `tool_choice`, or inside batches. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
11. Cache multipliers stack with the Batch API discount. https://platform.claude.com/docs/en/build-with-claude/prompt-caching

Batch work
12. Message Batches API: asynchronous processing of many Messages requests; "most batches finishing in less than 1 hour" and a 50 percent cost reduction (all usage at 50% of standard prices). https://platform.claude.com/docs/en/build-with-claude/batch-processing
13. Limits: 100,000 requests or 256 MB per batch, whichever is reached first. Batches expire if not complete within 24 hours. Results are available for 29 days after creation. Batches can go slightly over the workspace spend limit. https://platform.claude.com/docs/en/build-with-claude/batch-processing
14. Each batch request has a unique `custom_id` (matches `^[a-zA-Z0-9_-]{1,64}$`) and a `params` object holding normal Messages parameters. Created with `client.messages.batches.create(requests=[...])`. https://platform.claude.com/docs/en/build-with-claude/batch-processing
15. `processing_status` starts as `in_progress` and becomes `ended` when all requests finish. Poll with `client.messages.batches.retrieve(id)`. `request_counts` has `processing`, `succeeded`, `errored`, `canceled`, `expired`. https://platform.claude.com/docs/en/build-with-claude/batch-processing
16. Four result types: `succeeded` (message included); `errored` (invalid request or server error; not billed); `canceled` (batch canceled before sending; not billed); `expired` (24h reached before sending; not billed). Stream results with `client.messages.batches.results(id)` (JSONL). https://platform.claude.com/docs/en/build-with-claude/batch-processing
17. Not allowed in batch requests (validation error): `stream: true`, `speed` (fast mode), `fallbacks`, `max_tokens: 0`. Each request needs `max_tokens` of at least 1. Params are validated asynchronously, so errors appear only when the batch ends; the docs advise testing the request shape with the Messages API first. https://platform.claude.com/docs/en/build-with-claude/batch-processing
18. Tip from the docs: batches can take longer than 5 minutes, so use the 1-hour cache duration with shared context in batches. https://platform.claude.com/docs/en/build-with-claude/batch-processing

Parallel work
19. The API may return several `tool_use` blocks in one assistant turn (`stop_reason` `tool_use`). Running them is your choice: concurrently (`asyncio.gather`, `Promise.all`), sequentially, or mixed. Independent read-only operations are usually safe to run in parallel for lower latency; tools with side effects, shared state or ordering needs may be better sequential. https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
20. Return one `tool_result` per `tool_use`, all in one user message, matched by `tool_use_id`, every `tool_result` before any text. Wrong: a separate user message per result (reduces future parallel calls). If you skip a call, still return a `tool_result` with `is_error: true`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
21. Parallel tool use is on by default. Disable with `disable_parallel_tool_use: true` inside the `tool_choice` object (not a top-level parameter): with type `auto`, at most one call per response. To check it works, average tool calls per tool-using message should be > 1.0. Stronger prompting for parallel calls is given on the same page. https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use

Context trimming
22. Context editing (beta, header `anthropic-beta: context-management-2025-06-27`, or `betas=[...]` in the SDK) removes content from history server-side before the prompt reaches the model; the client keeps the full history. Config: `context_management={"edits": [{"type": "clear_tool_uses_20250919"}]}`. Response reports `context_management.applied_edits`. https://platform.claude.com/docs/en/build-with-claude/context-editing
23. `clear_tool_uses_20250919` parameters: `trigger` (default 100,000 input tokens; `input_tokens` or `tool_uses`), `keep` (default 3 tool uses), `clear_at_least`, `exclude_tools`, `clear_tool_inputs` (default false). Clearing tool results invalidates cached prefixes; use `clear_at_least` to justify it. Page's example values: `"trigger": {"type": "input_tokens", "value": 30000}`, `"keep": {"type": "tool_uses", "value": 3}`, `"clear_at_least": {"type": "input_tokens", "value": 5000}`, `"exclude_tools": ["web_search"]`. `clear_at_least` "ensures a minimum number of tokens is cleared each time the strategy activates. If the API can't clear at least the specified amount, the strategy isn't applied." Response `context_management.applied_edits` entry for this strategy has `type`, `cleared_tool_uses`, `cleared_input_tokens` (example: 8 and 50000). https://platform.claude.com/docs/en/build-with-claude/context-editing
24. The same page recommends server-side compaction as the primary strategy for most long conversations; context editing is for finer control. (Compaction details were read in the 2026-11-27 deepening pass; see facts 40 to 47 below.) https://platform.claude.com/docs/en/build-with-claude/context-editing

Latency
25. Latency terms: baseline latency, and time to first token (TTFT), the time from sending the prompt to the first generated token, relevant with streaming. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
26. Latency levers on that page: choose a faster model (Haiku 5.5, with `output_config={"effort": "low"}`), shorten prompt and output (ask for sentence or paragraph limits rather than word counts; `max_tokens` is a blunt hard limit that cuts off mid-sentence), and stream. The page also says to first get a prompt working well, then reduce latency. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency

### 1b. Rate limits and client throttling (added 2026-11, deepening)
Researched 2026-11-27.

27. Messages API limits are measured per model class in requests per minute (RPM), input tokens per minute (ITPM) and output tokens per minute (OTPM). Exceeding any gives a 429 describing which limit; when the response has a `retry-after` header, wait that many seconds. https://platform.claude.com/docs/en/api/rate-limits
28. The API uses the token bucket algorithm: capacity is continuously replenished up to the maximum, not reset at fixed intervals. A limit of 60 RPM might be enforced as 1 request per second, so short bursts can trigger 429s. https://platform.claude.com/docs/en/api/rate-limits
29. Cache-aware ITPM: default ITPM limits count only uncached input. `input_tokens` and `cache_creation_input_tokens` count toward ITPM; `cache_read_input_tokens` does NOT. The page's example: 2,000,000 ITPM with an 80 percent cache hit rate processes about 10,000,000 total input tokens per minute. OTPM counts only tokens actually generated; `max_tokens` does not factor into OTPM. https://platform.claude.com/docs/en/api/rate-limits
30. Example standard limits (Start tier, per model): Sonnet 5.5, Opus 5.5, Haiku 5.5 are 4,000 RPM / 2,000,000 ITPM / 400,000 OTPM. Build tier: 10,000 RPM / 5,000,000 ITPM / 1,000,000 OTPM. Scale tier: 13,000 RPM / 10,000,000 ITPM / 2,000,000 OTPM. Tiers are set automatically by usage history; Start, Build and Scale have monthly spend caps of $500, $1,000 and $200,000. https://platform.claude.com/docs/en/api/rate-limits
31. Ramp limits: after a sharp rise in usage, a 429 can occur even under ITPM and OTPM. `error.details.error_code` is `ramp_limit_exceeded`. Advice on the page: wait at least `retry-after`, hold traffic where it succeeds, raise by at most one step per minute, start bulk jobs at a low rate and spread requests evenly. Cache reads do not count toward ramp limits. Message Batches is not subject to ramp limits. https://platform.claude.com/docs/en/api/rate-limits
32. Spend-cap 429: `rate_limit_error` with `error.details.error_code` `enforced_spend_limit_reached` and NO `retry-after` header; SDK automatic retries fail until access resumes (00:00 UTC on the first of next month). A spend limit you set yourself returns HTTP 400 `invalid_request_error` instead. https://platform.claude.com/docs/en/api/rate-limits
33. Response headers: `retry-after`, `anthropic-ratelimit-requests-limit|remaining|reset`, `anthropic-ratelimit-tokens-limit|remaining|reset`, `anthropic-ratelimit-input-tokens-limit|remaining|reset`, `anthropic-ratelimit-output-tokens-limit|remaining|reset` (reset times in RFC 3339; token remaining is rounded to the nearest thousand). Priority Tier adds `anthropic-priority-input-tokens-*` and `anthropic-priority-output-tokens-*`. https://platform.claude.com/docs/en/api/rate-limits
34. Batch API has its own limits "shared across all models". Page wording: "These include a requests per minute (RPM) limit to all API endpoints and a limit on the number of batch requests that can be in the processing queue at the same time." Values per tier (RPM / max batch requests in processing queue / max per batch): Start 1,000 / 200,000 / 100,000; Build 2,000 / 300,000 / 100,000; Scale 4,000 / 500,000 / 100,000. (Re-opened 2026-12-01.) https://platform.claude.com/docs/en/api/rate-limits
35. Python SDK retries by default up to two times (three attempts in all) on connection errors, timeouts, 408, 409, 429 and 5xx; follows an `x-should-retry` header if present; waits per `retry-after` or a short exponential backoff. Configure with `Anthropic(max_retries=0)` (default 2) or `client.with_options(max_retries=5)`. Default request timeout is 10 minutes; on timeout it raises `APITimeoutError`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
36. Read headers from the SDK with `client.messages.with_raw_response.create(...)` then `response.headers.get(...)` and `response.parse()`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### 1c. Parallel model calls with asyncio (added 2026-11, deepening)

37. Async client: `from anthropic import AsyncAnthropic`, then `await client.messages.create(...)` inside `async def`, started with `asyncio.run(main())`. For better concurrency install `pip install "anthropic[aiohttp]"` and pass `http_client=DefaultAioHttpClient()` (used as `async with AsyncAnthropic(...) as client`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
38. `asyncio.run(coro, *, debug=None, loop_factory=None)`: "This function cannot be called when another asyncio event loop is running in the same thread." and "should ideally only be called once" as the main entry point. So never call `asyncio.run` inside an `async def`; use `await`. (The exact exception text is not on this page; see Could not verify.) https://docs.python.org/3/library/asyncio-runner.html
39. `asyncio.Semaphore(value=1)` limits concurrency; use `async with sem:`. Counter never goes below zero; `acquire()` blocks at zero. `BoundedSemaphore` raises `ValueError` if `release()` pushes the counter above the initial value. Not thread-safe. https://docs.python.org/3/library/asyncio-sync.html
39b. `asyncio.gather(*aws, return_exceptions=False)`: by default the first exception propagates to the awaiter and the other awaitables are NOT cancelled and keep running; with `return_exceptions=True` exceptions come back in the result list. `asyncio.TaskGroup` (3.11+): when one task fails the remaining tasks are cancelled and the exceptions are raised together as an `ExceptionGroup`. https://docs.python.org/3/library/asyncio-task.html

### 1d. Compaction (added 2026-11, deepening)

40. Compaction replaces older turns with a summary Claude writes on the server. Three ways: on-demand (you send a request), at a token threshold (API triggers it), or your own summarizer. The overview says "Use on-demand compaction wherever it is available." Both server-side kinds are beta. https://platform.claude.com/docs/en/build-with-claude/compaction
41. On-demand: beta header `compact-2026-09-04`; request carries top-level `compaction={"type": "summarize"}` (SDK: `client.beta.messages.create(..., betas=["compact-2026-09-04"], compaction=...)`). The response has a single `compaction` block with fields `type`, `content` (the summary; the page's real response sample uses `content`, not `text`) and `signature`, empty of any reply, and `stop_reason` `"compaction"`. You can't combine `compaction` with `context_management` on one request. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
42. On-demand swap rules: put the returned block first in `messages`, exactly as returned (keep `signature`), remove exactly the summarized messages, send exactly one `compaction` block on every later request, with the beta header. Errors: 400 `compaction_block_misplaced`, `compaction_signature_invalid`, `compaction_content_mismatch`, `compaction_nothing_to_summarize`; 529 `overloaded_error` with `compaction_unavailable` (retry). `compaction_signature_invalid` and `compaction_content_mismatch` mean the block's own signature or content was changed after it was returned; `compaction_block_misplaced` means it is not first. Silent mistakes (no error): leaving the block out (Claude gets no summary) or leaving summarized messages after it (sent again); the API also cannot tell if the wrong messages were removed. Placement: the block may be an assistant message of its own or the first content block of the first message. Compacting again: send the old block with `compaction` and the new summary covers the old one; the new block replaces the old, send only the newest. Further 400 cases (page opened 2026-12-01): more than one `compaction` block; a last assistant turn that ends in a tool call with no result yet (rule: send the pending tool results, then compact); the beta header left off the compaction request; and, as a different validation 400, the beta header left off a later request that carries the block. Exact error codes for these four were not recorded. (Fields, placements, compact-again and these errors verified against the on-demand page 2026-12-01.) https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
43. On-demand: a missing summary still returns 200 with empty `content`; check `stop_reason` first. `max_tokens` means the summary was cut off (resend larger); `model_context_window_exceeded` (shorten instructions or messages); `tool_use` (tell the model not to call tools); `refusal` and `end_turn` (continue without a summary). Optional `instructions` (non-blank, up to 16,384 characters) replaces the default summarization prompt entirely. Leave out `stop_sequences`, `output_config.format` and `tool_choice` of type `any` or `tool`: the API rejects them. Images, documents and fetched URLs in summarized messages are lost. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
44. On-demand usage: the summarization call is billed and rate-limited like any request and appears in `usage.iterations` as a `compaction` entry; top-level `input_tokens`/`output_tokens` are zero for that response. "To count what a conversation consumed, sum across `usage.iterations`, not the top-level fields." Sending the block back later adds no compaction cost. To estimate when to compact, add `input_tokens`, `output_tokens`, and with caching also `cache_read_input_tokens` and `cache_creation_input_tokens`. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
45. Threshold compaction: add `{"type": "compact_20260112"}` to `context_management.edits` with beta header `compact-2026-01-12` (`betas=["compact-2026-01-12"]`). Parameters: `trigger` (default `{"type": "input_tokens", "value": 150000}`, `input_tokens` is the only type, value at least 50,000), `pause_after_compaction` (default false; if true the response has `stop_reason: "compaction"` and only the compaction block), `instructions` (replaces the default prompt). On later requests append the full `response.content`; the API drops all blocks before the last `compaction` block. https://platform.claude.com/docs/en/build-with-claude/compaction-threshold
46. Threshold compaction and cost: it "runs an extra sampling step, which counts toward rate limits and billing". With the beta on, every response has `usage.iterations`; sum its entries for total billed usage. Re-applying an earlier block costs nothing extra. `count_tokens` applies existing compaction blocks but never triggers new ones. Example page pattern: count compactions times the trigger as a rough cumulative-usage estimate to enforce a total token budget. https://platform.claude.com/docs/en/build-with-claude/compaction-threshold
47. Compaction and caching: add `cache_control: {"type": "ephemeral"}` to the compaction block to cache the summary; keep a breakpoint at the end of the system prompt so only the new summary is written to cache. Python gotcha: with `client.messages` and hand-serialized blocks, `model_dump()` adds `text: null` and `citations: null` and the API returns a 400 `Extra inputs are not permitted`; use `to_dict()` or `model_dump(exclude_none=True)`. https://platform.claude.com/docs/en/build-with-claude/compaction-threshold
47b. Variants named on the overview: keep recent turns word for word, compaction in the background, and compaction with preserved thinking; each has its own page (not read). The SDK tool runner can request on-demand compaction via `compact_before_next_turn()` (Python SDK 1.8.0 or later needed so that unsupported params are not sent on the compaction request; the runner does not add the beta header itself). https://platform.claude.com/docs/en/build-with-claude/compaction and https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand

### 1e. Other context-editing strategy: clearing thinking (added 2026-11, deepening)

48. `clear_thinking_20251015` manages old `thinking` blocks. Parameter `keep`: `{"type": "thinking_turns", "value": N}` (N > 0) or `"all"`. If the strategy is included without `keep`, the default is `{"type": "thinking_turns", "value": 1}` on every model. If the strategy is not included, per-model default applies: Opus 4.5+, Sonnet 4.6+, Haiku 5.5+ and Fable/Mythos keep all prior thinking; earlier models keep only the turn in progress. https://platform.claude.com/docs/en/build-with-claude/context-editing
49. Thinking-clear caching rule: keeping thinking blocks preserves the cache; clearing them invalidates the cache where the clearing occurs. When combined with `clear_tool_uses_20250919`, list `clear_thinking_20251015` FIRST in `edits`. `count_tokens` supports `context_management` and returns `input_tokens` (after edits) and `context_management.original_input_tokens` (before) so the effect can be previewed without a billed call. https://platform.claude.com/docs/en/build-with-claude/context-editing

### 1f. Caching in depth: automatic, multi-turn, tools, thinking, diagnostics (added 2026-11, deepening)

50. Automatic caching: a top-level `cache_control={"type": "ephemeral"}` argument on `client.messages.create(...)`; "the system automatically applies the cache breakpoint to the last cacheable block". In multi-turn use the breakpoint moves forward each request: request 2 reads everything through the prior user turn from cache and writes only the new assistant and user turns. Start with automatic caching for multi-turn conversations. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
51. Tools: put `cache_control` on the LAST tool in `tools`; all tools up to and including it form one cached prefix. First request shows the tool tokens in `cache_creation_input_tokens`, later ones in `cache_read_input_tokens`. Modifying tool definitions invalidates the entire cache; changing `tool_choice` or `disable_parallel_tool_use` invalidates the messages cache; toggling web search, web fetch or citations invalidates system and messages. Server-tool results get an automatic 5-minute-TTL breakpoint when the request already has a `cache_control` marker. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching
52. Thinking: thinking blocks cannot carry `cache_control` directly but are cached with earlier assistant turns and count as input tokens when read. Changing the thinking configuration (mode, or `budget_tokens`) always invalidates message blocks. Changing `output_config.effort` can invalidate message blocks (sending the model default explicitly equals omitting it). On Opus 4.5+ and later Opus, Sonnet 4.6+ and later Sonnet, Haiku 5.5 and all Fable and Mythos models, thinking blocks are preserved by default when non-tool-result user content is added, so the cache stays valid; on other models such content invalidates the cache and strips earlier thinking. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
53. Concurrency trap: "a cache entry only becomes available after the first response starts. If you need cache hits for parallel requests, wait for the first response before sending subsequent requests." https://platform.claude.com/docs/en/build-with-claude/prompt-caching
54. Cache hit rate as a metric: compute it from `usage` fields (total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`; with streaming the usage is on `message_start`). The Console Usage page charts "the cache rate for your input tokens (that is, the percentage of input tokens read from the cache)". The page recommends regularly analysing cache hit rates. The formula "hit rate = reads / total input" is the usual definition, applied by us; see section 7. https://platform.claude.com/docs/en/build-with-claude/prompt-caching and https://platform.claude.com/docs/en/api/rate-limits
55. Cache diagnostics (stable): pass `diagnostics={"previous_message_id": <id of previous response>}` (use `None` on the first turn to opt in); SDK call is `client.beta.messages.create`. Response `diagnostics` is `null` (no divergence, or nothing to compare), `{"cache_miss_reason": null}` (comparison still pending) or `{"cache_miss_reason": {"type": ..., "cache_missed_input_tokens": N}}`. Types: `model_changed` (cache is per-model), `system_changed`, `tools_changed`, `messages_changed` (history edited or re-serialised rather than appended), `previous_message_not_found`, `unavailable`. `tools_changed` means tools added, removed or reordered, or schemas serialized differently. `unavailable` ("Diagnostic information was not available for this request"; request processed normally) covers: model, system and tools match but another prompt-affecting parameter (`tool_choice`, `thinking`, `context_management`, `output_config`, `output_format`, or the set of active `anthropic-beta` headers) differs; and "very long conversations where the divergence is beyond the comparison horizon". Only the earliest divergence is reported. Fingerprints (hashes and token-count estimates only) expire after a short period and are scoped to the organization and workspace; a different workspace gives `previous_message_not_found`. The four `*_changed` types also carry `cache_missed_input_tokens`, "an estimate" derived from byte lengths before tokenization: "treat it as a magnitude indicator rather than a billing number"; it can differ from, and occasionally exceed, `usage.input_tokens`. (Page re-opened and verified 2026-12-01.) https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics
56. Cache-aware routing, from the docs' own facts: the cache is per model (`model_changed`), and falling back from fast mode to standard speed is a cache miss because "requests at different speeds do not share cached prefixes". So a router or fallback that switches model or speed mid-conversation forfeits the cached prefix. https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics and https://platform.claude.com/docs/en/build-with-claude/fast-mode

### 1g. Output-side token cuts (added 2026-11, deepening)

57. `output_config={"effort": "medium"}` sets how many tokens Claude spends on all output tokens: text, tool calls and thinking. Levels: `max` (no constraint), `xhigh` (long-horizon agentic work), `high` (default on most models), `medium` (default on Opus 5.5 and Haiku 5.5), `low` (most efficient; "such as subagents"). Lower effort also means fewer and terser tool calls. Effort is "a behavioral signal, not a strict token budget". On Opus 5, changing effort "does not reliably shorten responses", so prompt for length instead. Run an effort sweep on your own evals. https://platform.claude.com/docs/en/build-with-claude/effort
58. Changing top-level `output_config.effort` between requests can invalidate the prompt cache; the docs say to hold it constant within a cached conversation, or use per-message effort (a `system` message in `messages`) on models that support it, which preserves the cache. https://platform.claude.com/docs/en/build-with-claude/effort
59. `stop_sequences=["END", "STOP"]` makes the model stop when it emits one; then `stop_reason == "stop_sequence"` and `response.stop_sequence` says which fired. `stop_reason == "max_tokens"` means output was truncated by your limit. (`max_tokens` is a hard limit that can cut mid-sentence; see fact 26.) https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
60. Structured outputs (page opened 2026-12-01; read to character 100,000 plus the tail from 100,000 on, the middle part of the first fetch was summarised by the fetch tool). Request shape: top-level `output_config` with `"format": {"type": "json_schema", "schema": {...}}`; "Claude returns valid JSON that matches your schema in the response's text content block." Schema objects need `"additionalProperties": false`. Available on every model. The page does NOT present structured outputs as a way to cut output tokens and gives no guidance on output length. What it does say about tokens and latency: Claude "automatically receives an additional system prompt explaining the expected output format", "Your input token count is slightly higher", and "The injected prompt costs you tokens like any other system prompt". "Changing the `output_config.format` parameter invalidates any prompt cache for that conversation thread." First use of a schema has extra latency while the grammar compiles; compiled grammars are cached 24 hours from last use; the cache is invalidated if the schema structure changes (changing only `name` or `description` does not). `stop_reason: "max_tokens"` means the output "might be incomplete and not match your schema" (retry with higher `max_tokens`); `stop_reason: "refusal"` returns 200, billed, may not match schema. Required properties are output first, then optional ones. Works with Batch and streaming; incompatible with citations (400) and message prefilling. Limits: 20 strict tools per request, 24 optional parameters, 16 union-type parameters; "Schema is too complex for compilation" 400. Net: it adds input tokens and a first-request latency cost; any output saving comes only from the schema removing prose, which is our inference (section 7). https://platform.claude.com/docs/en/build-with-claude/structured-outputs

### 1g-2. Subagent fan-out in the Agent SDK (added 2026-12-01, fix pass)

70. Subagents are "separate agent instances that your main agent can spawn"; benefits listed: context isolation, parallelization ("multiple subagents can run concurrently, so independent subtasks finish in the time of the slowest one rather than the sum of all of them"), specialised instructions, tool restrictions. Context isolation: "intermediate tool calls and results stay inside the subagent; only its final message returns to the parent". Unless it is a fork, a subagent's context starts fresh: only the Agent tool's prompt string passes from parent to subagent (it does not get the parent's conversation history or system prompt). https://code.claude.com/docs/en/agent-sdk/subagents (platform.claude.com/docs/en/agent-sdk/subagents redirects here)
71. Define with `agents={"name": AgentDefinition(description=..., prompt=..., tools=[...], model="sonnet", ...)}` in `ClaudeAgentOptions`; include `"Agent"` in `allowed_tools`. `AgentDefinition` fields include `description` and `prompt` (required), `tools`, `disallowedTools`, `model` (alias `'sonnet'`, `'haiku'`, `'inherit'` or full ID), `maxTurns`, `background`, `effort`. By default a spawned subagent "runs in the background" and the Agent tool result has `status: "async_launched"`; Claude waits (`status: "completed"`) when its next action needs the report. https://code.claude.com/docs/en/agent-sdk/subagents
72. Documented limits (section "Cap subagent depth, concurrency, and spend"; applies to TypeScript SDK v0.3.219 and Python SDK v0.2.127 and later): depth `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` default `3`; concurrency `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` default `20`, at the limit the spawn is refused with `Concurrent subagent limit reached`; spend `max_budget_usd` (Python) / `maxBudgetUsd` (TS), default no limit, at the cap spawn is refused with `Budget limit reached` and the query ends with result subtype `error_max_budget_usd`. Set the two env limits through the `env` option. https://code.claude.com/docs/en/agent-sdk/subagents
73. Cost: "Each subagent makes its own API requests, which count toward the query's `total_cost_usd`, and a subagent can spawn subagents of its own, so one prompt can grow into a tree of agents." The page gives no token multiplier figure for subagents (not stated; no number is claimed). It also says Opus 5 "delegates to subagents more readily than earlier models". https://code.claude.com/docs/en/agent-sdk/subagents
74. Other facts: a subagent inherits the main session's extended thinking configuration; for runs that coordinate dozens to hundreds of agents the page points to the `Workflow` tool (TypeScript Agent SDK v0.3.149+). https://code.claude.com/docs/en/agent-sdk/subagents

### 1h. Batch: cancel, results, partial retry (added 2026-11, deepening)

61. Cancel: `client.messages.batches.cancel(MESSAGE_BATCH_ID)` (cURL: `POST /v1/messages/batches/$MESSAGE_BATCH_ID/cancel`). Right after, `processing_status` is `canceling`; poll until `ended`. A canceled batch "might contain partial results for requests that were processed before cancellation"; unsent requests get result type `canceled` and are not billed. https://platform.claude.com/docs/en/build-with-claude/batch-processing
62. Results come from `results_url` as `.jsonl`, one JSON object per line: `{"custom_id": ..., "result": {"type": "succeeded", "message": {...}}}`. Stream with `client.messages.batches.results(id)` rather than downloading at once. Results "can be returned in any order"; always match by `custom_id`. Batch results use the API version of the request that created the batch. https://platform.claude.com/docs/en/build-with-claude/batch-processing
63. Partial retry, per the page's result handling: `errored` with error type `invalid_request_error` means "Request body must be fixed before re-sending"; any other errored type "can be retried directly". `errored`, `canceled` and `expired` requests are not billed. The docs do not give a ready recipe; resubmitting only those `custom_id`s in a new batch is our design (section 7). https://platform.claude.com/docs/en/build-with-claude/batch-processing
64. Caching inside batches: discounts stack, but cache hits are best effort because requests are processed asynchronously and concurrently; "Users typically experience cache hit rates ranging from 30 percent to 98 percent". To raise hits: identical `cache_control` blocks in every request, a steady stream of requests, and shared content; use the 1-hour TTL (fact 18). Batch page lists batch as available for tool search and all server tools, vision, multi-turn and extended thinking. https://platform.claude.com/docs/en/build-with-claude/batch-processing
65. Batch per-token prices (50 percent of standard): Sonnet 5.5 $1 in / $5 out per MTok; Opus 5.5 $2 / $10; Haiku 5.5 $0.05 / $0.25 for prompts up to 100,000 tokens and $0.25 / $1.25 above that. https://platform.claude.com/docs/en/build-with-claude/batch-processing

### 1i. Tool search, fast mode, Priority Tier (added 2026-11, deepening)

66. Tool search cuts tool-definition tokens: put a tool search tool (`{"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"}` or `tool_search_tool_bm25_20251119` / `tool_search_tool_bm25`) in `tools` and set `"defer_loading": true` on tools that should not load up front. Docs: a typical five-server setup "can consume ~55k tokens in definitions" and tool search "typically reduces this by over 85 percent, loading only the 3 to 5 tools". At least one tool must be non-deferred (400 "At least one tool must have defer_loading=false"); never defer the search tool; keep the 3 to 5 most-used tools non-deferred. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
67. Tool search details: you still send every full definition on every request; search returns up to 5 tools by default (`limit` 1 to 10,000); up to 10,000 deferred tools; regex pattern max 200 chars, BM25 query max 500 chars; never return a `tool_result` for the `srvtoolu_...` id; use when you have 10 or more tools or definitions over 10k tokens, and skip it with fewer than 10 tools or under 100 tokens of definitions. Not metered separately; loaded definitions count as normal input tokens. A tool with `defer_loading: true` cannot also carry `cache_control` (400). Deferred tools stay out of the system-prompt prefix, so the prompt cache is preserved. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool and https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching
68. Fast mode: `speed="fast"` on `client.messages.create(...)`; "up to 2.5x higher output tokens per second at premium pricing"; benefits are OTPS, "not time to first token (TTFT)". Available on Fable 5.2, Mythos 5.2, Opus 5.5; research preview on Opus 5 (access via account manager or waitlist). The page re-opened 2026-12-01 no longer mentions Opus 4.8 at all; an earlier pass (2026-11-25/27) recorded fast mode on Opus 4.8 as deprecated with removal date November 30, 2026, which has now passed. Check the fast-mode page before using it on Opus 4.8. Opus 5.5 fast price $8 / $40 per MTok (standard $4 / $20). Not available with the Batch API or a Priority Tier commitment. Dedicated rate limits with `anthropic-fast-*` headers; `usage.speed` shows `"fast"` or `"standard"`; a failed fast request (429 or 529) is an error, and the fallback to standard speed is a cache miss. https://platform.claude.com/docs/en/build-with-claude/fast-mode
69. Priority Tier is legacy: "Priority Tier capacity commitments are no longer available for purchase." Existing commitments work until contract end. `service_tier` accepts `"auto"` (default) or `"standard_only"`; `usage.service_tier` reports what was used. It is not supported on Opus 5.5, Opus 5, Sonnet 5.5, Sonnet 5, Haiku 5.5, Fable 5.2 or 5.1. Priority Tier targets 99.5 percent uptime. So it is not a lever to teach for current models. https://platform.claude.com/docs/en/api/service-tiers

## 2. Setup facts

- Install: `pip install anthropic` (Python 3.10 or later). https://pypi.org/project/anthropic/
- Env var: `ANTHROPIC_API_KEY` (used by the docs' scripts and `anthropic.Anthropic()`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
- Current model IDs (Claude API): `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-fable-5-2`. Sonnet 5.5 is $2 / $10 per MTok; Haiku 5.5 from $0.10 / $0.50; Opus 5.5 $4 / $20. https://platform.claude.com/docs/en/models/overview
- Cost: needs a Claude Console account with API credit; every call costs money. Batch runs are 50% cheaper but not available for ZDR (page lists zdr eligibility "not-eligible"). https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Docs examples use header `anthropic-version: 2026-10-21` in cURL; the SDK sets this for you. https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Context editing needs the beta flag `context-management-2025-06-27` and `client.beta.messages.create`. https://platform.claude.com/docs/en/build-with-claude/context-editing

### Setup facts (added 2026-11, deepening)

- Async speed-up: `pip install "anthropic[aiohttp]"` for the aiohttp backend. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- The Python SDK page states the SDK sends requests with `httpx2` (an `httpx` fork); pass an `httpx2` client (`DefaultHttpxClient`, `DefaultAsyncHttpxClient`) as `http_client`; a plain `httpx` client raises `TypeError`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Beta flags used in this topic: `compact-2026-09-04` (on-demand compaction), `compact-2026-01-12` (threshold compaction), `context-management-2025-06-27` (context editing, including `clear_thinking_20251015`). Call through `client.beta.messages.create(..., betas=[...])`. Cache diagnostics uses `client.beta.messages.create` with `diagnostics=` (listed stable). https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand , https://platform.claude.com/docs/en/build-with-claude/compaction-threshold , https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics
- Fast mode on Opus 5 needs beta header `fast-mode-2026-02-01` (the "Required beta headers" table on the page, re-opened 2026-12-01, lists only Opus 5); not needed on Opus 5.5, Fable 5.2, Mythos 5.2. (Earlier passes also listed Opus 4.8; historical, the page no longer mentions it.) Fast mode is not offered on Claude Platform on AWS (from the rate-limits page, earlier pass). https://platform.claude.com/docs/en/build-with-claude/fast-mode and https://platform.claude.com/docs/en/api/rate-limits
- Rate-limit tier of the learner's account decides RPM/ITPM/OTPM; see it at `platform.claude.com/usage/limits` in the Console. New organisations may start in an Evaluation tier with lower limits. https://platform.claude.com/docs/en/api/rate-limits
- Cost warning for the labs: a compaction call and a cache write each cost tokens; a fan-out of N parallel calls costs N times one call. No extra account needed beyond the API key. (Our note; prices are in fact 5 and 65.)

## 3. Reference code

### A. Explicit cache breakpoint on a large system block
Source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
```python
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    system=[
        {
            "type": "text",
            "text": "You are an AI assistant tasked with analyzing legal documents.",
        },
        {
            "type": "text",
            "text": "Here is the full text of a complex legal agreement: [Insert full text of a 50-page legal agreement here]",
            "cache_control": {"type": "ephemeral"},
        },
    ],
    messages=[
        {
            "role": "user",
            "content": "What are the key terms and conditions in this agreement?",
        }
    ],
)
print(response.usage.model_dump_json())
```
Changes: Unchanged. (Lesson should swap in a cheaper model such as `claude-sonnet-5-5` and a real long prompt; that is a lesson-writer change, not made here.)

### B. Create a batch
Source: https://platform.claude.com/docs/en/build-with-claude/batch-processing
```python
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request

client = anthropic.Anthropic()

message_batch = client.messages.batches.create(
    requests=[
        Request(
            custom_id="my-first-request",
            params=MessageCreateParamsNonStreaming(
                model="claude-opus-5-5",
                max_tokens=1024,
                messages=[
                    {
                        "role": "user",
                        "content": "Hello, world",
                    }
                ],
            ),
        ),
        Request(
            custom_id="my-second-request",
            params=MessageCreateParamsNonStreaming(
                model="claude-opus-5-5",
                max_tokens=1024,
                messages=[
                    {
                        "role": "user",
                        "content": "Hi again, friend",
                    }
                ],
            ),
        ),
    ]
)

print(message_batch)
```
Changes: Unchanged. (The page's snippet omits `import anthropic`; it is needed.)

### C. Poll, then read batch results
Source: https://platform.claude.com/docs/en/build-with-claude/batch-processing
```python
import time

client = anthropic.Anthropic()

MESSAGE_BATCH_ID = "msgbatch_01HkcTjaV5uDC8jWR4ZsDV8d"

message_batch = None
while True:
    message_batch = client.messages.batches.retrieve(MESSAGE_BATCH_ID)
    if message_batch.processing_status == "ended":
        break

    print(f"Batch {MESSAGE_BATCH_ID} is still processing...")
    time.sleep(60)
print(message_batch)

# Stream results file in memory-efficient chunks, processing one at a time
for result in client.messages.batches.results(
    "msgbatch_01HkcTjaV5uDC8jWR4ZsDV8d",
):
    outcome = result.result
    match outcome.type:
        case "succeeded":
            print(f"Success! {result.custom_id}")
        case "errored":
            if outcome.error.error.type == "invalid_request_error":
                # Request body must be fixed before re-sending request
                print(f"Validation error {result.custom_id}")
            else:
                # Request can be retried directly
                print(f"Server error {result.custom_id}")
        case "expired":
            print(f"Request expired {result.custom_id}")
```
Changes: Joined two separate snippets from the same page (the polling loop and the results loop) into one block; removed the duplicate `client = anthropic.Anthropic()` line from the second. Nothing else changed.

### D. Automatic caching, one top-level field (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    cache_control={"type": "ephemeral"},
    system="You are an AI assistant tasked with analyzing literary works. Your goal is to provide insightful commentary on themes, characters, and writing style.",
    messages=[
        {
            "role": "user",
            "content": "Analyze the major themes in 'Pride and Prejudice'.",
        }
    ],
)
print(response.usage.model_dump_json())
```
Changes: Unchanged (the page also has cURL, TypeScript and other language tabs; only Python kept). Note the page snippet omits `import anthropic`.

### E. Cache diagnostics threaded through a conversation (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics
```python
client = anthropic.Anthropic()

SYSTEM = "You are an AI assistant analyzing a large document. <document>...</document>"

messages = []
prev_id = None

for turn, user_message in enumerate(
    ["Summarize section 1.", "Now section 2.", "Now section 3."]
):
    messages.append({"role": "user", "content": user_message})

    response = client.beta.messages.create(
        model="claude-opus-5-5",
        max_tokens=1024,
        cache_control={"type": "ephemeral"},
        system=SYSTEM,
        messages=messages,
        diagnostics={"previous_message_id": prev_id},
    )

    if (
        response.diagnostics is not None
        and response.diagnostics.cache_miss_reason is not None
    ):
        print(
            f"Turn {turn + 1} cache_miss_reason: {response.diagnostics.cache_miss_reason.type}"
        )

    messages.append({"role": "assistant", "content": response.content})
    prev_id = response.id
```
Changes: Unchanged.

### F. On-demand compaction request and loop step (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand (the "Compact in a loop" sample, loop body shortened to the compaction branch)
```python
from anthropic.types.beta import BetaMessageParam

client = anthropic.Anthropic()

COMPACT_AT_TOKENS = 2500
SYSTEM = "You help design a recipe app's data model. Keep answers short."

history: list[BetaMessageParam] = []
# ... for each user turn:
response = client.beta.messages.create(
    model="claude-opus-5-5",
    max_tokens=8192,
    system=SYSTEM,
    betas=["compact-2026-09-04"],
    messages=history,
)
history.append({"role": "assistant", "content": response.content})

conversation_tokens = response.usage.input_tokens + response.usage.output_tokens
if conversation_tokens > COMPACT_AT_TOKENS:
    summary = client.beta.messages.create(
        model="claude-opus-5-5",
        max_tokens=4096,
        system=SYSTEM,
        betas=["compact-2026-09-04"],
        messages=history,
        compaction={"type": "summarize"},
    )
    if summary.stop_reason == "compaction":
        history = [{"role": "assistant", "content": summary.content}]
```
Changes: removed the `QUESTIONS` list, the `for turn, question in enumerate(...)` loop header and its `history.append({"role": "user", ...})` line, the `turn < len(QUESTIONS)` condition and the print statement; replaced them with a `# ... for each user turn:` comment. Kept the model, parameters and the history replacement unchanged. The original also carries a comment about `client.messages` vs `to_dict()` that was removed. Page snippet omits `import anthropic`.

### G. Threshold compaction, multi-turn chat (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/compaction-threshold
```python
client = anthropic.Anthropic()

messages: list[dict] = []


def chat(user_message: str) -> str:
    messages.append({"role": "user", "content": user_message})

    response = client.beta.messages.create(
        betas=["compact-2026-01-12"],
        model="claude-opus-5-5",
        max_tokens=4096,
        messages=messages,
        context_management={
            "edits": [
                {
                    "type": "compact_20260112",
                    "trigger": {"type": "input_tokens", "value": 100000},
                }
            ]
        },
    )

    # Append response (compaction blocks are automatically included)
    messages.append({"role": "assistant", "content": response.content})

    # Return the text content
    return next((block.text for block in response.content if block.type == "text"), "")
```
Changes: dropped the three `print(chat(...))` calls at the bottom of the original. Nothing else changed.

### H. Clearing thinking plus tool results (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/context-editing
```python
response = client.beta.messages.create(
    model="claude-opus-5-5",
    max_tokens=16000,
    messages=[{"role": "user", "content": "Search for the latest developments in quantum error correction and summarize the key breakthroughs."}],
    tools=[{"type": "web_search_20250305", "name": "web_search", "max_uses": 5}],
    betas=["context-management-2025-06-27"],
    context_management={
        "edits": [
            {
                "type": "clear_thinking_20251015",
                "keep": {"type": "thinking_turns", "value": 2},
            },
            {
                "type": "clear_tool_uses_20250919",
                "trigger": {"type": "input_tokens", "value": 50000},
                "keep": {"type": "tool_uses", "value": 5},
            },
        ]
    },
)
```
Changes: Unchanged (thinking strategy listed first, as the page requires).

### I. Tool search with deferred tools (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2048,
    messages=[{"role": "user", "content": "What is the weather in San Francisco?"}],
    tools=[
        {"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"},
        {
            "name": "get_weather",
            "description": "Get the weather at a specific location",
            "input_schema": {
                "type": "object",
                "properties": {
                    "location": {"type": "string"},
                    "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
                },
                "required": ["location"],
            },
            "defer_loading": True,
        },
        {
            "name": "search_files",
            "description": "Search through files in the workspace",
            "input_schema": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "file_types": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["query"],
            },
            "defer_loading": True,
        },
    ],
)

print(response)
```
Changes: Unchanged.

### J. Async client, one call (added 2026-11, deepening)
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
Changes: Unchanged. (The fan-out with `asyncio.Semaphore` built on this is our code, not from the docs; see section 7.)

### K. Cancel a batch (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/batch-processing
```python
client = anthropic.Anthropic()

MESSAGE_BATCH_ID = "msgbatch_01HkcTjaV5uDC8jWR4ZsDV8d"

message_batch = client.messages.batches.cancel(
    MESSAGE_BATCH_ID,
)
print(message_batch)
```
Changes: Unchanged. Page snippet omits `import anthropic`.

## 4. Versions (checked 2026-11-25)

- Python SDK `anthropic` 2.14.0, released November 24, 2026, requires Python 3.10+. https://pypi.org/project/anthropic/
- API version header in docs: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Context editing beta header: `context-management-2025-06-27`; strategy `clear_tool_uses_20250919`. https://platform.claude.com/docs/en/build-with-claude/context-editing
- Latest models: Fable 5.2, Opus 5.5, Sonnet 5.5, Haiku 5.5 (IDs in Setup). https://platform.claude.com/docs/en/models/overview

### Versions (added 2026-11, deepening; checked 2026-11-27)

- Python SDK docs page (2026-11-27): Python 3.10+; version 2.0.0 was "the first to use `2026-10-21`"; SDK uses `httpx2`; `anthropic.__version__` shows the installed version. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (PyPI latest was not re-checked in this pass; the 2.14.0 figure above is from 2026-11-25.)
- Compaction beta headers: `compact-2026-09-04` (on-demand) and `compact-2026-01-12` (threshold, edit type `compact_20260112`). https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- Thinking-clear strategy `clear_thinking_20251015`; tool search tools `tool_search_tool_regex_20251119` and `tool_search_tool_bm25_20251119`; fast mode beta header `fast-mode-2026-02-01` (Opus 5 only per the page re-opened 2026-12-01). Same pages as above.
- Fast mode on Opus 4.8 was scheduled for removal on November 30, 2026 (earlier pass); that date has passed (today 2026-12-01) and the fast-mode page no longer mentions Opus 4.8. Check the fast-mode page before using it there. https://platform.claude.com/docs/en/build-with-claude/fast-mode

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Prompt caching | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | Breakpoints, TTL, minimums, pricing, usage fields, invalidation | 2.6 | 40 min | Essential |
| Batch processing (Message Batches API) | https://platform.claude.com/docs/en/build-with-claude/batch-processing | Create, poll, results, limits, pricing | 2.1 | 30 min | Essential |
| Parallel tool use | https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use | Running several tool calls at once, result formatting, disable flag | 2.2, 1.4 | 25 min | Essential |
| Context editing | https://platform.claude.com/docs/en/build-with-claude/context-editing | Server-side clearing of old tool results | 8.1 | 25 min | Optional |
| Reducing latency | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency | TTFT, model choice, shorter prompts, streaming | 11.1 | 15 min | Essential |
| Rate limits (added 2026-11, deepening) | https://platform.claude.com/docs/en/api/rate-limits | RPM/ITPM/OTPM, cache-aware ITPM, ramp limits, headers, batch limits | 2.4 | 30 min | Essential |
| Python SDK (added 2026-11, deepening) | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | AsyncAnthropic, aiohttp, retries, timeouts, raw response headers | 1.4, 2.1 | 25 min | Essential |
| Compaction overview, on-demand and threshold (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/compaction | Summarising old turns server-side, blocks, usage.iterations, errors | 8.1 | 45 min | Essential |
| Cache diagnostics (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics | Finding why a cache missed (`cache_miss_reason`) | 2.6 | 20 min | Essential |
| Tool search tool (added 2026-11, deepening) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool | `defer_loading`, regex/BM25 variants, limits | 2.2 | 25 min | Optional |
| Effort (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/effort | `output_config.effort` levels and cache interaction | 2.1 | 20 min | Optional |
| Fast mode (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/fast-mode | `speed: "fast"`, price, limits, fallback | 11.1 | 15 min | Optional |
| Python asyncio: Semaphore (added 2026-11, deepening) | https://docs.python.org/3/library/asyncio-sync.html | `Semaphore`, `BoundedSemaphore`, `async with` to cap concurrency | 1.4 | 20 min | Essential |
| Python asyncio: coroutines and tasks | https://docs.python.org/3/library/asyncio-task.html | `async def`/`await`, `asyncio.gather` and `return_exceptions`, `TaskGroup`, `ExceptionGroup` | 1.4 | 30 min | Essential |
| Python asyncio: Runner (`asyncio.run`) | https://docs.python.org/3/library/asyncio-runner.html | `asyncio.run` as the single entry point; not callable inside a running loop | 1.4 | 10 min | Essential |
| Tool use with prompt caching | https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching | `cache_control` on the last tool, what invalidates tools/system/messages, server-tool breakpoints | 2.2, 2.6 | 20 min | Essential |
| Handling stop reasons | https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons | `stop_sequences`, `stop_reason` values `stop_sequence` and `max_tokens` | 2.1 | 15 min | Optional |
| Structured outputs | https://platform.claude.com/docs/en/build-with-claude/structured-outputs | `output_config.format` json_schema, injected prompt and input-token cost, cache invalidation, grammar latency | 2.1 | 30 min | Optional |
| Service tiers (Priority Tier) | https://platform.claude.com/docs/en/api/service-tiers | `service_tier` `auto`/`standard_only`, Priority Tier is legacy | 2.1 | 10 min | Optional |
| Subagents in the Agent SDK | https://code.claude.com/docs/en/agent-sdk/subagents | `AgentDefinition`, context isolation, concurrency/depth/spend caps | 9.3, 2.2 | 30 min | Optional |
| Compaction: on demand | https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand | `compaction={"type": "summarize"}`, block swap rules, 400 error names, `usage.iterations` | 8.1 | 30 min | Essential |
| Compaction: threshold | https://platform.claude.com/docs/en/build-with-claude/compaction-threshold | `compact_20260112` edit, `trigger`, `pause_after_compaction`, caching the summary | 8.1 | 30 min | Optional |

## 6. Maturity

- Prompt caching, Message Batches API, parallel tool calls, and the `usage` fields: **Established** (batch page lists `status: stable`; caching and parallel tool use are documented as available on all main platforms).
- Context editing (`clear_tool_uses_20250919`): **Emerging** (documented as beta, behind a beta header; docs themselves point to server-side compaction as the main strategy).
- Measuring the effect of each optimisation (before/after on the same task set): Established engineering practice.

### Maturity (added 2026-11, deepening)

- Automatic caching, cache diagnostics, tool search, effort, rate-limit handling, async client: **Established** (docs list cache diagnostics, tool search and effort as stable).
- Compaction (both kinds) and context editing: **Emerging** (both beta, behind beta headers; two different headers and two request shapes already exist, so expect change).
- Fast mode: **Emerging** (Opus 5.5, Fable 5.2, Mythos 5.2 available; Opus 5 research preview; Opus 4.8 was scheduled for removal on 2026-11-30 and is no longer on the page, verified 2026-12-01).
- Priority Tier: **legacy** (docs warn it is legacy and no longer sold).
- Application-level or semantic response caching: **Experimental/judgement** (no official source found, see section 8).

## 7. Team advice, not from the docs

- Measure first, change one thing at a time, then re-measure with the 11.1 report on the same task set. Run each variant several times; one run proves little (cache hits, API load and model output all vary).
- Report both tokens/cost and wall-clock latency for every optimisation, plus a quality check (the 9.x eval set), so a saving is not bought with lost accuracy.
- Expected trade-offs to teach: caching cuts cost and (usually) time to first token but only pays off if the prefix repeats within the TTL; batch cuts cost 50% but is not suited to interactive agent loops, so it fits evals and bulk jobs; parallel tool calls cut latency, not tokens; trimming cuts tokens but can break cache prefixes and drop information the agent still needs.
- For parallel execution in Python, `asyncio.gather` over the tool functions from one assistant turn (topic 1.4) is the natural fit. The docs mention `asyncio.gather` only as an option; the exact code is ours.
- Always keep "cost" calculated from the `usage` fields, not estimated from prompt length; a cache-read token costs far less than a normal input token, so a naive tokens-times-price number will be wrong.
- Cache a stable prefix: put system prompt and tool definitions first, and keep timestamps and per-run IDs out of the cached part.
- Fallback starter for learners without a working 2.2 loop or 11.1 report: a tiny two-tool loop with a long fixed system prompt and a list of 10 fixed questions.

### Team advice (added 2026-11, deepening). Our own engineering judgement, not documented facts

- Parallel fan-out pattern (ours): create one `AsyncAnthropic` client, `sem = asyncio.Semaphore(N)`, wrap each call as `async with sem: await client.messages.create(...)`, run with `asyncio.gather(*coros, return_exceptions=True)` (or `TaskGroup` if one failure should cancel the rest). Start N small (for example 5), then raise it while watching 429s and the `anthropic-ratelimit-*-remaining` headers. Call `asyncio.run` once at the entry point; inside `async def` use `await` (the audit's "asyncio.run inside async code" trap).
- Combine fan-out with caching: send ONE request first and wait for it to start responding, then fan out the rest, because a cache entry is only readable after the first response starts (fact 53). Otherwise N parallel calls each pay the cache write price.
- Throttle on tokens, not only requests: with ITPM counting uncached input, a fan-out of large prompts can hit ITPM long before RPM. Estimate per-call uncached tokens and size N so N times that stays under ITPM per minute. Prefer the SDK's built-in retries plus a semaphore; do not stack your own retry loop on top without a total time budget.
- Report both raw hit rate (cache_read / (cache_read + cache_creation + input)) and dollars; track it per prompt template. A falling hit rate after a deploy usually means something in tools, system or early messages changed; use cache diagnostics to name it.
- Cache-aware routing rule of thumb: pin the model (and speed, effort, thinking config) for the life of a cached conversation; route per conversation, not per request. Escalate to a bigger model only by starting a new prefix.
- Compaction measurement to teach: run the same long task three ways (no trimming, context editing, compaction) and report total billed tokens by summing `usage.iterations`, plus quality on the 9.x eval set. Expect compaction to add a summarisation cost and to break the cached prefix once per compaction.
- Partial batch retry (ours): iterate results, collect `custom_id`s whose type is `errored` (non-validation), `expired` or `canceled`, rebuild those requests from your own `custom_id` to params map, submit a new batch. Keep that map on disk, since results can arrive in any order and are kept 29 days.
- Application-level response caching (ours, no source): a dictionary or Redis keyed on a hash of the full normalised request (model, system, tools, messages, params) is safe and saves 100 percent of a repeat call; semantic (embedding-similarity) caches can return a wrong answer for a near-duplicate question, so measure false-hit rate before using one, and never share cache entries across users or tenants.
- Priority Tier is legacy; do not plan around it. Fast mode costs 2x on Opus 5.5 and mainly helps long outputs; measure OTPS and wall-clock, because it does not improve TTFT.
- Structured outputs and `stop_sequences` shorten output only if the schema or stop point really removes text; always compare token counts before and after.

## 8. Could not verify

- The "Pricing" page was not opened. (Updated 2026-11-27: the compaction overview, on-demand and threshold pages WERE opened; the threshold page was cut at 100,000 of 126,439 characters, so its longer "keep last messages" example was not read.)
- Prompt-caching page was cut at 100,000 of 155,417 characters; the remaining 55,417 (likely FAQ/extra examples/troubleshooting) were not read.
- Context-editing page: last 2,146 characters not read.
- Batch results Go/Java/C# variants and the Console batch UI were not needed and not checked.
- The Claude Cookbook latency notebook (linked from the latency page) was not opened.
- Concrete measured speed-ups: no source gives numbers; the learner must measure their own.
- Names from the 11.1 and 8.1 lessons were matched on 2026-12-01 (see header); nothing outstanding except that 11.1 `step_row` has no `tool_calls` argument.
- Resource-table rows for pages first read in the 2026-11-27 and 2026-12-01 passes (tool-use-with-prompt-caching, handling-stop-reasons, structured-outputs, service-tiers, agent-sdk/subagents, compaction-on-demand, compaction-threshold, asyncio-task, asyncio-runner) rely on those earlier openings; they were not re-opened in the 2026-12-01 fix pass. Time estimates in the table are ours.

### Could not verify (added 2026-11, deepening, 2026-11-27)

- Application-level or semantic response caching: no official or maintainer source on Claude docs was searched or found; covered only as team advice.
- Structured outputs as an output-token lever: page opened 2026-12-01 (see fact 60). It makes no claim that structured outputs cut output tokens; part of the page between the first and second fetch windows was only available as tool summaries.
- Subagent fan-out: Agent SDK subagents page opened 2026-12-01 (facts 70 to 74). The Claude Code `sub-agents` page (filesystem-defined agents, "concurrent subagent limit" section) was NOT opened. No token-multiplier number is documented on the SDK page.
- Compaction variants (keep recent turns, background, preserved thinking) and the longer threshold "preserve last messages" example: pages not opened or cut off.
- The exact `RuntimeError` text of `asyncio.run` inside a running loop: the Python docs page states the restriction but not the message.
- `asyncio.as_completed` and `Queue` worker pools: not opened.
- Rate-limit headers for the Python raw-response route were taken from docs only; not run.
- Prompt-caching page remainder (chars 100,000 to 155,417, which likely holds the "cache pre-warming" and troubleshooting tail) still unread; facts on automatic caching, tools, thinking and concurrency came from the readable part.
- No code in this file was run.
