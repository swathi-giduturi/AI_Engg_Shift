# 11.3 Cutting tokens and latency: caching, context trimming, parallel work, batch work

**Outcome:** you can apply two optimisations to an agent and report the measured effect of each.

**Maturity:** as this topic's `resources.md` states.

- Prompt caching, the Message Batches API, parallel tool calls and the `usage` fields are **Established**. The batch page lists its status as stable, and caching and parallel tool use are documented as available on all main platforms. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), [parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- Context editing (`clear_tool_uses_20250919`) is **Emerging**. It is a beta feature behind a beta header, and its own docs page points to server-side compaction as the main strategy. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- Measuring the effect of each change, before and after, on the same task set is **Established** engineering practice. (Team advice.)

**Maturity of the added material (added 2026-11, deepening):**

- **Established:** automatic caching, cache diagnostics, tool search, the effort setting, rate-limit handling and the async client. The docs list cache diagnostics, tool search and effort as stable.
- **Emerging:** compaction (both kinds) and context editing. Both are beta, behind beta headers. Two different headers and two request shapes already exist, so expect change.
- **Emerging:** fast mode. It is available on Opus 5.5, Fable 5.2 and Mythos 5.2, and in research preview on Opus 5. On Opus 4.8 it was scheduled for removal on November 30, 2026. That date has passed, and the fast-mode page no longer mentions Opus 4.8 (re-checked 2026-12-01). Check the fast-mode page before using it on Opus 4.8. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))
- **Legacy:** Priority Tier. Do not plan around it. ([service-tiers](https://platform.claude.com/docs/en/api/service-tiers))
- **Experimental or judgement:** application-level or semantic response caching. No official source was found. It is covered only as team advice.

**Cost note:** this topic calls a model, and every call costs money. You need a Claude Console account with API credit. A before-and-after comparison needs at least two full measurement runs, each with several trials. Keep the task set small and use Sonnet 5.5 ($2 input / $10 output per million tokens) or Haiku 5.5 (from $0.10 / $0.50). ([models overview](https://platform.claude.com/docs/en/models/overview), [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Extra cost warning for the added labs:** a compaction call and a cache write each cost tokens, and a fan-out of N parallel calls costs N times one call. (Team note; prices are in section 3.3 and 3.6b.)

---

## 1. Why this matters

**In the job description**

- **R7** — "Optimize token usage, context management, caching, and model selection for cost and performance." Topic 11.1 gave you the measurement. Topic 11.2 covered model selection. This lesson covers the rest of that line: caching, trimming context, running work in parallel and running work in batches.

**In real systems**

An agent loop resends its whole history on every step (topic 2.2). So the same system prompt and the same tool definitions are paid for again and again. Tools that could run at the same time often run one after another. Bulk jobs that nobody is waiting for are often sent at full price. Each of these is a known waste with a known fix.

Each fix also has a way to go wrong. Caching can cost more than no caching. Trimming can remove something the agent still needs. So this lesson teaches one working habit above all: **measure, change one thing, measure again**. (Team advice.) Anthropic's latency guidance says the same about order: first get a prompt that works well, then reduce latency. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

Lab 11 asks for a measured baseline and three changes with the measured effect of each. Two of those changes can come straight from this topic.

---

## 2. Prerequisites

You need two earlier topics.

- **11.1 Measuring cost and latency per task.** You must have, or be able to rebuild, the report script `cost_report.py`: `PRICES`, `cost_of(usage, prices)`, `run_tools`, `step_row`, `run_task`, `report`, and the saved file `baseline_report.json`. You must know the words task, trial and step, and what median, p95, wall-clock time and time to first token (TTFT) mean. Through 11.1 you also have 2.6 (the four `usage` fields, `cache_control`, cache hits need an exact prefix match) and 2.2 (the hand-written loop).
- **8.1 Context engineering.** You must know that tool results fill the context window, how to trim a tool result at the source, and what context editing (`clear_tool_uses_20250919`) and compaction are.

What these prerequisites do not teach is async Python (topic 1.4). This topic uses these asyncio features: `async def`, `await`, `asyncio.run`, `asyncio.to_thread` (Part 3), `asyncio.gather`, `asyncio.Semaphore`, `asyncio.TaskGroup`, `ExceptionGroup` and `except*` (lab Step 14), and the `AsyncAnthropic` client. Doing **1.4 before section 3.5b is recommended**. If you have not, section 3.5b opens with a short "Async from zero" block that defines the core terms. The other features are explained where they first appear.

**If your earlier work is not usable:** build the fallback starter instead. It is a tiny two-tool loop with a long fixed system prompt and a list of 10 fixed questions. (Team advice.)

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The working rule: measure, change one thing, measure again

An **optimisation** is a change that is meant to lower cost or latency without lowering quality. You do not know that it worked until you have measured it.

The method has five parts. All five are team advice.

1. **Start from a baseline.** The baseline is the 11.1 report for the agent as it is today.
2. **Change one thing.** If you change two things at once, you cannot say which one caused the effect.
3. **Re-measure on the same task set**, with the same model and the same number of trials.
4. **Run each variant several times.** One run proves little. Cache hits, API load and model output all vary between runs.
5. **Report three things for every change:** tokens and cost, wall-clock latency, and a quality check (your 9.x evaluation set). A saving must not be bought with lost accuracy.

One more rule for the cost number: always calculate cost from the `usage` fields, never from prompt length. A token read from the cache costs far less than a normal input token, so "tokens times price" is wrong on a cached run. (Team advice.)

### 3.2 The four levers and what each one moves

A **lever** here means one kind of change you can make. The table is the map for the whole lesson. It is team advice.

| Lever | Cuts cost? | Cuts latency? | Main risk |
|---|---|---|---|
| Prompt caching | Yes | Usually cuts time to first token | Pays off only if the prefix repeats within the cache lifetime |
| Context trimming | Yes (fewer tokens) | Yes (fewer tokens) | Can break cache prefixes, and can drop information the agent still needs |
| Parallel tool calls | No | Yes | Unsafe for tools with side effects or ordering needs |
| Batch work | Yes, 50% | No. It is slower for any one request | Not suited to an interactive agent loop |

Fewer prompt tokens and fewer output tokens give a faster response, which is why trimming moves both columns. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

### 3.3 Lever 1: prompt caching

You met caching in 2.6. This is a short recap, then the details that decide whether it pays.

**What it is.** **Prompt caching** lets the API store the start of your prompt (the **prefix**) and reuse it on later requests at a much lower price. You mark where the stored part ends with a **cache breakpoint**: the field `"cache_control": {"type": "ephemeral"}` on a content block. `ephemeral` is the only supported cache type. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Two ways to turn it on.** ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

- **Explicit:** you put `cache_control` on individual content blocks. You may use up to 4 breakpoints.
- **Automatic:** you put one `cache_control` field at the top level of the request. The breakpoint then moves forward as the conversation grows.

**The order of the prefix.** The cache follows a fixed hierarchy: `tools`, then `system`, then `messages`. A change at one level invalidates that level and every later one. A cache hit needs a prefix that is 100% identical up to the breakpoint. The page's invalidation table gives these cases. Changing tool definitions invalidates the whole cache (`tools`, `system` and `messages`). Toggling web search or citations invalidates `system` and `messages`, but not `tools`. Changing `tool_choice`, or adding or removing images, invalidates the `messages` cache only, not `tools` or `system`. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) The tool-use page puts `disable_parallel_tool_use` in the same messages-only class as `tool_choice`. ([tool-use-with-prompt-caching](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching))

So the design rule is: put the stable things first (tool definitions and the system prompt), and keep timestamps and per-run IDs out of the cached part. (Team advice.) The docs put it this way: place `cache_control` on the last block that stays identical across requests, not on a block with timestamps or per-request content. Cache writes happen only at breakpoints. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**The lifetime.** The time a cache entry lives is its **TTL** (time to live). The default is 5 minutes, and it is refreshed at no cost each time the cache is used. A 1-hour TTL is available with `"cache_control": {"type": "ephemeral", "ttl": "1h"}`. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**The minimum size.** A prompt shorter than the model's minimum is processed without caching, and **no error is returned**. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

| Model | Minimum cacheable prompt |
|---|---|
| Opus 5.5, Sonnet 5.5, Haiku 5.5 | 512 tokens |
| Sonnet 5, Sonnet 4.6, Sonnet 4.5, Opus 4.8 | 1,024 tokens |
| Opus 4.7 | 2,048 tokens |
| Opus 4.6, Opus 4.5, Haiku 4.5 | 4,096 tokens |

This matters for your 11.1 agent. The calendar agent from 2.2 has two short tool definitions and no system prompt. It is very likely below 512 tokens, so adding `cache_control` to it would do nothing, silently. That is why the example in section 5 adds a long, fixed system prompt first.

**The prices.** Each cache price is a multiplier on the model's base input price. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

| Operation | Multiplier | Sonnet 5.5, USD per million tokens |
|---|---|---|
| Normal input | 1x | $2 |
| 5-minute cache write | 1.25x | $2.50 |
| 1-hour cache write | 2x | $4 |
| Cache read | 0.1x in general; 0.05x on Opus 5.5 and Sonnet 5.5 | $0.10 |
| Output | — | $10 |

Read the table carefully: a cache **write** costs more than normal input. Caching only saves money when later requests **read** what was written.

**How you know it worked.** The `usage` fields tell you. `cache_creation_input_tokens` is what was written in this request. `cache_read_input_tokens` is what was read from the cache. `input_tokens` is the uncached part after the last breakpoint. Total input is the three added together. If both cache fields are 0, the prompt was not cached, usually because it was below the minimum. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Worked arithmetic, with made-up numbers.** These are not measured results. They show why the number of reads decides everything. Take Sonnet 5.5 and a 3,000-token prefix of tools plus system prompt. Look only at what that prefix costs.

| Case | Without caching | With a 5-minute cache | Result |
|---|---|---|---|
| One task of 4 steps | 4 x 3,000 x $2 / 1M = $0.0240 | write once: 3,000 x $2.50 / 1M = $0.0075; read 3 times: 9,000 x $0.10 / 1M = $0.0009; total $0.0084 | Caching is cheaper |
| One single call, never repeated | 3,000 x $2 / 1M = $0.0060 | write once, no reads: $0.0075 | Caching costs **more** |

The arithmetic uses only the multipliers above. Your real numbers will differ. Measure them.

### 3.3b Caching in depth: automatic, multi-turn, tools, thinking (added 2026-11, deepening)

**Automatic caching.** You add one top-level `cache_control={"type": "ephemeral"}` argument to `client.messages.create(...)`. The docs say "the system automatically applies the cache breakpoint to the last cacheable block". In a multi-turn chat the breakpoint moves forward on each request. Request 2 reads everything up to the previous user turn from the cache. It writes only the new assistant and user turns. The docs advise starting with automatic caching for multi-turn conversations. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

Automatic caching has three limits. It returns a 400 on Amazon Bedrock. It uses one of your 4 breakpoint slots, so 4 existing explicit breakpoints give a 400. A different TTL on the last block also gives a 400. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Caching tool definitions.** Put `cache_control` on the **last** tool in `tools`. All tools up to and including it form one cached prefix. The first request shows the tool tokens in `cache_creation_input_tokens`. Later requests show them in `cache_read_input_tokens`. ([tool-use-with-prompt-caching](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching))

What breaks the cache when you use tools. All from [tool-use-with-prompt-caching](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching):

- Changing a tool definition invalidates the entire cache.
- Changing `tool_choice` or `disable_parallel_tool_use` invalidates the messages cache.
- Turning web search, web fetch or citations on or off invalidates system and messages.
- Server-tool results get an automatic breakpoint with a 5-minute TTL when the request already carries a `cache_control` marker.

**Caching and thinking.** ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

- Thinking blocks cannot carry `cache_control` directly. They are cached together with earlier assistant turns, and they count as input tokens when read.
- Changing the thinking configuration (the mode, or `budget_tokens`) always invalidates message blocks.
- Changing `output_config.effort` can invalidate message blocks. Sending the model default explicitly is the same as omitting it.
- On Opus 4.5 and later, Sonnet 4.6 and later, Haiku 5.5 and all Fable and Mythos models, thinking blocks are kept by default when you add non-tool-result user content, so the cache stays valid. On other models, such content invalidates the cache and strips earlier thinking.

**The concurrency trap.** The docs say: "a cache entry only becomes available after the first response starts. If you need cache hits for parallel requests, wait for the first response before sending subsequent requests." So ten parallel calls sent at once with a cold cache each pay the write price. Send one, wait, then fan out. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) Section 5, Part 8 does this.

### 3.3c Measuring caching in production: hit rate, diagnostics, routing (added 2026-11, deepening)

**Cache hit rate.** Compute it from the `usage` fields. Total input is `cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. With streaming, the usage is on the `message_start` event. The Console Usage page charts "the cache rate for your input tokens (that is, the percentage of input tokens read from the cache)". The docs recommend analysing cache hit rates regularly. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

The formula `hit rate = cache_read / (cache_read + cache_creation + input)` is the usual definition. We apply it ourselves. Track it per prompt template, next to dollars. A hit rate that falls after a deploy usually means something in `tools`, `system` or the early messages changed. (Team advice.)

**Cache diagnostics.** This feature names the reason for a miss. ([cache-diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics))

- You call `client.beta.messages.create(...)` and pass `diagnostics={"previous_message_id": <id of the previous response>}`. Use `None` on the first turn to opt in.
- The response `diagnostics` field is one of three things. `null` means no divergence, or nothing to compare. `{"cache_miss_reason": null}` means the comparison is still pending. `{"cache_miss_reason": {"type": ..., "cache_missed_input_tokens": N}}` means a miss.
- The types are `model_changed` (the cache is per model), `system_changed`, `tools_changed`, `messages_changed` (history was edited or re-serialised rather than appended), `previous_message_not_found` and `unavailable`.
- **What `unavailable` covers.** `tools_changed` means tools were added, removed or reordered, or their schemas were serialised differently. It does not cover `tool_choice`. When the model, system and tools all match, but `tool_choice`, `thinking`, `context_management`, `output_config` (for example `effort`), `output_format` or the set of active beta headers differ, the result is `unavailable`. `unavailable` also covers very long conversations where the divergence is beyond the comparison horizon. The request is processed normally. So a changed `tool_choice` or thinking setting shows as `unavailable`, not `tools_changed`. (Page re-opened and verified 2026-12-01.)
- **`cache_missed_input_tokens` is a magnitude estimate.** The four `*_changed` types carry it. The page says to treat it as "a magnitude indicator rather than a billing number". It can differ from `usage.input_tokens`.
- Only the earliest divergence is reported. Fingerprints (hashes and token-count estimates only) expire after a short time and are scoped to the organization and workspace. A different workspace gives `previous_message_not_found`.

**Cache-aware routing.** The cache is per model (`model_changed`). Falling back from fast mode to standard speed is a cache miss, because "requests at different speeds do not share cached prefixes". So a router or fallback that switches model or speed in the middle of a conversation gives up the cached prefix. ([cache-diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics), [fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode)) Rule of thumb, team advice: pin the model, speed, effort and thinking setting for the life of a cached conversation. Route per conversation, not per request. To escalate to a bigger model, start a new prefix.

### 3.4 Lever 2: context trimming

**Context trimming** means sending fewer tokens by removing what the model no longer needs. You learned the techniques in 8.1. Here you apply one and measure it. There are three places to trim.

**At the source.** Your own tool function returns only the lines or fields that matter (8.1, section 3.7). Nothing is removed later, so the prefix never changes after the fact.

**On the server, with context editing.** Context editing is a beta feature. It removes content from the history on the server before the prompt reaches the model. Your client keeps the full history. You turn it on with the beta header `anthropic-beta: context-management-2025-06-27` (in the SDK: `betas=[...]` on `client.beta.messages.create`) and the setting `context_management={"edits": [{"type": "clear_tool_uses_20250919"}]}`. The response reports what was done in `context_management.applied_edits`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

The strategy `clear_tool_uses_20250919` has these parameters. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

| Parameter | Default | Meaning |
|---|---|---|
| `trigger` | 100,000 input tokens | When clearing starts. Counted in `input_tokens` or in `tool_uses`. |
| `keep` | 3 tool uses | How many recent tool uses are kept. |
| `clear_at_least` | none | A minimum amount to clear. |
| `exclude_tools` | none | Tools whose results are never cleared. |
| `clear_tool_inputs` | `false` | Whether the tool call inputs are cleared too. |

The context-editing page shows these value shapes: `"trigger": {"type": "input_tokens", "value": 30000}`, `"keep": {"type": "tool_uses", "value": 3}` and `"clear_at_least": {"type": "input_tokens", "value": 5000}`. `clear_at_least` ensures a minimum number of tokens is cleared each time the strategy activates. If the API cannot clear at least that amount, the strategy is not applied. An entry in `applied_edits` has `type`, `cleared_tool_uses` and `cleared_input_tokens`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

Note the default trigger. A small agent that never reaches 100,000 input tokens will see no clearing at all unless you lower `trigger`.

**The clash with caching.** Clearing tool results changes the history, so it invalidates cached prefixes. The docs advise `clear_at_least`, so that each clearing removes enough to justify the lost cache. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)) This is the clearest case in the lesson of two optimisations working against each other. It is also the reason to change one thing at a time.

The same docs page recommends server-side compaction as the primary strategy for most long conversations, and context editing when you want finer control. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)) Compaction is taught in section 3.4b below.

**On the output side.** Output tokens cost money and take time too. Ask for a limit in sentences or paragraphs, not in words. Do not use `max_tokens` as the way to shorten answers: it is a blunt hard limit that cuts off mid-sentence. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

### 3.4b Compaction (added 2026-11, deepening)

**Compaction** replaces older turns with a summary that Claude writes on the server. There are three ways to do it: on demand (you send a request), at a token threshold (the API triggers it), or with your own summariser. The overview says: "Use on-demand compaction wherever it is available." Both server-side kinds are beta. ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction))

*On-demand compaction.* ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

- Beta header `compact-2026-09-04`. In the SDK: `client.beta.messages.create(..., betas=["compact-2026-09-04"], compaction={"type": "summarize"})`.
- The response holds a single `compaction` block and no reply. `stop_reason` is `"compaction"`. The block has three fields: `type` (`"compaction"`), `content` (the summary) and `signature`. The summary is in `content`, not in a `text` field. If you hand-build a stand-in block for a test, use `content`. A `text` field is an extra input the API does not accept (the same kind of 400 as mistake 23).
- You cannot combine `compaction` with `context_management` on one request.
- **The swap rules.** Put the returned block first in `messages`, exactly as returned (keep the `signature`). Remove exactly the summarised messages. Send exactly one `compaction` block on every later request, with the beta header.
- **Where the block goes.** Either as an assistant message of its own, or as the first content block of the first message. In both forms it must come first. (Placement and the compact-again rule below verified against the on-demand page, 2026-12-01.)
- **Compacting again.** In a long-running loop you will compact more than once. Send the earlier block together with `compaction` and the new summary covers the old summary. The new block replaces the old one. Send only the newest block from then on.
- **Errors.** 400 with `compaction_block_misplaced`, `compaction_signature_invalid`, `compaction_content_mismatch` or `compaction_nothing_to_summarize`. A 529 `overloaded_error` with `compaction_unavailable` means retry. Four more 400 cases (verified on the page 2026-12-01; this lesson did not record an error code name for them, so print the real error body in the lab):
  - A request with **more than one** `compaction` block gives a 400. Send exactly one.
  - **A last assistant turn that ends in a tool call with no result yet gives a 400.** This matters most in an agent loop: you cannot compact in the middle of a tool call. The rule is: **send the pending tool results, then compact.**
  - Leaving out the beta header on the compaction request gives a 400.
  - Leaving out the beta header on a *later* request that carries the block gives a different validation 400. Send the header on every request that carries the block.
- **What the API catches, and what it does not.** The API rejects a block whose own `signature` or `content` was altered after it was returned (`compaction_signature_invalid`, `compaction_content_mismatch`). It rejects a block that is not first (`compaction_block_misplaced`). It does NOT detect summarised messages left after the block, or the wrong messages removed. Those are silent, and only your own bookkeeping catches them.
- **Silent mistakes.** Leaving the block out means Claude gets no summary. Leaving summarised messages after it means they are sent again.
- **A missing summary still returns 200** with empty `content`, so check `stop_reason` first. `max_tokens` means the summary was cut off (resend with a larger limit). `model_context_window_exceeded` means shorten the instructions or messages. `tool_use` means tell the model not to call tools. `refusal` and `end_turn` mean continue without a summary.
- Optional `instructions` (non-blank, up to 16,384 characters) replaces the default summarisation prompt entirely. Leave out `stop_sequences`, `output_config.format` and `tool_choice` of type `any` or `tool`, because the API rejects them.
- Images, documents and fetched URLs in the summarised messages are lost.
- **Cost.** The summarising call is billed and rate-limited like any request. It appears in `usage.iterations` as a `compaction` entry, and the top-level `input_tokens` and `output_tokens` are zero for that response. The docs say: "To count what a conversation consumed, sum across `usage.iterations`, not the top-level fields." Sending the block back later adds no compaction cost.

*Threshold compaction.* ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

- Add `{"type": "compact_20260112"}` to `context_management.edits`, with beta header `compact-2026-01-12`.
- Parameters: `trigger` (default `{"type": "input_tokens", "value": 150000}`; `input_tokens` is the only type; the value must be at least 50,000), `pause_after_compaction` (default false; if true, the response has `stop_reason: "compaction"` and only the compaction block) and `instructions` (replaces the default prompt).
- On later requests, append the full `response.content`. The API drops all blocks before the last `compaction` block.
- It "runs an extra sampling step, which counts toward rate limits and billing". With the beta on, every response has `usage.iterations`. Sum its entries for total billed usage. Re-applying an earlier block costs nothing extra. `count_tokens` applies existing compaction blocks but never triggers new ones.
- The page's pattern for a budget: count the compactions, multiply by the trigger, and use that as a rough cumulative-usage estimate to enforce a total token budget.

*Compaction and caching.* Add `cache_control: {"type": "ephemeral"}` to the compaction block to cache the summary. Keep a breakpoint at the end of the system prompt, so only the new summary is written to the cache. Python gotcha: if you use `client.messages` with hand-serialised blocks, `model_dump()` adds `text: null` and `citations: null`, and the API returns a 400 `Extra inputs are not permitted`. Use `to_dict()` or `model_dump(exclude_none=True)`. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

*What we could not verify.* The overview names three variants: keep recent turns word for word, compaction in the background, and compaction with preserved thinking. Each has its own page, and those pages were not read. The longer "keep last messages" example on the threshold page was also not read. This lesson does not teach them. The SDK tool runner can request on-demand compaction with `compact_before_next_turn()`. It needs Python SDK 1.8.0 or later, and the runner does not add the beta header itself. ([compaction](https://platform.claude.com/docs/en/build-with-claude/compaction), [compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**Compaction against context editing.** Compare them by what they remove.

| | Context editing | Compaction |
|---|---|---|
| What it does | Clears old tool results (or thinking blocks) | Replaces old turns with a written summary |
| Cost of the step | None beyond the lost cache | An extra sampling step, billed |
| Information loss | Cleared content is gone | Whatever the summary leaves out is gone |
| Docs advice | Use for finer control | The primary strategy for most long conversations |

The table is our comparison of the cited facts. Both break the cached prefix when they act. What to measure, team advice: run the same long task three ways (no trimming, context editing, compaction). Report total billed tokens (summing `usage.iterations` for compaction) and quality on the 9.x eval set. Expect compaction to add a summarising cost and to break the cached prefix once per compaction.

### 3.4c Clearing thinking blocks (added 2026-11, deepening)

Context editing has a second strategy, `clear_thinking_20251015`, which manages old `thinking` blocks. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

- Parameter `keep`: `{"type": "thinking_turns", "value": N}` with N above 0, or `"all"`.
- If you include the strategy without `keep`, the default is `{"type": "thinking_turns", "value": 1}` on every model.
- If you do not include the strategy, a per-model default applies. Opus 4.5 and later, Sonnet 4.6 and later, Haiku 5.5 and later, and Fable and Mythos keep all earlier thinking. Earlier models keep only the turn in progress.
- **Caching rule.** Keeping thinking blocks preserves the cache. Clearing them invalidates the cache where the clearing occurs.
- When you combine it with `clear_tool_uses_20250919`, list `clear_thinking_20251015` **first** in `edits`.
- `count_tokens` supports `context_management`. It returns `input_tokens` (after edits) and `context_management.original_input_tokens` (before). So you can preview the effect without a billed call. Part 11 in section 5 shows both strategies in one request.

### 3.4d Tool search: fewer tool-definition tokens (added 2026-11, deepening)

Tool definitions are tokens too. The docs say a typical five-server setup "can consume ~55k tokens in definitions" and that tool search "typically reduces this by over 85 percent, loading only the 3 to 5 tools". ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

- Put a tool search tool in `tools`: `{"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"}`, or the BM25 variant `tool_search_tool_bm25_20251119` with name `tool_search_tool_bm25`.
- Set `"defer_loading": true` on every tool that should not load up front.
- At least one tool must be non-deferred (else a 400, "At least one tool must have defer_loading=false"). Never defer the search tool. Keep the 3 to 5 most-used tools non-deferred.
- You still send every full definition on every request. Search returns up to 5 tools by default (`limit` 1 to 10,000). Up to 10,000 deferred tools are allowed. The regex pattern is at most 200 characters, the BM25 query at most 500.
- Never return a `tool_result` for the `srvtoolu_...` id.
- Use it with 10 or more tools, or definitions over 10k tokens. Skip it with fewer than 10 tools or under 100 tokens of definitions.
- It is not metered separately. Loaded definitions count as normal input tokens.
- A tool with `defer_loading: true` cannot also carry `cache_control` (a 400). Deferred tools stay out of the system-prompt prefix, so the prompt cache is preserved. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool), [tool-use-with-prompt-caching](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching))
- Part 12 in section 5 shows a request with a search tool and two deferred tools.

### 3.4e Output-side token cuts: effort and stop sequences (added 2026-11, deepening)

**Effort.** `output_config={"effort": "medium"}` sets how many tokens Claude spends on all output tokens: text, tool calls and thinking. The levels: `max` (no constraint), `xhigh` (long-horizon agentic work), `high` (default on most models), `medium` (default on Opus 5.5 and Haiku 5.5) and `low` (most efficient, "such as subagents"). Lower effort also means fewer and terser tool calls. Effort is "a behavioral signal, not a strict token budget". On Opus 5, changing effort "does not reliably shorten responses", so prompt for length instead. Run an effort sweep on your own evals. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

**Effort and caching.** Changing top-level `output_config.effort` between requests can invalidate the prompt cache. Hold it constant inside a cached conversation, or use per-message effort (a `system` message in `messages`) on models that support it, which preserves the cache. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

**Stop sequences.** `stop_sequences=["END", "STOP"]` makes the model stop when it emits one. Then `stop_reason == "stop_sequence"` and `response.stop_sequence` says which one fired. `stop_reason == "max_tokens"` means your own limit truncated the output. ([handling-stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)) A stop sequence shortens output only if the stop point really removes text. Compare token counts before and after. (Team advice.)

**Structured outputs as a lever (added 2026-11, deepening).** Structured outputs make Claude return JSON that matches a schema. The request shape is a top-level `output_config` with `"format": {"type": "json_schema", "schema": {...}}`. The docs say "Claude returns valid JSON that matches your schema in the response's text content block". Objects in the schema need `"additionalProperties": false`. ([structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs))

Does it cut tokens? **The page does not present it as a way to cut output tokens, and it gives no guidance on output length.** What the page does say about tokens and latency points the other way:

- Claude "automatically receives an additional system prompt explaining the expected output format". "Your input token count is slightly higher". "The injected prompt costs you tokens like any other system prompt".
- "Changing the `output_config.format` parameter invalidates any prompt cache for that conversation thread."
- The first use of a schema has extra latency while the grammar compiles. Compiled grammars are cached for 24 hours from last use. The cache is invalidated if the schema structure changes (changing only `name` or `description` does not).
- `stop_reason: "max_tokens"` means the output "might be incomplete and not match your schema". Retry with a higher `max_tokens`. `stop_reason: "refusal"` returns 200, is billed, and may not match the schema.
- Limits: it works with Batch and streaming. It is incompatible with citations (400) and message prefilling. A request may have at most 20 strict tools, 24 optional parameters and 16 union-type parameters. A too-complex schema gives a 400 "Schema is too complex for compilation". Required properties are output first, then optional ones.

(All from [structured-outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs).) Our reading, not a documented claim: it adds input tokens and a first-request latency cost. Any output saving would come only from a schema that leaves out prose you would otherwise get. Compare token counts before and after. Pre-warming with `max_tokens: 0` is rejected together with structured outputs (section 6).

**Small calls for effort and stop sequences.** See Part 13 in section 5. It reads `stop_reason` to tell a clean stop from a truncation.

### 3.5 Lever 3: parallel tool calls

In 2.2 you saw that one assistant turn may contain several `tool_use` blocks, with `stop_reason` equal to `tool_use`. The model asked for them together. **How you run them is your choice**: all at the same time, one after another, or a mix. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

Your 11.1 `run_tools` runs them one after another. If three tools each wait 1 second for a slow API, the step spends 3 seconds on tools. Run at the same time, the step waits about as long as the slowest one. That is the whole idea. It cuts latency. It does not cut tokens. (Team advice.)

**When it is safe.** Independent read-only operations are usually safe to run in parallel. Tools with side effects, shared state or ordering needs may be better run one after another. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)) A **side effect** is a change to the outside world, such as creating a calendar event.

**The result format does not change.** Return one `tool_result` per `tool_use`, all in one user message, matched by `tool_use_id`, with every `tool_result` before any text. Sending a separate user message per result is wrong, and it reduces future parallel calls. If you skip a call, still return a `tool_result` for it with `is_error: true`. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**The switch.** Parallel tool use is on by default. You can turn it off with `disable_parallel_tool_use: true` **inside the `tool_choice` object**. It is not a top-level parameter. With type `auto`, the model then makes at most one call per response. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**The check.** Count the tool calls per assistant message that uses tools. If parallel tool use is working, the average is above 1.0. The docs page also gives stronger prompt wording to encourage parallel calls. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)) If your average is exactly 1.0, there is nothing to run in parallel, and this lever will show no effect on that agent.

### 3.5b Parallel model calls with asyncio (added 2026-11, deepening)

Lever 3 ran **tools** at the same time. You can also run several **model calls** at the same time, for example to answer 20 independent questions. This cuts wall-clock time. It does not cut tokens. A fan-out of N calls costs N times one call. (Team note.)

**Async from zero.** The terms below are plain-English glosses of the Python pages [asyncio-task](https://docs.python.org/3/library/asyncio-task.html) and [asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html). Topic 1.4 teaches them properly.

- A **coroutine** is the object you get when you call an `async def` function. Calling it does not run the body. It only prepares the work.
- `async def` defines such a function. Inside it you may use `await`.
- `await` means "wait here for this to finish, and let other work run while I wait".
- The **event loop** is the part of Python that runs coroutines and switches between them whenever one is waiting.
- `asyncio.run(main())` starts an event loop, runs the coroutine `main()` to the end, then closes the loop. It is the entry point. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))
- `asyncio.gather(a, b)` starts both coroutines and waits for both. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

```python
import asyncio

async def nap(name):
    await asyncio.sleep(1)           # waits 1 second, lets others run
    print(name, "done")

async def main():
    await asyncio.gather(nap("a"), nap("b"))   # both finish after about 1s, not 2s

asyncio.run(main())                  # the one entry point
```

Not run by the content team — you will run and verify it in the lab.

Label: learning prototype. This is the content team's own example. Time it yourself in the lab: if the two naps overlap, the total is about 1 second, not 2. That overlap is what every fan-out below relies on. It helps when the work is waiting (for an API reply). It does not speed up a calculation that keeps the CPU busy. (Team advice.)

**The async client.** `from anthropic import AsyncAnthropic`, then `await client.messages.create(...)` inside an `async def`, started with `asyncio.run(main())`. For better concurrency, install `pip install "anthropic[aiohttp]"` and pass `http_client=DefaultAioHttpClient()`, used as `async with AsyncAnthropic(...) as client`. ([python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Three asyncio tools you need.** All from the Python docs.

- `asyncio.Semaphore(value=1)` limits how many coroutines run a section at once. Use `async with sem:`. The counter never goes below zero, and `acquire()` blocks at zero. `BoundedSemaphore` raises `ValueError` if `release()` pushes the counter above its starting value. A semaphore is not thread-safe. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))
- `asyncio.gather(*aws, return_exceptions=False)`: by default the first exception propagates to the awaiter, and the other awaitables are **not** cancelled. They keep running. With `return_exceptions=True`, exceptions come back inside the result list. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `asyncio.TaskGroup` (Python 3.11 and later): when one task fails, the remaining tasks are cancelled and the exceptions are raised together as an `ExceptionGroup`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

Pick `gather(..., return_exceptions=True)` when each item should succeed or fail alone. Pick `TaskGroup` when one failure should stop the rest. (Team advice.)

**The `asyncio.run` trap.** `asyncio.run(coro, *, debug=None, loop_factory=None)` "cannot be called when another asyncio event loop is running in the same thread", and it "should ideally only be called once" as the main entry point. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html)) So never call `asyncio.run` inside an `async def`. Use `await`. This matters for Part 3, whose `run_tools` calls `asyncio.run`. If your agent already runs inside async code, use the async version shown after Part 3. The exact text of the exception is not on the Python docs page, so this lesson does not quote it.

**Fan-out pattern (our design, not from the docs).** Create one `AsyncAnthropic` client. Make `sem = asyncio.Semaphore(N)`. Wrap each call in `async with sem:`. Run with `asyncio.gather(*coros, return_exceptions=True)`. Start N small, for example 5. Raise it while you watch for 429s and the `anthropic-ratelimit-*-remaining` headers. Combine it with caching: send one request first and wait for it, then fan out the rest (section 3.3b).

Not covered: `asyncio.as_completed` and `Queue` worker pools were not opened for this topic.

### 3.5c Rate limits and client throttling (added 2026-11, deepening)

A fan-out meets the API's limits. Know them. All from [rate-limits](https://platform.claude.com/docs/en/api/rate-limits) unless noted.

- **Three measures per model class:** requests per minute (RPM), input tokens per minute (ITPM) and output tokens per minute (OTPM). Going over any one gives a 429 that says which limit. When the response has a `retry-after` header, wait that many seconds.
- **Token bucket.** Capacity is replenished continuously up to the maximum. It is not reset at fixed intervals. A limit of 60 RPM might be enforced as 1 request per second, so a short burst can trigger a 429.
- **Cache-aware ITPM.** For the default limits, `input_tokens` and `cache_creation_input_tokens` count toward ITPM. `cache_read_input_tokens` does **not**. The page's example: 2,000,000 ITPM with an 80 percent cache hit rate processes about 10,000,000 total input tokens per minute. OTPM counts only tokens actually generated. `max_tokens` does not count toward OTPM.
- **Example limits per model (Sonnet 5.5, Opus 5.5, Haiku 5.5).** Start tier: 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM. Build tier: 10,000 RPM, 5,000,000 ITPM, 1,000,000 OTPM. Scale tier: 13,000 RPM, 10,000,000 ITPM, 2,000,000 OTPM. Tiers are set automatically from usage history. Monthly spend caps are $500, $1,000 and $200,000. Your own limits are at `platform.claude.com/usage/limits` in the Console. New organisations may start in an Evaluation tier with lower limits.
- **Ramp limits.** After a sharp rise in usage, a 429 can occur even under the ITPM and OTPM limits. `error.details.error_code` is `ramp_limit_exceeded`. The advice: wait at least `retry-after`, hold traffic at the level that succeeds, raise it by at most one step per minute, start bulk jobs at a low rate and spread requests evenly. Cache reads do not count toward ramp limits. Message Batches is not subject to ramp limits.
- **Spend-cap 429.** A `rate_limit_error` with `error.details.error_code` of `enforced_spend_limit_reached` and **no** `retry-after` header. The SDK's automatic retries fail until access resumes (00:00 UTC on the first of the next month). A spend limit you set yourself returns HTTP 400 `invalid_request_error` instead.
- **Headers.** `retry-after`, and `anthropic-ratelimit-requests-`, `-tokens-`, `-input-tokens-` and `-output-tokens-` followed by `limit`, `remaining` or `reset`. Reset times are in RFC 3339. Token `remaining` is rounded to the nearest thousand.
- **Batch limits are separate.** The page says they are "shared across all models". They "include a requests per minute (RPM) limit to all API endpoints and a limit on the number of batch requests that can be in the processing queue at the same time". Values per tier (RPM / queue cap / per batch): Start 1,000 / 200,000 / 100,000; Build 2,000 / 300,000 / 100,000; Scale 4,000 / 500,000 / 100,000. (Page re-opened 2026-12-01.)

**What the SDK already does.** The Python SDK retries by default up to two times (three attempts in all) on connection errors, timeouts, 408, 409, 429 and 5xx. It follows an `x-should-retry` header if present, and waits per `retry-after` or a short exponential backoff. Set it with `Anthropic(max_retries=0)` (the default is 2) or `client.with_options(max_retries=5)`. The default request timeout is 10 minutes, and a timeout raises `APITimeoutError`. ([python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**Reading the headers.** Use `client.messages.with_raw_response.create(...)`, then `response.headers.get(...)` and `response.parse()`. ([python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) Not run for this lesson. Taken from the docs only.

**Throttle on tokens, not only requests (team advice).** Because ITPM counts uncached input, a fan-out of large prompts can hit ITPM long before RPM. Estimate the uncached tokens per call, and size N so that N times that stays under ITPM for a minute. Prefer the SDK's own retries plus a semaphore. Do not stack your own retry loop on top without a total time budget.

### 3.6 Lever 4: batch work

The **Message Batches API** processes many Messages requests **asynchronously**. That means you hand over the whole set, the API works through it in its own time, and you collect the results later. In exchange, all usage is charged at 50% of standard prices. Most batches finish in less than 1 hour. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

The facts you need. All are from [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing).

- **Shape.** Each request in a batch has a unique `custom_id` (it must match `^[a-zA-Z0-9_-]{1,64}$`) and a `params` object that holds normal Messages parameters.
- **Limits.** 100,000 requests or 256 MB per batch, whichever is reached first.
- **Time.** A batch expires if it is not complete within 24 hours. Results stay available for 29 days after creation.
- **Status.** `processing_status` starts as `in_progress` and becomes `ended` when all requests have finished. `request_counts` has `processing`, `succeeded`, `errored`, `canceled` and `expired`.
- **Four result types.** `succeeded` (the message is included). `errored` (invalid request or server error; not billed). `canceled` (the batch was canceled before sending; not billed). `expired` (24 hours passed before sending; not billed).
- **Not allowed in a batch request.** `stream: true`, `speed` (fast mode), `fallbacks`, and `max_tokens: 0`. Each request needs `max_tokens` of at least 1.
- **Late errors.** The parameters are validated asynchronously, so a bad request shows up only when the batch ends. The docs advise testing the request shape with the normal Messages API first.
- **Spend.** A batch can go slightly over the workspace spend limit.
- **Data retention.** The page lists zero-data-retention (ZDR) eligibility as "not-eligible".

**Where it fits.** Batch work is not suited to an interactive agent loop. It fits evaluations and bulk jobs. (Team advice.) The reason, in our own reasoning: each step of a tool loop needs the previous answer before it can send the next request, and a person or a program is usually waiting. A batch is for work where every request is known in advance and nobody is waiting.

**Batch and caching together.** The cache multipliers stack with the batch discount. Because a batch can take longer than 5 minutes, the docs tip is to use the 1-hour cache duration for shared context in batches. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

### 3.6b Batch in depth: cancel, results, partial retry, caching, prices (added 2026-11, deepening)

**Why the fit is not only "team reasoning".** Several batch rules come from the docs and make the fit clear. A batch does not allow `stream: true` or `speed`. Parameters are validated only when the batch ends. Results can come back in any order. A request can wait up to 24 hours. None of these suits a loop where a person waits for each step. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Cancel.** `client.messages.batches.cancel(MESSAGE_BATCH_ID)` (cURL: `POST /v1/messages/batches/$MESSAGE_BATCH_ID/cancel`). Right after, `processing_status` is `canceling`. Poll until it is `ended`. A canceled batch "might contain partial results for requests that were processed before cancellation". Unsent requests get the result type `canceled` and are not billed. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Results.** They come from `results_url` as `.jsonl`: one JSON object per line, `{"custom_id": ..., "result": {"type": "succeeded", "message": {...}}}`. Stream them with `client.messages.batches.results(id)` instead of downloading all at once. Results "can be returned in any order", so always match by `custom_id`. Batch results use the API version of the request that created the batch. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Partial retry.** The docs' result handling says an `errored` result with error type `invalid_request_error` means "Request body must be fixed before re-sending". Any other errored type "can be retried directly". `errored`, `canceled` and `expired` requests are not billed. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)) The docs give no ready recipe for retrying only the failures. This is our design: collect the `custom_id`s whose result is a non-validation `errored`, `expired` or `canceled`. Rebuild those requests from your own map of `custom_id` to params. Submit them as a new batch. Keep that map on disk, because results can arrive in any order and are kept for 29 days. Part 10 shows it.

**Caching inside a batch.** The discounts stack. But cache hits are best effort, because requests are processed asynchronously and concurrently. The docs say "Users typically experience cache hit rates ranging from 30 percent to 98 percent". To raise your hits: use identical `cache_control` blocks in every request, keep a steady stream of requests, share content, and use the 1-hour TTL. Pre-warming with `max_tokens: 0` is not allowed inside a batch. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) The batch page lists batch as available for tool search and all server tools, vision, multi-turn and extended thinking.

**Batch prices (50 percent of standard), per million tokens.** Sonnet 5.5: $1 input, $5 output. Opus 5.5: $2 input, $10 output. Haiku 5.5: $0.05 input and $0.25 output for prompts up to 100,000 tokens, and $0.25 and $1.25 above that. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

### 3.7 Three more latency levers, named for completeness

The latency page lists three more. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

- **A faster model.** For example Haiku 5.5 with `output_config={"effort": "low"}`. Model choice is topic 11.2.
- **Shorter prompt and shorter output.** This is lever 2.
- **Streaming.** It improves time to first token: the user sees text sooner. You measured TTFT in 11.1.

### 3.8 Fast mode and Priority Tier (added 2026-11, deepening)

**Fast mode.** Set `speed="fast"` on `client.messages.create(...)`. The docs promise "up to 2.5x higher output tokens per second at premium pricing". The benefit is output tokens per second (OTPS), "not time to first token (TTFT)". It is available on Fable 5.2, Mythos 5.2 and Opus 5.5. It is a research preview on Opus 5. On Opus 4.8 it was scheduled for removal on November 30, 2026; that date has passed, so check the fast-mode page before using it on Opus 4.8. Opus 5.5 fast costs $8 input and $40 output per million tokens (standard is $4 and $20). It is not available with the Batch API or a Priority Tier commitment. It has its own rate limits with `anthropic-fast-*` headers. `usage.speed` shows `"fast"` or `"standard"`. A failed fast request (429 or 529) is an error, and falling back to standard speed is a cache miss. On Opus 5 it also needs the beta header `fast-mode-2026-02-01`. The page's "Required beta headers" table lists only Opus 5 (earlier readings also listed Opus 4.8; that is now historical). Opus 5.5, Fable 5.2 and Mythos 5.2 do not need it. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

Our advice: it mainly helps long outputs. Measure OTPS and wall-clock time yourself. It costs 2x on Opus 5.5.

**Priority Tier is legacy.** The docs say: "Priority Tier capacity commitments are no longer available for purchase." Existing commitments work until contract end. `service_tier` accepts `"auto"` (the default) or `"standard_only"`, and `usage.service_tier` reports what was used. It is not supported on Opus 5.5, Opus 5, Sonnet 5.5, Sonnet 5, Haiku 5.5, Fable 5.2 or Fable 5.1. So it is not a lever to plan around for current models. ([service-tiers](https://platform.claude.com/docs/en/api/service-tiers))

### 3.9 Application-level response caching: not verified (added 2026-11, deepening)

This is a different thing from prompt caching. You keep your own store (a dictionary or Redis) of whole answers and skip the API call on a repeat. **No official source was found for it**, so nothing here is a documented fact. This is team judgement only.

- A cache keyed on a hash of the full normalised request (model, system, tools, messages, parameters) is safe. A hit saves 100 percent of that call.
- A **semantic** cache (embedding similarity) can return a wrong answer for a near-duplicate question. Measure its false-hit rate before you use one.
- Never share cache entries across users or tenants.

---

## 4. Architecture and execution flow

### Diagram 1: the optimisation cycle

```mermaid
flowchart TD
    A[Baseline: the 11.1 report<br/>same tasks, same model, several trials] --> B[Pick ONE lever<br/>use the step rows to choose it]
    B --> C[Write down the expected effect<br/>cost, latency or both]
    C --> D[Apply the change]
    D --> E[Re-measure: same task set,<br/>same model, same number of trials]
    E --> F[Quality check: run the 9.x evaluation set]
    F --> G{Cost or latency better<br/>AND quality held?}
    G -- yes --> H[Keep the change. Save the report.<br/>It is the new baseline]
    G -- no --> I[Revert the change. Record why]
    H --> B
    I --> B
```

### Diagram 2: where each lever acts on one agent step

```text
              ONE REQUEST (resent on every step)                      what you can do
  +----------------------------------------------------+
  | tools        (stable)                               |  \  CACHING: store this prefix once,
  | system       (stable)   <-- cache breakpoint here   |  /  read it cheaply on later steps
  +----------------------------------------------------+
  | messages     (grows each step)                      |     TRIMMING: smaller tool results,
  |   user task                                         |     clear old tool results,
  |   assistant: tool_use A, tool_use B                 |     shorter output
  |   user: tool_result A, tool_result B                |
  +----------------------------------------------------+
            |
            v
  model replies: tool_use A + tool_use B in one turn    -->   PARALLEL: run A and B at the
            |                                                 same time, return both results
            v                                                 in ONE user message
  your code runs the tools

  Whole request not urgent, and known in advance?       -->   BATCH: send many requests
                                                              together at 50% price
```

### Step by step

1. **Read the baseline.** Open `baseline_report.json` from 11.1. Look at the step rows, not only the totals.
2. **Find the largest waste.** Three patterns point to three levers. (Team advice.)
   - The `input` column is large on every step and is the same block each time. That points to caching.
   - The `input` column grows fast from step to step. That points to trimming tool results.
   - The `tool_s` column is large, and steps have more than one tool call. That points to parallel work.
   - The job is a bulk job that nobody waits for. That points to batch.
3. **Write down what you expect** before you change anything. For example: "caching should lower cost per task and leave the step count unchanged". A prediction makes a surprising result visible.
4. **Apply one change.**
5. **Confirm the mechanism worked**, with the API's own evidence. For caching: non-zero `cache_read_input_tokens`. For context editing: entries in `context_management.applied_edits`. For parallel work: more than 1.0 tool calls per tool-using message. For batch: `request_counts`. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing), [parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use), [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
6. **Re-measure.** Same task set, same model, same number of trials. Save the report under a new file name.
7. **Check quality.** Run your evaluation set. A cheaper agent that fails more tasks is not an improvement. (Team advice.)
8. **Compare and decide.** Report the change in median cost and median latency per task, with the trial counts. Keep the change or revert it.
9. **Repeat with the second lever**, starting from the new baseline.

### What happens inside a cached agent run

This walk explains the numbers you will see. It follows from the TTL and usage facts above. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

1. **Step 1 of trial 0.** Nothing is cached yet. The API writes the prefix. `cache_creation_input_tokens` is large, and this step costs more than in the baseline.
2. **Step 2 of trial 0.** The prefix is identical, and under 5 minutes have passed. The API reads it. `cache_read_input_tokens` is large and `cache_creation_input_tokens` is 0. The read also resets the 5-minute clock at no cost.
3. **Step 1 of trial 1.** If it starts within 5 minutes, even this first step reads the cache that trial 0 wrote.
4. **So your trials are not alike.** Trial 0 starts "cold" and later trials start "warm". Say in your report which one each number comes from. This is our own reasoning from the TTL rule. Confirm it in your step rows.

### Diagram 3: a cached fan-out under rate limits (added 2026-11, deepening)

```mermaid
flowchart TD
    A[N independent questions<br/>one shared cached prefix] --> B[Send ONE request, wait for its response]
    B --> C[Cache entry now readable<br/>cache_creation_input_tokens above 0]
    C --> D[Semaphore of size K<br/>K requests in flight]
    D --> E{Response}
    E -- success --> F[Read usage:<br/>cache_read_input_tokens above 0]
    E -- 429 --> G[SDK retries, honouring retry-after<br/>up to max_retries]
    G --> E
    E -- other error --> H[Kept in result list<br/>return_exceptions=True]
    F --> I[Report hit rate, cost, wall-clock]
    H --> I
```

### What happens inside a compaction (added 2026-11, deepening)

This walk follows the on-demand and threshold facts in section 3.4b.

1. **The history grows.** Each step adds tool results and replies. Input tokens climb.
2. **A compaction fires.** On demand, you send a `compaction={"type": "summarize"}` request. At a threshold, the API fires it when input tokens pass `trigger`.
3. **An extra sampling step runs.** Claude writes a summary. It is billed and rate-limited. It shows in `usage.iterations`.
4. **A `compaction` block comes back.** On demand, `stop_reason` is `"compaction"` and the response holds only the block. At a threshold, the block is included in the normal response.
5. **You swap the history.** On demand, `messages` becomes the block plus any messages after the summarised ones. At a threshold, you append the full `response.content`, and the API drops everything before the last block.
6. **The cache prefix changes once.** The messages part of the prompt is new, so the old messages cache is gone. A breakpoint at the end of the system prompt keeps `tools` and `system` cached. You may add `cache_control` to the compaction block to cache the summary.
7. **Later requests carry one block, and cost nothing extra for it.**

---

## 5. Small working example

The example applies two optimisations to the 11.1 agent and measures each: caching (Parts 1 and 2) and parallel tool execution (Part 3). Part 4 compares two report files. Parts 5 and 6 show batch work as a separate script.

Setup: Python 3.10 or later, `pip install anthropic`, and `ANTHROPIC_API_KEY` in the environment. ([PyPI: anthropic](https://pypi.org/project/anthropic/), [parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)) Parts 1 to 3 are edits to your `cost_report.py` from 11.1.

### Part 1 — a cacheable prefix, with a switch (learning prototype)

```python
# Add near the top of cost_report.py.
with open("calendar_policy.txt") as f:
    POLICY = f.read()   # long, FIXED text: no dates, no run IDs

CACHED = False          # False = baseline run, True = cached run

def system_blocks(cached):
    policy_block = {"type": "text", "text": POLICY}
    if cached:
        policy_block["cache_control"] = {"type": "ephemeral"}
    return [
        {"type": "text", "text": "You are a calendar assistant. Follow the policy below."},
        policy_block,
    ]

def call_model(messages):
    return client.messages.create(
        model=MODEL, max_tokens=1024, tools=tools,
        system=system_blocks(CACHED), messages=messages,
    )

# In run_task, replace the client.messages.create(...) call with:
#     response = call_model(messages)
# Then save each run under its own name: "baseline_report.json" when CACHED is
# False, "cached_report.json" when CACHED is True.
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample "explicit cache breakpoint on a large system block". What we changed: the model (through the `MODEL` constant from 11.1, `claude-sonnet-5-5`), the system text, the `tools` parameter, and we wrapped the call in a function with an on/off switch. Source: [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)

**What each important part does**

- `calendar_policy.txt` is a file you write: a long, fixed set of rules for the assistant. It must take the prefix above the model's minimum, which is 512 tokens for Sonnet 5.5. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) Count it with the token counter from 2.6 before you trust it.
- `system` is a list of two text blocks, as in the docs sample. The short first block is the role. The long second block is the policy.
- `"cache_control": {"type": "ephemeral"}` on the second block is the breakpoint. It sits on the last block that stays identical across requests. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Because the hierarchy is `tools`, then `system`, then `messages`, the `tools` list comes before this breakpoint in the prefix. So a change to any tool definition invalidates this cache. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `CACHED` is the "one thing" you change. **The baseline run uses the same long system prompt with no `cache_control`.** If the baseline had no policy at all, you would be comparing two different agents.
- The conversation history after the breakpoint is not cached by this code. It is still paid at the normal input price on every step. Automatic caching (one top-level `cache_control` field) moves the breakpoint forward as the conversation grows. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) Part 7 below shows the automatic form.

### Part 2 — prove the cache was used (learning prototype)

```python
def cache_check(runs):
    """Print, per trial, how much input was written to and read from the cache."""
    for rows in runs:
        written = sum(r["cache_write"] for r in rows)
        read = sum(r["cache_read"] for r in rows)
        plain = sum(r["input"] for r in rows)
        total = written + read + plain
        print(f"{rows[0]['task_id']} trial {rows[0]['trial']}: "
              f"total input {total}, written {written}, read {read}, uncached {plain}")
        if written == 0 and read == 0:
            print("  NOT CACHED: is the prefix below the model's minimum?")

cache_check(runs)   # call it after report(runs)
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. It uses the row keys from 11.1's `step_row` and the usage rules from [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching).

**What each important part does**

- `total = written + read + plain` is the rule "total input is the three input fields added together". ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) Total input should be about the same in the baseline and the cached run. Only its split changes.
- The `NOT CACHED` line catches the silent failure. If both cache fields are 0, the prompt was not cached, usually because it was below the minimum. No error is raised, so you must check. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Expect trial 0 to show a large `written` and later trials a large `read`, as section 4 explains.
- The `cost_usd` in each row already prices writes and reads separately, because 11.1's `cost_of` does. It treats every write as a 5-minute write. That is correct here, because this breakpoint uses the default TTL.

### Part 3 — run one turn's tools at the same time (learning prototype)

```python
import asyncio
import json

# Two edits to 11.1 first, so the evidence rule (tool calls per tool-using message) works:
#  1. step_row(..., tool_s, tool_calls=0): add the argument and the key "tool_calls": tool_calls
#  2. in run_task, after run_tools, pass tool_calls=sum(b.type == "tool_use" for b in response.content)
#     to step_row. Then average the "tool_calls" of rows where it is above 0.

# Tools with no side effects. You need at least two, or no turn can hold two parallel calls.
# The second name below is a placeholder: use your agent's own second read-only tool.
READ_ONLY = {"list_calendar_events", "your_second_read_only_tool"}
PARALLEL = False                       # False = baseline, True = parallel run

async def run_one(block):
    try:
        out = await asyncio.to_thread(run_tool, block.name, block.input)
        return {"type": "tool_result", "tool_use_id": block.id,
                "content": json.dumps(out)}
    except Exception as exc:
        return {"type": "tool_result", "tool_use_id": block.id,
                "content": str(exc), "is_error": True}

async def run_all(calls):
    return list(await asyncio.gather(*(run_one(b) for b in calls)))

def run_tools(content):   # same name as in 11.1, so run_task is unchanged
    calls = [b for b in content if b.type == "tool_use"]
    if PARALLEL and all(b.name in READ_ONLY for b in calls):
        return asyncio.run(run_all(calls))                 # at the same time
    return [asyncio.run(run_one(b)) for b in calls]        # one after another
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. The docs mention `asyncio.gather` only as one option for running tool calls concurrently and give no code for it. The result format follows [parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use).

**What each important part does**

- `asyncio.gather(...)` starts several pieces of work and waits until all of them have finished. It returns their results in the same order as the calls. `asyncio.to_thread(...)` runs an ordinary function, here `run_tool`, in the background so that others can run while it waits. These two descriptions are the content team's own gloss. Topic 1.4 teaches async code fully.
- `run_one` builds exactly one `tool_result` for one `tool_use` block, with the matching `tool_use_id`. A failing tool becomes a result with `is_error: True` instead of an exception, so every call still gets its result. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- `run_tools` returns one list. The 11.1 loop puts that list into **one** user message. That is the required format. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- `READ_ONLY` is the safety rule from the docs turned into code: only independent read-only tools run together. If a turn includes `create_calendar_event`, which has a side effect, the whole turn runs one after another. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- `PARALLEL` is the one thing you change between the two runs.
- 11.1 already places a clock around `run_tools`, so the effect appears in the `tool_s` column with no other change.

**Two conditions before this can show any effect**

- **The tools must take time.** The 2.2 stub tools return at once, so `tool_s` is near zero either way. For the experiment, add a fixed delay such as `time.sleep(1)` inside each stub, in both runs, to stand in for a slow API. Say so in your report: the delay is made up.
- **The model must ask for several tools in one turn.** Count tool calls per tool-using message. If the average is 1.0, nothing ran in parallel. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)) Use a task that needs two independent lookups, and an agent with at least two read-only tools.

