# 11.3 Cheat sheet: Cutting tokens and latency (caching, trimming, parallel, batch)

**What it is:** four levers (prompt caching, context trimming, parallel tool calls, batch work) that cut cost or latency, applied one at a time and measured before and after.

**Maturity:** caching, Message Batches API, parallel tool calls, `usage` fields = **Established**. Context editing (`clear_tool_uses_20250919`) = **Emerging** (beta). Before/after measurement = **Established** practice (team advice).

**Maturity of added material (added 2026-11, deepening):** automatic caching, cache diagnostics, tool search, effort, async client, rate-limit handling = **Established**. Compaction (two beta headers) and context editing = **Emerging**. Fast mode = **Emerging**. Priority Tier = **legacy** (not sold). App-level/semantic response caching = **Experimental** (no official source).

## 1. Key terms

| Term | Meaning |
|---|---|
| Prefix | Start of the prompt the API can store and reuse. Order: `tools`, `system`, `messages`. |
| Cache breakpoint | `cache_control` on a content block; marks where the cached prefix ends. |
| TTL | Cache lifetime. 5 min default (refreshed free on each use); 1 h optional. |
| Cache write / read | Write costs more than normal input; read costs far less. Savings need reads. |
| Cold / warm trial | Cold: first trial, writes the cache. Warm: later trial that reads it. Report them separately. |
| Context editing | Beta: server clears old tool results before the model sees them; client keeps full history. |
| `custom_id` | Unique id per batch request; matches results back to questions. |
| Side effect | A change to the outside world (e.g. create a calendar event). |
| TTFT | Time to first token. Streaming improves it. |
| Compaction (added 2026-11, deepening) | Server writes a summary that replaces old turns. Beta. Billed extra sampling step. |
| ITPM / OTPM / RPM | Input / output tokens and requests per minute limits. Cache reads do NOT count toward ITPM. |
| Token bucket | Limit refills continuously, so short bursts can 429. |
| Fan-out | Many model calls at once (asyncio + semaphore). Costs N times one call. |
| Cache hit rate | `cache_read / (cache_read + cache_creation + input)`. Our formula. |
| `defer_loading` | Tool-search flag: tool definition not loaded up front. |

## 2. How it works

1. Read the baseline step rows (`baseline_report.json` from 11.1), not only totals.
2. Pick ONE lever from the pattern: same big block every step = caching; input grows fast = trimming; large `tool_s` with several calls per step = parallel; bulk job nobody waits for = batch.
3. Write down the expected effect first.
4. Apply one change.
5. Confirm the mechanism with API evidence (see the evidence fields in section 3).
6. Re-measure: same task set, same model, same trials. Save under a new file name.
7. Run the 9.x eval set (quality check).
8. Keep or revert; a kept change becomes the new baseline.

```text
tools (stable) + system (stable)  <-- breakpoint   CACHING
messages (grows each step)                          TRIMMING
model returns tool_use A + B in one turn            PARALLEL (results in ONE user message)
whole request known in advance, nobody waiting      BATCH (50% price)
```

| Lever | Cuts cost? | Cuts latency? | Main risk |
|---|---|---|---|
| Caching | Yes | Usually TTFT | Pays only if prefix repeats within TTL |
| Trimming | Yes | Yes | Breaks cache prefix; can drop needed info |
| Parallel tools | No | Yes | Unsafe for side effects / ordering |
| Batch | Yes, 50% | No (slower per request) | Not for interactive loops |

## 3. Syntax and commands

Not run by the content team; verify in the lab.

```python
# Cache breakpoint on last stable block (5 min default)
{"type": "text", "text": POLICY, "cache_control": {"type": "ephemeral"}}
# 1-hour TTL
"cache_control": {"type": "ephemeral", "ttl": "1h"}
```

```python
# Context editing (beta): client.beta.messages.create(betas=[...])
# header: anthropic-beta: context-management-2025-06-27
context_management={"edits": [{"type": "clear_tool_uses_20250919"}]}
# params: "trigger": {"type": "input_tokens", "value": 30000}
#         "keep": {"type": "tool_uses", "value": 3}
#         "clear_at_least": {"type": "input_tokens", "value": 5000}
```

```python
# Parallel tools: one tool_result per tool_use, all in ONE user message
async def run_all(calls):
    return list(await asyncio.gather(*(run_one(b) for b in calls)))
# switch off: inside tool_choice, not top level
# tool_choice={"type": "auto", "disable_parallel_tool_use": True}
```

