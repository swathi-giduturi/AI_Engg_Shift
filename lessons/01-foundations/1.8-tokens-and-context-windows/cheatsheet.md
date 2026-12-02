# Cheat sheet 1.8 — Tokens and context windows

**What it is:** a token is the unit for window size, reply size and price; the context window is all the text a model can refer to in one request, including its own reply. Maturity: core ideas **Established**; context-management techniques (server-side compaction is beta) and exact numbers **Emerging**. Re-measure counts per model. Supports JD line R7.

## 1. Key terms

| Term | Meaning |
|---|---|
| Token | Smallest unit a model works on: a word, subword, character or byte. Not a word. |
| Tokenizer | Turns text into tokens. Different models can use different ones, so counts differ. |
| Context window | All text the model can refer to when generating, including the response. Working memory, separate from training data. |
| `max_tokens` | Upper limit on output tokens for one reply. You set it. |
| Turn | One user message plus the assistant reply. |
| `count_tokens` | Endpoint that returns input tokens before you send. No answer generated, free, rate-limited. |
| `usage` | Field on every real response: what the request actually consumed. |
| `stop_reason` | Why the model stopped: `end_turn`, `max_tokens`, `model_context_window_exceeded` (also `stop_sequence`, `tool_use`, `pause_turn`, `refusal`; see 2.1/2.2). |
| Context rot | Accuracy and recall get worse as token count grows. |
| MTok | Million tokens; the pricing unit. Input and output priced separately. |

## 2. How it works

```text
|<--------------- context window --------------->|
| system | tool defs | earlier turns (re-sent) | new user msg | output (up to max_tokens) |
|<---- input: count_tokens measures this ------->|<---- output -->|
Budget:  input tokens + output tokens <= context window
```

1. Build the request: model ID, system prompt, `messages`, tool definitions. The system prompt, `messages` and tool definitions count toward the window; the model ID is a request field, not window text.
2. Count it with `client.messages.count_tokens(...)`, using the model you will send to.
3. Input alone > window: sending gives 400 `invalid_request_error` ("prompt is too long"), on every model.
4. Input + `max_tokens` > window: accepted on Claude 4.5 and newer; may stop with `model_context_window_exceeded` (truncated). Earlier models return a validation error.
5. Send. Read `stop_reason` and `usage`.
6. Append the reply and repeat. The full history is re-sent, so input grows every turn (e.g. 200 + 9 x 500 = 4,700 on turn 10; made-up numbers).

## 3. Syntax and commands

```bash
pip install anthropic            # Python 3.10+; key read from ANTHROPIC_API_KEY
```

```python
count = client.messages.count_tokens(
    model=MODEL,
    system="You are a scientist",
    messages=[{"role": "user", "content": "Hello, Claude"}],
)
print(count.input_tokens)        # documented output: {"input_tokens": 14}
```

```python
needed = int(count.input_tokens * (1 + MARGIN)) + max_tokens   # MARGIN = 0.10 (team choice)
fits = needed <= WINDOW[model]
```

```python
response = client.messages.create(model=MODEL, max_tokens=100, messages=messages)
response.stop_reason             # "end_turn" | "max_tokens" | "model_context_window_exceeded"
response.usage                   # e.g. Usage(input_tokens=25, output_tokens=13)
```

```text
POST https://api.anthropic.com/v1/messages/count_tokens
Models API: models/list  ->  max_input_tokens, max_tokens per model
```

Code in the lesson is a **learning prototype**, "not run by the content team" (run it in the lab). Check the SDK version with `print(anthropic.__version__)`.

## 4. Decision rules

- Use `count_tokens` when the request is large or risky or near the window; not for short fixed prompts far below it (measure once in development).
- Use `usage` to record what happened; not to prevent an oversized request (too late).
- Use `count_tokens` with the target model; not a rough words-or-characters estimate, or a local tokenizer library.
- Use `count_tokens` for decisions; when the input has server tools, MCP connector, or `url`/`file` images or documents, use `usage` after the call instead.
- Rely on `model_context_window_exceeded` when you want maximum output without knowing exact input size; not when the input alone is too big.
- Send only what the task needs; not whole documents "just in case" (context rot, cost).
- Trim history in your own code for API use; chat apps like claude.ai may trim for you, the API does not.

## 5. Common mistakes

- Estimating tokens from words or characters -> call `count_tokens` for the model you will use.
- Reusing a count from another model -> recount (roughly 30 percent difference between generations).
- Counting only the newest message -> count system + full history + tool definitions.
- Checking `input <= window` only -> check input + margin + `max_tokens`.
- Treating a truncated reply as finished -> read `stop_reason` on every response.
- Mixing up the two overflow cases -> 400 error vs accepted-but-truncated.
- Expecting the API to trim old messages -> count each request and trim yourself.
- Ignoring cache fields -> add `input_tokens` + `cache_read_input_tokens` + `cache_creation_input_tokens`.
- Filling the window because it is there -> send only what is needed.
- Counting a request `count_tokens` rejects -> send images and PDFs as base64; leave server tools out.