**If your agent already runs inside async code (added 2026-11, deepening).** `run_tools` above calls `asyncio.run`, which cannot be called while another event loop is running in the same thread ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html)). Do not call it from an `async def`. Make the function async and `await` instead. The branch below is the content team's own code:

```python
async def run_tools_async(content):   # call as: results = await run_tools_async(content)
    calls = [b for b in content if b.type == "tool_use"]
    if PARALLEL and all(b.name in READ_ONLY for b in calls):
        return await run_all(calls)                        # at the same time
    return [await run_one(b) for b in calls]               # one after another
```

Not run by the content team — you will run and verify it in the lab.

Label: learning prototype. Keep one `asyncio.run(...)` at the program's entry point only.

### Part 4 — compare two reports (learning prototype)

```python
import json
import statistics

def load(path):
    with open(path) as f:
        data = json.load(f)
    per_task = {}
    for rows in data["runs"]:
        t = per_task.setdefault(rows[0]["task_id"], {"cost": [], "secs": []})
        t["cost"].append(sum(r["cost_usd"] for r in rows))
        t["secs"].append(sum(r["model_s"] + r["tool_s"] for r in rows))
    return data, per_task

def compare(before_path, after_path):
    b_meta, before = load(before_path)
    a_meta, after = load(after_path)
    assert b_meta["model"] == a_meta["model"], "different models"
    assert b_meta["task_set"] == a_meta["task_set"], "different task sets"
    for task in before:
        c0, c1 = statistics.median(before[task]["cost"]), statistics.median(after[task]["cost"])
        s0, s1 = statistics.median(before[task]["secs"]), statistics.median(after[task]["secs"])
        print(f"{task}: trials {len(before[task]['cost'])} vs {len(after[task]['cost'])} | "
              f"median cost ${c0:.6f} -> ${c1:.6f} ({(c1 - c0) / c0:+.0%}) | "
              f"median latency {s0:.2f}s -> {s1:.2f}s ({(s1 - s0) / s0:+.0%})")

compare("baseline_report.json", "cached_report.json")
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. It reads the file shape that 11.1's Part 4 saves.

**What each important part does**

- `load` rebuilds one cost and one latency per trial from the step rows, grouped by task. This is 11.1's Level 2 roll-up.
- The two `assert` lines refuse to compare runs made with different models or different task sets. Such a comparison would mean nothing.
- The `print` line reports the median before, the median after and the percentage change, for cost and for latency. It also shows the trial counts, because a median over 3 trials is a weak number.
- A negative percentage is a saving. A positive one means the change made things worse. Report it either way.
- **What it leaves out:** quality. Run your evaluation set on both variants and put the pass rate next to these numbers. (Team advice.)

### Part 5 — a bulk job as a batch (learning prototype)

This is a separate script. It is not the agent loop. It sends 10 fixed, independent questions as one batch.

```python
import anthropic
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
QUESTIONS = [
    "In 2 sentences: what is a calendar clash?",
    "In 2 sentences: what is a recurring event?",
    # ... 8 more fixed questions
]

