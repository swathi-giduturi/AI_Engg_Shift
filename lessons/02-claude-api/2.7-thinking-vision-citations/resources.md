# Resource brief: 2.7 Extended thinking, images, PDFs and citations

Outcome: turn thinking on and off for one task and report measured cost, latency and correctness; answer a question from a PDF with citations. Prerequisites: 2.3, 2.6. JD: R1, R7, P3. Brief built 2026-11-26.

Reading note: pages were read through WebFetch (a processed version). Long pages (thinking, citations, PDF support, vision) were saved to disk and read in parts; the thinking page was read up to the streaming section in the first pass; the rest (streaming, effort, tool use, preservation, caching, context window, encryption, redacted thinking, limits) was read in the 2026-11-27 deepening pass (see sections 1b to 1h). Every other cited page section was read as quoted. Cost warning for the lab (TOPICS.md note): thinking tokens and PDF pages are billed; set a spending limit.

## 1. Key facts

1. The docs have changed the thinking model. Current models think "adaptively": the model decides whether and how much to think on each request. The old manual mode, `thinking: {type: "enabled", budget_tokens: N}`, is called "Extended thinking" and is "a legacy feature", deprecated; Claude 4.7 and later models reject it with a 400 error. https://platform.claude.com/docs/en/build-with-claude/extended-thinking
2. Messages API: thinking is "On by default" on some models; `thinking: {"type": "disabled"}` turns it off "on models that accept that value". https://platform.claude.com/docs/en/build-with-claude/thinking
3. Per-model behaviour (thinking page table, "No `thinking` field" column): Claude Sonnet 5.5, Opus 5.5, Haiku 5.5 and Sonnet 5 default to adaptive thinking. Claude Haiku 4.5, Sonnet 4.5, Opus 4.5, Sonnet 4.6, Opus 4.6 default to thinking off. https://platform.claude.com/docs/en/build-with-claude/thinking
4. The `thinking.type` values and meaning: `"adaptive"` (model decides when and how much to think), `"enabled"` with `budget_tokens` (legacy fixed budget), `"disabled"` (no thinking, where accepted), `"between_tools"` (Claude Sonnet 5.5 only; no up-front thinking). https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
5. Turning thinking OFF differs per model. Sonnet 5.5: `"disabled"` returns a 400 at every effort level; send `thinking: {"type": "between_tools"}` instead (accepted at effort `high` or below). Haiku 4.5: omit `thinking` (it is off by default). Opus 5.5 cannot turn thinking off (`"disabled"` rejected). Sonnet 5 accepts `"disabled"`. https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
6. Exact Sonnet 5.5 error text for `disabled`: `To turn thinking off on this model, send "thinking": {"type": "between_tools"} instead of {"type": "disabled"}. The model does not think before responding. The short updates it writes between tool calls come back as thinking blocks.` https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
7. With `between_tools` and no tools, "the response contains only text". `between_tools` accepts no other field (so `display` is invalid with it). https://platform.claude.com/docs/en/build-with-claude/thinking
8. Other exact 400 messages: `"thinking.type.enabled" is not supported for this model. Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.` and `adaptive thinking is not supported on this model` (Haiku 4.5, Sonnet 4.5, Opus 4.5 are extended-thinking-only). https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
9. Effort is set at `output_config.effort`, not inside `thinking`. Levels: `max` (thinks most, no length limit), `xhigh` (more than `high`), `high` (default on most models), `medium` (default on Opus 5.5 and Haiku 5.5), `low` (minimizes thinking, skips it for simple tasks). No level guarantees a thinking block. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
10. For less thinking on Sonnet 5.5, lower the effort level; asking in the system prompt to think less "doesn't reliably reduce its thinking". https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
11. A thinking response has `thinking` content blocks before the `text` blocks. Each has a `signature` field (an encrypted copy of the full reasoning, to be passed back unchanged in multi-turn and tool-use conversations). The `thinking` text is a summary, "never the raw chain of thought". https://platform.claude.com/docs/en/build-with-claude/thinking
12. `display` values: `"summarized"` (summary text returned; default on Opus 4.6, Sonnet 4.6 and earlier), `"omitted"` (blocks returned with an empty `thinking` field; default on Sonnet 5.5, Opus 5.5, Sonnet 5, Haiku 5.5 and others), `"updates"` (beta, needs beta header `thinking-display-updates-2026-08-18`). Set `thinking: {"type": "adaptive", "display": "summarized"}` to see the text. https://platform.claude.com/docs/en/build-with-claude/thinking
13. Cost: thinking tokens are "billed as output tokens", even when the text is not returned, and count toward `max_tokens`. You are billed for the full thinking, not the summary; "Omitting reduces latency, not cost." https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
14. How to measure thinking cost: read `usage.output_tokens_details.thinking_tokens`. It is always less than or equal to `output_tokens`; `output_tokens` stays the billing total. When streaming it appears only on the final `message_delta` event. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
15. Cost control: no thinking budget in adaptive mode. `max_tokens` is a hard cap on thinking plus text; `effort` is soft guidance. If `stop_reason` is `"max_tokens"`, raise `max_tokens` or lower effort. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
16. Adaptive mode can skip thinking: a skipped turn has no thinking block, so do not build logic that assumes one. A forced `tool_choice` (`any` or a named tool) also gives no thinking block where it is accepted. CORRECTION (2026-11-27): on Claude Sonnet 5.5 and Opus 5.5 (and the Fable and Mythos 5.x models) forced tool use is rejected with a 400 error on every request, so use `tool_choice: {"type": "auto"}` there (see fact 35). https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost , https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting and https://platform.claude.com/docs/en/build-with-claude/thinking
17. Legacy manual budget rules (still valid on Haiku 4.5): `budget_tokens` minimum 1,024; must be less than `max_tokens`; it is "a target rather than a strict cap". Docs tuning advice: start near 1,024 for simple tasks, 16,000 or more for complex ones; test settings. https://platform.claude.com/docs/en/build-with-claude/extended-thinking
18. Caching interaction: changing thinking mode, `budget_tokens` or the effort value between requests can invalidate message-level cache breakpoints (docs show `cache_creation_input_tokens` 3546 and `cache_read_input_tokens` 0 on the request after effort changed). Keep one thinking config per conversation. Links to 2.6. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
19. Docs say to verify steering on your own workload: run a sample with and without, and compare how often thinking triggers, output token usage, latency and answer quality. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
20. Images: an `image` content block with `source` of type `base64` (needs `media_type`, `data`), `url` (needs `url`) or `file` (needs `file_id`, from the Files API). Formats: `image/jpeg`, `image/png`, `image/gif`, `image/webp`; animated GIF uses first frame only. https://platform.claude.com/docs/en/build-with-claude/vision
21. Image limits: 100 images per API request for 200k-context models, 600 for others; max 8000x8000 px; above 20 images per request a stricter per-image dimension limit applies (error is `invalid_request_error` mentioning "many-image requests"); max 10 MB per image base64-encoded on the Claude API; request cap 128 MB. https://platform.claude.com/docs/en/build-with-claude/vision
22. Image cost: each 28x28 px patch is one visual token, so cost is `⌈width / 28⌉ × ⌈height / 28⌉`. Cap: Standard tier (all models except 4.7+) 1,568 tokens, long edge 1,568 px; High-resolution tier (Claude 4.7 and later) 4,784 tokens, long edge 2,576 px. Table rows: 1000x1000 px = 1,296 tokens on both tiers; 1920x1080 = 1,560 (standard) or 2,691 (high-res). https://platform.claude.com/docs/en/build-with-claude/vision
23. Vision advice: put images before text; for several images label each ("Image 1:"). Limits: may hallucinate on low-quality, rotated or under-200 px images; counting is approximate; cannot identify people; Claude cannot generate or edit images. https://platform.claude.com/docs/en/build-with-claude/vision
24. PDFs go in a `document` content block. Source types: `url` (`{"type": "url", "url": ...}`), `base64` (`media_type: "application/pdf"`), `file` (`file_id`). Limits: 128 MB request on the Claude API; 600 pages per request (100 when the context window is under 1M tokens); standard PDF, no passwords or encryption. https://platform.claude.com/docs/en/build-with-claude/pdf-support
25. How PDFs are processed and billed: each page becomes an image and its text is extracted and given alongside. Cost: roughly 1,500-3,000 text tokens per page plus at most 1,568 image tokens per page; "no additional PDF fees". Best practices: PDFs before text, standard fonts, upright pages, use the PDF viewer's page numbers in prompts, split large PDFs. https://platform.claude.com/docs/en/build-with-claude/pdf-support
26. Citations are switched on per document with `"citations": {"enabled": true}` on the `document` block. A request cannot mix documents with citations on and off. Claude can cite text but not images; a scanned PDF with no extractable text cannot be cited. https://platform.claude.com/docs/en/build-with-claude/citations
27. Citation types by document type: plain text gives `char_location` (`start_char_index`, `end_char_index`, 0-indexed, end exclusive); PDF gives `page_location` (`start_page_number`, `end_page_number`, 1-indexed, end exclusive); custom content gives `content_block_location` (`start_block_index`, `end_block_index`). All carry `cited_text`, `document_index` (0-indexed across all document blocks in the request) and `document_title`. https://platform.claude.com/docs/en/build-with-claude/citations
28. Response shape: the answer arrives as several `text` blocks; a block with a claim carries a `citations` list. Text and PDFs are chunked into sentences by the API. `title` and `context` on the document are passed to the model but cannot be cited from. https://platform.claude.com/docs/en/build-with-claude/citations
29. Citation cost: citations add a slight input-token increase; `cited_text` "does not count toward output tokens" and is not counted as input when passed back. Citations work with prompt caching (put `cache_control` on the document block), token counting and batch. https://platform.claude.com/docs/en/build-with-claude/citations
30. Citations and structured output (2.3) clash: citations on a `document` or `search_result` block plus `output_config.format` (or deprecated `output_format`) returns a 400. For cited fields, ask for one `field: value` line per field and parse the lines. Do not ask for "only JSON": the response "might contain few or no citations". The page says the API does not guarantee each field has a value and at least one citation, so check in code. https://platform.claude.com/docs/en/build-with-claude/citations