```python
# Batch
client.messages.batches.create(requests=[Request(custom_id="question-0",
    params=MessageCreateParamsNonStreaming(model=MODEL, max_tokens=300, messages=[...]))])
client.messages.batches.retrieve(id).processing_status   # in_progress -> ended
client.messages.batches.results(id)                      # JSONL stream
```

Added 2026-11 (deepening). Not run by the content team; verify in the lab.

```python
# Automatic caching: one top-level field (not on Bedrock; uses 1 of 4 breakpoints)
client.messages.create(..., cache_control={"type": "ephemeral"}, system=..., messages=...)
# Tools: cache_control on the LAST tool. Diagnostics (beta namespace, stable):
client.beta.messages.create(..., diagnostics={"previous_message_id": prev_id})  # None on turn 1
# response.diagnostics.cache_miss_reason.type: model_changed | system_changed | tools_changed |
#   messages_changed | previous_message_not_found | unavailable
# tools_changed = tools added/removed/reordered or schemas serialised differently.
# unavailable = model, system, tools match but tool_choice, thinking, context_management,
#   output_config, output_format or beta headers differ; also very long conversations (divergence
#   beyond the comparison horizon). cache_missed_input_tokens is a magnitude estimate, not billing.
#   Fingerprints scoped to organization + workspace. Fast-to-standard fallback = cache miss (label not stated).

# Fan-out: warm the cache first, then gather under a semaphore
sem = asyncio.Semaphore(5)
first = await ask(sem, q0)                                   # wait for response
rest = await asyncio.gather(*(ask(sem, q) for q in qs), return_exceptions=True)
asyncio.run(main())   # once, at the entry point; use await inside async def

# Compaction. On demand: betas=["compact-2026-09-04"], compaction={"type": "summarize"}
#   -> stop_reason "compaction"; block has type, content (the summary), signature
#   put block FIRST (own assistant message, or first content block of first message), unchanged,
#   one block per request. Compact again: new block replaces the old; send only the newest.
#   API rejects an altered block or a misplaced one; it does NOT catch leftover summarised messages.
#   Also 400: more than one block; last assistant turn ends in a tool call with no result (send the
#   pending tool results, then compact); beta header missing (compaction request or later requests).
# Threshold: betas=["compact-2026-01-12"],
#   context_management={"edits": [{"type": "compact_20260112",
#       "trigger": {"type": "input_tokens", "value": 150000}}]}   # default 150000, min 50000
#   append full response.content; sum usage.iterations for billed tokens

# Clear thinking (list FIRST when combined with clear_tool_uses):
{"type": "clear_thinking_20251015", "keep": {"type": "thinking_turns", "value": 2}}

# Tool search: search tool + defer_loading on the rest (keep 3-5 tools non-deferred)
{"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"}
{"name": "get_weather", ..., "defer_loading": True}

# Output cuts and speed
output_config={"effort": "low"}      # max | xhigh | high | medium | low
stop_sequences=["END"]               # stop_reason "stop_sequence"
speed="fast"                         # Opus 5.5 etc.; not with Batch

# Batch extras
client.messages.batches.cancel(id)   # status "canceling" -> "ended"; unsent = "canceled", not billed
# retry set = errored (not invalid_request_error) + expired + canceled; rebuild from your own custom_id map
# Throttle headers: client.messages.with_raw_response.create(...).headers.get("retry-after")
```