message_batch = client.messages.batches.create(
    requests=[
        Request(
            custom_id=f"question-{i}",
            params=MessageCreateParamsNonStreaming(
                model=MODEL,
                max_tokens=300,
                messages=[{"role": "user", "content": question}],
            ),
        )
        for i, question in enumerate(QUESTIONS)
    ]
)
print(message_batch)   # note the batch ID that is printed
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample "create a batch". What we changed: added `import anthropic` (the page's snippet omits it), the model, `max_tokens`, and we build the requests from a list instead of writing two by hand. Source: [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)

**What each important part does**

- `client.messages.batches.create(requests=[...])` creates the batch. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- Each `Request` has a `custom_id` and a `params`. The `custom_id` is how you match a result to its question later, so it must be unique. `question-0` fits the allowed pattern of letters, digits, underscore and hyphen, 1 to 64 characters. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `params` holds normal Messages parameters, the same ones you pass to `client.messages.create`. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `max_tokens=300` is at least 1, as a batch request requires. There is no `stream=True`, which a batch does not allow. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- "In 2 sentences" limits the output by sentences, not by `max_tokens`. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))
- Before you send the batch, send **one** of these requests through the normal Messages API. Batch parameters are validated only when the batch ends, so a mistake in the shape would otherwise cost you the whole wait. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

