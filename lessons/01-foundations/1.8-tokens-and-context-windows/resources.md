# Resources 1.8 — Tokens and context windows

Topic outcome: count the tokens of a prompt, estimate whether a conversation fits the context window, and show what happens when it does not. Prerequisites: 1.6 (env vars and secrets), 1.7 (how LLMs work). JD: R7. Researched 2026-11-25.

Note: docs.claude.com URLs redirect (302) to platform.claude.com; the platform.claude.com URLs below are the ones opened.

## 1. Key facts

1. The "context window" is all the text a model can reference when generating a response, including the response itself; it is the model's "working memory", distinct from its training data. https://platform.claude.com/docs/en/build-with-claude/context-windows
2. More context is not automatically better: as token count grows, accuracy and recall degrade, a phenomenon the page calls "context rot". https://platform.claude.com/docs/en/build-with-claude/context-windows
3. Everything in the request counts toward the window: the system prompt, every message in `messages` (including tool results, images, documents), and tool definitions. The output Claude generates for the turn, including extended thinking, counts too. https://platform.claude.com/docs/en/build-with-claude/context-windows
4. With standard API behaviour, each turn's user message and assistant reply accumulate and previous turns are preserved completely (so every request re-sends the full history). Chat UIs such as claude.ai may instead trim "first in, first out". https://platform.claude.com/docs/en/build-with-claude/context-windows
5. Every response reports what the request consumed in its `usage` field. With prompt caching the input count is split across `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`, and all three count toward the window. https://platform.claude.com/docs/en/build-with-claude/context-windows
6. Context window sizes: 1M tokens for Fable 5.2/5.1/5, Mythos 5.x, Opus 5.5/5/4.8/4.7/4.6, Sonnet 5.5/5/4.6 and Haiku 5.5. "Other Claude models have a 200k-token context window" (e.g. Haiku 4.5, Sonnet 4.5, Opus 4.5 per the models table). https://platform.claude.com/docs/en/build-with-claude/context-windows and https://platform.claude.com/docs/en/models/overview
7. A single request to a 1M-window model can generate up to 128k output tokens (`max_tokens`). 1M is the default, no beta header needed, standard pricing, except Haiku 5.5 where prompts over 100,000 tokens cost more. https://platform.claude.com/docs/en/build-with-claude/context-windows
8. Words per token: 1M tokens is roughly 555k words or 2.5M Unicode characters on the current tokenizer (introduced with Opus 4.7); earlier models fit about 750k words in 1M; 200k tokens is roughly 150k words. The page states the 150k-words figure without naming a tokenizer or model generation; attributing it to "earlier models" is the team's inference (150k / 200k = 0.75, which matches the 750k-per-1M figure). https://platform.claude.com/docs/en/models/overview
9. Counting endpoint: `POST https://api.anthropic.com/v1/messages/count_tokens`. It accepts the same structured inputs as creating a message (system prompts, tools, images, PDFs) and returns the total input tokens. Response shape: `{ "input_tokens": 14 }`. https://platform.claude.com/docs/en/build-with-claude/token-counting
10. Python SDK method: `client.messages.count_tokens(model=..., system=..., messages=[...])`; read `response.input_tokens` (the SDK page does `count.input_tokens`). https://platform.claude.com/docs/en/build-with-claude/token-counting and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
11. The count is an estimate: the actual input tokens used can differ by a small amount, and counts may include tokens added by Anthropic for system optimisations. "You are not billed for system-added tokens." The page does not say this explains the high token count of very short prompts (e.g. 14 tokens for a 6-word system+user pair); that fixed overhead is observed in the samples, its cause is not documented here. Any explanation is a guess. https://platform.claude.com/docs/en/build-with-claude/token-counting
12. Token counting is free to use but has its own requests-per-minute limit by tier: Start 5,000, Build 10,000, Scale 20,000. Its limits are separate from message creation. https://platform.claude.com/docs/en/build-with-claude/token-counting
13. `count_tokens` returns `invalid_request_error` for server tools (web search, web fetch, code execution, tool search), the MCP connector, and `image`/`document` blocks with a `url` or `file` source. Send images and PDFs as base64. https://platform.claude.com/docs/en/build-with-claude/token-counting
14. Counting is done under the tokenizer of the `model` you pass. Claude Opus 4.7 and later (and Mythos Preview, Fable, Mythos 5.x) use a newer tokenizer: the same text yields roughly 30 percent more tokens than earlier models. Recount against the model you plan to use; do not reuse counts from older models. https://platform.claude.com/docs/en/build-with-claude/token-counting
15. Token counting does not use prompt caching; `cache_control` blocks may be sent but caching only happens at actual message creation. https://platform.claude.com/docs/en/build-with-claude/token-counting
16. Two separate documented samples (opus-5-5), NOT a controlled with/without-tool pair. Sample 1: system "You are a scientist" + user "Hello, Claude" gives `{ "input_tokens": 14 }`. Sample 2 (re-opened 2026-12-01): no `system`, one `get_weather` tool definition (with a `location` property and description), user message "What's the weather like in San Francisco?" gives `{ "input_tokens": 403 }`. The requests differ in system prompt and user message as well as the tool, so the 389-token gap must not be read as the cost of the tool alone. Safe conclusion: tool definitions cost tokens; measure the tool cost yourself by counting one request with and without `tools` (lab Step 17). https://platform.claude.com/docs/en/build-with-claude/token-counting
17. Thinking: thinking tokens count toward the context window, are a subset of `max_tokens`, are billed as output tokens and count toward rate limits. Previous-turn thinking blocks stay in context (and count) on Opus 4.5+ , Sonnet 4.6+, Haiku 5.5, Fable and Mythos; earlier Opus/Sonnet and Haiku through 4.5 strip them automatically. https://platform.claude.com/docs/en/build-with-claude/context-windows
18. OVERFLOW case 1: "If the input alone already exceeds the model's context window, the API returns a 400 `invalid_request_error` ("prompt is too long") on every model." https://platform.claude.com/docs/en/build-with-claude/context-windows
19. OVERFLOW case 2: on Claude 4.5 models and newer, if input tokens plus `max_tokens` exceeds the window, the API accepts the request; if generation reaches the window limit it stops with `stop_reason: "model_context_window_exceeded"`. On earlier models the API returns a validation error instead (opt in to the new behaviour with beta header `model-context-window-exceeded-2025-08-26`). https://platform.claude.com/docs/en/build-with-claude/context-windows
20. `stop_reason` values: `end_turn` (finished naturally), `max_tokens` (hit your limit), `stop_sequence` (hit one of your `stop_sequences`), `tool_use` (calling a tool), `pause_turn` (server-tool loop hit iteration limit, default 10), `refusal` (declined), `model_context_window_exceeded` (response filled the context window; "Treat the response as truncated"). https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
21. For `model_context_window_exceeded` the response is still valid but limited by the context window; it lets you request maximum tokens without knowing exact input size. https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
22. The context-windows page (re-opened 2026-12-01) names two ways to manage a growing conversation (taught in the added section 1b below and in 8.1): server-side compaction ("the primary strategy for context management" for long-running conversations; beta; the page says Claude 4.6 and later and Mythos Preview, and the compaction pages list more models, see facts 55-59) and context editing (tool result clearing, thinking block clearing). Separately, the same page says to reduce the context used by tool definitions themselves with "Manage tool context" or by deferring tool definitions with the tool search tool; that is about tool definitions, not a conversation-growth technique (see fact 61). Prompt caching changes cost but cached prefixes still occupy the window. https://platform.claude.com/docs/en/build-with-claude/context-windows
23. Context awareness (automatic, no setting) exists only on Claude Sonnet 4.5 and Haiku 4.5; the API injects `<budget:token_budget>200000</budget:token_budget>` and `<system_warning>Token usage: 35000/200000; 165000 remaining</system_warning>`. No other model receives these tags. https://platform.claude.com/docs/en/build-with-claude/context-windows
24. Images/PDFs: a single request can include up to 600 images or PDF pages (100 for 200k-window models); you might hit request size limits before the token limit. https://platform.claude.com/docs/en/build-with-claude/context-windows
25. Pricing is per million tokens (MTok); input and output priced separately, e.g. Sonnet 5.5 $2 input / $10 output per MTok; Haiku 4.5 $1 / $5. https://platform.claude.com/docs/en/models/overview
26. The Models API (`models/list`) reports `max_input_tokens` and `max_tokens` per model, so limits can be read programmatically. https://platform.claude.com/docs/en/models/overview
27. Safe wording for "what the model sees": the context-windows page says previous turns are preserved and the input holds all previous history (fact 4). It does NOT say "the model keeps nothing between requests". Use this consequence instead: with standard API behaviour, your program must re-send earlier turns, so what the model sees is what you put in this request. (Consequence of fact 4, not a quote.) https://platform.claude.com/docs/en/build-with-claude/context-windows
28. SDK errors: "The SDK raises a subclass of `anthropic.APIError` when it can't connect to the API or when the API returns an error response (4xx or 5xx)." `APIStatusError` is raised "when the API returns an error response"; `status_code` holds the status and `response` holds the raw `httpx2.Response`. `APIConnectionError` (subclass `APITimeoutError`) is for connection failure or timeout. The page links to https://platform.claude.com/docs/en/api/errors#sdk-error-types for the full class list (not opened), so the exact subclass for a 400 (e.g. a bad-request class) is for the learner to confirm. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
29. Definition of token and tokenizer used by the course: see lesson 1.7 section 3.2 (glossary-sourced: tokens are "the smallest individual units of a language model"; token can be a word, subword, character or byte; about 3.5 English characters per token on earlier Claude models, ~30 percent more tokens on Claude 4.7 and later). https://platform.claude.com/docs/en/about-claude/glossary (as cited in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.7-how-llms-work/lesson.md). The glossary page was opened on 2026-11-27 and again on 2026-12-01 and matches this wording; see fact 30 for the full quote.