Evidence fields (the mechanism check):
- Caching: `cache_read_input_tokens` > 0. Total input = `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. Both cache fields 0 = not cached.
- Context editing: `context_management.applied_edits` (`type`, `cleared_tool_uses`, `cleared_input_tokens`).
- Parallel: average tool calls per tool-using message > 1.0.
- Batch: `request_counts` (`processing`, `succeeded`, `errored`, `canceled`, `expired`).

Files from the lesson/solution: `cost_report.py`, `baseline_report.json`, `cached_report.json`, `calendar_policy.txt`. Setup: `pip install anthropic`, env `ANTHROPIC_API_KEY`, model `claude-sonnet-5-5`.

## 4. Decision rules

- Use caching when the same long prefix repeats within the TTL; not for a single call never repeated (write 1.25x, no reads = costs more).
- Requests more than 5 minutes apart never hit a 5-minute cache; the 1-hour TTL (`ttl: "1h"`) is the option for that, but its write costs 2x.
- Use trimming at the source (return fewer fields from your own tool) first; use context editing only when you need finer control. The docs prefer server-side compaction for most long chats.
- Use `clear_at_least` with context editing so each clear justifies the lost cache; not a default trigger on a small agent (100,000 tokens, never fires).
- Use parallel for independent read-only tools; not for side effects, shared state or ordering. Keep a `READ_ONLY` guard.
- Use batch for evals and bulk jobs known in advance; not for an interactive agent loop (each step needs the previous answer).
- Limit output with "in 2 sentences", not a small `max_tokens` (cuts mid-sentence).
- Get the prompt working well first, then optimise.

Added 2026-11 (deepening):
- Multi-turn chat: start with automatic caching. Tools: breakpoint on the last tool.
- Parallel cached calls: send one, wait for its response, then fan out (entry readable only after first response starts).
- Fan-out: semaphore of 5 first, raise while watching 429s and `anthropic-ratelimit-*-remaining`. Size N from ITPM (uncached tokens), not RPM. `gather(return_exceptions=True)` for independent calls; `TaskGroup` if one failure should cancel the rest.
- Long history: trim at source, then context editing (finer control) or compaction (docs: primary; use on-demand where available). Both break the cached prefix. Measure with `usage.iterations`.
- Never switch model, speed, effort or thinking config mid-conversation if you rely on the cache; route per conversation.
- Use tool search with 10+ tools or 10k+ tokens of definitions; not under 10 tools.
- Fast mode: helps OTPS not TTFT, 2x price on Opus 5.5. Priority Tier: do not plan around it.
- Batch: cancel if inputs wrong; retry only retryable results; cache hits best effort (30-98%), use 1h TTL.
- Structured outputs (`output_config.format` with `json_schema`) are not a documented token cut: they add input tokens (injected prompt), cost first-use compile latency and invalidate the cache if `format` changes.
- Agent SDK subagents run concurrently by default; documented caps: depth 3, concurrency 20 (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`), `max_budget_usd`. Each subagent makes its own API requests; no token multiplier is documented.
- Not verified: semantic response caching; compaction variants; the Claude Code `sub-agents` page.

## 5. Common mistakes

- Changing two things at once -> change one, re-measure.
- Comparing different models or task sets -> same model, tasks, trial count (`compare` refuses otherwise).
- Cache below minimum, silent -> count tokens; both cache fields 0 is the sign.
- Timestamp or run ID before the breakpoint (writes every step, never reads) -> move changing content after the breakpoint.
- Pricing cached run as total tokens x one price -> price the three input buckets separately.
- Reporting only warm (or only cold) trials -> show both or say which.
- Expecting parallel to cut tokens -> it cuts latency only.
- One user message per tool_result -> one message, all results before text.
- `disable_parallel_tool_use` at top level -> put it inside `tool_choice`.
- Clearing context then wondering why cache reads fell -> clearing invalidates prefixes; use `clear_at_least`.
- Batch mistake found an hour later -> test one request via normal Messages API first.
- Forgetting batch 0.5 factor or non-succeeded results -> multiply by 0.5, read `request_counts`.
- Saving with no quality check -> report pass rate in the same table.
- Cold-cache fan-out (writes N times) -> warm with one call first.
- `asyncio.run` inside `async def` -> `await`; one `asyncio.run` at the entry point.
- Plain `gather` hides failures, other calls keep running -> `return_exceptions=True` or `TaskGroup`.
- Retrying `enforced_spend_limit_reached` (no `retry-after`) -> stop; it lasts until next month or a limit raise.
- Compaction cost read from top-level usage (zeros) -> sum `usage.iterations`.
- Broken compaction swap (400 `compaction_block_misplaced` etc.) -> block first, unchanged, summarised messages removed; check `stop_reason`.
- `model_dump()` of blocks gives 400 `Extra inputs are not permitted` -> `to_dict()` or `model_dump(exclude_none=True)`.
- Tool clearing listed before thinking clearing -> thinking first.
- All tools deferred, or `cache_control` on a deferred tool -> 400; keep 3-5 non-deferred.
- Retrying `invalid_request_error` batch results unchanged -> fix the body first.

## 6. Numbers and limits