### Part 6 — poll, read the results, price them (learning prototype)

This continues the script from Part 5. It also needs `PRICES` and `cost_of` from 11.1.

```python
import time

MESSAGE_BATCH_ID = "msgbatch_..."   # paste the ID printed by Part 5
t0 = time.perf_counter()
while True:
    message_batch = client.messages.batches.retrieve(MESSAGE_BATCH_ID)
    if message_batch.processing_status == "ended":
        break
    print(f"Batch {MESSAGE_BATCH_ID} is still processing...")
    time.sleep(60)
print(message_batch.request_counts, "waited s:", time.perf_counter() - t0)

batch_cost = 0.0
for result in client.messages.batches.results(MESSAGE_BATCH_ID):
    outcome = result.result
    match outcome.type:
        case "succeeded":
            # 0.5 = the batch discount: all usage at 50% of standard prices
            batch_cost += cost_of(outcome.message.usage, PRICES[MODEL]) * 0.5
        case "errored":
            if outcome.error.error.type == "invalid_request_error":
                print(f"Validation error {result.custom_id}")   # fix the request first
            else:
                print(f"Server error {result.custom_id}")       # can be retried directly
        case "expired":
            print(f"Request expired {result.custom_id}")
        case "canceled":
            print(f"Request canceled {result.custom_id}")   # not billed
print(f"batch cost ${batch_cost:.6f}")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs samples for polling and for reading results. What we changed: the batch ID is one constant used in both places, and we added the wall-clock timer, the `request_counts` print and the cost sum. Source: [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)

**What each important part does**

- `client.messages.batches.retrieve(...)` fetches the batch's current state. The loop **polls**: it asks again every 60 seconds until `processing_status` is `ended`. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `request_counts` shows how many requests ended in each state. Read it before you trust any total. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `client.messages.batches.results(...)` streams the results one at a time. `result.custom_id` tells you which question each one answers. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `match outcome.type` branches on the result type. Only `succeeded` results carry a message and are billed. `errored` and `expired` results are not billed. The docs sample has no branch for `canceled`; we added one, because a canceled batch produces that result type. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `* 0.5` applies the batch discount. `cost_of` knows only standard prices, so without this line your batch cost would be double the real one. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `outcome.message.usage` is our assumption about the attribute name. The docs say a `succeeded` result includes the message, but the docs' reference code does not show the attribute. Print one `outcome` first and check.
- "waited s" is the batch **turnaround**: the time from when you started polling until the batch ended. It is not comparable with interactive latency. Report it as its own number. The 60-second sleep also means it is only accurate to the minute.

**How to measure the batch effect.** Send the same 10 questions one by one through `client.messages.create`, sum `cost_of` for each, and time the whole run. Then compare cost and total wall-clock time with the batch. The expected direction is lower cost and longer wait. Your measurement decides the size.

### Part 7 — automatic caching, hit rate and cache diagnostics (learning prototype) (added 2026-11, deepening)

```python
import anthropic