## 6. Numbers and limits

| Fact | Source |
|---|---|
| 1M window: Fable 5.2/5.1/5, Mythos 5.x, Opus 5.5/5/4.8/4.7/4.6, Sonnet 5.5/5/4.6, Haiku 5.5 | context-windows, models |
| 200k window: other models, e.g. Haiku 4.5, Sonnet 4.5, Opus 4.5 | context-windows, models |
| Up to 128k output tokens per request on a 1M-window model | context-windows |
| 1M tokens is about 555k words (current tokenizer), about 750k words (earlier models) | models |
| Opus 4.7 and later, Fable, Mythos: about 30 percent more tokens for the same text | token-counting |
| Haiku 5.5: prompts over 100,000 tokens cost more | context-windows |
| Sonnet 5.5 $2 in / $10 out per MTok; Haiku 4.5 $1 in / $5 out | models |
| `count_tokens` rate limit per minute: Start 5,000, Build 10,000, Scale 20,000 | token-counting |
| Two separate samples (not a controlled pair): system+"Hello, Claude" = 14; no system, one `get_weather` tool and a longer user message = 403. Conclusion: tool definitions cost tokens | token-counting |
| Up to 600 images or PDF pages per request (100 on 200k-window models) | context-windows |
| Only Sonnet 4.5 and Haiku 4.5 are told their remaining budget | context-windows |
| Cost example: 10,000 input tokens at $2/MTok = $0.02 (the sum is the lesson's) | models |

## 7. Limits, alternatives and trade-offs

**Limits of `count_tokens`**

- It is an estimate: the real input count can differ by a small amount. Leave a margin.
- It counts input only. Bound the answer yourself with `max_tokens`.
- It is tied to one model: wrong for a model with a different tokenizer (roughly 30 percent between generations).
- It needs the network and a key, and it is rate-limited.
- It rejects (`invalid_request_error`) server tools, the MCP connector, and image or document blocks given by `url` or `file`. Send images and PDFs as base64.
- It does not use prompt caching; caching happens only when a real message is created.

**Limits of a big window**

- Other limits can hit first: up to 600 images or PDF pages per request (100 on 200k-window models); request size limits may come before the token limit.
- Filling the window lowers quality (context rot) and raises cost.

**Alternatives**

| Alternative | Gives you | Trade-off |
|---|---|---|
| Rule of thumb (about 555k words per 1M tokens, current tokenizer) | Instant rough size, no API call | Too rough near the limit |
| Read `usage` after the call | Actual numbers for that request | Too late to prevent an oversized or costly request |
| Rely on `model_context_window_exceeded` | Max output without knowing exact input size | Claude 4.5 and newer only (or beta header on earlier); answer may be truncated; no help if input alone is too big |
| Local tokenizer library (tiktoken: OpenAI vocabularies) | No network call | Rough proxy at best for Claude (gap not measured by any source read); count with the API against the target model |

**When not to count before sending**

- Short, fixed prompts far below the window (one measurement in development is enough; content team's judgement).
- Input that `count_tokens` rejects, such as server tools: use `usage` after the call.

## 8. Interview one-liners

- **What is a context window?** All text the model can refer to in one request, including its reply; input + output must fit the window.
- **How do you know a request fits?** `count_tokens` on the whole request with the target model, then input + margin + `max_tokens` against the window; it is only an estimate.
- **What if it does not fit?** Input alone over: 400 "prompt is too long", shrink it. Input + `max_tokens` over: accepted on 4.5+, may end `model_context_window_exceeded`, a truncated answer you must detect via `stop_reason`.
- **Why does cost per request rise in a long task?** The full history is re-sent each turn, so input grows even with short messages; log `usage` and trim.
- **What changes moving to a newer model?** Recount (tokenizer about 30 percent more tokens), look up the new limits and prices, and do not fill a bigger window just because it is there.

## 8b. Added in the deepening pass (2026-11)

Maturity: BPE idea, image/PDF counting, ITPM/OTPM = **Established** (numbers change). Compaction and context editing = **Emerging to Experimental** (beta; the two kinds of compaction use different beta headers, `compact-2026-09-04` for on-demand and `compact-2026-01-12` for threshold, and beta headers can change, so keep them in constants). Tool search = stable per its page. Lost in the middle = research on older models, a caution only.

**Tokenizer mechanism**

- BPE: start from single characters, repeatedly merge the most frequent neighbouring pair, stop at the target vocabulary size. Toy (HF course): hug 10, pug 5, pun 12, bun 4, hugs 5 gives merges `ug` (20), `un` (16), `hug`. Toy only: Anthropic's algorithm and vocabulary size are not documented.
- Why numbers/code/non-English may cost more tokens: team judgement (rare strings split into more pieces), not in any Anthropic page. Measure with `count_tokens`.
- tiktoken = OpenAI vocabularies (`o200k_base`, `cl100k_base`). A rough proxy at best for Claude. Count with the API against the target model.

**Images and PDFs**

| Item | Rule |
|---|---|
| Image tokens | `ceil(w/28) x ceil(h/28)`; Standard cap 1,568 tokens (long edge 1,568 px); High-res (Claude 4.7+) cap 4,784 (long edge 2,576 px) |
| Examples (Std / High) | 1000x1000 = 1,296 / 1,296; 1920x1080 = 1,560 / 2,691; 3840x2160 = 1,560 / 4,784 |
| Image limits | 8000x8000 px, 10 MB each, 100 per request on 200k models (600 on others), stricter size above 20 images, 128 MB request |
| PDF page | about 1,500-3,000 text tokens plus at most 1,568 image tokens; no extra PDF fee |
| PDF limits | 600 pages (100 if window under 1M), 128 MB, no password; dense PDFs can fill the window first |
| Counting them | `count_tokens` with base64 only (`url`/`file` rejected) |

**Growing conversation cost** (our arithmetic, not documented): turn n sends about n x t tokens; total about t x N(N+1)/2. t=500: 10 turns = 27,500; 20 turns = 105,000. Cache multipliers: 5-min write 1.25x, 1-hour write 2x, read 0.1x (0.05x Opus 5.5/Sonnet 5.5). Min cacheable length 512 to 4,096 tokens by model. Cached prefixes still occupy the window.

**Rate limits are not the window**

- RPM, ITPM, OTPM per model class; token bucket (continuous refill). 429 plus `retry-after`.
- ITPM counts `input_tokens` + `cache_creation_input_tokens`, not `cache_read_input_tokens`. OTPM counts actual output, not `max_tokens`.
- Sonnet 5.5 Start: 4,000 RPM / 2,000,000 ITPM / 400,000 OTPM (re-check the page).
- Other 429s: `ramp_limit_exceeded` (batches exempt), `enforced_spend_limit_reached` (no `retry-after`).
- Headers: `anthropic-ratelimit-{requests,tokens,input-tokens,output-tokens}-{limit,remaining,reset}`.

**Position and latency**

- Lost in the middle: recall often best at start and end. Anthropic advice: long documents first, query last (up to 30 percent better in tests), `<document>` tags, ask for quotes first.
- Latency: fewer input and output tokens is faster; `max_tokens` is a hard cut; stream. No documented numbers for input vs output weight: measure TTFT and total time.

**Managing growth**

| Tool | Key facts |
|---|---|
| Own trimming | Drop whole oldest turns, keep system plus last N, keep `tool_use` with its `tool_result`. Loses facts. |
| Compaction on demand (beta) | Header `compact-2026-09-04`; `compaction={"type": "summarize"}`; one `compaction` block, `stop_reason` `"compaction"`; put block first in `messages`, unchanged; check `stop_reason` first (empty `content` otherwise); `instructions` up to 16,384 chars; usage in `usage.iterations`; cannot combine with `context_management`; compact before you outgrow the window |
| Compaction threshold (beta) | Header `compact-2026-01-12`; edit `compact_20260112`; `trigger` `{"type": "input_tokens", "value": N}`, default 150,000, minimum 50,000; `pause_after_compaction` default false |
| Context editing (beta) | Header `context-management-2025-06-27`; `clear_tool_uses_20250919` (trigger default 100,000, keep default 3, `clear_at_least`, `exclude_tools`, `clear_tool_inputs`); `clear_thinking_20251015` (list it first); see `applied_edits` |
| Tool search | `tool_search_tool_regex_20251119` or `..._bm25_20251119`; `defer_loading: true`; at least one tool non-deferred; use at 10+ tools or 10k+ tokens of definitions; loaded definitions still count |

Compaction errors: 400 `compaction_block_misplaced`, `compaction_signature_invalid`, `compaction_content_mismatch`; 529 `compaction_unavailable` (retry).

## 9. Links

- Token counting (Essential): https://platform.claude.com/docs/en/build-with-claude/token-counting
- Context windows (Essential): https://platform.claude.com/docs/en/build-with-claude/context-windows
- Handling stop reasons (Essential): https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
- Vision (Essential): https://platform.claude.com/docs/en/build-with-claude/vision
- PDF support (Essential): https://platform.claude.com/docs/en/build-with-claude/pdf-support
- Rate limits (Essential): https://platform.claude.com/docs/en/api/rate-limits
- Compaction (Essential): https://platform.claude.com/docs/en/build-with-claude/compaction
- Context editing (Optional): https://platform.claude.com/docs/en/build-with-claude/context-editing
- Tool search tool (Optional): https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Hugging Face BPE (Optional): https://huggingface.co/learn/llm-course/chapter6/5
- Lost in the Middle (Optional): https://arxiv.org/abs/2307.03172