### 1b. Thinking with tool use, preserving blocks, redacted_thinking (added 2026-11, deepening)

Source for all of 1b: https://platform.claude.com/docs/en/build-with-claude/thinking (sections "Thinking with tool use", "Preserving thinking blocks", "Thinking encryption", "Redacted thinking blocks"), read 2026-11-27, plus the pages named per fact.

31. A tool-use loop is ONE assistant turn (thinking, tool_use, tool_result, final text). The whole turn runs in one thinking mode; you cannot toggle thinking mid-turn. If you do (for example between a tool call and its result) the API does not error: it silently disables thinking for that request and may strip thinking blocks that would make an invalid turn. To confirm thinking was active, check that `thinking` blocks are present in the response. Toggle between turns, not within them. https://platform.claude.com/docs/en/build-with-claude/thinking
32. Rules for returning thinking blocks. Required: within a tool-use turn, pass thinking blocks back. Recommended: across turns, pass everything back. Allowed: outside tool use, omit prior turns' thinking, but not a block between two that you keep. Within the latest assistant message the sequence of consecutive `thinking` blocks must match what the model generated (no rearranging, editing or partial dropping), `redacted_thinking` included. https://platform.claude.com/docs/en/build-with-claude/thinking
33. Error for modified blocks: a 400 `invalid_request_error` whose message contains: `` `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified ``. The mismatch can be in any assistant turn although the message says "latest". Fix: echo the assistant turn back verbatim. The one exception: text placed in the empty `thinking` field of an `omitted` block is ignored, not rejected. https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting and https://platform.claude.com/docs/en/build-with-claude/thinking
34. Round-trip pattern (code in section 3, sample D): send request with `tools`; find the `tool_use` block; send a second request whose messages are the original user message, `{"role": "assistant", "content": response.content}` (the content echoed exactly, thinking block alongside `tool_use`), then a `user` message with a `tool_result` block (`tool_use_id`, `content`). In that user message the `tool_result` blocks must come FIRST; text goes after. Repeat while `stop_reason` is `tool_use`. A note Claude writes before a tool call comes back as a `text` block, or on models with progress updates as another `thinking` block. https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows and https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
35. Forced tool use and thinking: with manual extended thinking (`type: "enabled"`) only `tool_choice` `auto` (default) or `none` works; `any` or a named tool is an error. Adaptive thinking supports forced tool use EXCEPT on Claude Opus 5.5, Sonnet 5.5, Fable 5.2, Mythos 5.2, Fable 5.1 and Mythos 5.1, which reject it with a 400 on every request (use `auto` plus strict tool use or structured outputs). Where accepted, the response starts with the tool call and has no `thinking` block. Also: Claude 4.6 and later reject a prefilled final assistant turn with a 400. https://platform.claude.com/docs/en/build-with-claude/thinking
36. `redacted_thinking`: the API may return a block `{"type": "redacted_thinking", "data": "..."}` when part of the reasoning is safety-redacted. `data` is encrypted and opaque. Pass it back unchanged in multi-turn tool conversations. If code filters blocks by `block.type == "thinking"` it silently drops `redacted_thinking` blocks and breaks the protocol, so keep both types (simplest: echo `response.content` whole). It is a different thing from `display: "omitted"`, which returns normal `thinking` blocks with an empty `thinking` field. https://platform.claude.com/docs/en/build-with-claude/thinking
37. `signature`: opaque, do not parse; much longer on Claude 4 and later; compatible across platforms (a value from one platform works on another), except blocks from some models bind to the account that produced them. An empty `thinking` field is still a complete block: the `signature` holds the reasoning, send it back. https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting

### 1c. Interleaved thinking and progress updates (between_tools) (added 2026-11, deepening)

38. Interleaved thinking = Claude thinks between tool calls, reasoning about each tool result before the next action. With adaptive thinking it is automatic on every model that supports adaptive thinking. On Claude Fable 5.2/5.1/5, Mythos 5.2/5.1/5, Mythos Preview, Opus 5.5, Opus 5, Sonnet 5.5, Opus 4.8 and Opus 4.7, reasoning between tool calls always appears in thinking blocks. It changes where thinking blocks sit, not whether tool calls can chain. Manual-mode interleaving needs a beta header and changes how the budget counts (not read in detail; see section 8). Only for tools used through the Messages API. https://platform.claude.com/docs/en/build-with-claude/thinking
39. Worked comparison: without interleaving, one thinking block at the start, then later responses after tool results have no thinking block; with interleaving, a thinking block can precede each next tool call and the final text. Even with interleaving, "follow-up requests that only process tool results can still skip thinking at any level". https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows and https://platform.claude.com/docs/en/build-with-claude/effort
40. Progress updates (Fable 5.2/5.1/5, Mythos 5.2/5.1, Opus 5.5, Sonnet 5.5): a note on what the model just found and will do next, written for the person watching the agent. Each is its own `thinking` block with its own `signature`, immediately before the `tool_use` or `server_tool_use` block it introduces. At most one per tool call; the model may skip any. Not the same as interleaved thinking (a response can contain both). Pass them back unchanged. https://platform.claude.com/docs/en/build-with-claude/thinking
41. What each `display` value returns, reasoning block vs progress-update block: `"omitted"` (default on these models) empty / empty; `"updates"` (beta) empty / summary text; `"summarized"` summary / summary (not distinguishable). Under `"updates"`, any `thinking` block with non-empty text is a progress update: render those, ignore empty ones. A progress-update block can come back empty under any `display`. Progress update counts toward `usage.output_tokens` at full length, not the summary's. https://platform.claude.com/docs/en/build-with-claude/thinking
42. `between_tools` (Claude Sonnet 5.5 only) is the lowest setting: no up-front thinking, progress updates come back WITH summary text (as under `updates`). Accepted only at effort `high` or below. Exact 400 messages: at `xhigh`/`max`: `output_config.effort 'xhigh' is not supported when thinking is disabled on this model. Use effort 'high' or below, or enable thinking.` With a per-message effort that differs from the level in effect: `messages.N: output_config.effort 'low' differs from the 'high' in effect before it; effort cannot change when thinking is disabled on this model. Use effort 'high', or enable thinking.` On other models: `"thinking.type.between_tools" is not supported for this model.` `between_tools` takes no other field (`display`, `budget_tokens`, `block_binding` give 400). https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
43. If a response stops on `max_tokens`, `model_context_window_exceeded` or `stop_sequence` soon after a tool call or result, its last block can be a progress-update block whose text (under `updates` and `summarized`) is exactly `This part of the response was interrupted before it finished.` To continue: pass the assistant turn back unchanged and append a new `user` message with a `tool_result` for each `tool_use`. https://platform.claude.com/docs/en/build-with-claude/thinking

### 1d. Multi-turn thinking, context and cost (added 2026-11, deepening)

44. Prior-turn thinking is per-model. KEEP ALL prior turns: Opus 4.5 and later Opus, Sonnet 4.6 and later Sonnet, Haiku 5.5, Fable and Mythos models. LAST-TURN-ONLY: earlier Opus and Sonnet models and all Haiku through Haiku 4.5 (the API strips older blocks automatically when passed back). Do not prune yourself; the API filters and bills input tokens only for blocks actually shown to Claude. Override with the `clear_thinking_20251015` context-editing strategy. Keep-all models cost more context in long conversations because retained thinking counts as input. https://platform.claude.com/docs/en/build-with-claude/thinking
45. Context window rules: current-turn thinking counts toward `max_tokens`, is billed as output and occupies window space. On keep-all models prior thinking counts toward the window and is billed as input; on last-turn-only models it drops out. On Claude 4.5 models and newer, input plus `max_tokens` over the window is accepted, and generation that reaches the limit stops with `stop_reason: "model_context_window_exceeded"` (earlier models return a validation error). Use the token counting API for multi-turn counts. https://platform.claude.com/docs/en/build-with-claude/thinking
46. Caching: thinking config and resolved effort are rendered into the prompt. Switching among `adaptive`/`enabled`/`disabled` or changing `budget_tokens` invalidates cache breakpoints (message-level always; tool and system breakpoints can too). Changing effort can invalidate message-level breakpoints on any model. Setting a parameter to its default equals omitting it. Thinking blocks are cached automatically with tool results during a tool loop and count as input when read from cache. Thinking-heavy tasks often outlast the 5-minute default cache: the page tips the 1-hour cache. Per-message effort (a `role: "system"` message inside `messages`) keeps the cache. https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/build-with-claude/effort
47. Symptom `cache_read_input_tokens` falls to zero after changing thinking settings: keep thinking config and effort constant within a conversation. https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
48. Preserved-thinking prefix check (Fable 5.2/5.1, Mythos 5.2/5.1, Opus 5.5, Sonnet 5.5, Haiku 5.5): if your code changes `system`, `tools` or an earlier message, thinking blocks after the change fail the check and the request can get a 400: ``messages.{i}.content.{j}: Invalid `signature` in `thinking` block. The block is bound to a different conversation. Remove the block, or set `thinking.block_binding.prefix_mismatch_behavior` to "drop_block".`` Fixes: send beta header `thinking-binding-controls-2026-08-01` and set `thinking.block_binding.prefix_mismatch_behavior` to `"drop_block"` (on Sonnet 5.5 and Haiku 5.5 only with `adaptive`), or strip the named block and every later `thinking`/`redacted_thinking` block. Retrying the same body does not help. Prevention: append-only history; add instructions with a mid-conversation system message, not by editing `system` or `tools`. If the message stops after ``Invalid `signature` in `thinking` block`` the signature itself was truncated, altered or empty. https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
49. Switching models mid-conversation: keep passing thinking blocks unchanged; the API drops blocks the target model cannot read, without billing them, and a model that can read them still gets them. Sonnet 5.5 reads blocks from Sonnet 5, Opus 4.8, Haiku 4.5 and earlier models (and Haiku 5.5 on the Claude API); it does not read Opus 5, Opus 5.5 or Fable/Mythos blocks. Stripping blocks yourself loses fallback credit. https://platform.claude.com/docs/en/build-with-claude/thinking
50. Sampling parameters: on the models the thinking page lists (Opus 4.7 and later, Sonnet 5 and later, Haiku 5.5, Fable, Mythos) a non-default `temperature`, `top_p` or `top_k` returns a 400 on every request; the `top_p` default is 0.99, so `top_p=1` is rejected, and `temperature` plus `top_p` together is rejected even at defaults (review re-read of the thinking page, 2026-11-27); with API version `2026-10-21` any value of them returns a 400 on every model. So do NOT set `temperature` in the thinking on/off lab. https://platform.claude.com/docs/en/build-with-claude/thinking
51. Long requests: the SDK requires streaming when `max_tokens` is greater than 21,333 (client-side check). Use `.stream()` plus `.get_final_message()` if you do not need events. For thinking above roughly 32k tokens per request the page recommends batch processing. Max output is 128K on Sonnet 5.5, Opus 5.5, Haiku 5.5 and 64K on Haiku 4.5. https://platform.claude.com/docs/en/build-with-claude/thinking

### 1e. Streaming thinking and effort as a cost lever (added 2026-11, deepening)

52. Streaming order for a thinking block: `content_block_start` with `content_block` `{"type": "thinking", "thinking": "", "signature": ""}`, then `content_block_delta` events with `delta.type` `thinking_delta` (field `thinking`), then one `signature_delta` (field `signature`) just before `content_block_stop`; the text block follows (`text_delta`). Text may arrive in uneven chunks. https://platform.claude.com/docs/en/build-with-claude/thinking
53. Display modes while streaming: `"summarized"` streams summary text as `thinking_delta`s; `"omitted"` sends one `thinking_delta` with an empty `thinking` string, then one `signature_delta`, then closes, and text starts at once (lower time to first text); `"updates"` (beta) streams like omitted for reasoning blocks, and each progress-update block streams its text as `thinking_delta`s before the `tool_use` block it introduces, after a pause of several seconds. https://platform.claude.com/docs/en/build-with-claude/thinking
54. To rebuild complete thinking blocks with signatures after streaming, use `stream.get_final_message()` (TypeScript `stream.finalMessage()`), do not concatenate deltas yourself. `thinking_tokens` is on the final `message_delta` only (fact 14). https://platform.claude.com/docs/en/build-with-claude/thinking
55. Effort scope: `output_config.effort` affects all output tokens: text, tool calls and arguments, and thinking when active. It works with or without thinking and is "a behavioral signal, not a strict token budget" (low effort still thinks on hard problems, less). Lower effort means fewer and terser tool calls. Hard ceiling = `max_tokens`. `adaptive` is a thinking mode, not an effort value. https://platform.claude.com/docs/en/build-with-claude/effort and https://platform.claude.com/docs/en/build-with-claude/thinking
56. Which control to use (thinking page): lower cost or latency on a thinking workload, lower `effort` first; thinking too rarely or shallowly, raise `effort` or steer; thinking fully off, `thinking: {type: "disabled"}` where allowed (Sonnet 5.5 uses `between_tools`); hard spend ceiling, `max_tokens`. https://platform.claude.com/docs/en/build-with-claude/thinking
57. Effort defaults and starting points: default is `high` on most models, `medium` on Opus 5.5 and Haiku 5.5; setting the default value equals omitting the parameter. Sonnet 5.5: levels are calibrated differently from Sonnet 5, run a fresh sweep; start with `high` unless agentic or latency-sensitive; for agentic coding start `medium`; for chat start `medium` or `low`; `xhigh`/`max` only where evals show gain; thinking counts toward `max_tokens` even when not returned. Haiku 5.5: start `medium`, `low` is cheapest and fastest but more likely to skip a search or check in long agent prompts. Docs repeat "run an effort sweep on your own evals". https://platform.claude.com/docs/en/build-with-claude/effort
58. On Claude Opus 5, changing effort "does not reliably shorten responses": effort controls thinking volume, not visible length, so prompt for length. Opus 4.7: `max` "can lead to overthinking" on some structured-output or less intelligence-sensitive tasks. Opus 4.5 is the one extended-thinking-only model that supports effort and composes it with `budget_tokens`. Effort is the primary thinking lever only in adaptive mode; on extended-thinking-only models depth is set by `budget_tokens` (symptom "Setting effort does not change thinking"). https://platform.claude.com/docs/en/build-with-claude/effort and https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
59. Changing top-level `output_config.effort` between requests can invalidate all or part of the prompt cache; pick one level per cached conversation, or use per-message effort on models that support it (Fable, Mythos, Opus 5.5, Opus 5, Sonnet 5.5, Haiku 5.5, on supported platforms). https://platform.claude.com/docs/en/build-with-claude/effort

### 1f. Images in depth (added 2026-11, deepening)

60. Three `image` source types: `base64` (`media_type`, `data`), `url`, `file` (`file_id`). On Amazon Bedrock and Claude Models on Google Cloud (Google managed) only base64 works. Images before text works best. https://platform.claude.com/docs/en/build-with-claude/vision
61. Several images: interleave a label text block and an image block ("Image 1:", image, "Image 2:", image, then the question). In a multi-turn conversation, add new images in later `user` turns; Claude has access to every earlier image, so follow-ups work without resending them in that turn's content (though the request still resends history). https://platform.claude.com/docs/en/build-with-claude/vision
62. Image inside a tool result: a `tool_result` block's `content` is a string or a list of blocks of type `text`, `image`, `document` or `search_result`. Example shape: `{"type": "tool_result", "tool_use_id": "...", "content": [{"type": "text", "text": "15 degrees"}, {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": "..."}}]}`. Images nested in `tool_result` count toward the more-than-20-images threshold. A computer-use or browser-use `tool_result` image over the model's limits is rejected with a validation error instead of downscaled, so resize it first. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls and https://platform.claude.com/docs/en/build-with-claude/vision
63. Preprocessing and cost control: images over the tier's long-edge or visual-token limit are downscaled keeping aspect ratio (1920x1080 becomes 1456x819 at standard tier). High-resolution tier can use up to roughly three times the visual tokens of standard; downsample if you do not need the fidelity; resizing before upload also lowers latency. Worked costs: 1000x1000 about $1.30 per thousand images at Haiku 4.5 input $1/MTok; at Opus 5.5 $4/MTok about $5.18 per thousand, 4K image about $19.14 per thousand. https://platform.claude.com/docs/en/build-with-claude/vision
64. Quality guidance: make text legible, do not crop away needed context, downscaling can make text unreadable. Lossy compression (JPEG, lossy WebP) cuts request size and latency but artifacts hurt accuracy, especially after several passes; inspect the actual images sent. To reject rather than resize an oversized image the page names two spellings: "set the image block's `transformations` field" and `"oversized_image": "error"` (the page is not consistent; see section 8). Claude does not read image metadata. Claude cannot say whether an image is AI-generated; coordinates and counts are approximate. https://platform.claude.com/docs/en/build-with-claude/vision
65. Base64 vs Files API for images: each request resends full history, so base64 images are resent on every turn and grow payload and latency; uploading once and referencing `file_id` keeps payloads small. Even with the Files API, many large images can fail before the 600-image count, so downsample before upload. https://platform.claude.com/docs/en/build-with-claude/vision

### 1g. Files API (added 2026-11, deepening)

66. Files API: upload once, reference by `file_id` in `document`, `image` or `container_upload` blocks. It is out of beta: no beta header needed (old `anthropic-beta: files-api-2025-04-14` is optional; requests that send it keep the old response shapes). Stable SDK namespace is `client.files` (older: `client.beta.files`). Endpoint `POST /v1/files`. https://platform.claude.com/docs/en/build-with-claude/files
67. Upload response fields: `id`, `type` ("file"), `filename`, `mime_type`, `size_bytes`, `created_at`, `downloadable` (false for files you upload), `expires_at` (null if none). Python: `client.files.upload(file=("document.pdf", open("/path/to/document.pdf", "rb"), "application/pdf"))` then `.id`. Other calls: `client.files.list()`, `client.files.retrieve_metadata(file_id)`, `client.files.delete(file_id)`. https://platform.claude.com/docs/en/build-with-claude/files
68. File type to block: PDF `application/pdf` and plain text `text/plain` go in `document`; `image/jpeg`, `image/png`, `image/gif`, `image/webp` go in `image`; datasets go in `container_upload`. `.docx`/`.xlsx` are not supported in `document` blocks: convert to text (or PDF for docx with images, which also allows citations). Block shape: `{"type": "document", "source": {"type": "file", "file_id": "..."}, "title": ..., "context": ..., "citations": {"enabled": true}}`. https://platform.claude.com/docs/en/build-with-claude/files
69. Limits: 500 MB per file, 1 TB per organization; file name 1 to 255 characters without `<`, `>`, `:`, `"`, `|`, `?`, `*`, `\`, `/` or control characters; about 500 file-API requests per minute. Errors: 404 file not found; 400 invalid file type (for example an image in a `document` block); 400 not downloadable; 400 exceeds context window size; 400 invalid file name; 413 file too large; 400 storage limit exceeded. https://platform.claude.com/docs/en/build-with-claude/files
70. Lifecycle: files persist until `DELETE /v1/files/{file_id}` or `expires_at`; cannot be modified or renamed (upload new, delete old); deleted files cannot be recovered. Optional expiry: form field `expires_in_seconds`, integer 3,600 (1 hour) to 7,776,000 (90 days), set once at upload. After expiry: content download returns 404, a Messages request that references the file fails before inference, metadata stays readable up to 30 days. List: up to `limit` (default 20, max 1,000), newest first, `next_page` cursor passed as `page`; up to 100 `ids[]` per lookup (missing IDs are silently left out). Uploaded files cannot be downloaded (400); only skill or code-execution outputs can. https://platform.claude.com/docs/en/build-with-claude/files
71. Cost: upload, download, list, get metadata and delete are free; file content used in a Messages request is priced as input tokens. Not eligible for zero data retention (retained until deleted or expired). https://platform.claude.com/docs/en/build-with-claude/files
72. Security: files are scoped to the workspace, not to an end user, conversation or session; any API key with workspace access can use any file in it. Never accept `file_id` values from end users; keep the user-to-file mapping in your app; use one workspace per tenant in multitenant apps. https://platform.claude.com/docs/en/build-with-claude/files

### 1h. More citable sources, streaming citations, PDF sources and caching (added 2026-11, deepening)

73. Three citable document types: plain text (sentence chunking, `char_location`), PDF (sentence chunking of extracted text, `page_location`), custom content (no further chunking, `content_block_location`). Plain text source: `{"type": "text", "media_type": "text/plain", "data": "..."}`. Custom content source: `{"type": "content", "content": [{"type": "text", "text": "First chunk"}, {"type": "text", "text": "Second chunk"}]}`; each text block is one chunk, the smallest citable unit; use it for lists, transcripts, bullets and finer granularity. For RAG, put each chunk in a plain text document (sentence-level cites) or custom content (your own chunking). Text and PDF documents can also be given by `file_id`. https://platform.claude.com/docs/en/build-with-claude/citations
74. `search_result` block (cite your own RAG content like web results): required `type: "search_result"`, `source` (any stable string, URL or something like `kb://article-1234`), `title`, `content` (array of text blocks, text only, non-empty); optional `citations: {"enabled": true}` and `cache_control`. Two ways to supply: in a `tool_result` from your own tool, or as top-level content in a `user` message. https://platform.claude.com/docs/en/build-with-claude/search-results
75. Citation on a search result is `search_result_location` with `type`, `source`, `title`, `cited_text`, `search_result_index` (0-based over all `search_result` blocks in the request in order, across messages and tool results), `start_block_index`, `end_block_index` (exclusive, always greater than start). Claude cites whole blocks, not substrings; split content into smaller blocks for finer citations. https://platform.claude.com/docs/en/build-with-claude/search-results
76. Search-result rules: citations are disabled by default and all-or-nothing (mixing enabled and disabled results in a request is an error); in a `tool_result`, if any block is a `search_result` all must be (mixing gives a validation error); `search_result` blocks only in `user` messages (assistant messages with them are rejected); if the web search tool is enabled in the same request, citations must be on for all `search_result` blocks; an empty search should return a plain text block such as `{"type": "text", "text": "No results found."}`, not an error; a prompt asking only for JSON can give few or no citations. https://platform.claude.com/docs/en/build-with-claude/search-results
77. Streaming citations: a `citations_delta` delta inside `content_block_delta`; each delta carries one `citation` object (for example `char_location` with `cited_text`, `document_index`) to append to the `citations` list of the current `text` block. Collect them per block index. https://platform.claude.com/docs/en/build-with-claude/citations
78. Caching a cited document: citation blocks in responses cannot be cached, but the source documents can. Put `cache_control: {"type": "ephemeral"}` on the top-level `document` block. Default cache lifetime 5 minutes, refreshed free on each use; 1-hour option `"cache_control": {"type": "ephemeral", "ttl": "1h"}`; write 1.25x (5 min) or 2x (1 hour) base input price, read 0.1x base (0.05x on Opus 5.5 and Sonnet 5.5). Minimum cacheable prompt: 512 tokens on Sonnet 5.5, Opus 5.5, Haiku 5.5; 1,024 on Sonnet 5; 4,096 on Haiku 4.5. Usage fields: `cache_creation_input_tokens`, `cache_read_input_tokens`, `input_tokens` (tokens after the last breakpoint). https://platform.claude.com/docs/en/build-with-claude/citations and https://platform.claude.com/docs/en/build-with-claude/prompt-caching (first 100,000 characters of that page read; the rest was not)
79. PDF source choice: URL for a hosted PDF; base64 for a local PDF; Files API (`file_id`) for a large PDF or one used repeatedly. Bedrock and Google-managed: base64 only. Both the 128 MB and 600/100-page limits apply to the whole request payload. Dense PDFs can fill the context window before the page limit; requests with large PDFs can fail before the page limit even with the Files API; the page advises splitting into sections and downsampling embedded images (each page is processed as an image). Best practices include "Split large PDFs into chunks when needed" and "Enable prompt caching for repeated analysis". Batches: the page links a "process document batches" section (not read). https://platform.claude.com/docs/en/build-with-claude/pdf-support
80. PDF plus tools: tool_result content may include a `document` block (for example `{"type": "document", "source": {"type": "text", "media_type": "text/plain", "data": "15 degrees"}}`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls

81. Valid-pointer guarantee (citations page, Tip "Comparison with prompt-based approaches", read 2026-11-27): "Because the API parses citations into the response formats described in the following sections and extracts `cited_text` directly, citations are guaranteed to contain valid pointers to the provided documents." So the API extracts `cited_text` itself from your documents; it is not a quote the model typed. The same page says the API does NOT guarantee that a field has a value or at least one citation (fact 30). The page does not say a cited passage always supports the claim; that is a separate check (section 7). https://platform.claude.com/docs/en/build-with-claude/citations
82. Token counting (token-counting page, read 2026-11-27): the `count_tokens` endpoint "returns an `invalid_request_error` for a few inputs that the Messages API accepts", including "`image` or `document` blocks with a `url` or `file` source". The page says: "Send images and PDFs as base64 to count them." In the PDF section: "Token counting supports base64-encoded PDFs with the same PDF requirements as the Messages API. This endpoint doesn't support `url` or `file` document sources." The count is "an estimate"; thinking blocks from earlier assistant turns count toward input only on keep-all models (fact 44); the current turn's thinking counts toward input tokens. Counting is free but has its own requests-per-minute limit (Start 5,000, Build 10,000, Scale 20,000). Claude 4.7 and later models give about 30 percent more tokens for the same text, so recount against the model you will use. https://platform.claude.com/docs/en/build-with-claude/token-counting

### 1i. Symptom to fix table (added 2026-11, deepening)

Source for every row: https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting (and the vision, citations and files pages named in the fact numbers).

| Symptom | Cause (per docs) | Fix |
|---|---|---|
| 400 `"thinking.type.enabled" is not supported for this model...` | Model has no extended thinking (4.7 and later) | `thinking: {type: "adaptive"}` plus `output_config.effort` |
| 400 `"thinking.type.disabled" is not supported...` | Always-on models (Opus 5.5, Fable/Mythos) | Omit `thinking`; use `display: "omitted"` to hide text |
| 400 `To turn thinking off on this model, send "thinking": {"type": "between_tools"}...` | Sonnet 5.5 rejects `disabled` at every effort | Send `between_tools` at effort high or below |
| 400 `adaptive thinking is not supported on this model` | Haiku 4.5, Sonnet 4.5, Opus 4.5 are extended-only | `{type: "enabled", budget_tokens: N}` |
| 400 `... blocks in the latest assistant message cannot be modified` | Thinking blocks edited, reordered or dropped | Echo assistant turn verbatim (fact 33) |
| 400 `Invalid signature in thinking block. The block is bound to a different conversation` | Earlier system, tools or messages changed | Fact 48 |
| `thinking` field empty | `display` default is `omitted` | Set `display: "summarized"`; empty block is still valid, send it back |
| No thinking block on some turns | Adaptive skips easy requests; forced tool_choice | Raise effort or prompt; use `tool_choice: auto` |
| `stop_reason: "max_tokens"`, truncated text | Thinking consumed the budget | Raise `max_tokens` or lower effort |
| `cache_read_input_tokens` drops to 0 | Thinking mode, budget or effort changed | Keep config constant per conversation |
| Effort change has no effect | Extended-only model uses `budget_tokens` | Adjust `budget_tokens` |
| Tool call or `<thinking>` tags appear in text (Opus 5, thinking disabled) | Thinking disabled on tool-heavy workloads | Re-enable thinking; lower effort for cost |
| Image request `invalid_request_error` mentioning "many-image requests" (vision page) | More than 20 images and one exceeds the stricter dimension limit | Resize to 3,000 px or less per side, or 20 or fewer image/document blocks |
| Files API 404 on `file_id` / Messages fails before inference (files page) | Wrong workspace, deleted, or past `expires_at` | Re-upload; check `expires_at` |
| Citation request returns 400 with `output_config.format` (citations page) | Citations incompatible with structured outputs | Fact 30: parse `field: value` lines |

## 2. Setup facts

- Install: `pip install anthropic`; Python 3.10 or later. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Auth: environment variable `ANTHROPIC_API_KEY`; `anthropic.Anthropic()` reads it. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Model IDs from the docs' `supportedModels` lists: `claude-sonnet-5-5` (Sonnet 5.5), `claude-haiku-4-5-20251001` (Haiku 4.5), `claude-opus-5-5`, `claude-sonnet-5`, `claude-haiku-5-5`. Only the first two are suggested for this lab (see section 7). https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/build-with-claude/citations
- Prices, USD per million tokens (pricing page, read 2026-11-26): Sonnet 5.5 input $2, output $10; Haiku 4.5 input $1, output $5; Haiku 5.5 (prompts up to 100,000 tokens) input $0.10, output $0.50; Opus 5.5 input $4, output $20. Claude 4.7 and later use a tokenizer that yields about 30 percent more tokens for the same text. https://platform.claude.com/docs/en/about-claude/pricing
- Cost/account: a paid Anthropic API account (Console) with credit; new users "receive free credits to test the API" per the FAQ. Set a spending limit in the Console (the Console spend-limit page was not opened; see section 8). https://platform.claude.com/docs/en/about-claude/pricing
- Token estimate before a call: `client.messages.count_tokens(model=..., messages=...)`. Count requests need PDFs and images as base64: the token-counting page says "Send images and PDFs as base64 to count them" and that `image` or `document` blocks with a `url` or `file` source return `invalid_request_error` (fact 82). https://platform.claude.com/docs/en/build-with-claude/token-counting (statement) and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (call shape)
- Test PDF: the docs' sample URL is `https://assets.anthropic.com/m/1cd9d098ac3e6467/original/Claude-3-Model-Card-October-Addendum.pdf`. Sample image: `https://platform.claude.com/docs/images/vision-example.jpg`. https://platform.claude.com/docs/en/build-with-claude/pdf-support and https://platform.claude.com/docs/en/build-with-claude/vision
- Files API: `client.files.upload(file=...)` returns an object with `.id`; reference as `{"type": "file", "file_id": ...}`. Not needed for the lab. https://platform.claude.com/docs/en/build-with-claude/vision
- API version header sent by SDK 2.x: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

### Setup facts added 2026-11-27 (deepening)

- Files API needs no beta header and no extra package; with SDK `anthropic` use `client.files.upload(...)` (stable namespace). Files API calls are free; content in Messages is billed as input tokens; about 500 file requests per minute. https://platform.claude.com/docs/en/build-with-claude/files
- Files are workspace-scoped and not ZDR-eligible; use a throwaway or lab workspace API key and delete files at the end of the lab with `client.files.delete(file_id)` (or set `expires_in_seconds` at upload). https://platform.claude.com/docs/en/build-with-claude/files
- Streaming is required by the SDK when `max_tokens` is above 21,333; use `client.messages.stream(...)` and `stream.get_final_message()`. https://platform.claude.com/docs/en/build-with-claude/thinking
- Do not pass `temperature`, `top_p` or `top_k` to Sonnet 5.5 (400). https://platform.claude.com/docs/en/build-with-claude/thinking
- Beta headers named by the docs, only if you try them: `thinking-display-updates-2026-08-18` (`display: "updates"`), `thinking-binding-controls-2026-08-01` (`thinking.block_binding`). https://platform.claude.com/docs/en/build-with-claude/thinking and https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting
- Minimum cacheable prompt for the PDF caching lab: 512 tokens on Sonnet 5.5, 4,096 on Haiku 4.5, so a short PDF may not cache on Haiku 4.5. https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Cost watch: 1000x1000 px image is 1,296 visual tokens; a PDF page is about 1,500 to 3,000 text tokens plus up to 1,568 image tokens. https://platform.claude.com/docs/en/build-with-claude/vision and https://platform.claude.com/docs/en/build-with-claude/pdf-support

## 3. Reference code

### A. Thinking on, with visible summary (Python)
Source: https://platform.claude.com/docs/en/build-with-claude/thinking

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=16000,
    thinking={"type": "adaptive", "display": "summarized"},
    messages=[
        {
            "role": "user",
            "content": "What is the greatest common divisor of 1071 and 462?",
        }
    ],
)

for block in response.content:
    match block.type:
        case "thinking":
            print(f"\nThinking: {block.thinking}")
        case "text":
            print(f"\nResponse: {block.text}")

print(response.usage.output_tokens_details.thinking_tokens)
```

Changes: added `import anthropic`; model changed from `claude-opus-5-5` to `claude-sonnet-5-5`; added the last `print` line (field name from the steering page, usage example). Not run by me.

### B. Thinking off on Sonnet 5.5
Source: https://platform.claude.com/docs/en/build-with-claude/thinking ("Turning thinking off" section; original is for `claude-sonnet-5` with `{"type": "disabled"}`).

```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=4096,
    thinking={"type": "between_tools"},
    messages=[{"role": "user", "content": "Summarize this article in one sentence."}],
)
```

Changes: added `import anthropic`; model `claude-sonnet-5` to `claude-sonnet-5-5`; `thinking={"type": "disabled"}` replaced by `{"type": "between_tools"}` as the same page says to do for Sonnet 5.5. Not run by me.

### C. PDF question with citations (base64)
Source: https://platform.claude.com/docs/en/build-with-claude/citations (PDF documents, Base64 tab)

```python
import base64
import pathlib
import anthropic

client = anthropic.Anthropic()

pdf_base64 = base64.standard_b64encode(
    pathlib.Path("/path/to/document.pdf").read_bytes()
).decode()

response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": [
                {
                    "type": "document",
                    "source": {
                        "type": "base64",
                        "media_type": "application/pdf",
                        "data": pdf_base64,
                    },
                    "title": "Document Title",
                    "context": "Context about the document that will not be cited from",
                    "citations": {"enabled": True},
                },
                {"type": "text", "text": "Summarize this document."},
            ],
        }
    ],
)
print(response)
```

Changes: added the three imports and `client = ...` line (the doc snippet omits them); model `claude-opus-5-5` to `claude-sonnet-5-5`. Not run by me. The docs show `page_location` citations as `{"type": "page_location", "cited_text": ..., "document_index": 0, "document_title": ..., "start_page_number": 1, "end_page_number": 2}`.

### D. Two-turn tool-use round trip with thinking (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows (Python tab, step 3)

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
response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=16000,
    thinking={"type": "adaptive"},
    tools=[weather_tool],
    messages=[{"role": "user", "content": "What's the weather in Paris?"}],
)
# Extract the tool use block to get its ID for the tool result
tool_use_block = next(block for block in response.content if block.type == "tool_use")

# This is where your actual weather API call would go
weather_data = {"temperature": 88}

# Second request: include the assistant turn and the tool result
continuation = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=16000,
    thinking={"type": "adaptive"},
    tools=[weather_tool],
    messages=[
        {"role": "user", "content": "What's the weather in Paris?"},
        # Echo the assistant content exactly as received. When a thinking
        # block is present, it must accompany the tool_use block.
        {"role": "assistant", "content": response.content},
        {
            "role": "user",
            "content": [
                {
                    "type": "tool_result",
                    "tool_use_id": tool_use_block.id,
                    "content": f"Current temperature: {weather_data['temperature']}°F",
                }
            ],
        },
    ],
)
print(continuation)
```