client = anthropic.Anthropic()
SYSTEM = open("calendar_policy.txt").read()   # long, FIXED text, above 512 tokens
messages = []
prev_id = None                                # None on turn 1 opts in to diagnostics

def hit_rate(u):
    read = u.cache_read_input_tokens or 0
    total = read + (u.cache_creation_input_tokens or 0) + u.input_tokens
    return read / total if total else 0.0

for turn, q in enumerate(["Summarise rule 1.", "Now rule 2.", "Now rule 3."]):
    messages.append({"role": "user", "content": q})
    response = client.beta.messages.create(
        model="claude-sonnet-5-5",
        max_tokens=1024,
        cache_control={"type": "ephemeral"},   # automatic: one top-level field
        system=SYSTEM,
        messages=messages,
        diagnostics={"previous_message_id": prev_id},
    )
    print(f"turn {turn + 1}: hit rate {hit_rate(response.usage):.0%}")
    d = response.diagnostics
    if d is not None and d.cache_miss_reason is not None:
        print("  miss:", d.cache_miss_reason.type)
    messages.append({"role": "assistant", "content": response.content})
    prev_id = response.id
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs samples for automatic caching and for cache diagnostics. What we changed: the model (`claude-sonnet-5-5`), the system text from a file, `import anthropic` (the docs snippets omit it), and the added `hit_rate` function. The `or 0` guards are ours. Sources: [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [cache-diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics)

**What each important part does**

- `cache_control={"type": "ephemeral"}` at the top level turns on automatic caching. The breakpoint moves forward each turn, so turn 2 reads the earlier turns and writes only the new ones. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `client.beta.messages.create` with `diagnostics=` is the diagnostics call. `previous_message_id` is the id of the last response. ([cache-diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics))
- `hit_rate` is the formula from section 3.3c. Expect turn 1 low and later turns high. If turn 2 is low, read `cache_miss_reason.type`.
- Appending `response.content` as-is keeps history appended, not re-serialised. Editing old messages would show `messages_changed`.
- This is the same lever as Part 1, now with the breakpoint following the conversation. Measure it as its own change.

### Part 8 — a cached fan-out with a semaphore (learning prototype) (added 2026-11, deepening)

```python
import asyncio
from anthropic import AsyncAnthropic

client = AsyncAnthropic()
MODEL = "claude-sonnet-5-5"
SYSTEM = [{"type": "text", "text": open("calendar_policy.txt").read(),
           "cache_control": {"type": "ephemeral"}}]
QUESTIONS = [f"In 2 sentences: what does rule {i} mean?" for i in range(1, 21)]

async def ask(sem, question):
    async with sem:                                  # at most K calls in flight
        return await client.messages.create(
            model=MODEL, max_tokens=300, system=SYSTEM,
            messages=[{"role": "user", "content": question}])

async def main(k=5):
    sem = asyncio.Semaphore(k)
    first = await ask(sem, QUESTIONS[0])             # wait: warms the cache
    rest = await asyncio.gather(*(ask(sem, q) for q in QUESTIONS[1:]),
                                return_exceptions=True)
    for r in [first, *rest]:
        if isinstance(r, Exception):
            print("FAILED:", type(r).__name__)
        else:
            print("read", r.usage.cache_read_input_tokens,
                  "written", r.usage.cache_creation_input_tokens)

asyncio.run(main())                                  # the only asyncio.run
```

Not run by the content team — you will run and verify it in the lab.

The shape is built on the docs' async client sample ([python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)). The semaphore, `gather` and the warm-first step are the content team's own design.

**What each important part does**

- `AsyncAnthropic` and `await client.messages.create(...)` are the async client. The SDK's default retries still apply, so a 429 is retried and honours `retry-after`. ([python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- `asyncio.Semaphore(k)` with `async with sem:` caps calls in flight. Start with `k=5`, then raise it while you watch 429s.
- The first `await ask(...)` finishes before the fan-out. The docs say a cache entry only becomes available after the first response starts. So the other 19 calls can read it. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- `return_exceptions=True` keeps failures in the list, so one bad call does not hide the others. Without it, the first exception propagates and the other calls keep running. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `asyncio.run(main())` is called once, at the entry point, and `main` uses `await`. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))
- To measure it: run the same 20 questions in a plain loop, then this version. Compare wall-clock time and total cost. Expect lower time, and a cost that is the same or lower (with the cache). Your measurement decides.

