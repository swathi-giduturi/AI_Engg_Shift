# 2.7 Extended thinking, images, PDFs and citations

**Outcome:** you can turn thinking on and off for one task and report measured cost, latency and correctness. You can also answer a question from a PDF with citations and check them.

**Maturity:**
- Image input, PDF input and citations are **Established**. The docs mark them `status: stable`. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision), [pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support), [citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- Thinking is **Established** as a feature, but its settings are moving fast. The old manual budget is deprecated. `between_tools`, per-message effort and `display: "updates"` are new or beta. Treat the exact per-model rules as **Emerging** and re-check the docs before you rely on them. ([extended-thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking), [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Cost warning.** Thinking tokens are billed. PDF pages are billed. Every call in this lesson costs money. Set a spending limit in the Console before the lab, and add a spend counter to your script. (The Console spend-limit page was not opened by the content team, so find the setting yourself.)

---

## 1. Why this matters

**In the job description**

- **R1** (build with the Claude API): thinking, images, PDFs and citations are request options you must know how to use.
- **R7** (optimize cost, performance and model selection): thinking is a cost and latency dial. Thinking tokens are "billed as output tokens". You learn to measure the dial, not guess. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- **P3** (measure and report results): you report cost, latency and correctness from runs you did, not from opinion.

**In real systems**

- Document question answering needs a way to show where an answer came from. Citations give a quote and a page number for each claim.
- Hard tasks (multi-step maths, planning) may gain from thinking. Easy tasks only pay for it. Teams must test which case they have. The docs say to run a sample with and without thinking and compare how often thinking triggers, output tokens, latency and answer quality. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

---

## 2. Prerequisites

- **2.3 Structured output.** You know how to get typed data from a model and validate it. Section 3.8 shows that citations and structured output clash.
- **2.6 Prompt caching and token counting.** You know the `usage` fields, how to compute cost from a price table, and that `count_tokens` exists. You reuse your `cost_of` idea here.

You should also know the Messages API basics: `messages`, content blocks, `max_tokens`, `stop_reason`.

---

## 3. Concept in plain English

### 3.1 What "thinking" is

Thinking means the model writes reasoning before its final answer. In the response, this appears as `thinking` content blocks that come before the `text` blocks. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

Two facts to hold:

- The `thinking` text is a summary. It is "never the raw chain of thought". Each block has a `signature` field, an encrypted copy of the full reasoning. You pass it back unchanged in multi-turn and tool-use conversations. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- Thinking is billed as output tokens, even when the text is not returned. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

### 3.2 Adaptive thinking and the old manual mode

Current models think **adaptively**. That means the model decides on each request whether to think and how much. The old manual mode is `thinking: {type: "enabled", budget_tokens: N}`. The docs call it "Extended thinking" and "a legacy feature", deprecated. Claude 4.7 and later models reject it with a 400 error. ([extended-thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking))

The `thinking.type` values: ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

| Value | Meaning |
|---|---|
| `"adaptive"` | The model decides when and how much to think. |
| `"enabled"` + `budget_tokens` | Legacy fixed budget. |
| `"disabled"` | No thinking, only on models that accept it. |
| `"between_tools"` | Claude Sonnet 5.5 only. No up-front thinking. |

### 3.3 Which model does what by default

From the thinking page table (the "No `thinking` field" column): ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

- Sonnet 5.5, Opus 5.5, Haiku 5.5 and Sonnet 5 default to adaptive thinking.
- Haiku 4.5, Sonnet 4.5, Opus 4.5, Sonnet 4.6 and Opus 4.6 default to thinking off.

### 3.4 Turning thinking off is model specific

This is the trap. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

- **Sonnet 5.5:** `"disabled"` returns a 400 at every effort level. Send `thinking: {"type": "between_tools"}` instead. It is accepted at effort `high` or below.
- **Haiku 4.5:** omit `thinking`. It is off by default.
- **Opus 5.5:** cannot turn thinking off. `"disabled"` is rejected.
- **Sonnet 5:** accepts `"disabled"`.

The exact Sonnet 5.5 error text is: `To turn thinking off on this model, send "thinking": {"type": "between_tools"} instead of {"type": "disabled"}. The model does not think before responding. The short updates it writes between tool calls come back as thinking blocks.` ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

With `between_tools` and no tools, "the response contains only text". It accepts no other field, so `display` is invalid with it. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

Two other 400 messages to recognise: `"thinking.type.enabled" is not supported for this model. Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.` and `adaptive thinking is not supported on this model` (Haiku 4.5, Sonnet 4.5 and Opus 4.5 support extended thinking only). ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

### 3.5 Effort, `max_tokens` and display

**Effort** is a soft hint for how much to think. It is set at `output_config.effort`, not inside `thinking`. Levels: `max` (thinks most, no length limit), `xhigh`, `high` (default on most models), `medium` (default on Opus 5.5 and Haiku 5.5), `low` (minimizes thinking, skips it for simple tasks). No level guarantees a thinking block. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

To think less on Sonnet 5.5, lower the effort. Asking in the system prompt to think less "doesn't reliably reduce its thinking". ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**`max_tokens`** is a hard cap on thinking plus text. There is no thinking budget in adaptive mode. If `stop_reason` is `"max_tokens"`, raise `max_tokens` or lower effort. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**`display`** decides whether you see the summary text: ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

- `"summarized"`: summary text returned. Default on Opus 4.6, Sonnet 4.6 and earlier.
- `"omitted"`: blocks come back with an empty `thinking` field. Default on Sonnet 5.5, Opus 5.5, Sonnet 5 and Haiku 5.5.
- `"updates"`: beta, needs the beta header `thinking-display-updates-2026-08-18`.

Billing is for the full thinking, not the summary. "Omitting reduces latency, not cost." ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

### 3.6 How to measure thinking cost

Read `usage.output_tokens_details.thinking_tokens`. It is always less than or equal to `output_tokens`. `output_tokens` stays the billing total. When streaming, it appears only on the final `message_delta` event. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

Adaptive mode can skip thinking. A skipped turn has no thinking block, so do not write code that assumes one. A forced `tool_choice` (`any` or a named tool) also gives no thinking block where it is accepted. Correction added 2026-11: on Claude Sonnet 5.5, Opus 5.5 and the Fable and Mythos 5.x models, forced tool use is rejected with a 400 on every request, so use `tool_choice: {"type": "auto"}` there (see 3.9). ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost), [thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting), [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

### 3.7 Images

An image goes in an `image` content block. The `source` is one of: `base64` (needs `media_type` and `data`), `url` (needs `url`), or `file` (needs `file_id` from the Files API). Formats: JPEG, PNG, GIF, WebP. An animated GIF uses only its first frame. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

Limits: ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

- 100 images per request for 200k-context models, 600 for others.
- Max 8000x8000 px.
- Above 20 images per request, a stricter per-image size limit applies. The error is `invalid_request_error` mentioning "many-image requests".
- Max 10 MB per image (base64-encoded) on the Claude API. The request cap is 128 MB.

**Image cost.** Each 28x28 px patch is one visual token. So tokens = `ceil(width / 28) x ceil(height / 28)`. Caps: the Standard tier (all models except 4.7 and later) allows 1,568 tokens and a 1,568 px long edge. The High-resolution tier (Claude 4.7 and later) allows 4,784 tokens and a 2,576 px long edge. Examples from the docs table: 1000x1000 px = 1,296 tokens on both tiers; 1920x1080 = 1,560 (standard) or 2,691 (high-res). ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

Advice: put images before text. With several images, label each ("Image 1:"). Known limits: it may hallucinate on low-quality, rotated or under-200 px images; counting is approximate; it cannot identify people; Claude cannot generate or edit images. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

### 3.8 PDFs and citations

A PDF goes in a `document` content block. Source types: `url`, `base64` (with `media_type: "application/pdf"`), or `file` (a `file_id`). Limits: 128 MB per request on the Claude API; 600 pages per request (100 when the context window is under 1M tokens); a standard PDF, no passwords or encryption. ([pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))

How it is processed and billed: each page becomes an image, and its text is extracted and given alongside. Cost is roughly 1,500 to 3,000 text tokens per page plus at most 1,568 image tokens per page. There are "no additional PDF fees". Best practice: PDFs before text, standard fonts, upright pages, use the PDF viewer's page numbers in prompts, split large PDFs. ([pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))

**Citations** tell you which part of a document supports a claim.

- Switch them on per document with `"citations": {"enabled": true}` on the `document` block. A request cannot mix documents with citations on and off. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- Claude can cite text but not images. A scanned PDF with no extractable text cannot be cited. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- The answer arrives as several `text` blocks. A block that makes a claim carries a `citations` list. The API splits text and PDFs into sentences. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- `title` and `context` on the document go to the model but cannot be cited from. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

Citation types by document type: ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

| Document | Citation type | Position fields |
|---|---|---|
| Plain text | `char_location` | `start_char_index`, `end_char_index` (0-indexed, end exclusive) |
| PDF | `page_location` | `start_page_number`, `end_page_number` (1-indexed, end exclusive) |
| Custom content | `content_block_location` | `start_block_index`, `end_block_index` |

All carry `cited_text`, `document_index` (0-indexed across all document blocks in the request) and `document_title`. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

Citation cost: a slight rise in input tokens. `cited_text` "does not count toward output tokens" and is not counted as input when passed back. Citations work with prompt caching (put `cache_control` on the document block), token counting and batch. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

**What the docs guarantee (added 2026-11, deepening).** The API extracts `cited_text` from your documents itself. It is not a quote the model typed. The citations page says citations "are guaranteed to contain valid pointers to the provided documents". The page does not say a cited passage always supports the claim. So if your own check says a quote is missing, look first at your own pipeline: wrong page index, wrong `document_index` mapping, or a text-extraction difference. Then check separately whether the real quote supports the claim. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

**The clash with 2.3.** Citations on a `document` or `search_result` block plus `output_config.format` (or the deprecated `output_format`) returns a 400. For cited fields, ask for one `field: value` line per field and parse the lines. Do not ask for "only JSON": the response "might contain few or no citations". The docs say the API does not guarantee each field has a value and at least one citation, so check in code. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

### 3.9 Thinking with tool use, and keeping the blocks (added 2026-11, deepening)

A **tool-use loop** is one assistant turn: thinking, then a `tool_use` block, then your `tool_result`, then the final text. The whole turn runs in one thinking mode. You cannot toggle thinking in the middle. If you do (for example between a tool call and its result), the API does not raise an error. It silently turns thinking off for that request and may strip thinking blocks that would make an invalid turn. To confirm thinking was active, check that `thinking` blocks are present. Toggle between turns, not inside them. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

Rules for sending thinking blocks back: ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

- **Required:** inside a tool-use turn, pass the thinking blocks back.
- **Recommended:** across turns, pass everything back.
- **Allowed:** outside tool use, you may omit earlier turns' thinking, but you may not drop a block that sits between two you keep.
- In the latest assistant message, the run of consecutive `thinking` blocks must match what the model produced. No rearranging, editing or partial dropping. This includes `redacted_thinking`.

If you break this you get a 400 `invalid_request_error` whose message contains `` `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified ``. The mismatch can be in any assistant turn, even though the text says "latest". The fix is to echo the assistant turn back verbatim. One exception: text you put in the empty `thinking` field of an `omitted` block is ignored, not rejected. ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting), [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**The round trip** (code in 5, Part 4): send a request with `tools`. Find the `tool_use` block. Send a second request with the original user message, then `{"role": "assistant", "content": response.content}` (echoed exactly, thinking block next to `tool_use`), then a `user` message holding a `tool_result` block (`tool_use_id`, `content`). In that user message, `tool_result` blocks come FIRST and any text goes after. Repeat while `stop_reason` is `tool_use`. A note Claude writes before a tool call comes back as a `text` block, or, on models with progress updates, as another `thinking` block. ([thinking-tool-workflows](https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows), [handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls))

**Forced tool use.** With manual thinking (`type: "enabled"`), only `tool_choice` `auto` (default) or `none` works. `any` or a named tool is an error. Adaptive thinking supports forced tool use EXCEPT on Claude Opus 5.5, Sonnet 5.5, Fable 5.2, Mythos 5.2, Fable 5.1 and Mythos 5.1. Those reject it with a 400 on every request. Use `auto` plus strict tool use or structured outputs. Where it is accepted, the response starts with the tool call and has no `thinking` block. Also, Claude 4.6 and later reject a prefilled final assistant turn with a 400. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**`redacted_thinking`.** The API may return `{"type": "redacted_thinking", "data": "..."}` when part of the reasoning is safety-redacted. `data` is encrypted and opaque. Pass it back unchanged. If your code keeps only blocks with `block.type == "thinking"`, it silently drops `redacted_thinking` and breaks the protocol. Keep both types. The simplest way is to echo `response.content` whole. This is not the same as `display: "omitted"`, which returns normal `thinking` blocks with an empty `thinking` field. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**`signature`.** It is opaque. Do not parse it. It is much longer on Claude 4 and later. A value from one platform works on another, except that blocks from some models bind to the account that produced them. An empty `thinking` field is still a complete block: the `signature` holds the reasoning, so send it back. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

### 3.10 Interleaved thinking, progress updates and `between_tools` (added 2026-11, deepening)

**Interleaved thinking** means Claude thinks between tool calls, reasoning about each tool result before the next action. With adaptive thinking it is automatic on every model that supports adaptive thinking. On Fable 5.2/5.1/5, Mythos 5.2/5.1/5, Mythos Preview, Opus 5.5, Opus 5, Sonnet 5.5, Opus 4.8 and Opus 4.7, reasoning between tool calls always appears in thinking blocks. It changes where thinking blocks sit, not whether tool calls can chain. It applies only to tools used through the Messages API. Manual-mode interleaving needs a beta header and changes how the budget counts. We could not verify those details (see the limits section). ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

Without interleaving: one thinking block at the start, and later responses after tool results have none. With interleaving: a thinking block can come before each next tool call and before the final text. Even then, "follow-up requests that only process tool results can still skip thinking at any level". ([thinking-tool-workflows](https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows), [effort](https://platform.claude.com/docs/en/build-with-claude/effort))

**Progress updates** (Fable 5.2/5.1/5, Mythos 5.2/5.1, Opus 5.5, Sonnet 5.5) are short notes about what the model just found and will do next. They are written for the person watching the agent. Each one is its own `thinking` block with its own `signature`, placed immediately before the `tool_use` or `server_tool_use` block it introduces. There is at most one per tool call, and the model may skip any. They are not the same as interleaved thinking, and a response can hold both. Pass them back unchanged. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

What each `display` value returns, for a reasoning block and for a progress-update block: ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

| `display` | Reasoning block | Progress-update block |
|---|---|---|
| `"omitted"` (default on these models) | empty | empty |
| `"updates"` (beta) | empty | summary text |
| `"summarized"` | summary | summary (you cannot tell them apart) |

Under `"updates"`, any `thinking` block with non-empty text is a progress update: show those and ignore the empty ones. A progress-update block can come back empty under any `display`. A progress update counts toward `usage.output_tokens` at its full length, not the summary length. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**`between_tools`** (Sonnet 5.5 only) is the lowest setting. There is no up-front thinking, and progress updates come back with summary text (as under `updates`). It is accepted only at effort `high` or below. Exact 400 messages: ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

- At `xhigh` or `max`: `output_config.effort 'xhigh' is not supported when thinking is disabled on this model. Use effort 'high' or below, or enable thinking.`
- With a per-message effort that differs from the level in effect: `messages.N: output_config.effort 'low' differs from the 'high' in effect before it; effort cannot change when thinking is disabled on this model. Use effort 'high', or enable thinking.`
- On other models: `"thinking.type.between_tools" is not supported for this model.`
- Adding `display`, `budget_tokens` or `block_binding` to it gives a 400.

**Interrupted updates.** If a response stops on `max_tokens`, `model_context_window_exceeded` or `stop_sequence` soon after a tool call or result, the last block can be a progress-update block. Its text (under `updates` and `summarized`) is exactly `This part of the response was interrupted before it finished.` To continue, pass the assistant turn back unchanged and add a new `user` message with a `tool_result` for each `tool_use`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

### 3.11 Multi-turn thinking, context, caching and sampling (added 2026-11, deepening)

**Earlier turns' thinking is per model.** ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

- Keep all prior turns: Opus 4.5 and later Opus, Sonnet 4.6 and later Sonnet, Haiku 5.5, and the Fable and Mythos models.
- Keep the last turn only: earlier Opus and Sonnet models, and all Haiku models through Haiku 4.5. The API strips older blocks automatically when you pass them back.
- Do not prune the blocks yourself. The API filters them and bills input tokens only for blocks actually shown to Claude. You can override this with the `clear_thinking_20251015` context-editing strategy. (Context editing is an API feature that removes older content from the request. `clear_thinking_20251015` is the named strategy for removing thinking blocks. The content team did not open the context-editing page, so the details are not verified: see the "Not verified" list in section 7.) Keep-all models use more context in long conversations, because kept thinking counts as input.

**Context window rules.** Current-turn thinking counts toward `max_tokens`, is billed as output and takes window space. On keep-all models, earlier thinking counts toward the window and is billed as input. On last-turn-only models it drops out. On Claude 4.5 models and newer, input plus `max_tokens` over the window is accepted, and a generation that reaches the limit stops with `stop_reason: "model_context_window_exceeded"`. Earlier models return a validation error. Use the token counting API for multi-turn counts. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Caching.** The thinking config and the resolved effort are rendered into the prompt. Switching among `adaptive`, `enabled` and `disabled`, or changing `budget_tokens`, invalidates cache breakpoints (message-level always; tool and system breakpoints can also be hit). Changing effort can invalidate message-level breakpoints on any model. Setting a parameter to its default is the same as omitting it. Thinking blocks are cached automatically with tool results during a tool loop and count as input when read from cache. Thinking-heavy tasks often outlast the 5-minute default cache, so the page suggests the 1-hour cache. Per-message effort (a `role: "system"` message inside `messages`) keeps the cache. If `cache_read_input_tokens` falls to zero after a settings change, keep the thinking config and effort constant in a conversation. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [effort](https://platform.claude.com/docs/en/build-with-claude/effort), [thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

**Prefix check (Fable 5.2/5.1, Mythos 5.2/5.1, Opus 5.5, Sonnet 5.5, Haiku 5.5).** If your code changes `system`, `tools` or an earlier message, thinking blocks after the change fail the check. You can get a 400 like ``messages.{i}.content.{j}: Invalid `signature` in `thinking` block. The block is bound to a different conversation. Remove the block, or set `thinking.block_binding.prefix_mismatch_behavior` to "drop_block".`` Fixes: send the beta header `thinking-binding-controls-2026-08-01` and set `thinking.block_binding.prefix_mismatch_behavior` to `"drop_block"` (on Sonnet 5.5 and Haiku 5.5 only with `adaptive`), or strip the named block and every later `thinking` or `redacted_thinking` block. Retrying the same body does not help. Prevention: keep history append-only, and add instructions with a mid-conversation system message instead of editing `system` or `tools`. If the message stops right after ``Invalid `signature` in `thinking` block``, the signature itself was truncated, altered or empty. ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

**Switching models mid-conversation.** Keep passing thinking blocks unchanged. The API drops blocks the target model cannot read, without billing them. A model that can read them still gets them. Sonnet 5.5 reads blocks from Sonnet 5, Opus 4.8, Haiku 4.5 and earlier models (and Haiku 5.5 on the Claude API). It does not read Opus 5, Opus 5.5 or Fable and Mythos blocks. Stripping blocks yourself loses fallback credit. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Sampling parameters.** On the models the thinking page lists (Opus 4.7 and later, Sonnet 5 and later, Haiku 5.5, and the Fable and Mythos models), a non-default `temperature`, `top_p` or `top_k` returns a 400 on every request. The `top_p` default on these models is 0.99, so `top_p=1` is rejected. Sending `temperature` and `top_p` together is rejected too, even at their default values. With API version `2026-10-21`, any value of them returns a 400 on every model. So do not set `temperature` in the thinking on/off lab. (The 0.99 default and the two rejections come from a review re-read of the thinking page.) ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

**Long requests.** The SDK requires streaming when `max_tokens` is above 21,333 (a client-side check). Use `.stream()` plus `.get_final_message()` if you do not need the events. For thinking above roughly 32k tokens per request, the page recommends batch processing. Max output is 128K on Sonnet 5.5, Opus 5.5 and Haiku 5.5, and 64K on Haiku 4.5. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

### 3.12 Streaming thinking (added 2026-11, deepening)

Streaming order for one thinking block: ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

1. `content_block_start` with `content_block` `{"type": "thinking", "thinking": "", "signature": ""}`.
2. `content_block_delta` events with `delta.type` `thinking_delta` (field `thinking`).
3. One `signature_delta` (field `signature`) just before `content_block_stop`.
4. The text block follows, with `text_delta` events. Text may arrive in uneven chunks.

What `display` does while streaming: `"summarized"` streams summary text as `thinking_delta` events. `"omitted"` sends one `thinking_delta` with an empty string, then one `signature_delta`, then closes, and the text starts at once (a shorter time to first text). `"updates"` (beta) streams reasoning blocks like omitted. Each progress-update block streams its text as `thinking_delta` events before the `tool_use` block it introduces, after a pause of several seconds. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

To rebuild complete thinking blocks with signatures, call `stream.get_final_message()` (TypeScript `stream.finalMessage()`). Do not join the deltas yourself. `thinking_tokens` is on the final `message_delta` event only. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

### 3.13 Effort as a cost lever on its own (added 2026-11, deepening)

`output_config.effort` affects all output tokens: text, tool calls and their arguments, and thinking when it is active. It works with or without thinking. The docs call it "a behavioral signal, not a strict token budget": low effort still thinks on hard problems, only less. Lower effort means fewer and terser tool calls. The hard ceiling is `max_tokens`. `adaptive` is a thinking mode, not an effort value. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort), [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

Which control to use: ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))

| Goal | Control |
|---|---|
| Lower cost or latency on a thinking workload | Lower `effort` first |
| Model thinks too rarely or too shallowly | Raise `effort` or steer |
| Thinking fully off | `thinking: {type: "disabled"}` where allowed (Sonnet 5.5 uses `between_tools`) |
| A hard spend ceiling | `max_tokens` |

Starting points from the effort page: the default is `high` on most models and `medium` on Opus 5.5 and Haiku 5.5. Sonnet 5.5 levels are calibrated differently from Sonnet 5, so run a fresh sweep. Start with `high` unless the work is agentic or latency-sensitive. For agentic coding start with `medium`. For chat start with `medium` or `low`. Use `xhigh` or `max` only where your evals show a gain. On Haiku 5.5, start with `medium`. `low` is cheapest and fastest but more likely to skip a search or check in long agent prompts. The docs repeat: run an effort sweep on your own evals. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

Model quirks: on Claude Opus 5, changing effort "does not reliably shorten responses". It controls thinking volume, not visible length, so prompt for length. On Opus 4.7, `max` "can lead to overthinking" on some structured-output or less intelligence-sensitive tasks. Opus 4.5 is the one extended-thinking-only model that supports effort, and it composes it with `budget_tokens`. On other extended-thinking-only models, depth is set by `budget_tokens`, so changing effort seems to do nothing. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort), [thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))

Changing top-level `output_config.effort` between requests can invalidate all or part of the prompt cache. Pick one level per cached conversation, or use per-message effort on the models that support it (Fable, Mythos, Opus 5.5, Opus 5, Sonnet 5.5, Haiku 5.5, on supported platforms). ([effort](https://platform.claude.com/docs/en/build-with-claude/effort))

### 3.14 Images in depth (added 2026-11, deepening)

**Source types.** `base64` (`media_type`, `data`), `url`, `file` (`file_id`). On Amazon Bedrock and Claude Models on Google Cloud (Google managed), only base64 works. Images before text works best. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

**Several images.** Interleave a label text block and an image block: "Image 1:", image, "Image 2:", image, then the question. In a multi-turn chat, add new images in later `user` turns. Claude can see every earlier image, so follow-ups work without a new copy in that turn, although the request still resends the history. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

**Image inside a tool result.** A `tool_result` block's `content` is a string or a list of blocks of type `text`, `image`, `document` or `search_result`. Images nested in a `tool_result` count toward the more-than-20-images threshold. A computer-use or browser-use image over the model's limits is rejected with a validation error instead of being downscaled, so resize it first. A `tool_result` can also hold a `document` block, for example `{"type": "document", "source": {"type": "text", "media_type": "text/plain", "data": "15 degrees"}}`. ([handle-tool-calls](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls), [vision](https://platform.claude.com/docs/en/build-with-claude/vision))

```json
{"type": "tool_result", "tool_use_id": "toolu_01A09q90qw90lq917835lq9",
 "content": [
   {"type": "text", "text": "15 degrees"},
   {"type": "image", "source": {"type": "base64",
     "media_type": "image/jpeg", "data": "/9j/4AAQSkZJRg..."}}]}
```

(From the handle-tool-calls page; the `data` value is cut short in the source.)

**Preprocessing and cost control.** Images over the tier's long-edge or visual-token limit are downscaled with the aspect ratio kept (1920x1080 becomes 1456x819 at the standard tier). The high-resolution tier can use up to about three times the visual tokens of the standard tier. Downsample if you do not need the detail. Resizing before upload also lowers latency. Worked costs from the page: a 1000x1000 image costs about $1.30 per thousand images at Haiku 4.5 input ($1 per million tokens). At Opus 5.5 ($4 per million) it is about $5.18 per thousand, and a 4K image is about $19.14 per thousand. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

**Quality.** Make text legible. Do not crop away needed context. Downscaling can make text unreadable. Lossy compression (JPEG, lossy WebP) cuts request size and latency, but artifacts hurt accuracy, especially after several passes, so inspect the images you actually send. Claude does not read image metadata. It cannot say whether an image is AI-generated. Coordinates and counts are approximate. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

**Base64 versus Files API.** Every request resends the whole history, so base64 images are resent each turn, which grows payload size and latency. Upload once and reference a `file_id` to keep payloads small. Even with the Files API, many large images can fail before the 600-image count, so downsample before upload. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

**Rejecting an oversized image (unverified names).** By default an oversized image is downscaled. The vision page also describes a control that rejects an oversized image with an error instead of resizing it. It names the control two ways: a `transformations` field on the image block, and `"oversized_image": "error"`. The docs are not consistent, and we could not confirm which spelling is right, so treat both as unverified and check the vision page before using either. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

**Image versus OCR.** We could not verify a vendor comparison of OCR (a tool that reads text from an image) and vision. No opened official page makes one. What is verified: a PDF gives Claude both extracted text and a page image, and text in images must be legible. Any OCR advice is team judgement, so test on your own documents.

### 3.15 Files API (added 2026-11, deepening)

The Files API lets you upload a file once and reference it by `file_id` in `document`, `image` or `container_upload` blocks. It is out of beta, so no beta header is needed. (The old `anthropic-beta: files-api-2025-04-14` header is optional, and requests that send it keep the old response shapes.) The stable SDK namespace is `client.files` (older: `client.beta.files`). The endpoint is `POST /v1/files`. ([files](https://platform.claude.com/docs/en/build-with-claude/files))

- **Upload response:** `id`, `type` ("file"), `filename`, `mime_type`, `size_bytes`, `created_at`, `downloadable` (false for files you upload), `expires_at` (null if none). Other calls: `client.files.list()`, `client.files.retrieve_metadata(file_id)`, `client.files.delete(file_id)`. ([files](https://platform.claude.com/docs/en/build-with-claude/files))
- **Types and blocks:** PDF (`application/pdf`) and plain text (`text/plain`) go in `document`. `image/jpeg`, `image/png`, `image/gif` and `image/webp` go in `image`. Datasets go in `container_upload`. `.docx` and `.xlsx` are not supported in `document` blocks: convert to text (or to PDF for a docx with images, which also allows citations). ([files](https://platform.claude.com/docs/en/build-with-claude/files))
- **Limits:** 500 MB per file, 1 TB per organization. File names are 1 to 255 characters, without `<`, `>`, `:`, `"`, `|`, `?`, `*`, `\`, `/` or control characters. About 500 file-API requests per minute. ([files](https://platform.claude.com/docs/en/build-with-claude/files))
- **Errors:** 404 file not found. 400 invalid file type (for example an image in a `document` block), not downloadable, exceeds context window size, invalid file name, or storage limit exceeded. 413 file too large. ([files](https://platform.claude.com/docs/en/build-with-claude/files))
- **Lifecycle:** files persist until `DELETE /v1/files/{file_id}` or `expires_at`. They cannot be modified or renamed (upload a new one and delete the old). Deleted files cannot be recovered. Optional expiry is the form field `expires_in_seconds`, an integer from 3,600 (1 hour) to 7,776,000 (90 days), set once at upload. After expiry, a content download returns 404, a Messages request that references the file fails before inference, and metadata stays readable for up to 30 days. A list call returns up to `limit` items (default 20, max 1,000), newest first, with a `next_page` cursor passed as `page`. You can look up up to 100 `ids[]` at once, and missing IDs are silently left out. Files you upload cannot be downloaded (400). Only skill or code-execution outputs can. ([files](https://platform.claude.com/docs/en/build-with-claude/files))
- **Cost:** upload, download, list, get metadata and delete are free. File content used in a Messages request is priced as input tokens. Files are not eligible for zero data retention. They are kept until deleted or expired. ([files](https://platform.claude.com/docs/en/build-with-claude/files))
- **Security:** files are scoped to the workspace, not to an end user, conversation or session. Any API key with workspace access can use any file in it. Never accept `file_id` values from end users. Keep the user-to-file mapping in your own app. In a multitenant app, use one workspace per tenant. ([files](https://platform.claude.com/docs/en/build-with-claude/files))

### 3.16 More citable sources, PDF sources and caching (added 2026-11, deepening)

**Three citable document types.** ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

- Plain text: source `{"type": "text", "media_type": "text/plain", "data": "..."}`. The API chunks it into sentences. Citations are `char_location`.
- PDF: the API chunks the extracted text into sentences. Citations are `page_location`.
- Custom content: source `{"type": "content", "content": [{"type": "text", "text": "First chunk"}, {"type": "text", "text": "Second chunk"}]}`. Each text block is one chunk and the smallest citable unit. There is no further chunking. Use it for lists, transcripts, bullets and finer granularity. Citations are `content_block_location`.

For RAG (retrieval-augmented generation, where you fetch text chunks and give them to the model), put each chunk in a plain text document for sentence-level cites, or use custom content when you want your own chunking. Text and PDF documents can also be given by `file_id`. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

**`search_result` blocks** let you cite your own RAG content the way Claude cites web results. ([search-results](https://platform.claude.com/docs/en/build-with-claude/search-results))

- Required fields: `type: "search_result"`, `source` (any stable string, such as a URL or `kb://article-1234`), `title`, and `content` (an array of non-empty text blocks, text only). Optional: `citations: {"enabled": true}` and `cache_control`.
- Two ways to supply them: in a `tool_result` from your own tool, or as top-level content in a `user` message.
- The citation type is `search_result_location` with `type`, `source`, `title`, `cited_text`, `search_result_index`, `start_block_index` and `end_block_index`. `search_result_index` is 0-based over all `search_result` blocks in the request, in order, across messages and tool results. `end_block_index` is exclusive and always greater than the start. Claude cites whole blocks, not substrings, so split content into smaller blocks for finer citations.
- Rules: citations are off by default and all-or-nothing (mixing enabled and disabled results in a request is an error). In a `tool_result`, if any block is a `search_result`, all must be (mixing gives a validation error). `search_result` blocks are allowed only in `user` messages (assistant messages with them are rejected). If the web search tool is on in the same request, citations must be on for all `search_result` blocks. An empty search should return a plain text block such as `{"type": "text", "text": "No results found."}`, not an error. A prompt that asks only for JSON can give few or no citations.

**Streaming citations.** A `citations_delta` delta arrives inside `content_block_delta`. Each carries one `citation` object (for example a `char_location` with `cited_text` and `document_index`). Append it to the `citations` list of the current `text` block. Collect them per block index. The docs show only a short, abbreviated event example, so we could not verify the full field list for `page_location` and `search_result_location` in streaming. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

**Caching a cited document.** Citation blocks in responses cannot be cached, but the source documents can. Put `cache_control: {"type": "ephemeral"}` on the top-level `document` block. The default lifetime is 5 minutes, refreshed free on each use. The 1-hour option is `"cache_control": {"type": "ephemeral", "ttl": "1h"}`. A write costs 1.25x (5 minutes) or 2x (1 hour) the base input price. A read costs 0.1x base (0.05x on Opus 5.5 and Sonnet 5.5). The minimum cacheable prompt is 512 tokens on Sonnet 5.5, Opus 5.5 and Haiku 5.5, 1,024 on Sonnet 5, and 4,096 on Haiku 4.5, so a short PDF may not cache on Haiku 4.5. Usage fields: `cache_creation_input_tokens`, `cache_read_input_tokens`, and `input_tokens` (the tokens after the last breakpoint). We read only the first 100,000 characters of the caching page. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations), [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**Which PDF source?** Use `url` for a hosted PDF, `base64` for a local one, and the Files API (`file_id`) for a large PDF or one you ask about repeatedly. On Bedrock and Google-managed platforms, only base64 works. The 128 MB and 600/100-page limits apply to the whole request payload. Dense PDFs can fill the context window before the page limit. Requests with large PDFs can fail before the page limit even with the Files API. The page advises splitting into sections and downsampling embedded images (each page is processed as an image). Its best practices include "Split large PDFs into chunks when needed" and "Enable prompt caching for repeated analysis". The page also links a "process document batches" section, which we did not read. ([pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))

### 3.16b The `url` source and splitting large PDFs (added 2026-11, deepening)

**The `url` block.** A hosted PDF needs no encoding. The block shape is `{"type": "document", "source": {"type": "url", "url": "..."}}`. The docs' sample PDF is `https://assets.anthropic.com/m/1cd9d098ac3e6467/original/Claude-3-Model-Card-October-Addendum.pdf`. ([pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))

Learning prototype. The shape is from the pdf-support page. The citations flag is added as on the other `document` blocks in this lesson.

```python
doc = {
    "type": "document",
    "source": {
        "type": "url",
        "url": "https://assets.anthropic.com/m/1cd9d098ac3e6467/original/Claude-3-Model-Card-October-Addendum.pdf",
    },
    "title": "Model card addendum",
    "citations": {"enabled": True},
}
# put it first in "content", then your text question, as in Part 2
```

Not run by the content team — you will run and verify it in the lab.

The token-counting page says: "Token counting supports base64-encoded PDFs with the same PDF requirements as the Messages API. This endpoint doesn't support `url` or `file` document sources." So you cannot count a `url` document before sending it. Send it as base64 to count it. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**What the docs say about large PDFs.** ([pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))

- Dense PDFs can fill the context window before the page limit is reached.
- Requests with large PDFs can fail before the page limit, even through the Files API.
- The page advises splitting into sections and downsampling embedded images. Its best practices include "Split large PDFs into chunks when needed".

**A split procedure (team advice, not from the docs).** The docs give no method, so this is our suggestion:

1. Split the PDF by page range with any PDF tool, for example pages 1-50, 51-100, 101-150.
2. Send one `document` block per part, each with `citations: {"enabled": true}`. Citations must be on for all of them or none.
3. Record each part's starting page in your own table: `{0: 1, 1: 51, 2: 101}`, keyed by position in the request.
4. For each citation, read `document_index` to find the part. Add `start_page_number` to that part's starting page and subtract 1 to get the page in the original PDF.

Not verified: the content team did not confirm that `page_location` counts from the start of each part. Step 4 assumes it does, and it is the natural reading, but open the pdf-support page or test with a two-part split before you trust it. A test: cite something you know sits on page 1 of part 2 and see which number comes back.

**Failure modes of splitting (team judgement).** A claim that spans a split point cannot be cited as one passage, because the two halves are in different documents. A question that needs the whole file (a summary, a comparison across sections) now sees several separate documents. Check that the page numbers you map back match the original PDF before you show them to a user.

---

## 4. Architecture and execution flow

```mermaid
sequenceDiagram
    participant U as Your script
    participant M as Messages API
    Note over U: Experiment A: thinking ON vs OFF
    U->>M: thinking omitted or adaptive (ON)
    M-->>U: [thinking block?] + text, usage.output_tokens_details.thinking_tokens
    U->>M: thinking = between_tools (OFF on Sonnet 5.5)
    M-->>U: text only, thinking_tokens = 0 expected
    Note over U: record tokens, seconds, correct?, dollars
    Note over U: Experiment B: PDF with citations
    U->>M: document block (citations enabled) + question
    M-->>U: text blocks, each claim with page_location citations
    Note over U: check cited_text and page against the PDF yourself
```

Content layout of a PDF request:

```text
messages[0].content = [
  { document: source=base64 pdf, citations.enabled=true }   <- PDF first
  { text: "question" }                                       <- question after
]
```

### Step by step: thinking experiment

1. Pick a task that needs several reasoning steps, with 10 or more items and a known right answer for each. If the task is easy, adaptive thinking may skip thinking and the two conditions will look the same.
2. Pick one model. This lesson uses `claude-sonnet-5-5`. ON means omit `thinking` (it defaults to adaptive) or send `adaptive`. OFF means `{"type": "between_tools"}`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
3. Set `max_tokens` high for the ON run. The docs examples use 16000. Thinking counts toward `max_tokens`. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
4. For each call, record `input_tokens`, `output_tokens`, `thinking_tokens`, wall-clock seconds, correct or not, and dollars.
5. Repeat each condition several times. One run proves little.
6. Compare the two conditions on cost, latency and correctness.

### Step by step: PDF question with citations

1. Read the PDF bytes and base64-encode them.
2. Build a `document` block with `citations: {"enabled": true}`, followed by a text question.
3. Send the request. The model answers in several `text` blocks.
4. Loop over the blocks. For each citation of type `page_location`, read `cited_text`, `start_page_number` and `end_page_number`.
5. Check in code that `cited_text` appears in the PDF text on that page. The API guarantees valid pointers (3.8), so a miss usually means a bug in your own page or document mapping, or an extraction difference. Then read whether the quote supports the claim. Treat the citation as evidence to verify, not proof.

### Flow: thinking inside a tool loop (added 2026-11, deepening)

```mermaid
sequenceDiagram
    participant U as Your loop
    participant M as Messages API
    U->>M: user message + tools, thinking adaptive
    M-->>U: [thinking] + tool_use, stop_reason tool_use
    Note over U: append response.content unchanged as assistant turn
    U->>M: + user turn: tool_result first, text after
    M-->>U: [thinking?] + text, stop_reason end_turn
    Note over U: same thinking config for the whole turn
```

1. Send the request with `tools`. Keep one thinking config for the whole turn.
2. Read `stop_reason`. If it is `tool_use`, find each `tool_use` block and run the tool.
3. Append `{"role": "assistant", "content": response.content}`. Do not filter or rebuild it. That keeps `thinking`, `redacted_thinking` and progress-update blocks with their signatures. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
4. Append one `user` message with a `tool_result` block per tool call (results first, text after).
5. Send again. Repeat until `stop_reason` is not `tool_use`.
6. For the next user turn, keep appending to the same history. Do not edit `system`, `tools` or earlier messages, or the signature prefix check can fail (3.11).

### Flow: streaming a thinking response (added 2026-11, deepening)

```text
message_start
content_block_start  (thinking, thinking="", signature="")
content_block_delta  thinking_delta ... (summarized: text; omitted: one empty delta)
content_block_delta  signature_delta
content_block_stop
content_block_start  (text)
content_block_delta  text_delta ...
content_block_stop
message_delta        (usage incl. thinking_tokens)
message_stop
```

The order of the thinking part is from the thinking page. The `message_start` and `message_stop` lines are the usual stream frame and were not shown on that page. The final `message_delta` carries `thinking_tokens`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

---

## 5. Small working example

Model: `claude-sonnet-5-5`. This is the content team's choice because it has a clean off switch. Prices come from the pricing page (read 2026-11-26): input $2 and output $10 per million tokens. Re-check them. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

### Part 1: thinking on versus off (learning prototype)

```python
import time
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
MODEL = "claude-sonnet-5-5"
IN_PRICE, OUT_PRICE = 2.00, 10.00  # USD per million tokens; re-check

TASK = "What is the greatest common divisor of 1071 and 462? Reply with the number only."

def run(thinking):
    kwargs = {"thinking": thinking} if thinking else {}
    start = time.time()
    r = client.messages.create(
        model=MODEL, max_tokens=16000,
        messages=[{"role": "user", "content": TASK}], **kwargs,
    )
    secs = time.time() - start
    u = r.usage
    cost = (u.input_tokens * IN_PRICE + u.output_tokens * OUT_PRICE) / 1_000_000
    text = "".join(b.text for b in r.content if b.type == "text")
    return {"secs": secs, "out": u.output_tokens,
            "think": u.output_tokens_details.thinking_tokens,
            "cost": cost, "correct": text.strip() == "21", "stop": r.stop_reason}

for label, cfg in [("on", {"type": "adaptive"}), ("off", {"type": "between_tools"})]:
    for i in range(3):
        print(label, i, run(cfg))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code A and B in the brief. What we changed: both conditions share one `run` function, the task is a one-line check, and we added timing, cost and a correctness test. Sources: [thinking](https://platform.claude.com/docs/en/build-with-claude/thinking), [thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)

**What each important part does**

- `{"type": "adaptive"}` is the ON condition. `{"type": "between_tools"}` is the OFF condition on Sonnet 5.5. Do not send `"disabled"` here: it returns a 400. ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))
- `max_tokens=16000` leaves room for thinking, which counts toward the cap.
- `u.output_tokens_details.thinking_tokens` is the measured thinking cost. Output is billed as `output_tokens`, which already includes thinking, so the cost line uses `output_tokens` only. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
- The GCD task is one item. It is too easy to make a real test. For your lab, use 10 or more multi-step items, or adaptive thinking may skip thinking and show no difference. If `think` is 0 in the ON run, that is a finding, not a bug.
- This sample does not set `display`. On Sonnet 5.5 the default is `"omitted"`, so you get blocks with empty text. To see the summary add `"display": "summarized"` to the ON config only. Billing does not change. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- We do not state what numbers you will see. Nobody on the content team ran this.

### Part 2: a PDF question with checked citations (learning prototype)

```python
import base64
import pathlib
import anthropic

client = anthropic.Anthropic()
pdf_bytes = pathlib.Path("/path/to/small.pdf").read_bytes()
pdf_b64 = base64.standard_b64encode(pdf_bytes).decode()

response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=[{
        "role": "user",
        "content": [
            {
                "type": "document",
                "source": {"type": "base64", "media_type": "application/pdf", "data": pdf_b64},
                "title": "My document",
                "citations": {"enabled": True},
            },
            {"type": "text", "text": "Answer in two sentences: <your question>"},
        ],
    }],
)

for block in response.content:
    if block.type != "text":
        continue
    print(block.text)
    for c in (block.citations or []):
        if c.type == "page_location":
            print("  cited:", repr(c.cited_text))
            print("  pages:", c.start_page_number, "to", c.end_page_number, "(end exclusive)")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code C in the brief. What we changed: removed the `context` field, shortened the prompt, and replaced `print(response)` with a loop that reads each citation. Source: [citations](https://platform.claude.com/docs/en/build-with-claude/citations)

**What each important part does**

- The `document` block comes first, then the question, as the PDF best practice says. ([pdf-support](https://platform.claude.com/docs/en/build-with-claude/pdf-support))
- `"citations": {"enabled": True}` is what makes the model return citations. Without it you get plain text.
- The loop reads `block.citations`. A block with no claim may have none, so `or []` guards it.
- `page_location` has 1-indexed pages and an exclusive end. A claim on page 3 only reads as `3 to 4`. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- Your lab step: extract the text of that page yourself and check that `cited_text` is in it. Use a PDF under 10 pages with extractable text, and a question whose answer is on a page you know.
- The model never sees `title` as citable text. Only the page content can be cited. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))

### Part 3: images (brief note)

An image block looks like `{"type": "image", "source": {"type": "url", "url": "..."}}`, placed before the text. Use a small image (under about 1,000 px) and compare `ceil(w/28) x ceil(h/28)` with the extra `usage.input_tokens` you see. The docs' sample image is `https://platform.claude.com/docs/images/vision-example.jpg`. It was not downloaded by the content team. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

### Part 3b: images with runnable code (added 2026-11, deepening)

Learning prototype. The block shapes come from the vision page; the brief has no full image script, so this is composed from those shapes.

```python
import base64
import math
import pathlib
import anthropic

client = anthropic.Anthropic()

def img_block(path, media_type="image/png"):
    data = base64.standard_b64encode(pathlib.Path(path).read_bytes()).decode()
    return {"type": "image",
            "source": {"type": "base64", "media_type": media_type, "data": data}}

def expected_tokens(w, h):  # standard tier formula, before any cap
    return math.ceil(w / 28) * math.ceil(h / 28)

r = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=512,
    thinking={"type": "between_tools"},  # no up-front thinking, so input tokens are not mixed with it
    messages=[{"role": "user", "content": [
        {"type": "text", "text": "Image 1:"}, img_block("/path/a.png"),
        {"type": "text", "text": "Image 2:"}, img_block("/path/b.png"),
        {"type": "text", "text": "What changed between image 1 and image 2?"},
    ]}],
)
print("".join(b.text for b in r.content if b.type == "text"))
print("input tokens:", r.usage.input_tokens)
print("1000x1000 should be about", expected_tokens(1000, 1000))  # 1,296 per the docs
```

Not run by the content team — you will run and verify it in the lab.

- The answer is joined from `text` blocks by type, not read as `r.content[0].text`. On Sonnet 5.5 the model thinks by default, so the first block can be a `thinking` block, and a `thinking` block has no `.text` attribute. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- `thinking={"type": "between_tools"}` is the Sonnet 5.5 "off" setting from 3.4. With no tools the response contains only text. Remove that line if you want to see the default behaviour, but keep the join by type.

What to notice: each image has a label text block before it, and the question comes last. `usage.input_tokens` includes the text and both images, so for a clean check send one image and subtract a text-only baseline. To use a Files API image instead, change the source to `{"type": "file", "file_id": "..."}`. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

### Part 4: the tool round trip with thinking (added 2026-11, deepening)

Learning prototype. Taken from reference code D (the thinking-tool-workflows page, Python tab), with the import added and the model changed to `claude-sonnet-5-5`.

```python
import anthropic

client = anthropic.Anthropic()
weather_tool = {
    "name": "get_weather",
    "description": "Get current weather for a location",
    "input_schema": {
        "type": "object",
        "properties": {"location": {"type": "string", "description": "City name"}},
        "required": ["location"],
    },
}
question = [{"role": "user", "content": "What's the weather in Paris?"}]
response = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=16000,
    thinking={"type": "adaptive"}, tools=[weather_tool], messages=question,
)
tool_use_block = next(b for b in response.content if b.type == "tool_use")
weather_data = {"temperature": 88}  # your real tool call goes here

continuation = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=16000,
    thinking={"type": "adaptive"}, tools=[weather_tool],
    messages=question + [
        # echo exactly as received; a thinking block must stay with tool_use
        {"role": "assistant", "content": response.content},
        {"role": "user", "content": [{
            "type": "tool_result",
            "tool_use_id": tool_use_block.id,
            "content": f"Current temperature: {weather_data['temperature']}°F",
        }]},
    ],
)
print(continuation)
```

Not run by the content team — you will run and verify it in the lab.

- `response.content` goes back whole. That keeps any `thinking` or `redacted_thinking` block and its signature. This is the habit that avoids the "cannot be modified" 400. ([thinking-tool-workflows](https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows))
- Both calls use the same thinking config, so the turn is not toggled mid-way.
- The `next(...)` on `tool_use` still works when adaptive mode skipped thinking.
- Do NOT write `[b for b in response.content if b.type == "thinking"]` to "keep the thinking". That drops `redacted_thinking`. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- The loop here is one round. In production, repeat while `stop_reason` is `tool_use`.

### Part 5: streaming thinking (added 2026-11, deepening)

Learning prototype. From reference code E (the thinking page, streaming, Python tab). We added the last two lines.

```python
import anthropic

client = anthropic.Anthropic()

with client.messages.stream(
    model="claude-sonnet-5-5",
    max_tokens=16000,
    thinking={"type": "adaptive", "display": "summarized"},
    messages=[{"role": "user",
               "content": "What is the greatest common divisor of 1071 and 462?"}],
) as stream:
    for event in stream:
        match event.type:
            case "content_block_start":
                print(f"\nStarting {event.content_block.type} block...")
            case "content_block_delta":
                match event.delta.type:
                    case "thinking_delta":
                        print(event.delta.thinking, end="", flush=True)
                    case "text_delta":
                        print(event.delta.text, end="", flush=True)
    final = stream.get_final_message()
    print(final.usage.output_tokens_details.thinking_tokens)
```

Not run by the content team — you will run and verify it in the lab.

- The loop prints the summary as it arrives. It ignores `signature_delta`. That is fine for display only. To send blocks back, use `final.content`, which `get_final_message()` rebuilt with signatures. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- `thinking_tokens` is read from the final message, because it arrives only on the last `message_delta`.
- Use streaming whenever `max_tokens` is above 21,333.

### Part 6: Files API upload, then a cited question (added 2026-11, deepening)

Learning prototype. From reference code F (files page upload plus citations page Files API tab).

```python
import anthropic

client = anthropic.Anthropic()

uploaded = client.files.upload(
    file=("document.pdf", open("/path/to/document.pdf", "rb"), "application/pdf"),
)
file_id = uploaded.id

try:
    r = client.messages.create(
        model="claude-sonnet-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": [
            {"type": "document",
             "source": {"type": "file", "file_id": file_id},
             "title": "Document Title",
             "citations": {"enabled": True}},
            {"type": "text", "text": "Summarize this document."},
        ]}],
    )
    print(r)
finally:
    client.files.delete(file_id)  # clean up the lab file
```

Not run by the content team — you will run and verify it in the lab.

- `client.files.upload` takes a tuple of name, file object and MIME type. The returned `.id` is your `file_id`.
- The `document` block is the same as the base64 one except for `source`. Citations work the same way.
- The `try/finally` is our addition (the docs snippet deletes at the end). It deletes the file even when the call fails. Uploaded files stay until deleted, are not eligible for zero data retention, and any key in the workspace can use them. Use a lab workspace. ([files](https://platform.claude.com/docs/en/build-with-claude/files))

### Part 7: search results and custom content with citations (added 2026-11, deepening)

Learning prototype. From reference code G (search-results page Method 2 and citations page custom content), trimmed.

```python
import anthropic

client = anthropic.Anthropic()

r1 = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=1024,
    messages=[{"role": "user", "content": [
        {"type": "search_result",
         "source": "https://docs.company.com/api-reference",
         "title": "API Reference - Authentication",
         "content": [{"type": "text", "text": "All API requests must include an API key in the Authorization header. Rate limits: 1000 requests per hour for standard tier."}],
         "citations": {"enabled": True}},
        {"type": "text", "text": "How do I authenticate, and what are the rate limits?"},
    ]}],
)

r2 = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=1024,
    messages=[{"role": "user", "content": [
        {"type": "document",
         "source": {"type": "content", "content": [
             {"type": "text", "text": "First chunk"},
             {"type": "text", "text": "Second chunk"}]},
         "title": "Document Title",
         "citations": {"enabled": True}},
        {"type": "text", "text": "Summarize this document."},
    ]}],
)
for r in (r1, r2):
    for b in r.content:
        if b.type == "text":
            print([c.type for c in (b.citations or [])])
```

Not run by the content team — you will run and verify it in the lab.

- The first call should give `search_result_location` citations. The second should give `content_block_location`. The citations page and search-results page say so. The brief's version used the SDK helper classes `SearchResultBlockParam` and `TextBlockParam`. We use plain dicts here with the same fields, which we did not test. ([search-results](https://platform.claude.com/docs/en/build-with-claude/search-results), [citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- Each text block in `content` is one citable chunk. For database-backed RAG, make your own chunk ID part of `source`, then map the citation back to the row in your code.

### Part 8: an effort sweep (added 2026-11, deepening)

Learning prototype. Change the Part 1 `run` function so it also takes an effort value. `output_config.effort` is where the docs place it. Levels are `low`, `medium`, `high`, `xhigh`, `max`.

```python
def run(thinking, effort=None):
    kwargs = {"thinking": thinking} if thinking else {}
    if effort:
        kwargs["output_config"] = {"effort": effort}
    ...  # rest unchanged from Part 1

for effort in ["low", None, "high"]:        # None = model default
    for i in range(3):
        print(effort, i, run({"type": "adaptive"}, effort))
```

Not run by the content team — you will run and verify it in the lab.

Use 10 or more items and keep `max_tokens` the same in every run. Log `effort`, `max_tokens`, `stop_reason`, `thinking_tokens`, seconds and correctness. A run with `stop_reason == "max_tokens"` is a failed measurement, not a result. ([effort](https://platform.claude.com/docs/en/build-with-claude/effort), [thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

---

## 6. Real-world use

- **A reasoning dial per task.** A production system keeps a small table: task type, thinking setting, measured cost, latency and accuracy. Hard tasks get thinking. Easy tasks do not. The table comes from sample runs, as the docs advise. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
- **One thinking config per conversation.** Changing thinking mode, `budget_tokens` or the effort value between requests can invalidate message-level cache breakpoints. The docs show `cache_creation_input_tokens` 3546 and `cache_read_input_tokens` 0 on the request after effort changed. This ties back to 2.6. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
- **Cited document answers.** A support or policy assistant shows the quote and page next to each claim. A reviewer can click through. Your code still checks that the quote is in the source.
- **Cited fields, not forced JSON.** Since citations cannot be combined with `output_config.format`, ask for one `field: value` line per field, parse the lines, and validate them with your 2.3 data model. Then check in code that each field has a value and a citation. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- **Caching a big document.** Put `cache_control` on the `document` block to reuse a large PDF across questions. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- **Cost control.** Count tokens before big calls with `client.messages.count_tokens(model=..., messages=...)`. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) The token-counting page says "Send images and PDFs as base64 to count them", and that `image` or `document` blocks with a `url` or `file` source return `invalid_request_error`. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**Added 2026-11 (deepening)**

- **Agent loop rule.** Store `response.content` exactly as returned and append it as the assistant message. Never rebuild blocks by filtering on `type == "thinking"`. This one habit avoids the "cannot be modified" 400 and the `redacted_thinking` trap. (Team advice, not from the docs.) Add a tiny test that replays a stored conversation unchanged, and another that edits an earlier message, so you see the signature errors on purpose.
- **Log per call:** model, `effort`, `max_tokens`, `stop_reason`, `input_tokens`, `output_tokens`, `thinking_tokens` and seconds. `thinking_tokens` is your measured cost lever. (Team advice.)
- **Show progress to users.** On Sonnet 5.5 and Opus 5.5, progress-update blocks are written for the person watching. Render the non-empty ones under `display: "updates"` and ignore empty ones. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- **Long conversations.** On keep-all models, earlier thinking is input on every later turn. Watch the context window and use token counting. Keep history append-only so the signature prefix check passes. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
- **Multi-tenant documents.** Keep a table of `file_id` to user in your own database, never trust a `file_id` from the client, and use one workspace per tenant. Delete files or set `expires_in_seconds`. ([files](https://platform.claude.com/docs/en/build-with-claude/files))
- **Ask many questions about one PDF.** Upload once (Files API) or send it with `cache_control` on the `document` block. Check `cache_creation_input_tokens` on the first call and `cache_read_input_tokens` on the second to prove the cache worked. Cache it only if you will ask more than once within the cache lifetime. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
- **RAG with cited rows.** Prefer `search_result` blocks (your own source labels) or custom content documents (your own chunks) over plain text when you must map citations to database rows. Verify `cited_text` against your stored chunk in code. (Team advice.)
- **Images.** Resize to the smallest size that keeps needed text legible, then compare the `usage.input_tokens` change with the `ceil(w/28) x ceil(h/28)` formula. For long conversations, prefer a `file_id`. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))

---

## 7. Limits, alternatives and trade-offs

- **Thinking costs tokens and time.** Omitting the summary cuts latency, not cost. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking)) Do not use thinking for easy tasks where the measured accuracy gain is zero.
- **Soft controls only.** Effort is guidance, `max_tokens` is the only hard cap. A low `max_tokens` can cut off a thinking run. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
- **Rules differ per model.** Sonnet 5.5 and Opus 5.5 differ on the off switch. Re-read the model table each time.
- **Legacy manual mode.** On Haiku 4.5 you can use `{"type": "enabled", "budget_tokens": 2048}` versus omitting `thinking`. The minimum is 1,024, it must be less than `max_tokens`, and it is "a target rather than a strict cap". The docs suggest starting near 1,024 for simple tasks and 16,000 or more for complex ones, and testing. This is deprecated, and it is a cheaper route for the lab. Say clearly which mode you used. ([extended-thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking))
- **Citations cannot cite images**, and a scanned PDF with no text layer cannot be cited. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations)) Alternative: your own retrieval and quotes (module 8), or `search_result` blocks and custom content documents (3.16).
- **Citations are not proof.** The API does not guarantee every field has a value and a citation. Verify in code.
- **Vision limits.** Poor on low-quality, rotated or tiny images; counts are approximate; no identifying people. ([vision](https://platform.claude.com/docs/en/build-with-claude/vision))
- **Tokenizer.** Claude 4.7 and later models give about 30 percent more tokens for the same text, so costs are not directly comparable across model generations. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Now covered (updated 2026-11).** Thinking with tool use, preserving blocks across turns and streaming thinking are in 3.9 to 3.12.
- **More limits (added 2026-11, deepening).**
  - Sampling parameters (`temperature`, `top_p`, `top_k`) return a 400 on the models listed in 3.11 (Opus 4.7 and later, Sonnet 5 and later, Haiku 5.5, Fable, Mythos), and on every model with API version `2026-10-21`. You lose that control. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
  - Forced `tool_choice` is rejected on Sonnet 5.5 and Opus 5.5, so you cannot force a tool and also get its thinking. Use `auto` plus strict tool use or structured outputs. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
  - Files are workspace-wide, not ZDR-eligible, and cannot be edited. Do not use the Files API where per-user isolation or zero data retention is required. ([files](https://platform.claude.com/docs/en/build-with-claude/files))
  - Citations: `title` and `context` cannot be cited. Search-result citations are whole blocks, not substrings. A prompt that asks only for JSON can give few or no citations. ([search-results](https://platform.claude.com/docs/en/build-with-claude/search-results))
  - Thinking above about 32k tokens per request: the page recommends batch processing. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
  - Alternatives for text from images: OCR versus vision could not be verified from official docs (see 3.14). Alternative for citations: your own retrieval and quotes, or `search_result` blocks (3.16).
- **Not verified by the content team.** The exact name of the control that rejects oversized images instead of resizing them (the vision page gives both a `transformations` field and `"oversized_image": "error"`, and the linked page was not opened). Manual-mode interleaved thinking details (beta header, budget counting). The preserved-thinking sub-pages. The `clear_thinking_20251015` context-editing page. The PDF "process document batches" section. The Console spending-limit page. No code was run.

---

## 8. Common mistakes

| Mistake | How to spot it | Fix |
|---|---|---|
| Sending `"disabled"` to Sonnet 5.5 | 400 error saying to send `between_tools` instead | Use `{"type": "between_tools"}`. ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting)) |
| Sending `budget_tokens` to a 4.7+ model | 400: `"thinking.type.enabled" is not supported for this model` | Use `adaptive` and `output_config.effort`. |
| Putting `effort` inside `thinking` | Effort is not where the docs say to put it (`output_config.effort`) | Set `output_config.effort`. |
| Expecting a thinking block every time | Code crashes on `block.thinking`, or `thinking_tokens` is 0 | Loop over blocks by type. Adaptive mode may skip thinking. |
| Easy task for the experiment | ON and OFF look identical | Use 10+ multi-step items. |
| One run per condition | Result flips on repeat | Run each several times. |
| `max_tokens` too low with thinking | `stop_reason` is `"max_tokens"`, answer cut off | Raise `max_tokens` or lower effort. |
| Thinking that "omitted" means "free" | Bill is higher than visible text suggests | Read `thinking_tokens`. Billing is for the full thinking. |
| Mixing cited and uncited documents | Request rejected (the docs say a request can't mix them) | Enable citations on all documents or none. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations)) |
| Citations plus `output_config.format` | 400 error | Parse `field: value` lines, validate with the 2.3 model. |
| Trusting `cited_text` blindly | Your check prints NOT FOUND for a page. The docs guarantee valid pointers, so a persistent NOT FOUND points to a bug in your own pipeline (wrong page list, wrong `document_index` mapping, text extractor). Or the quote is real but does not support the claim. | Check the quote against the PDF text in code, fix your page and document mapping, normalise whitespace, then read whether the quote supports the claim. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations)) |
| Off-by-one pages | Cited page looks one too high or low | Pages are 1-indexed and end is exclusive. |
| Citing a scanned PDF | No citations come back | Use a PDF with extractable text. |
| Changing effort mid-conversation | `cache_read_input_tokens` drops to 0 | Keep one thinking config per conversation. |
| Forgetting the spending limit | Surprise bill | Set a Console limit and a per-script spend counter before the lab. |

### Symptom-to-fix walkthrough (added 2026-11, deepening)

Read the symptom, find the cause, apply the fix. ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting), plus the vision, citations and files pages)

| Symptom | Cause (per docs) | Fix |
|---|---|---|
| 400 `"thinking.type.enabled" is not supported for this model...` | Model has no extended thinking (4.7 and later) | `thinking: {type: "adaptive"}` plus `output_config.effort` |
| 400 `"thinking.type.disabled" is not supported...` | Always-on models (Opus 5.5, Fable, Mythos) | Omit `thinking`; use `display: "omitted"` to hide the text |
| 400 `To turn thinking off on this model, send "thinking": {"type": "between_tools"}...` | Sonnet 5.5 rejects `disabled` at every effort | Send `between_tools` at effort high or below |
| 400 `adaptive thinking is not supported on this model` | Haiku 4.5, Sonnet 4.5, Opus 4.5 are extended-only | `{type: "enabled", budget_tokens: N}` |
| 400 `... blocks in the latest assistant message cannot be modified` | Thinking blocks edited, reordered or dropped (including `redacted_thinking` dropped by a type filter) | Echo the assistant turn verbatim |
| 400 `Invalid signature in thinking block. The block is bound to a different conversation` | `system`, `tools` or earlier messages changed | 3.11: drop the named block and later thinking blocks, or use `block_binding`; keep history append-only |
| `thinking` field is empty | `display` default is `omitted` | Set `display: "summarized"`. The empty block is still valid; send it back |
| No thinking block on some turns | Adaptive skips easy requests | Raise effort or prompt; do not assume a block exists |
| 400 on `tool_choice` any or named tool (Sonnet 5.5, Opus 5.5) | Forced tool use rejected on those models | `tool_choice: auto` plus strict tool use or structured outputs |
| 400 on `temperature`, `top_p` or `top_k` (models listed in 3.11) | Sampling parameters rejected (`top_p=1`, or `temperature` plus `top_p` together, also rejected) | Remove `temperature`, `top_p`, `top_k` |
| `stop_reason: "max_tokens"`, truncated text | Thinking used the budget | Raise `max_tokens` or lower effort |
| Last block says `This part of the response was interrupted before it finished.` | Stop right after a tool call or result | Pass the turn back unchanged, add `tool_result` for each `tool_use` |
| `cache_read_input_tokens` drops to 0 | Thinking mode, budget or effort changed | Keep config constant per conversation |
| Effort change has no effect | Extended-only model uses `budget_tokens` | Adjust `budget_tokens` |
| Tool call or `<thinking>` tags appear in text (Opus 5, thinking disabled) | Thinking disabled on a tool-heavy workload | Re-enable thinking; lower effort for cost |
| Image `invalid_request_error` mentioning "many-image requests" | More than 20 images and one exceeds the stricter size limit | Resize to 3,000 px or less per side, or use 20 or fewer image/document blocks |
| Files API 404, or a Messages call fails before inference | Wrong workspace, deleted, or past `expires_at` | Re-upload; check `expires_at` |
| Files API 400 invalid file type | For example an image in a `document` block | Use an `image` block for images |
| 400 with citations plus `output_config.format` | Citations are incompatible with structured outputs | Parse `field: value` lines |
| Few or no citations on a "JSON only" prompt | Prompt asks only for JSON | Ask for `field: value` lines and check in code |
| Validation error mixing `search_result` and other blocks in one `tool_result` | If any block is a `search_result`, all must be | Make all blocks `search_result` |
| Client error asking for streaming | `max_tokens` above 21,333 | Use `client.messages.stream(...)` and `get_final_message()` |
| Surprise payload size and latency with many images | Base64 images resent every turn | Upload once and use `file_id`; downsample |

### Three worked walkthroughs (added 2026-11, deepening)

Each walkthrough has four steps: the symptom, how to confirm the cause, the fix, and how to check the fix worked. All snippets are learning prototypes.

**Walkthrough A: "cannot be modified" after a type filter**

1. **Symptom.** A 400 `invalid_request_error` whose message contains `` `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified ``. It appears on the second request of a tool loop. ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))
2. **Confirm the cause.** Print the block types you received next to the block types you sent back:

```python
print("received:", [b.type for b in response.content])
sent = [m for m in messages if m["role"] == "assistant"][-1]["content"]
print("sent:    ", [b["type"] if isinstance(b, dict) else b.type for b in sent])
```

Not run by the content team — you will run and verify it in the lab.

   If `received` shows `redacted_thinking` and `sent` does not, your code filtered by `type == "thinking"` and dropped it. The same applies to blocks that were reordered or edited. ([thinking](https://platform.claude.com/docs/en/build-with-claude/thinking))
3. **Fix.** Append `{"role": "assistant", "content": response.content}` whole. Do not filter or rebuild.
4. **Check it worked.** Rerun. The two printed lists are now identical, and the second request returns normally. The mismatch can sit in any assistant turn, not only the latest, so if it still fails, compare every stored assistant turn. (Steps 2 and 4 are team advice; the cause and fix are from the docs.)

**Walkthrough B: "bound to a different conversation" after editing `system`**

1. **Symptom.** A 400 like ``messages.{i}.content.{j}: Invalid `signature` in `thinking` block. The block is bound to a different conversation...`` on Sonnet 5.5, Opus 5.5 or Haiku 5.5. It started after you changed the `system` prompt (or `tools`, or an earlier message) between turns. Retrying the same body does not help. ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))
2. **Confirm the cause.** Compare what you stored with what you sent. Save the first request's `system`, `tools` and message list, then diff them against the failing request:

```python
import json
same_system = json.dumps(stored["system"]) == json.dumps(sent["system"])
same_tools = json.dumps(stored["tools"]) == json.dumps(sent["tools"])
same_prefix = stored["messages"] == sent["messages"][:len(stored["messages"])]
print(same_system, same_tools, same_prefix)
```

Not run by the content team — you will run and verify it in the lab.

   Any `False` is the cause: the history was not append-only. Note the `i` and `j` in the error message, which name the block that failed. If the message stops right after ``Invalid `signature` in `thinking` block``, the signature itself was truncated, altered or empty, so check whether your storage layer cut a long string. (The diff code is team advice.)
3. **Fix.** Either remove the named block and every later `thinking` or `redacted_thinking` block, or send the beta header `thinking-binding-controls-2026-08-01` with `thinking.block_binding.prefix_mismatch_behavior` set to `"drop_block"` (on Sonnet 5.5 and Haiku 5.5 only with `adaptive`). For the future, keep history append-only and add instructions with a mid-conversation system message. ([thinking-troubleshooting](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting))
4. **Check it worked.** The three booleans print `True` on the next turn (after you stop editing `system`), or the request with the stripped blocks returns 200. The docs do not describe a verification step, so this one is team advice.

**Walkthrough C: a citation check says NOT FOUND**

1. **Symptom.** Your Part 2 check prints that `cited_text` was NOT FOUND on the cited page, although the answer looks right.
2. **Confirm the cause.** Print the quote and the page text side by side:

```python
page_index = c.start_page_number - 1          # pages are 1-indexed
print("cited:", repr(c.cited_text))
print("page :", repr(pages[page_index][:300]))
print("norm :", " ".join(c.cited_text.split()) in " ".join(pages[page_index].split()))
```

Not run by the content team — you will run and verify it in the lab.

   Two likely causes. First, an index mistake: `pages` is a Python list, which starts at 0, but `start_page_number` starts at 1, and `end_page_number` is exclusive. If the quote is on the page before or after the one you printed, that is the cause. Second, whitespace: if the `norm` line prints `True` while the plain `in` test is `False`, the text matches except for line breaks or spacing from your PDF extractor. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
3. **Fix.** Use `pages[c.start_page_number - 1]`, and compare after collapsing whitespace on both sides. If neither helps, a persistent NOT FOUND points to a bug in your own pipeline, not to the API: check your page list, your `document_index` mapping (when you send several documents) and your text extractor. The docs guarantee valid pointers into the provided documents. Until you find the bug, treat that citation as unverified and do not show it. Keep the other check too: a real quote may still not support the claim, so read it. The docs also say the API does not guarantee each field has a value and at least one citation. ([citations](https://platform.claude.com/docs/en/build-with-claude/citations))
4. **Check it worked.** Run the check over every citation in a known-good test PDF. Citations that failed only by off-by-one or whitespace should now pass. Keep a failing example on purpose (a quote you edit by hand) to prove the check can still say NOT FOUND. (The whitespace cause, the print lines and the test are team advice, not from the docs. Whether two extractors produce different spacing was not verified.)

---

## 9. Explain it back

Answer each in your own words. Do not copy the lesson.

1. Sonnet 5.5 rejects `thinking: {"type": "disabled"}`. What do you send instead, and what happens to the response? Then say why "omitted" display saves latency but not money, and which usage field shows the real thinking cost.
2. You must decide whether thinking is worth it for one task. Describe the experiment you would run: the task you pick and why, the number of runs, what you record per run, and what result would make you turn thinking off.
3. You ask a question about a PDF with citations on. Describe what comes back, what a `page_location` citation contains, how you would check it, and why you cannot also set `output_config.format`. What do you do instead?

**More prompts (added 2026-11, deepening).** Answer these too.

4. Your agent loop gets a 400 saying thinking blocks "cannot be modified". Explain what the loop did wrong, why filtering by `type == "thinking"` is a trap, and how you would write the loop instead.
5. Compare `display` values `omitted`, `summarized` and `updates` for a streamed response with tool calls: what comes back, what changes in latency, and what does not change in billing?
6. You must let many users ask questions about their own uploaded PDFs. Choose between base64, `url` and `file_id`, name the cache and security choices you make, and say what you would verify in code on every cited answer.

---

## 10. Sources

- Thinking: https://platform.claude.com/docs/en/build-with-claude/thinking
- Steering thinking (effort, cost, pricing): https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
- Troubleshooting thinking: https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
- Extended thinking (legacy manual mode): https://platform.claude.com/docs/en/build-with-claude/extended-thinking
- Citations: https://platform.claude.com/docs/en/build-with-claude/citations
- PDF support: https://platform.claude.com/docs/en/build-with-claude/pdf-support
- Vision: https://platform.claude.com/docs/en/build-with-claude/vision
- Python SDK: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Pricing: https://platform.claude.com/docs/en/about-claude/pricing
- Thinking in tool and multi-turn workflows (added 2026-11): https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows
- Effort (added 2026-11): https://platform.claude.com/docs/en/build-with-claude/effort
- Files API (added 2026-11): https://platform.claude.com/docs/en/build-with-claude/files
- Search results (added 2026-11): https://platform.claude.com/docs/en/build-with-claude/search-results
- Handle tool calls (added 2026-11): https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- Prompt caching (added 2026-11; first 100,000 characters read): https://platform.claude.com/docs/en/build-with-claude/prompt-caching