Changes: added `import anthropic` (the doc snippet leaves it out); model `claude-opus-5-5` to `claude-sonnet-5-5`; removed the comment line "Pretend this is what the weather API returns". Logic unchanged. Not run by me. Note the doc says adaptive mode may skip the thinking block on simple requests; the `next(...)` on `tool_use` still works.

### E. Streaming thinking (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/thinking (Streaming thinking, Python tab; `get_final_message()` is named in the same section)

```python
import anthropic

client = anthropic.Anthropic()

with client.messages.stream(
    model="claude-sonnet-5-5",
    max_tokens=16000,
    thinking={"type": "adaptive", "display": "summarized"},
    messages=[
        {
            "role": "user",
            "content": "What is the greatest common divisor of 1071 and 462?",
        }
    ],
) as stream:
    for event in stream:
        match event.type:
            case "content_block_start":
                print(f"\nStarting {event.content_block.type} block...")
            case "content_block_delta":
                delta = event.delta
                match delta.type:
                    case "thinking_delta":
                        print(delta.thinking, end="", flush=True)
                    case "text_delta":
                        print(delta.text, end="", flush=True)
    final = stream.get_final_message()
    print(final.usage.output_tokens_details.thinking_tokens)
```

Changes: added `import anthropic`; model `claude-opus-5-5` to `claude-sonnet-5-5`; added the last two lines (`get_final_message()` from the doc text; `output_tokens_details.thinking_tokens` from the steering page). The `signature_delta` case is not handled in the original loop either; the doc says to use `get_final_message()` to get blocks with signatures. Not run by me.