### Part 9 — threshold compaction and the true token count (learning prototype) (added 2026-11, deepening)

```python
import anthropic

client = anthropic.Anthropic()
messages: list[dict] = []

def chat(user_message: str) -> str:
    messages.append({"role": "user", "content": user_message})
    response = client.beta.messages.create(
        betas=["compact-2026-01-12"],
        model="claude-sonnet-5-5",
        max_tokens=4096,
        messages=messages,
        context_management={
            "edits": [{
                "type": "compact_20260112",
                "trigger": {"type": "input_tokens", "value": 50000},  # minimum allowed
            }]
        },
    )
    messages.append({"role": "assistant", "content": response.content})
    kinds = [b.type for b in response.content]
    print("blocks:", kinds, "| iterations:", response.usage.iterations)
    return next((b.text for b in response.content if b.type == "text"), "")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample "threshold compaction, multi-turn chat". What we changed: the model, the trigger (the docs sample uses 100,000; the docs say the value must be at least 50,000), and the print of block types and `usage.iterations`. Source: [compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold)

**What each important part does**

- `betas=["compact-2026-01-12"]` and the `compact_20260112` edit turn it on. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))
- `messages.append({"role": "assistant", "content": response.content})` keeps the compaction block, which the API needs on the next request. The API drops everything before the last block.
- `response.usage.iterations` is where the true billed usage is. The docs say to sum its entries. The source page does not show the attribute names inside each entry, so print one entry first and read it. Do not sum the top-level fields.
- To see compaction fire in a small lab, you need a conversation above the trigger. That costs tokens. Keep the lab short, and watch the spend.
- Cached prefix: after a compaction, expect a cache write. Compare `cache_creation_input_tokens` before and after.

### Part 10 — cancel a batch and retry only the failures (learning prototype) (added 2026-11, deepening)

```python
import anthropic
from anthropic.types.message_create_params import MessageCreateParamsNonStreaming
from anthropic.types.messages.batch_create_params import Request

client = anthropic.Anthropic()
MODEL = "claude-sonnet-5-5"
BATCH_ID = "msgbatch_..."                      # the batch from Part 5
# Our own map, saved to disk when the batch was made: custom_id -> question text
by_id = {f"question-{i}": q for i, q in enumerate(QUESTIONS)}

# To stop a batch early:  client.messages.batches.cancel(BATCH_ID)  (then poll for "ended")

retry_ids = []
for result in client.messages.batches.results(BATCH_ID):
    outcome = result.result
    if outcome.type == "succeeded":
        continue
    if outcome.type == "errored" and outcome.error.error.type == "invalid_request_error":
        print("fix the request body first:", result.custom_id)   # not retryable as is
    else:                                       # other errored, expired, canceled
        retry_ids.append(result.custom_id)

if retry_ids:
    retry = client.messages.batches.create(requests=[
        Request(custom_id=cid, params=MessageCreateParamsNonStreaming(
            model=MODEL, max_tokens=300,
            messages=[{"role": "user", "content": by_id[cid]}]))
        for cid in retry_ids])
    print("retry batch:", retry.id)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs samples for result handling and for cancel. The retry loop is the content team's design, because the docs give no recipe. Sources: [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)

**What each important part does**

- `invalid_request_error` results need a fixed body before they are re-sent. Every other non-succeeded result can go in a new batch. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `errored`, `canceled` and `expired` requests were not billed, so resending them does not pay twice. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- `by_id` is why you keep your own map. Results come back in any order and are matched only by `custom_id`.
- `retry.id` is a new batch. Poll it as in Part 6.
- If the batch was canceled, results processed before the cancel are still `succeeded` and billed. Only the unsent ones are `canceled`.
- `outcome.error.error.type` follows the docs' sample. Print one errored outcome in the lab to confirm its shape.

### Part 11 — clear old thinking and old tool results in one request (learning prototype) (added 2026-11, deepening)