## 1b. Key facts: tokenizers, images and PDFs, rate limits, position effects, trimming (added 2026-11, deepening)

Verified 2026-11-27 against the pages named. Each audit bullet is closed in a labelled group.

### How tokenizers work (BPE) (added 2026-11, deepening)

30. Glossary definition: tokens are "the smallest individual units of a language model, and can correspond to words, subwords, characters, or even bytes (in the case of Unicode)." The number of characters per token "depends on the model and the language." Earlier models: about 3.5 English characters per token; Claude 4.7 and later and Claude Mythos Preview use a newer tokenizer with "approximately 30 percent more tokens for the same text." "To get exact counts, use token counting with the model you plan to use." https://platform.claude.com/docs/en/about-claude/glossary
31. Glossary on the size trade-off: "Larger tokens improve data efficiency during inference and pretraining (and are used when possible), whereas smaller tokens allow a model to handle uncommon or never-before-seen words." Tokenization choice "can impact the model's performance, vocabulary size, and ability to handle out-of-vocabulary words." https://platform.claude.com/docs/en/about-claude/glossary
32. Byte-Pair Encoding (BPE) training, from the Hugging Face LLM course: start from the base vocabulary of every symbol in the (normalised, pre-tokenised) corpus; split each word into characters; repeatedly "search for the most frequent pair of existing tokens" and learn a merge rule; continue "until the desired vocabulary size is reached." Worked example: corpus words hug (10), pug (5), pun (12), bun (4), hugs (5); base vocabulary b, g, h, n, p, s, u; merges `("u","g") -> "ug"` (20 occurrences), `("u","n") -> "un"` (16), `("h","ug") -> "hug"`. https://huggingface.co/learn/llm-course/chapter6/5
33. BPE tokenization of new text: normalise, pre-tokenise, split into characters, then apply the learned merge rules in order. In the course example "bug" becomes `["b","ug"]`; "mug" becomes `["[UNK]","ug"]` because "m" is not in that toy base vocabulary. (The course page shows a character-level toy; it does not describe Claude's own tokenizer.) https://huggingface.co/learn/llm-course/chapter6/5
34. Anthropic's tokenizer details (algorithm, vocabulary size) are not stated on the glossary or token-counting pages that were opened. The only documented, usable counting route is the API (`count_tokens`) against the target model. The claim that numbers, code, whitespace and non-English text tokenize less efficiently is NOT stated on any Anthropic page opened; the glossary says only that characters per token depend on "the model and the language." See section 7 for the team's explanation, and section 8. https://platform.claude.com/docs/en/about-claude/glossary

### Local tokenizers such as tiktoken (added 2026-11, deepening)

35. The tiktoken README describes it as "a fast BPE tokeniser for use with OpenAI's models." Usage: `tiktoken.get_encoding("o200k_base")`, `enc.encode(...)`, `enc.decode(...)`, and `tiktoken.encoding_for_model("gpt-4o")`. It names `o200k_base` and `cl100k_base` encodings. https://github.com/openai/tiktoken
36. Consequence (derived by us from facts 30, 35 and the token-counting page, not a quote): tiktoken carries OpenAI vocabularies, Claude's token count depends on Anthropic's tokenizer and differs between Claude generations (about 30 percent), so a tiktoken number is at best a rough proxy for Claude. The docs' instruction is to count with `count_tokens` against the model you will call. https://platform.claude.com/docs/en/about-claude/glossary and https://platform.claude.com/docs/en/build-with-claude/token-counting

### Image token cost (added 2026-11, deepening)

37. Images are charged in 28x28-pixel patches: "An image, therefore, costs `⌈width / 28⌉ × ⌈height / 28⌉` visual tokens." Larger images are downscaled first, keeping aspect ratio. Two tiers: High-resolution (Claude 4.7 and later) max long edge 2,576 px and max 4,784 visual tokens; Standard (all other models) max long edge 1,568 px and max 1,568 visual tokens. No beta header needed. https://platform.claude.com/docs/en/build-with-claude/vision
38. Documented examples (Standard tokens / High-resolution tokens): 200x200 px = 64 / 64; 1000x1000 = 1,296 / 1,296; 1092x1092 = 1,521 / 1,521; 1920x1080 = 1,560 (resized to 1456x819) / 2,691 (not resized); 2000x1500 = 1,564 / 3,888; 3840x2160 = 1,560 / 4,784 (resized to 2576x1449). The page says high-resolution images "can use up to roughly three times more visual tokens" than the same image on a standard-tier model, and advises downsampling when extra fidelity is not needed. https://platform.claude.com/docs/en/build-with-claude/vision
39. Image limits: JPEG, PNG, GIF, WebP (animation unsupported, first frame only); max dimensions 8000x8000 px; max 10 MB per image (base64-encoded) on the Claude API; max 100 images per request on 200k-window models and 600 on others; above 20 images in one request a stricter per-image dimension limit applies (error is `invalid_request_error` mentioning "many-image requests"; keep each side at or under 3,000 px or use 20 or fewer image and document blocks); request-size limit is 128 MB on the first-party API. Image blocks resent from earlier turns count toward these limits. Images can be sent as `base64`, `url` or `file_id` (Files API) sources; with base64 "the full image bytes are included in the payload on every turn", so the Files API keeps payloads small. https://platform.claude.com/docs/en/build-with-claude/vision

### PDF token cost (added 2026-11, deepening)

40. PDF processing: the system converts each page to an image and also extracts the text of each page and provides it alongside that page's image, so Claude receives both. Cost: "Each page typically uses 1,500-3,000 tokens depending on content density" for text, with "no additional PDF fees"; each page image uses "at most 1,568 visual tokens on every model" (Standard tier limits). "You can use token counting to estimate costs for your specific PDFs." https://platform.claude.com/docs/en/build-with-claude/pdf-support
41. PDF limits: max 128 MB request size on the first-party API; max 600 pages per request (100 when the request's context window is under 1M tokens); standard PDF, no passwords or encryption. Dense PDFs "can fill the context window before reaching the page limit"; split large PDFs or upload via the Files API and reference by `file_id`. https://platform.claude.com/docs/en/build-with-claude/pdf-support

### Cost and cache arithmetic of a growing conversation (added 2026-11, deepening)

42. No official page opened states the "quadratic" growth. What the docs do say: each turn's input contains all previous history (fact 4), and "total_input_tokens = cache_read_input_tokens + cache_creation_input_tokens + input_tokens", where `input_tokens` counts only tokens after the last cache breakpoint. https://platform.claude.com/docs/en/build-with-claude/prompt-caching and https://platform.claude.com/docs/en/build-with-claude/context-windows
43. Prompt caching price multipliers relative to base input price: 5-minute cache write 1.25x; 1-hour cache write 2x; cache reads and refreshes 0.1x for most models (0.025x for Fable 5.2, Mythos 5.2, Fable 5.1, Mythos 5.1; 0.05x for Opus 5.5 and Sonnet 5.5). Default cache lifetime 5 minutes, refreshed at no extra cost on each use. Minimum cacheable length varies: 512 tokens (e.g. Sonnet 5.5, Opus 5.5, Haiku 5.5), 1,024 (e.g. Opus 4.8, Sonnet 5, Sonnet 4.6), 2,048 (Opus 4.7, Mythos Preview), 4,096 (Opus 4.6, Opus 4.5, Haiku 4.5); the page's minimum-length lists do not include Sonnet 4.5 at all (its pricing-table row is marked "retired, except on Amazon Bedrock"), so no minimum is stated for it (re-opened 2026-12-02); shorter prompts are processed without caching and no error is returned. Automatic caching: one top-level `"cache_control": {"type": "ephemeral"}` field moves the breakpoint forward as the conversation grows. https://platform.claude.com/docs/en/build-with-claude/prompt-caching (first 100,000 of 155,417 characters read)

### Token-based rate limits (added 2026-11, deepening)

44. Messages API limits are measured in requests per minute (RPM), input tokens per minute (ITPM) and output tokens per minute (OTPM) for each model class. Exceeding any gives a 429 error "describing which rate limit was exceeded"; when a `retry-after` header is present, wait that many seconds. The API uses the token bucket algorithm: capacity "is continuously replenished up to your maximum limit, rather than being reset at fixed intervals." A rate of 60 RPM may be enforced as 1 request per second. https://platform.claude.com/docs/en/api/rate-limits
45. Cache-aware ITPM: "The API's default ITPM rate limits count only uncached input tokens." `input_tokens` and `cache_creation_input_tokens` count toward ITPM; `cache_read_input_tokens` do not. ITPM is estimated at the start of a request and adjusted to actual usage. Example on the page: a 2,000,000 ITPM limit with an 80 percent cache hit rate can process 10,000,000 total input tokens per minute. https://platform.claude.com/docs/en/api/rate-limits
46. OTPM is "evaluated in real time as output tokens are produced, counting only the actual tokens generated. The `max_tokens` parameter does not factor into OTPM rate limit calculations." https://platform.claude.com/docs/en/api/rate-limits
47. Tier limits (Sonnet 5.5 row): Start 4,000 RPM / 2,000,000 ITPM / 400,000 OTPM; Build 10,000 / 5,000,000 / 1,000,000; Scale 13,000 / 10,000,000 / 2,000,000. Haiku 4.5 Start: 1,000 RPM / 2,000,000 / 400,000. Limits can change; re-open the page before teaching numbers. https://platform.claude.com/docs/en/api/rate-limits
48. Ramp limits: after a sharp increase in usage a request can get 429 even under ITPM/OTPM; `error.details.error_code` is `ramp_limit_exceeded`; cache-read tokens do not count toward it; Batches API is exempt. Spend-cap 429 has `error_code` `enforced_spend_limit_reached` and no `retry-after`. https://platform.claude.com/docs/en/api/rate-limits
49. Response headers: `retry-after`, `anthropic-ratelimit-requests-limit|remaining|reset`, `anthropic-ratelimit-tokens-limit|remaining|reset`, `anthropic-ratelimit-input-tokens-limit|remaining|reset`, `anthropic-ratelimit-output-tokens-limit|remaining|reset` (reset values in RFC 3339; token remaining values rounded to the nearest thousand). https://platform.claude.com/docs/en/api/rate-limits

### Position effects: "lost in the middle" (added 2026-11, deepening)

50. Liu et al., "Lost in the Middle: How Language Models Use Long Contexts" (Liu, Lin, Hewitt, Paranjape, Bevilacqua, Petroni, Liang): on multi-document question answering and key-value retrieval, performance is often highest when relevant information is at the beginning or end of the input and "significantly degrades when models must access relevant information in the middle of long contexts," even for explicitly long-context models. The paper tested models of its time; the arXiv abstract page does not say how current Claude models behave. https://arxiv.org/abs/2307.03172
51. Anthropic's long-context prompting advice (for inputs of 20k+ tokens): put long-form data at the top above the query, instructions and examples ("improves performance across all models"); "Queries at the end can improve response quality by up to 30 percent in tests, especially with complex, multidocument inputs"; wrap each document in `<document>` tags with `<document_content>` and `<source>` subtags; ask Claude to quote relevant parts first "to focus on the relevant content and ignore the rest". https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
52. Context rot (fact 2) is the page's name for degrading accuracy and recall as token count grows. https://platform.claude.com/docs/en/build-with-claude/context-windows

### Latency versus input and output size (added 2026-11, deepening)

53. The latency page: "The fewer tokens the model has to process and generate, the faster the response will be." Advice: be clear but concise, ask for shorter responses, set `max_tokens` as a hard limit (the API cuts off "perhaps mid-sentence or mid-word"), stream responses. Asking for an exact word count is less effective than a paragraph or sentence limit "because of how LLMs count tokens instead of words." https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
54. TTFT (time to first token) is the time from sending the prompt to the first generated token, "particularly relevant" with streaming. Glossary: factors include "model size, hardware capabilities, network conditions, and the complexity of the prompt." The pages opened give no numbers for how input length versus output length affects latency, and do not state that output tokens dominate. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency and https://platform.claude.com/docs/en/about-claude/glossary

### Trimming and managing context: compaction, context editing, tool search (added 2026-11, deepening)

55. Compaction overview: "Compaction replaces the older turns of a conversation with a summary that Claude writes on the server, so you need no summarization code of your own." Two beta kinds: on-demand (you send a request when you choose; beta header `compact-2026-09-04`; top-level `compaction` parameter) and at a token threshold (API triggers; beta header `compact-2026-01-12`; `context_management` edit type `compact_20260112`). Context editing clears old tool results or thinking by rule instead of summarizing. Choose how to compact (re-opened 2026-12-01): "Use on-demand compaction wherever it is available." Table row "Choose it when": on-demand = "Your application needs to control when compaction occurs, can't pause while a summary is written, or must keep recent turns and their thinking"; threshold = "You want the API to manage context inside ordinary requests"; own summarizer = "You already run your own summarizer and it replaces the whole history with the summary". On-demand can keep recent turns word for word (page "Compaction that keeps recent turns") and can run in the background (page "Compaction in the background"). Threshold runs inside the request that reaches the threshold ("No" for background) and keeps recent turns only by pausing after compaction and reinserting them. https://platform.claude.com/docs/en/build-with-claude/compaction
56. On-demand compaction: send the conversation with `"compaction": {"type": "summarize"}`; the response has one `compaction` block (summary text plus a `signature`), no reply, and `stop_reason` `"compaction"`. You then replace the summarized messages with that block as first item in `messages`, unchanged, and send beta header on every later request. Optional `instructions` (non-blank, up to 16,384 characters) replaces the default summarization prompt. Documented swap (re-opened 2026-12-01), in the page's compaction loop: `history = [{"role": "assistant", "content": summary.content}]` (only after checking `summary.stop_reason == "compaction"`; use `client.beta.messages`; if you call `client.messages` and serialize blocks yourself use `to_dict()` or `model_dump(exclude_none=True)`, because a plain `model_dump()` adds `citations: null` and `text: null` and the API rejects it). Allowed placements, quoted: "Put the block first in `messages`, either as an `assistant` message of its own or as the first content block of the first message, whether that is a `user` or `assistant` message." Remove exactly the summarized messages; send exactly one `compaction` block on every later request. Turns taken after the compaction request follow the block unchanged (two `assistant` messages in a row are fine when the block comes first). https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
57. On-demand compaction failure modes: summary only produced when the call ends normally with text; otherwise a 200 with empty `content`, so check `stop_reason` first (`max_tokens`: summary cut off, raise `max_tokens`; `model_context_window_exceeded`: no room, use fewer messages; `tool_use`: tell it not to call tools; `refusal` / `end_turn`: continue without). Errors: 400 `compaction_block_misplaced` (summarized messages left before the block), `compaction_signature_invalid` / `compaction_content_mismatch` (block edited), 400 if more than one compaction block, 529 `compaction_unavailable` (retry). Silent mistakes: leaving the block out (Claude gets no summary) or leaving summarized messages after it (sent again). The conversation "must still fit the model's context window, so compact before you outgrow it, not after." https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
58. On-demand billing and limits: the summarization call is billed and rate-limited like any other request; usage is in `usage.iterations` (entry type `compaction`) and top-level `input_tokens` / `output_tokens` are zero, so "sum across `usage.iterations`". `compaction` cannot be combined with `context_management` on one request. Images, documents and fetched URLs inside summarized messages are gone after the swap. The token counting endpoint ignores the `compaction` parameter. Page's "When to compact": add last response's `input_tokens` and `output_tokens` (plus cache fields when caching), compare with a limit you choose below the window. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
59. Threshold compaction: parameter `trigger` is `{"type": "input_tokens", "value": N}`; default 150000; `value` must be at least 50,000; `input_tokens` is the only trigger type. The API returns a `compaction` block at the start of the assistant response; `pause_after_compaction` (boolean, default false) pauses with `stop_reason` `"compaction"`. Usage again via `usage.iterations` (a `compaction` iteration then a `message` iteration); top-level counts exclude compaction usage. Basic call: `client.beta.messages.create(betas=["compact-2026-01-12"], ..., context_management={"edits": [{"type": "compact_20260112"}]})`. https://platform.claude.com/docs/en/build-with-claude/compaction-threshold (first 100,000 of 126,439 characters read)
60. Context editing (beta header `context-management-2025-06-27`): strategy `clear_tool_uses_20250919` with parameters `trigger` (default 100,000 input tokens; may be `input_tokens` or `tool_uses`), `keep` (default 3 tool uses), `clear_at_least`, `exclude_tools`, `clear_tool_inputs` (default false); strategy `clear_thinking_20251015` with `keep` (default `{type: "thinking_turns", value: 1}`, or `"all"`). If both are used, list `clear_thinking_20251015` first in `edits`. The response reports `context_management.applied_edits` with fields such as `cleared_tool_uses`, `cleared_thinking_turns`, `cleared_input_tokens`. The page says compaction is the primary strategy for long conversations and context editing suits finer-grained control. https://platform.claude.com/docs/en/build-with-claude/context-editing (last 2,146 of 102,146 characters not read)
61. Tool search tool: loading every tool definition up front causes "context bloat" (a typical five-server setup "can consume ~55k tokens in definitions"; tool search "typically reduces this by over 85 percent") and degraded tool selection above 30-50 tools. Mechanics: include a tool search tool (`tool_search_tool_regex_20251119` or `tool_search_tool_bm25_20251119`), send every tool definition in `tools` on every request, set `defer_loading: true` on tools that should not enter context; at least one tool must stay non-deferred; matches come back as `tool_reference` blocks (up to 5 by default; Claude may set `limit` 1 to 10,000). Regex pattern max 200 characters, BM25 query max 500, up to 10,000 deferred tools. Errors: 400 "At least one tool must have defer_loading=false. All tools cannot be deferred."; 400 for a missing tool definition; `tool_search_tool_result_error` with `error_code` `invalid_tool_input`, `unavailable`, `too_many_requests`. "Tool definitions that search loads into context count as input tokens like any other tool definition." Use when you have 10 or more tools or definitions over 10k tokens. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
62. Client-side trimming is not described in an official page opened for this task beyond the Messages API behaviour that you control what you re-send (fact 4); concrete trimming strategies (sliding window, summarise-and-replace) are taught in 8.1. A safe tool-pair rule from the compaction page: if the last assistant turn ends in a tool call with no result yet, the API rejects a compaction request, so send tool results first. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand

## 2. Setup facts

- Install: `pip install anthropic`. Python 3.10 or later required. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Env var: `ANTHROPIC_API_KEY` (client reads it by default; the doc sample uses `os.environ.get("ANTHROPIC_API_KEY")`). Tip on that page: use python-dotenv so the key is not stored in source control. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Account: an Anthropic API key is required for `count_tokens` too (curl sample sends `x-api-key: $ANTHROPIC_API_KEY`). Counting is free (rate-limited); sending real messages is billed. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Current model IDs (Claude API): `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. https://platform.claude.com/docs/en/models/overview
- 200k-window model usable for an overflow demo: `claude-haiku-4-5-20251001` (200K context, 64K max output, $1/$5 per MTok per models table; the ID appears in the token-counting supported-models list). https://platform.claude.com/docs/en/models/overview and https://platform.claude.com/docs/en/build-with-claude/token-counting
- Request header in curl samples: `anthropic-version: 2026-10-21`. The SDK sets this header automatically. https://platform.claude.com/docs/en/build-with-claude/token-counting and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Cost: topic-level note from TOPICS.md says any topic that calls a model has a small cost; `count_tokens` is free. Say so at the top of the lab.

### Setup facts (added 2026-11, deepening)

- Compaction needs the beta namespace: `client.beta.messages.create(...)` with `betas=["compact-2026-09-04"]` (on-demand) or `betas=["compact-2026-01-12"]` (threshold). Models listed for on-demand include `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-sonnet-4-6`; `claude-haiku-4-5-20251001` is NOT in the on-demand list but is in the threshold list. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand and https://platform.claude.com/docs/en/build-with-claude/compaction-threshold
- To check support in code: call the Models API with the beta header and read each model's `capabilities.compaction`. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand
- Context editing: beta header `context-management-2025-06-27`, `betas=[...]` and `context_management={"edits": [...]}` on `client.beta.messages.create`. https://platform.claude.com/docs/en/build-with-claude/context-editing
- Tool search: no beta header shown in the page's quick start; tool types `tool_search_tool_regex_20251119` / `tool_search_tool_bm25_20251119`; supported on every model listed, including `claude-haiku-4-5-20251001`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Image/PDF counting: `client.messages.count_tokens` accepts image and document blocks as base64 (fact 13); no extra install. Optional: Pillow (`pip install pillow`) only if the lab computes image sizes locally (our suggestion, not from docs).
- tiktoken (optional, for the "why a local tokenizer mis-estimates" demo only): `pip install tiktoken` (our inference: the install line was not shown in the fetched summary of https://github.com/openai/tiktoken; the pip package name `tiktoken` is implied by the repo name and `import tiktoken`; confirm at install time).
- Evaluation tier: "New organizations and organizations with limited usage history may start in the Evaluation tier, with limits below the standard limits shown on this page while account history is established." Check your own tier and limits on the Console Rate limits page (`platform.claude.com/usage/limits`). https://platform.claude.com/docs/en/api/rate-limits (opened 2026-12-01)
- Prices re-checked 2026-12-01: Opus 5.5 $4 input / $20 output per MTok; Sonnet 5.5 $2 / $10; Haiku 4.5 $1 / $5. https://platform.claude.com/docs/en/models/overview
- Rate-limit demo needs a real API key and spends tokens; do not try to hit a 429 on purpose on a shared org.

## 3. Reference code

### Sample A — count tokens of a basic message
Source: https://platform.claude.com/docs/en/build-with-claude/token-counting (Python tab)
```python
import anthropic

client = anthropic.Anthropic()

response = client.messages.count_tokens(
    model="claude-opus-5-5",
    system="You are a scientist",
    messages=[{"role": "user", "content": "Hello, Claude"}],
)

print(response.json())
```
Changes: added `import anthropic` (the page's snippet omits it). Otherwise unchanged. Documented output: `{ "input_tokens": 14 }`.

### Sample B — count tokens and read the number
Source: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (Token counting section)
```python
count = client.messages.count_tokens(
    model="claude-opus-5-5",
    messages=[{"role": "user", "content": "Hello, world"}],
)
print(count.input_tokens)  # 10
```
Changes: Unchanged (assumes `client = Anthropic()` as defined earlier on that page). Also on that page: `message = client.messages.create(...); print(message.usage)` shows `Usage(input_tokens=25, output_tokens=13)`.

### Sample C — detect a truncated response by stop reason
Source: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
```python
client = anthropic.Anthropic()

# Request with maximum tokens to get as much as possible
response = client.beta.messages.create(
    model="claude-opus-5-5",
    max_tokens=20000,  # Python SDK requires streaming for max_tokens above ~21k
    messages=[
        {"role": "user", "content": "Large input that uses most of context window..."}
    ],
)

if response.stop_reason == "model_context_window_exceeded":
    # Response hit context window limit before max_tokens
    print("Response reached model's context window limit")
    # The response is still valid but was limited by context window
```
Changes: Unchanged (verbatim from the fetch summary of the page; the fetch tool read only the first 100,000 of 124,071 characters, the part shown is in that range).

### Sample D — threshold compaction, basic usage (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/compaction-threshold (Basic usage, Python)
```python
import anthropic

client = anthropic.Anthropic()

messages = [{"role": "user", "content": "Help me build a website"}]

response = client.beta.messages.create(
    betas=["compact-2026-01-12"],
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=messages,
    context_management={"edits": [{"type": "compact_20260112"}]},
)

# Append the response (including any compaction block) to continue the conversation
messages.append({"role": "assistant", "content": response.content})
```
Changes: added `import anthropic`. The fetch tool returned this sample inside a summary, so the text is as quoted by the tool, not re-checked in the raw page.

### Sample E — on-demand compaction request (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand (Request a summary, Python)
```python
import anthropic
from anthropic.types.beta import BetaMessageParam

client = anthropic.Anthropic()

history: list[BetaMessageParam] = [
    {"role": "user", "content": "I am building a recipe app. Help me name the main entities in the data model."},
    {"role": "assistant", "content": "Start with Recipe, Ingredient, and Step. Add a RecipeIngredient entry that holds the quantity and unit for each ingredient in a recipe."},
    {"role": "user", "content": "Good. Now suggest field names for Recipe."},
]

response = client.beta.messages.create(
    model="claude-opus-5-5",
    # max_tokens caps the whole call, including any thinking, so allow several thousand tokens.
    max_tokens=4096,
    betas=["compact-2026-09-04"],
    messages=history,
    compaction={"type": "summarize"},
)
print(f"Stop reason: {response.stop_reason}")
```
Changes: added `import anthropic`; reflowed the three history dicts onto single lines. Documented response: one `compaction` block, `stop_reason` `"compaction"`, `usage.iterations` with a `compaction` entry.

### Sample F — tool search with deferred tools (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool (Quick start, Python)
```python
import anthropic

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
    ],
)