### F. Upload once with the Files API, then ask with citations (added 2026-11, deepening)
Sources: https://platform.claude.com/docs/en/build-with-claude/files (upload, Python tab) and https://platform.claude.com/docs/en/build-with-claude/citations (Files API tab, Python)

```python
import anthropic

client = anthropic.Anthropic()

uploaded = client.files.upload(
    file=("document.pdf", open("/path/to/document.pdf", "rb"), "application/pdf"),
)
file_id = uploaded.id
print(file_id)

cited_response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": [
                {
                    "type": "document",
                    "source": {"type": "file", "file_id": file_id},
                    "title": "Document Title",
                    "context": "Context about the document that will not be cited from",
                    "citations": {"enabled": True},
                },
                {"type": "text", "text": "Summarize this document."},
            ],
        }
    ],
)
print(cited_response)

client.files.delete(file_id)
```

Changes: joined the two doc snippets in one script; added `import anthropic` and `client = ...`; model `claude-opus-5-5` to `claude-sonnet-5-5`; added the final `client.files.delete(file_id)` (call shape from the files page "Delete a file"). Not run by me.

### G. Search result and custom content documents with citations (added 2026-11, deepening)
Sources: https://platform.claude.com/docs/en/build-with-claude/search-results (Method 2, Python) and https://platform.claude.com/docs/en/build-with-claude/citations (Custom content documents, Python)