```python
import anthropic

client = anthropic.Anthropic()

response = client.beta.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=16000,
    messages=[{"role": "user", "content": "Search for the latest developments in "
               "quantum error correction and summarize the key breakthroughs."}],
    tools=[{"type": "web_search_20250305", "name": "web_search", "max_uses": 5}],
    betas=["context-management-2025-06-27"],
    context_management={
        "edits": [
            {"type": "clear_thinking_20251015",
             "keep": {"type": "thinking_turns", "value": 2}},
            {"type": "clear_tool_uses_20250919",
             "trigger": {"type": "input_tokens", "value": 50000},
             "keep": {"type": "tool_uses", "value": 5}},
        ]
    },
)
print(response.context_management)   # applied_edits is empty until a trigger is reached
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample "clearing thinking plus tool results". What we changed: the model (`claude-sonnet-5-5` instead of `claude-opus-5-5`), `import anthropic`, line breaks, and the final `print`. Source: [context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)

**What each important part does**

- `client.beta.messages.create` with `betas=["context-management-2025-06-27"]` turns context editing on. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- `clear_thinking_20251015` with `keep` of 2 `thinking_turns` keeps the last two turns of thinking and clears older ones. It is listed **first**, as the docs require when it is combined with tool clearing. Clearing thinking invalidates the cache where it occurs.
- `clear_tool_uses_20250919` with `trigger` of 50,000 input tokens waits until the prompt reaches that size. Then it clears old tool results and keeps the 5 most recent tool uses.
- `web_search` with `max_uses: 5` is a server tool that makes the history grow, so there is something to clear.
- A single short request like this one will probably never reach 50,000 input tokens. Then nothing is cleared and `applied_edits` is empty. That is not a bug (mistake 12). To see an edit fire, lower `trigger` or run a longer loop, and watch the cost.
- To preview an edit without a billed call, pass the same `context_management` to `count_tokens` and compare `input_tokens` with `context_management.original_input_tokens`.

### Part 12 — tool search with deferred tools (learning prototype) (added 2026-11, deepening)

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-sonnet-5-5",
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
                "properties": {"query": {"type": "string"}},
                "required": ["query"],
            },
            "defer_loading": True,
        },
    ],
)
print([b.type for b in response.content])
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample "tool search with deferred tools". What we changed: the model, `import anthropic`, we dropped the `file_types` property from `search_files` to keep it short, and the final `print` shows block types instead of the whole response. Source: [tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool)

**What each important part does**

- The first entry in `tools` is the search tool. It is never deferred.
- `"defer_loading": True` on `get_weather` and `search_files` keeps their definitions out of the model's up-front context. The model finds them with the search tool when it needs them. You still send every full definition on every request. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))
- The docs say at least one tool must have `defer_loading=false` (else a 400), and recommend keeping the 3 to 5 most-used tools non-deferred. Here the search tool is the one non-deferred entry. In a real agent, also keep your most-used tools non-deferred.
- This example has only two small tools, so it would save almost nothing. The docs say to skip tool search with fewer than 10 tools. It shows the shape only.
- Neither deferred tool may carry `cache_control` (a 400).
- The response will hold extra blocks for the search itself (ids starting `srvtoolu_`). Never send a `tool_result` for those ids.
- To measure it: send the same request with the two tools not deferred and compare `usage.input_tokens`. With a handful of tools you will see little change. The docs' saving claim is for large tool sets (a five-server setup of about 55k tokens).

### Part 13 — effort and stop sequences, reading `stop_reason` (learning prototype) (added 2026-11, deepening)

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-haiku-5-5", max_tokens=300,
    output_config={"effort": "low"}, stop_sequences=["END"],
    messages=[{"role": "user", "content": "List 3 calendar rules, then write END."}],
)
print(response.stop_reason, response.stop_sequence, response.usage.output_tokens)
# "stop_sequence" + "END" = clean stop; "max_tokens" = your limit cut it off
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own two-line call, built from the effort page and the stop-reasons page. Sources: [effort](https://platform.claude.com/docs/en/build-with-claude/effort), [handling-stop-reasons](https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons)

**What each important part does**

- `output_config={"effort": "low"}` asks for the most efficient output (fewer and terser tool calls too). Effort is "a behavioral signal, not a strict token budget", so it may not shorten this answer. Measure `output_tokens` against a run without it.
- `stop_sequences=["END"]` stops the model when it writes `END`. Then `stop_reason` is `"stop_sequence"` and `stop_sequence` is `"END"`.
- If `stop_reason` is `"max_tokens"`, your own `max_tokens` limit cut the output. This is the blunt cut the latency page warns about.
- If you change `effort` between requests of one cached conversation, the cache can be invalidated. Hold it constant.

---

## 6. Real-world use

**The report is the deliverable**

A production team does not say "we added caching". It shows a table like this one, filled with its own measurements. The cells are left empty here on purpose: no source this lesson used gives measured speed-ups, so this lesson gives none.

| Variant | Trials | Median cost per task | Median latency per task | p95 latency | Eval pass rate | Evidence the mechanism worked |
|---|---|---|---|---|---|---|
| Baseline | | | | | | — |
| + caching | | | | | | cache read tokens > 0 |
| + parallel tools | | | | | | tool calls per tool-using message > 1.0 |

The shape of this table is team advice.

**Caching in production**

- The prefix is designed for it: tool definitions and system prompt first, with timestamps and per-run IDs kept out of the cached part. (Team advice.)
- Teams choose the TTL from the traffic pattern. Requests that arrive more than 5 minutes apart never hit a 5-minute cache. The 1-hour TTL costs 2x on the write instead of 1.25x. When both TTLs are used in one request, the 1-hour entries must come before the 5-minute entries. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Pre-warming** writes the cache before the first real request. You send `max_tokens: 0` with the breakpoint on the shared prefix. The response has empty `content`, `stop_reason: "max_tokens"`, and no output tokens are billed. It is rejected with `invalid_request_error` when used with streaming, extended thinking, structured outputs, forced `tool_choice`, or inside a batch. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- A breakpoint looks back at most 20 block positions. In a long conversation with many blocks, one breakpoint may not find an older cache entry. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Platform differences matter. Automatic caching returns a 400 error on Amazon Bedrock (`bedrock-runtime`). Automatic caching uses one of the 4 breakpoint slots, so it gives a 400 if you already have 4 explicit breakpoints, or if the last block has a different TTL. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Trimming in production**

- Trimming at the source comes first, as you learned in 8.1.
- When context editing is used with caching, `clear_at_least` is set so that a clearing is worth the cache it destroys. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- `exclude_tools` protects the results the agent must keep seeing. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- The quality check matters most here. Trimming can drop information the agent still needs. (Team advice.)

**Parallel work in production**

- Each tool is classed as read-only or as having side effects, and only the first class runs concurrently. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- The team tracks the average tool calls per tool-using message as a health number. If it falls to 1.0, check that all results go back in one user message. Separate messages per result reduce future parallel calls. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**Batch work in production**

- Typical uses are evaluation runs and bulk jobs. (Team advice.)
- The code handles all four result types and retries only what can be retried. A validation error must be fixed before it is sent again. A server error can be retried directly. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- Results are collected within 29 days, and jobs are planned so that a 24-hour expiry is acceptable. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- Shared context in a batch uses the 1-hour cache, and the two discounts stack. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- Batch is not used where zero data retention is required. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**Added in the deepening pass (added 2026-11, deepening)**

*Cache health as a production metric.* Track the hit rate per prompt template, next to dollars. When it drops after a deploy, turn on cache diagnostics and read `cache_miss_reason`. `tools_changed`, `system_changed` and `messages_changed` point at the part that moved. `unavailable` means something outside those three differed (see section 3.3c). ([cache-diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics); the practice is team advice.)

*Routing and caching.* Pin the model, speed, effort and thinking setting for the life of a cached conversation. Route per conversation, not per request. A fast-mode fallback to standard speed is a cache miss. (Section 3.3c.)

*Fan-out with limits.* Production fan-out uses one async client, a semaphore sized from the ITPM budget, the SDK's retries, and a total time budget. It watches the `anthropic-ratelimit-*-remaining` headers. Cache reads do not count toward ITPM, so a high hit rate raises your effective throughput. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) Bulk jobs start at a low rate and spread requests evenly, to stay clear of ramp limits. Batch is not subject to ramp limits.

*Long-running agents.* Teams pick one of three paths for growing history: trim at the source, context editing, or compaction. They measure total billed tokens with `usage.iterations`, not the top-level fields, and they re-measure quality after any trimming. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand); the measurement habit is team advice.)

*Large tool sets.* A team with many MCP or custom tools defers most of them with `defer_loading` behind a tool search tool, and keeps the 3 to 5 most-used tools loaded. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

*Batch operations.* A bulk job keeps its `custom_id` to params map on disk, cancels with `batches.cancel` if the inputs were wrong, and resubmits only the failures. (Retry design is team advice; result types are from [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing).)

### Subagent fan-out in the Agent SDK (added 2026-11, deepening)

Direct-API fan-out (section 3.5b) is one way to run model work in parallel. The Agent SDK has another: **subagents**. The docs define them as "separate agent instances that your main agent can spawn". All facts below are from [agent-sdk/subagents](https://code.claude.com/docs/en/agent-sdk/subagents).

**How they run in parallel.**

- The docs list four benefits: context isolation, parallelisation, specialised instructions and tool restrictions. On parallelisation: "multiple subagents can run concurrently, so independent subtasks finish in the time of the slowest one rather than the sum of all of them".
- Context isolation: "intermediate tool calls and results stay inside the subagent; only its final message returns to the parent". Unless it is a fork, a subagent starts with a fresh context. Only the Agent tool's prompt string passes from parent to subagent. It does not get the parent's conversation history or its system prompt.
- You define subagents with `agents={"name": AgentDefinition(description=..., prompt=..., tools=[...], model="sonnet", ...)}` in `ClaudeAgentOptions`, and include `"Agent"` in `allowed_tools`. `description` and `prompt` are required. Other fields include `tools`, `disallowedTools`, `model` (`'sonnet'`, `'haiku'`, `'inherit'` or a full ID), `maxTurns`, `background` and `effort`.
- By default a spawned subagent "runs in the background". The Agent tool result has `status: "async_launched"`. Claude waits (`status: "completed"`) when its next action needs the report.
- A subagent inherits the main session's extended thinking configuration.

**Documented limits** (section "Cap subagent depth, concurrency, and spend"; for TypeScript SDK v0.3.219 and Python SDK v0.2.127 and later):

| Limit | Setting | Default | At the limit |
|---|---|---|---|
| Depth | env `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` | 3 | the source page does not show |
| Concurrency | env `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` | 20 | the spawn is refused with `Concurrent subagent limit reached` |
| Spend | `max_budget_usd` (Python) / `maxBudgetUsd` (TypeScript) | no limit | the spawn is refused with `Budget limit reached`, and the query ends with result subtype `error_max_budget_usd` |

You set the two env limits through the `env` option.

**What each costs in tokens.** The docs say: "Each subagent makes its own API requests, which count toward the query's `total_cost_usd`, and a subagent can spawn subagents of its own, so one prompt can grow into a tree of agents." **The page gives no figure for how many more tokens subagents use, so this lesson claims none.** Measure it on your own task (cost per task, from 11.1). The page also says Opus 5 "delegates to subagents more readily than earlier models", so a model upgrade can change your fan-out. Our reading, not a documented claim: like direct-API fan-out, subagents buy wall-clock time with extra tokens, and the isolation can also keep the parent's context small.

For runs that coordinate dozens to hundreds of agents, the page points to the `Workflow` tool (TypeScript Agent SDK v0.3.149 and later). This lesson does not teach it.

*What we could not verify.* The Claude Code `sub-agents` page (agents defined as files, and its own concurrency section) was not opened. Only the Agent SDK page was read. No code in this section was run, and the lesson gives none for it.

---

## 7. Limits, alternatives and trade-offs

**Limits of each lever**

| Lever | Limits |
|---|---|
| Caching | Needs a prefix above the model's minimum, and fails silently below it. A write costs more than normal input (1.25x or 2x). Any change in the prefix, even one character, loses the hit. Entries expire after the TTL. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) |
| Context editing | Beta. Default trigger of 100,000 input tokens. Invalidates cached prefixes. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)) Can drop information the agent still needs. (Team advice.) |
| Parallel tools | Cuts latency, not tokens. (Team advice.) Only helps when the model returns several `tool_use` blocks in a turn. Tools with side effects, shared state or ordering needs may be better sequential. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use)) |
| Batch | No streaming, no fast mode, no fallbacks. Errors appear only at the end. May take up to 24 hours and can expire. Not ZDR-eligible. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)) |

**Limits of the measurement**

- One run proves little. Cache state, API load and model output all vary. (Team advice.)
- A cached run depends on timing. The same script run after a 10-minute pause starts cold again, because the 5-minute entry has expired. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- The parallel experiment in section 5 uses a made-up delay. It shows the mechanism, not what your real tools will gain.
- Your cost is an estimate from a price table you typed in, as in 11.1.

**Alternatives**

| Alternative | When it fits better | Source |
|---|---|---|
| A cheaper or faster model for a step | The step is simple and still passes on a smaller model. Topic 11.2. | [reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency) |
| Streaming | A person is watching, and the complaint is "nothing appears for a long time". It improves TTFT. | [reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency) |
| Server-side compaction | A long conversation that keeps growing. The docs recommend it as the primary strategy over context editing. Emerging; see section 3.4b. | [context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing) |
| Automatic caching instead of explicit breakpoints | The conversation grows and you want the breakpoint to follow it. Not on Bedrock. | [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) |

**When not to use each one**

- **Do not optimise before the agent works.** Get a prompt that works well first. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))
- **Do not cache** a prefix that is below the minimum, that changes on every request, or that will not be read again within the TTL. In the last two cases you pay the higher write price and get no reads. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Do not clear tool results** in a short conversation that is nowhere near the trigger, or when the clearing would remove less than the cache it breaks is worth. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))
- **Do not run tools in parallel** when one changes something that another reads, or when order matters. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))
- **Do not use batch** when someone is waiting for the answer, inside an interactive agent loop, or when you need streaming. (Team advice; restrictions from [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing).)
- **Do not use `max_tokens` to make answers shorter.** It cuts off mid-sentence. Ask for a sentence or paragraph limit. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

**Limits of the added levers (added 2026-11, deepening)**

| Lever | Limits |
|---|---|
| Automatic caching | Not on Bedrock (400). Uses 1 of 4 breakpoint slots. A different TTL on the last block gives a 400. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) |
| Compaction | Beta, two headers, two shapes. An extra billed sampling step. Images, documents and fetched URLs in summarised messages are lost. Summary quality is not guaranteed. Cannot be combined with `context_management` on one on-demand request. Threshold `trigger` has a 50,000 minimum. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand), [compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold)) |
| Clearing thinking | Clearing invalidates the cache where it occurs. Must be listed first when combined with tool clearing. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)) |
| Tool search | Not worth it under 10 tools. A deferred tool cannot carry `cache_control`. At least one tool must stay non-deferred. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool)) |
| Effort | A behavioural signal, not a budget. Does not reliably shorten responses on Opus 5. Changing it can invalidate the cache. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort)) |
| Model-call fan-out | N calls cost N times one call. Bursts can hit 429 (token bucket), ITPM or ramp limits. Cold-cache fan-out pays the write N times. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)) |
| Batch cache hits | Best effort: "30 percent to 98 percent". No pre-warming inside a batch. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)) |
| Fast mode | Helps OTPS, not TTFT. Premium price (2x on Opus 5.5). Not with Batch. Fallback is a cache miss. Opus 4.8 fast mode was scheduled for removal on November 30, 2026; check the fast-mode page before using it there. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode)) |
| Priority Tier | Legacy. Not sold. Not supported on current models. ([service-tiers](https://platform.claude.com/docs/en/api/service-tiers)) |
| Application-level caching | No official source. A semantic cache can return a wrong answer. Never share across tenants. (Team judgement.) |

**More alternatives (added 2026-11, deepening)**

| Alternative | When it fits better | Source |
|---|---|---|
| Compaction instead of context editing | A long conversation where summarising is acceptable. The docs call it the primary strategy. | [context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing) |
| Your own summariser | You need full control of what the summary keeps. One of the three ways the overview names. | [compaction](https://platform.claude.com/docs/en/build-with-claude/compaction) |
| Tool search instead of trimming tool results | The cost is in the tool definitions, not the results. | [tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool) |
| Batch instead of a fan-out | Nobody waits, and 50% off beats lower wall-clock time. Batch also avoids ramp limits. | [batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits) |

**When not to use the added levers**

- **Do not fan out** model calls when the calls depend on each other, or when you are close to your ITPM or spend limit.
- **Do not compact** a short conversation, or one whose images and documents you still need. They are lost in the summary. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))
- **Do not defer tools** when you have fewer than 10 tools. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))
- **Do not switch model or speed mid-conversation** if you rely on the cache. ([cache-diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics))
- **Do not plan around Priority Tier.** ([service-tiers](https://platform.claude.com/docs/en/api/service-tiers))

---

## 8. Common mistakes

**1. Changing two things at once**

- *How to spot it:* the report says "caching and parallel tools saved 40%" with one before and one after.
- *How to fix it:* one change per measurement. Re-measure after each. (Team advice.)

**2. Comparing against an unfair baseline**

- *How to spot it:* the baseline had no system prompt and the cached run has a long one, or the two runs used different models or task sets.
- *How to fix it:* the two variants differ in one thing only. In section 5 that is the `CACHED` or `PARALLEL` switch. Part 4's `assert` lines catch model and task-set differences.

**3. Caching that silently does nothing**

- *How to spot it:* `cache_creation_input_tokens` and `cache_read_input_tokens` are both 0 on every step, and no error appeared.
- *How to fix it:* the prefix is usually below the model's minimum. Count its tokens and compare with the table in 3.3. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**4. Writes on every step, never a read**

- *How to spot it:* `cache_creation_input_tokens` is large on every step, `cache_read_input_tokens` stays 0, and the cached run costs more than the baseline.
- *How to fix it:* something in the prefix changes on each request. Look for a timestamp or a run ID in the system prompt, or a tool definition that changes. Move the changing part after the breakpoint. A changed `tool_choice` cannot cause this at a `system` breakpoint, because it invalidates the messages cache only. It can, however, cause writes at a breakpoint inside `messages`. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**5. Pricing a cached run by total tokens**

- *How to spot it:* cost is computed as total input times the input price, and the cached run shows no saving.
- *How to fix it:* price the three input fields separately with `cost_of`, from the `usage` fields. (Team advice; fields from [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching).)

**6. Reporting only the warm trials, or only the cold one**

- *How to spot it:* one number for "cost with caching", with no word on whether the cache was already written.
- *How to fix it:* show the cold trial and the warm trials separately, or state which the number comes from. Remember the 5-minute TTL when you pause between runs. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**7. Expecting parallel tools to cut cost**

- *How to spot it:* the report lists a token saving for the parallel change.
- *How to fix it:* it cuts latency, not tokens. Look at `tool_s`. If tokens changed, something else changed too. (Team advice.)

**8. A separate user message for each tool result**

- *How to spot it:* after each parallel turn, `messages` gains several user messages, and over time the model stops making parallel calls.
- *How to fix it:* one user message holding all the `tool_result` blocks, each matched by `tool_use_id`, with results before any text. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**9. `disable_parallel_tool_use` in the wrong place**

- *How to spot it:* the flag is passed as a top-level request parameter and has no effect or causes an error.
- *How to fix it:* it goes inside the `tool_choice` object. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**10. Running a side-effect tool in parallel**

- *How to spot it:* duplicate or out-of-order changes, for example an event created before the clash check came back.
- *How to fix it:* run only independent read-only tools together. Keep the others sequential, as `READ_ONLY` does in Part 3. ([parallel-tool-use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use))

**11. Clearing context and wondering why caching stopped working**

- *How to spot it:* after context editing was turned on, `cache_read_input_tokens` drops and `cache_creation_input_tokens` rises.
- *How to fix it:* clearing invalidates cached prefixes. Set `clear_at_least` so each clearing is worth it, or trim at the source instead. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**12. Context editing that never triggers**

- *How to spot it:* `context_management.applied_edits` is empty on every response.
- *How to fix it:* the default trigger is 100,000 input tokens. A small agent never reaches it. Lower `trigger`, and check that the beta header is sent. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**13. Finding a batch mistake an hour later**

- *How to spot it:* the batch ends and every result is `errored` with `invalid_request_error`.
- *How to fix it:* test one request through the normal Messages API first. Remove `stream`, `speed`, `fallbacks` and `max_tokens: 0`. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**14. Forgetting the batch discount, or the non-succeeded results**

- *How to spot it:* the batch cost equals the one-by-one cost, or the result count is lower than the request count and nobody noticed.
- *How to fix it:* multiply batch usage cost by 0.5. Read `request_counts` and handle `errored`, `canceled` and `expired`. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**15. Reporting a saving with no quality check**

- *How to spot it:* the report has cost and latency columns and no pass rate.
- *How to fix it:* run the evaluation set on every variant and report it in the same table. (Team advice.)

**Added in the deepening pass (added 2026-11, deepening)**

**16. A cold-cache fan-out**

- *How to spot it:* 20 parallel calls all show a large `cache_creation_input_tokens` and `cache_read_input_tokens` of 0.
- *How to fix it:* send one call, wait for its response, then fan out the rest. A cache entry is only available after the first response starts. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**17. `asyncio.run` inside async code**

- *How to spot it:* the program fails when a function that calls `asyncio.run` is used from an `async def`, because another event loop is already running. (The exact message is not on the Python docs page.)
- *How to fix it:* use `await` inside async code, and keep one `asyncio.run` at the entry point. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

**18. A fan-out with no limit**

- *How to spot it:* bursts of 429s, a `ramp_limit_exceeded` error code, or ITPM exhausted while RPM is low.
- *How to fix it:* a semaphore, small N first, and an estimate of uncached tokens per call. Wait at least `retry-after`. Raise traffic by one step per minute. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**19. Retrying a spend-cap 429 in a loop**

- *How to spot it:* a `rate_limit_error` with `enforced_spend_limit_reached` and no `retry-after` header, with retries failing.
- *How to fix it:* stop. Retries fail until access resumes on the first of the next month, or until the limit is raised. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**20. Letting `gather` hide a failure**

- *How to spot it:* one call raised, the others kept running and still cost money, or an exception object sits unnoticed in a result list.
- *How to fix it:* use `return_exceptions=True` and check each result, or `TaskGroup` if one failure should cancel the rest. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**21. Counting compaction cost from the top-level usage**

- *How to spot it:* the on-demand compaction response shows `input_tokens` and `output_tokens` of 0, and the report shows no cost for it.
- *How to fix it:* sum across `usage.iterations`. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**22. A broken compaction swap**

- *How to spot it:* a 400 with `compaction_block_misplaced`, `compaction_signature_invalid` or `compaction_content_mismatch`. Or, silently: Claude seems to forget the past, or the summarised messages are sent twice.
- *How to fix it:* block first in `messages`, unchanged, summarised messages removed, exactly one block on every later request. Check `stop_reason` first, because a missing summary still returns 200. ([compaction-on-demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand))

**23. A 400 `Extra inputs are not permitted` after compaction**

- *How to spot it:* you used `client.messages` and hand-serialised the blocks with `model_dump()`.
- *How to fix it:* use `to_dict()` or `model_dump(exclude_none=True)`. ([compaction-threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold))

**24. Clearing thinking in the wrong order, or without knowing it breaks the cache**

- *How to spot it:* a combined edit list with `clear_tool_uses_20250919` first, or `cache_read_input_tokens` falling when thinking is cleared.
- *How to fix it:* list `clear_thinking_20251015` first. Keep thinking blocks if the cache matters more. Preview with `count_tokens`. ([context-editing](https://platform.claude.com/docs/en/build-with-claude/context-editing))

**25. Deferring every tool**

- *How to spot it:* a 400, "At least one tool must have defer_loading=false". Or `cache_control` on a deferred tool gives a 400.
- *How to fix it:* keep the search tool and the 3 to 5 most-used tools non-deferred, and do not put `cache_control` on deferred tools. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**26. Switching model, speed or effort mid-conversation**

- *How to spot it:* a cache miss with `model_changed`, or a fall in hits after an effort change or a fast-mode fallback.
- *How to fix it:* pin them per conversation. Hold effort constant, or use per-message effort on supported models. ([cache-diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics), [effort](https://platform.claude.com/docs/en/build-with-claude/effort))

**27. Retrying invalid batch requests unchanged**

- *How to spot it:* the retry batch fails again with `invalid_request_error`.
- *How to fix it:* fix the request body first. Only other errored types, `expired` and `canceled` results are retried as they are. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**28. Expecting fast mode to cut time to first token**

- *How to spot it:* OTPS rises but TTFT is unchanged, and the bill doubles.
- *How to fix it:* use fast mode only for long outputs, and measure both numbers. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A colleague adds `cache_control` to an agent and the bill goes **up**. Give three different causes, and for each one say which `usage` numbers would show it. Then explain, using the price multipliers, why a cache write followed by no read loses money and a write followed by several reads saves money.
2. For each of the four levers (caching, context trimming, parallel tool calls, batch work), say whether it changes cost, latency or both, name one situation where you would not use it, and name the evidence from the API that proves the mechanism actually ran. Then explain why turning on context editing can cancel the gain from caching.
3. You are asked to "make the agent cheaper and faster" and report back. Describe your method from the first measurement to the final table: what you hold fixed, what you change, how many times you run, what goes in each column, and why one before-and-after run of each variant is not enough. Why must a quality check be part of the report?

**Added in the deepening pass (added 2026-11, deepening)**

4. You must run 50 independent questions against one 4,000-token cached prefix as fast as possible, without hitting 429s. Describe your design: how you warm the cache, how you limit concurrency, how you choose the limit from ITPM, how you handle a failed call, and why `asyncio.run` appears once. Say how cache reads change your effective ITPM, and what you would do if you saw `ramp_limit_exceeded`.
5. A long-running agent's history keeps growing. Compare clearing tool results, clearing thinking, and compaction: what each removes, what each costs, what each does to the cached prefix, and how you would measure total billed tokens for each. Explain why summing `usage.iterations` matters, and what the swap rules are for on-demand compaction.
6. A batch of 1,000 requests ends with 40 `errored`, 10 `expired` and some `canceled` results. Explain which you would fix, which you would retry unchanged, which are billed, and how you rebuild the retry batch. Then explain how you would tell whether your cache hit rate fell after a deploy, and which tool names the cause.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching (the first 100,000 of 155,417 characters were read)
- Batch processing (Message Batches API) — https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Parallel tool use — https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
- Context editing — https://platform.claude.com/docs/en/build-with-claude/context-editing (the last 2,146 characters were not read)
- Reducing latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Models overview — https://platform.claude.com/docs/en/models/overview
- `anthropic` on PyPI — https://pypi.org/project/anthropic/ (version 2.14.0, released November 24, 2026, Python 3.10 or later)

Added in the deepening pass (added 2026-11, deepening):

- Rate limits — https://platform.claude.com/docs/en/api/rate-limits
- Python SDK (async client, retries, raw responses) — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Compaction overview — https://platform.claude.com/docs/en/build-with-claude/compaction
- On-demand compaction — https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- Threshold compaction — https://platform.claude.com/docs/en/build-with-claude/compaction-threshold (100,000 of 126,439 characters were read)
- Cache diagnostics — https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics
- Tool use with prompt caching — https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching
- Tool search tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Effort — https://platform.claude.com/docs/en/build-with-claude/effort
- Handling stop reasons — https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
- Fast mode — https://platform.claude.com/docs/en/build-with-claude/fast-mode
- Structured outputs — https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Subagents in the Agent SDK — https://code.claude.com/docs/en/agent-sdk/subagents
- Service tiers (Priority Tier) — https://platform.claude.com/docs/en/api/service-tiers
- Python asyncio: Semaphore — https://docs.python.org/3/library/asyncio-sync.html
- Python asyncio: gather and TaskGroup — https://docs.python.org/3/library/asyncio-task.html
- Python asyncio: run — https://docs.python.org/3/library/asyncio-runner.html

**Not verified by this lesson — check in the lab before relying on it**

- No code in this lesson has been run.
- No source gives measured savings or speed-ups. This lesson gives none. The arithmetic in 3.3 uses made-up token counts.
- The parallel execution code in Part 3 is the content team's own. The docs name `asyncio.gather` only as an option. The behaviour of `asyncio.gather` and `asyncio.run` is now sourced from the Python docs (section 3.5b). `asyncio.to_thread` still has no source in this lesson's sources. The exact text of the exception when `asyncio.run` is called inside a running loop is not on the Python docs page, so it is not quoted. Topic 1.4 teaches these, and 1.4 is not in this topic's prerequisite chain.
- `outcome.message.usage` in Part 6. The batch page says a `succeeded` result includes the message but does not show the attribute name.
- That a `system` list and `tools` can be combined in one request exactly as Part 1 does. The docs sample has `system` blocks but no `tools`.
- Automatic caching code is now in Part 7, from the docs sample. Not run.
- The pricing page was not opened. Prices here come from the prompt-caching, batch, fast-mode and models pages. The compaction overview, on-demand and threshold pages were opened in the deepening pass (the threshold page was cut at 100,000 of 126,439 characters).
- The statement that total input stays about the same between a baseline and a cached run, and the cold-trial and warm-trial pattern in section 4, are our own reasoning from the TTL and usage rules.
- The reasons given for where batch work fits, and the table in 3.2, are team advice.
- The cookbook latency notebook linked from the latency page was not opened.
- Model IDs and prices were read on 2026-11-25 and change. Confirm them before you run.

**Still not verified after the deepening pass (added 2026-11, deepening)**

- Application-level or semantic response caching: no official source was found. Covered only as team judgement (section 3.9).
- Structured outputs as an output-token lever: the page was opened and says nothing that presents it as a token cut (section 3.4e). Part of the page was only available as tool summaries.
- Subagent fan-out: the Agent SDK page was opened (section 6). The Claude Code `sub-agents` page was not. No token multiplier is documented, and none is claimed. What happens at the depth limit is not shown on the source page.
- (Closed 2026-12-01: the `unavailable` cases of cache diagnostics, and the on-demand block placements, compact-again rule and extra 400 errors, were verified against the official pages. The exact error codes for the four extra on-demand 400 cases were not recorded; print the real error body in the lab.)
- Compaction variants (keep recent turns, background, preserved thinking) and the longer threshold "keep last messages" example: pages not opened or cut off.
- `asyncio.as_completed` and `Queue` worker pools: not opened.
- Rate-limit header reading via `with_raw_response`: from the docs only, not run.
- The attribute names inside each `usage.iterations` entry, and `outcome.error.error.type` on an errored batch result: not shown on the source pages (the second follows the docs' sample). Print one of each in the lab.
- The prompt-caching page remainder (characters 100,000 to 155,417) and the last 2,146 characters of the context-editing page were not read.
- The Part 7 to Part 10 code is adapted from docs samples or is the content team's own design. None of it was run.