print(response)
```
Changes: added `import anthropic`; removed the page's second deferred tool (`search_files`) to shorten it. Documented outcome: Claude searches, discovers `get_weather`, response ends with `stop_reason: "tool_use"`.

(Context editing sample, `clear_tool_uses_20250919` with `trigger`, `keep`, `clear_at_least`, `exclude_tools`, is on https://platform.claude.com/docs/en/build-with-claude/context-editing; it was read via the fetch summary and is not repeated here to avoid unverified copying. Image token formula is a one-line expression, see fact 37.)

## 4. Versions

Checked 2026-11-25.
- Claude API version header: `2026-10-21` (https://platform.claude.com/docs/en/build-with-claude/token-counting). Python SDK page: "Version 2.0.0 is the first to use `2026-10-21`" (https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python).
- Python SDK: package `anthropic`; exact latest version number is not shown on the docs page. Check at runtime with `print(anthropic.__version__)` (documented on the SDK page). Requires Python 3.10+.
- Models: see Setup facts. Retirement for the 5.5 models: not sooner than Sep-Nov 2027 (https://platform.claude.com/docs/en/models/overview).
- Claude Sonnet 4.5 is deprecated on Anthropic-operated platforms (https://platform.claude.com/docs/en/build-with-claude/context-windows).

### Versions seen on 2026-11-27 (added 2026-11, deepening)
- Compaction beta headers: `compact-2026-09-04` (on-demand), `compact-2026-01-12` (threshold, edit type `compact_20260112`). Context editing beta header `context-management-2025-06-27`; strategy types `clear_tool_uses_20250919`, `clear_thinking_20251015`. Tool search types `tool_search_tool_regex_20251119`, `tool_search_tool_bm25_20251119`. API version header in the pages opened: `anthropic-version: 2026-10-21`. Sources: pages named in facts 55-61.
- Latest-model examples on these pages use `claude-opus-5-5`; context-editing and compaction samples use it.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Token counting (Claude docs) | https://platform.claude.com/docs/en/build-with-claude/token-counting | The count_tokens endpoint, SDK call, limits, tokenizer change, errors | 1.6 (API key) | 20 min | Essential |
| Context windows (Claude docs) | https://platform.claude.com/docs/en/build-with-claude/context-windows | What counts, sizes per model, overflow behaviour, thinking, context awareness, compaction pointers | 1.7 | 25 min | Essential |
| Handling stop reasons | https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons | All stop_reason values, `model_context_window_exceeded` (page long, only first 100k chars read) | 1.7 | 15 min | Essential |
| Models overview | https://platform.claude.com/docs/en/models/overview | Model IDs, context window, max output, price per MTok | none | 10 min | Essential |
| Python SDK | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | Install, client, `usage`, `count_tokens`, retries, errors | basic Python | 15 min | Optional |
| (added 2026-11, deepening) Vision: resolution and token cost | https://platform.claude.com/docs/en/build-with-claude/vision | Patch formula, two resolution tiers, size table, image limits | 1.7 | 15 min | Essential |
| (added 2026-11, deepening) PDF support: "Estimate your costs" | https://platform.claude.com/docs/en/build-with-claude/pdf-support | Text plus image tokens per page, page and size limits | vision page | 10 min | Essential |
| (added 2026-11, deepening) Rate limits | https://platform.claude.com/docs/en/api/rate-limits | RPM/ITPM/OTPM, cache-aware ITPM, token bucket, ramp limits, headers | 1.6 | 20 min | Essential |
| (added 2026-11, deepening) Compaction overview, on-demand, threshold | https://platform.claude.com/docs/en/build-with-claude/compaction | Server-side summarising, beta headers, blocks, errors, usage.iterations | context-windows page | 30 min | Essential |
| (added 2026-11, deepening) Context editing and Tool search tool | https://platform.claude.com/docs/en/build-with-claude/context-editing and https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool | Clearing rules, deferred tool loading | compaction page | 25 min | Optional |
| (added 2026-11, deepening) Hugging Face LLM course, Byte-Pair Encoding | https://huggingface.co/learn/llm-course/chapter6/5 | How BPE merges are learned and applied | none | 20 min | Optional |
| (added 2026-11, deepening) Lost in the Middle (arXiv 2307.03172) | https://arxiv.org/abs/2307.03172 | Position effect in long contexts | none | 30 min (abstract 5 min) | Optional |

## 6. Maturity

Established for the core ideas (tokens, context window, counting before sending, reading `usage`). The `count_tokens` feature is marked `status: stable` on its page. Emerging for the management techniques around it: server-side compaction is described as beta, task budgets as beta, and model IDs/tokenizers change often (a ~30 percent tokenizer shift between model generations), so counts must be re-measured per model.

Added 2026-11 (deepening): context-management features are Emerging to Experimental. On-demand and threshold compaction and context editing are marked beta on their pages and use different beta headers (`compact-2026-09-04` for on-demand, `compact-2026-01-12` for threshold; the compaction overview says "each kind has its own beta header"). Beta headers can change, so keep them in constants; tool search is marked `status: stable`; image patch counting and ITPM/OTPM rate limits are Established but their numbers change, so re-check before use. "Lost in the middle" is a published research finding on older models, so treat it as a design caution, not a current Claude benchmark.

## 7. Team advice, not from the docs

- Overflow demo on a 1M model needs >1M tokens, which is impractical. Use a 200k model (`claude-haiku-4-5-20251001`) and build an oversized prompt of repeated text. Count it first with the free `count_tokens` call to show the number exceeds 200,000, then send it to show the 400 `invalid_request_error`. Whether a rejected oversize request is billed is not stated in the pages read; assume it is cheap but check the Console usage page.
- To show `model_context_window_exceeded`, use input slightly under the window and a large `max_tokens` on a 4.5-or-newer 200k model; the response may be short. Keep it as an optional step; the 400 case is the reliable one.
- Teach a "fits?" helper: `count_tokens(...) + planned max_tokens <= window`, with a safety margin (e.g. 10 percent) because the count is documented as an estimate.
- Remind learners that history grows every turn because the full conversation is re-sent; cost per turn rises, not just the window use.
- Do not teach a local tokenizer (tiktoken etc.) as the Claude count; the docs say to count with the API against the target model.
- Wrap the call in the learner's 1.6 pattern: key from the environment, fail clearly if missing, never print the key.

### Team advice (added 2026-11, deepening) — NOT from the docs
- Why numbers, code, whitespace and non-English text tokenize less efficiently (audit bullet, judgement): a BPE vocabulary is learned from training text, so frequent strings get long merged tokens and rare strings (long digit runs, unusual identifiers, many scripts) split into more, shorter pieces. This follows from fact 32 plus the glossary's "smaller tokens allow a model to handle uncommon or never-before-seen words" (fact 31); no Anthropic page confirms it for Claude. Teach it with the toy BPE example and then show real counts from `count_tokens` for English prose, a JSON blob, a 20-digit number, indented code and a non-English sentence. Let the measured ratios be the evidence.
- Cumulative cost of a growing conversation: if each turn adds about t new tokens and the full history is re-sent, turn n sends about n*t input tokens, so total input over N turns is about t*N*(N+1)/2, which grows with N squared (arithmetic from fact 4, not a documented figure). Output tokens grow only linearly. Show it with a loop that prints cumulative `usage.input_tokens` for 10 turns, then show the saving from caching using the multipliers in fact 43 (cache reads at 0.1x for most models).
- Image/PDF "fits?" estimate before sending: compute ceil(w/28)*ceil(h/28), cap at 1,568 (standard) or 4,784 (high-res), and prefer `count_tokens` for the real number. For PDFs budget 1,500-3,000 text tokens plus up to 1,568 image tokens per page, so a 100-page PDF can approach 450k tokens; check against the model window before sending.
- Rate limits versus window: keep the two ideas apart. The window is a per-request size cap; ITPM/OTPM are per-minute throughput caps across requests. A single 150k-token prompt every 10 seconds is about 900k input tokens per minute, which fits under a 2,000,000 ITPM Start tier only if nothing else runs.
- Lost-in-the-middle exercise: build a small needle test (one fact among filler, needle at start, middle, end), run it on a cheap model several times and report a rate per position. Do not claim a model-wide result from a handful of runs.
- Trimming strategies to demonstrate before reaching for compaction: (1) drop oldest whole turns, never half a tool_use/tool_result pair; (2) keep system prompt plus last N turns; (3) summarise old turns with your own call; (4) server-side compaction or context editing. Show what each one loses.
- Latency: measure rather than assert. With streaming, record time to first token and total time for a short and a long prompt with the same short output, and again for a short prompt with a long output, and compare. The docs opened do not give the relationship.
- Treat compaction beta header names as likely to change; read them from the doc at lab time and make them constants.

## 8. Could not verify

- Exact current version number of the `anthropic` Python package (docs page does not state it; PyPI/GitHub not opened).
- Whether a request rejected for "prompt is too long" is billed; the exact full error message JSON body was not seen (only `invalid_request_error` and "prompt is too long" per the context-windows page).
- Pricing page (long-context pricing, cache pricing) and the "Effective context engineering" Anthropic article were not opened.
- The last ~24k characters of the handling-stop-reasons page were not read (streaming section).
- Which exact SDK exception subclass a 400 "prompt is too long" raises: the base class (`anthropic.APIError`) and `APIStatusError` with `status_code` are documented (fact 28); the specific subclass list page (api/errors#sdk-error-types) was not opened.
- Whether `count_tokens` accepts a prompt larger than the model's window (unconfirmed; lab needs a fallback).
- (added 2026-11, deepening) Anthropic's tokenizer algorithm/vocabulary and any official statement that numbers, code, whitespace or non-English text tokenize less efficiently: not found on the glossary or token-counting pages. Only "depends on the model and the language" is documented.
- (added 2026-11, deepening) Any official page quantifying "quadratic" cumulative cost, or how input vs output length affects latency (no numbers or relative weights found); the pricing page (per-token output vs input) was not re-opened, only the models-overview prices already cited.
- (added 2026-11, deepening) Whether tiktoken mis-estimates Claude by a specific amount: no source measured it; only the README's "for use with OpenAI's models" and the docs' advice to count with the API.
- (added 2026-11, deepening) Compaction-threshold page: only the first 100,000 of 126,439 characters were read, and its sample came via fetch summary. Context-editing page: last 2,146 characters not read; its sample came via summary. Prompt caching page: first 100,000 of 155,417 characters read. Pages compaction-keep-recent-turns, compaction-background, compaction-thinking-blocks were not opened.
- (added 2026-11, deepening) Lost in the Middle: only the arXiv abstract page was opened, not the paper body. Whether current Claude models show the effect: not documented in pages opened.
- (added 2026-11, deepening) tiktoken install command: not shown in the fetched README summary.
- Lessons 1.6 and 1.7 now exist (read 1.7 section 3 lines 1-80 only). 1.7 defines token and tokenizer (fact 29). 1.6 uses `load_api_key()` and `MissingSecretError`; 1.6 was not re-read in this fix, so lab code should mirror or call that pattern.