```python
import anthropic
from anthropic.types import TextBlockParam, SearchResultBlockParam

client = anthropic.Anthropic()

# Search results provided directly in the user message
response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": [
                SearchResultBlockParam(
                    type="search_result",
                    source="https://docs.company.com/api-reference",
                    title="API Reference - Authentication",
                    content=[
                        TextBlockParam(
                            type="text",
                            text="All API requests must include an API key in the Authorization header. Keys can be generated from the dashboard. Rate limits: 1000 requests per hour for standard tier, 10000 for premium.",
                        )
                    ],
                    citations={"enabled": True},
                ),
                TextBlockParam(
                    type="text",
                    text="Based on these search results, how do I authenticate API requests and what are the rate limits?",
                ),
            ],
        }
    ],
)
print(response)

# Custom content document: each text block is one citable chunk
response2 = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=[
        {
            "role": "user",
            "content": [
                {
                    "type": "document",
                    "source": {
                        "type": "content",
                        "content": [
                            {"type": "text", "text": "First chunk"},
                            {"type": "text", "text": "Second chunk"},
                        ],
                    },
                    "title": "Document Title",
                    "context": "Context about the document that will not be cited from",
                    "citations": {"enabled": True},
                },
                {"type": "text", "text": "Summarize this document."},
            ],
        }
    ],
)
print(response2)
```