| Fact | Source |
|---|---|
| Min cacheable prompt: 512 tokens (Opus 5.5, Sonnet 5.5, Haiku 5.5); 1,024 (Sonnet 5, 4.6, 4.5, Opus 4.8); 2,048 (Opus 4.7); 4,096 (Opus 4.6, 4.5, Haiku 4.5) | prompt-caching |
| Up to 4 explicit breakpoints; lookback 20 block positions | prompt-caching |
| 5m write 1.25x; 1h write 2x; read 0.1x (0.05x on Opus 5.5 and Sonnet 5.5) | prompt-caching |
| Sonnet 5.5 per MTok: input $2, 5m write $2.50, 1h write $4, read $0.10, output $10 | prompt-caching |
| Batch: 50% price, 100,000 requests or 256 MB, expires 24 h, results kept 29 days, most finish < 1 h | batch-processing |
| Batch `custom_id` pattern `^[a-zA-Z0-9_-]{1,64}$`; not allowed: `stream`, `speed`, `fallbacks`, `max_tokens: 0`; not billed: errored, canceled, expired; ZDR not-eligible | batch-processing |
| Context editing defaults: `trigger` 100,000 input tokens, `keep` 3 tool uses, `clear_tool_inputs` false | context-editing |
| Cache and batch discounts stack | prompt-caching |
| Invalidation: tool definitions change = all; web search/citations toggle = system + messages; `tool_choice`, `disable_parallel_tool_use`, images = messages only | prompt-caching, tool-use-with-prompt-caching |
| Rate limits Start tier (Sonnet/Opus/Haiku 5.5): 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM; Build 10,000 / 5,000,000 / 1,000,000; Scale 13,000 / 10,000,000 / 2,000,000 | rate-limits |
| Spend caps Start / Build / Scale: $500 / $1,000 / $200,000 per month | rate-limits |
| Batch limits, "shared across all models" (Start / Build / Scale): RPM 1,000 / 2,000 / 4,000; queue cap 200,000 / 300,000 / 500,000 requests | rate-limits |
| `ramp_limit_exceeded`: raise by one step per minute; Batch exempt; cache reads exempt | rate-limits |
| SDK retries: default 2 (3 attempts) on connection, timeout, 408, 409, 429, 5xx; timeout 10 min | python SDK |
| Threshold compaction: default trigger 150,000, minimum 50,000; on-demand `instructions` up to 16,384 chars | compaction-threshold, compaction-on-demand |
| Tool search: ~55k definition tokens, over 85% cut; default 5 results; regex 200 chars, BM25 500 chars; 10,000 deferred tools max | tool-search-tool |
| Batch prices (50%): Sonnet 5.5 $1/$5; Opus 5.5 $2/$10; Haiku 5.5 $0.05/$0.25 (up to 100k prompt) per MTok | batch-processing |
| Fast mode: up to 2.5x OTPS; Opus 5.5 $8/$40 per MTok; Opus 4.8 fast was scheduled for removal 2026-11-30 (check the page before using it there) | fast-mode |

## 7. Interview one-liners

1. **Make this agent cheaper and faster: first step?** Measure a baseline, pick one lever from the step rows, change it, re-measure on the same tasks, check quality, keep or revert.
2. **Caching on, bill up. Why?** Writes cost 1.25x/2x and need reads: prefix under the minimum (silent), prefix changing per request, or requests beyond the TTL. `usage` fields show which.
3. **When are parallel tool calls safe?** Independent read-only tools; keep side effects sequential. All results in one user message by `tool_use_id`; check average calls per message > 1.0.
4. **Where does batch fit?** Bulk and eval jobs, 50% off, async; not interactive loops. Test one request first, handle the four result types.
5. **Trimming plus caching: what goes wrong?** Clearing changes history and invalidates cached prefixes, may drop needed info. Trim at source, use `clear_at_least`, run a quality check.

6. **Hit rate fell after a deploy: how do you find why?** Cache diagnostics: pass `previous_message_id`, read `cache_miss_reason.type` (`tools_changed`, `system_changed`, `messages_changed`, `model_changed`).
7. **20 parallel calls, 429s: what do you do?** One `AsyncAnthropic`, warm the cache with one call, semaphore sized from ITPM, SDK retries honouring `retry-after`, ramp up one step per minute.
8. **Compaction vs context editing?** Compaction summarises (extra billed step, docs' primary strategy); editing clears tool results or thinking (finer control). Both break the cached prefix; sum `usage.iterations`.

## 8. Links

- Prompt caching (Essential): https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Batch processing (Essential): https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Parallel tool use (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
- Rate limits (Essential): https://platform.claude.com/docs/en/api/rate-limits
- Python SDK (Essential): https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Compaction (Essential): https://platform.claude.com/docs/en/build-with-claude/compaction
- Cache diagnostics (Essential): https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics
- Tool search (Optional): https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Effort (Optional): https://platform.claude.com/docs/en/build-with-claude/effort
- Fast mode (Optional): https://platform.claude.com/docs/en/build-with-claude/fast-mode
- Python asyncio (Essential): https://docs.python.org/3/library/asyncio-sync.html