Changes: merged two doc snippets into one script; dropped the second search result from sample 1 for brevity; added `import anthropic`; model `claude-opus-5-5` to `claude-sonnet-5-5`. Not run by me. Expected citation types: `search_result_location` for the first call, `content_block_location` for the second.

### H. Image inside a tool_result (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls ("Example of tool result with images")

```json
{
  "role": "user",
  "content": [
    {
      "type": "tool_result",
      "tool_use_id": "toolu_01A09q90qw90lq917835lq9",
      "content": [
        { "type": "text", "text": "15 degrees" },
        {
          "type": "image",
          "source": {
            "type": "base64",
            "media_type": "image/jpeg",
            "data": "/9j/4AAQSkZJRg..."
          }
        }
      ]
    }
  ]
}
```

Unchanged. The `data` value is truncated in the source.

## 4. Versions (as shown in official docs, 2026-11-26)

- Python SDK `anthropic` latest: `2.14.0`; TypeScript `@anthropic-ai/sdk` `1.14.0`; ant CLI `2.14.0`. https://platform.claude.com/docs/en/cli-sdks-libraries/overview
- API version `2026-10-21`; SDK 2.0.0 is the first to use it. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Models in the docs' supported lists today include Claude Sonnet 5.5 (`claude-sonnet-5-5`), Opus 5.5, Haiku 5.5, Fable 5.2, Haiku 4.5 (`claude-haiku-4-5-20251001`). https://platform.claude.com/docs/en/build-with-claude/citations

- Added 2026-11-27: pages opened in the deepening pass (thinking, thinking-tool-workflows, thinking-troubleshooting, effort, files, search-results, citations, vision, pdf-support, handle-tool-calls) show API version header `anthropic-version: 2026-10-21`. Files API is out of beta (stable namespace `client.files`; Python beta namespace changed in SDK 1.2.0). SDK versions were not re-read in this pass. https://platform.claude.com/docs/en/build-with-claude/files

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Thinking | https://platform.claude.com/docs/en/build-with-claude/thinking | Config per model, off switch, display, streaming | 2.1 | 30 min | Essential |
| Steering thinking (effort, cost, pricing) | https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost | Effort levels, max_tokens, `thinking_tokens`, billing, cache | Thinking page | 20 min | Essential |
| Troubleshooting thinking | https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting | Model table and exact 400 messages | Thinking page | 15 min | Essential |
| Citations | https://platform.claude.com/docs/en/build-with-claude/citations | Enable, citation types, parsing, structured-output clash | 2.3 | 30 min | Essential |
| PDF support | https://platform.claude.com/docs/en/build-with-claude/pdf-support | Document block, limits, cost, best practice | 2.6 | 20 min | Essential |
| Vision | https://platform.claude.com/docs/en/build-with-claude/vision | Image blocks, limits, token formula, limitations | 2.1 | 20 min | Essential |
| Extended thinking (legacy manual mode) | https://platform.claude.com/docs/en/build-with-claude/extended-thinking | `budget_tokens` rules; migration | Thinking page | 15 min | Optional |
| Thinking in tool and multi-turn workflows (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/thinking-tool-workflows | Full two-turn round trip code, interleaved flow comparison | Thinking page, 2.3 tool use | 20 min | Essential |
| Effort (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/effort | `output_config.effort`, levels, per-model starting points, cache note | Thinking page | 20 min | Essential |
| Files API (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/files | Upload, reference, limits, expiry, errors, workspace warning | 2.6 | 20 min | Essential |
| Search results (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/search-results | `search_result` blocks, `search_result_location`, rules | Citations page | 20 min | Essential |
| Handle tool calls (added 2026-11, deepening) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls | `tool_result` content (image, document, search_result), ordering rules | 2.3 | 15 min | Optional |
| Token counting (added 2026-11-27, fix pass) | https://platform.claude.com/docs/en/build-with-claude/token-counting | `count_tokens`, base64-only PDFs and images, free, rate limits | 2.6 | 10 min | Optional |
| Prompt caching (added 2026-11, deepening) | https://platform.claude.com/docs/en/build-with-claude/prompt-caching | TTL, minimum lengths, multipliers, usage fields (first 100,000 characters read) | 2.6 | 25 min | Optional |

## 6. Maturity

- Image input, PDF input and citations: Established. The pages mark them `status: stable` and available on all active models.
- Adaptive thinking and effort: Established as a feature, but the configuration surface is moving fast (manual `budget_tokens` deprecated; `between_tools`, per-message effort and `display: "updates"` are new or beta). Treat exact per-model rules as Emerging and re-check the table before teaching.

- Added 2026-11-27: Files API, `search_result` blocks and streaming citations are marked stable on their pages (Files API page `status: stable`). Interleaved thinking is automatic in adaptive mode (Established behaviour), but `between_tools`, `display: "updates"`, `thinking.block_binding` and preserved-thinking prefix checks are new and beta-gated in parts: Emerging. Re-check the model table before each teaching run.

## 7. Team advice, not from the docs

- For the measured on/off experiment, use one model where the switch is clean. Sonnet 5.5 (`claude-sonnet-5-5`): on = omit `thinking` or `adaptive`; off = `between_tools`. Alternative cheaper route: Haiku 4.5 with `{"type": "enabled", "budget_tokens": 2048}` versus omitting `thinking`; this shows the legacy manual mode. Say clearly which mode is used.
- Because adaptive thinking may skip thinking on easy tasks, choose a task that needs multi-step reasoning (a small logic or arithmetic set, 10 or more items) or the "on" run may show no difference.
- Run each condition several times (one run proves little, as 9.1 will teach). Record per run: `usage.input_tokens`, `usage.output_tokens`, `usage.output_tokens_details.thinking_tokens`, wall-clock seconds, correct or not, and dollar cost from the pricing table.
- Set `max_tokens` high enough for the thinking run (docs examples use 16000) and cap total spend in the Console and with a per-script counter.
- Use `display: "omitted"` default or "summarized" only for the demo; remind learners that billing is the same either way.
- For the PDF lab, use a small PDF (under 10 pages) with extractable text, ask a question whose answer is on a known page, and add a code check. Per the citations page the API extracts `cited_text` itself and guarantees valid pointers into the provided documents (fact 81), so do NOT expect the API to return a quote that is absent from the page. Use the check to catch YOUR OWN bugs: off-by-one page numbers (pages are 1-indexed, end exclusive), a wrong `document_index` mapping when you send several documents, and whitespace or text-extraction differences between your PDF extractor and the API's (normalise whitespace before comparing). A persistent NOT FOUND therefore points at your pipeline first. Separately, check whether a real quote actually supports the claim: a valid pointer does not prove the claim is supported (the docs do not promise that). Treat the citation as evidence to read, not proof.
- Because citations cannot be combined with `output_config.format`, bridge to 2.3 by parsing `field: value` lines and validating with the 2.3 data model.
- Keep all images in a lab small (under about 1,000 px) to keep cost low and to compare the token formula against `usage.input_tokens`.

### Team advice added 2026-11-27 (deepening, not from the docs)

- Agent-loop rule of thumb: store `response.content` exactly as returned and append it as the assistant message; never rebuild blocks by filtering on `type == "thinking"`. This one habit avoids the "cannot be modified" 400 and the `redacted_thinking` trap.
- Write a tiny test that replays a stored conversation through your loop with an unchanged history, and another that edits an earlier message, to see the signature errors on purpose (cheap, Haiku 4.5 or Sonnet 5.5 with a small `max_tokens`).
- Treat `thinking_tokens` as your measured cost lever and log it with `effort`, `max_tokens`, `stop_reason` and model per call; a run where `stop_reason == "max_tokens"` is a failed measurement, not a result.
- Effort sweep for the lab: with one model, run `low`, default and `high` on the same 10-item task, 3 runs each, and report cost, latency and accuracy next to the thinking on/off result. Remember the docs say levels are calibrated per model.
- For images, resize to the smallest size that keeps the needed text legible before sending, then compare the `usage.input_tokens` delta against the `⌈w/28⌉ × ⌈h/28⌉` formula. For repeated use in a long conversation, prefer a `file_id`.
- Files API in labs: delete what you upload and use a lab-only workspace key; the workspace-wide access warning matters more in production than in a lab.
- For RAG-style citation work, prefer `search_result` blocks (your own source labels) or custom content documents (your own chunks) over plain text when you need to map citations back to database rows. Verify in code that the citation's index maps back to the right stored chunk (this catches your own index-mapping bugs, since the API guarantees valid pointers, fact 81) and that the chunk supports the claim.
- Cache a long PDF only if it will be asked about more than once within the cache lifetime; check `cache_creation_input_tokens` on the first call and `cache_read_input_tokens` on the second to prove it worked.

## 8. Could not verify

- RESOLVED 2026-11-27: the rest of the Thinking page after the streaming section and the `thinking-tool-workflows` page were read (sections 1b to 1e, samples D and E).
- The Console page for setting a spending limit was not opened.
- No code in this brief was executed; no measured numbers exist yet. The test PDF URL and sample image URL were not downloaded.
- `claude-sonnet-5-5` is taken from the `supportedModels` frontmatter; I did not call the Models API to confirm an alias.
- Added 2026-11-27 (deepening):
  - OCR versus vision trade-offs: no opened official page compares OCR with vision. Only verified: PDFs give Claude both extracted text and a page image; image text must be legible; downscaling and lossy compression can hurt text. Any OCR comparison in the lesson is team advice.
  - The vision page names the oversized-image control two ways (`transformations` field and `"oversized_image": "error"`); the linked `vision-coordinates` page was not opened to settle the exact name. The token-counting page (opened 2026-11-27) also uses the spelling `"oversized_image": "error"` ("An embedded image block that sets `"oversized_image": "error"` is rejected at count time exactly as the Messages API would reject it") and links to `vision-coordinates#oversized-image-error`, but never mentions `transformations`; the exact field path is still unconfirmed.
  - Manual-mode interleaved thinking (beta header, budget counting) lives on the legacy `extended-thinking` page, not re-read in this pass. The `preserved-thinking` sub-pages (prefix checks, account-bound thinking, switching models) were not opened; only the summaries on the thinking and troubleshooting pages were read.
  - The context-editing page (`clear_thinking_20251015`) and the PDF page's "process document batches" section were not opened.
  - Prompt caching page: only the first 100,000 of about 155,000 characters were read.
  - Citations page: `citations_delta` is documented with a short abbreviated event example only; the full set of delta fields for `page_location` and `search_result_location` in streaming was not shown.
  - Nothing here was executed. Code samples D to H are untested.
