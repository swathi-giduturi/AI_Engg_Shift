# 11.1 Measuring cost and latency per task

**Outcome:** you can produce a cost and latency report per task for an agent, broken down by step.

**Maturity:** measuring tokens, cost and wall-clock latency per run is **Established**. The `usage` fields and the price tables are long-standing API features. The Agent SDK cost fields are **Emerging**: the SDK is a 0.x version (0.2.189), the docs say its cost numbers are client-side estimates, and field details such as `costBasis` changed across recent versions. Model prices and tool overheads change between models, so re-read them each time. (Maturity as stated in this topic's `resources.md`; sources: [pricing](https://platform.claude.com/docs/en/about-claude/pricing), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [PyPI: claude-agent-sdk](https://pypi.org/project/claude-agent-sdk/))

**Maturity of the deepening topics (added 2026-11, deepening):** Usage and Cost Analytics API (beta) and the legacy Usage and Cost API ("legacy"): **Emerging**. `count_tokens`: **Established**. OpenTelemetry (OTel) GenAI semantic conventions (status "Development") and Claude Code OTel tracing (beta): **Experimental**. Fast mode (research preview on Claude Opus 5; available on Opus 5.5, Fable 5.2 and Mythos 5.2): **Emerging**. Thinking-token fields (`output_tokens_details` is described as an observability breakdown): **Emerging**. (As stated in this topic's `resources.md`, section 6.)

**Cost note:** this topic calls a model. A report needs real calls, and repeated trials multiply them. Budget a few cents to a few dollars. Use a small task set, few repeats, and Sonnet 5.5 or Haiku 5.5. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing); the sizing is team advice.) The cost function and the report code can be tested with no API call at all, on recorded `usage` numbers. Section 5 shows how. (Team advice.)

---

## 1. Why this matters

**In the job description**

- **R6** — "Build evaluation harnesses to measure agent accuracy, reliability, latency, and cost; iterate based on results." In 9.3 your harness reported one latency number and one cost number per trial. This lesson opens those two numbers up, step by step, so you can see where the time and money go.
- **R7** — "Optimize token usage, context management, caching, and model selection for cost and performance." You cannot optimise what you have not measured. This report is the baseline that every later change is compared against.

**In real systems**

An agent run is not one model call. It is several calls, with tool executions in between. One total per run does not tell you which call was slow or which call was expensive.

Anthropic's own latency guidance sets the order of work: first engineer a prompt that works well, then apply latency reduction. In its words, "Trying to reduce latency prematurely might prevent you from discovering what top performance looks like". ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) So the first job is to measure, not to tune.

Later topics use this report directly: 11.2 (model selection), 11.3 (cutting tokens and latency), 11.4 (accuracy without a cost surprise), Lab 11, and Project 3's cost report (12.3). Save the report as a file. (Team advice.)

---

## 2. Prerequisites

You need two earlier topics.

- **9.3 The agent evaluation harness.** You must know the words task and trial, be able to run an agent several times per task, read `total_cost_usd`, `duration_ms`, `num_turns` and `subtype` from a `ResultMessage`, and report a median and a p95. Through 9.3 you also have 6.1: `query()`, `ClaudeAgentOptions`, `async for`, and wrapping a run in `try` / `except`.
- **2.6 Prompt caching and token counting.** You must know the four `usage` fields, the rule that `input_tokens` is not the total input, and the `cost_of(usage, prices)` function with its `PRICES` dictionary. Through 2.6 you also have 2.2: the hand-written agent loop with `tools`, `run_tool`, `messages` and `MAX_TURNS`.

Two things the prerequisites do not teach, which this lesson therefore explains from zero where it uses them: streaming (topic 2.5) and subagents (topic 4.3).

**Added 2026-11, deepening.** The new sections 3.8 to 3.16 also touch rate limits (topic 2.4), thinking (topic 2.7) and OpenTelemetry (topic 9.5). Section 3.16 (observability tooling: OpenTelemetry, Langfuse, LangSmith) is only a preview of topics 9.5 and 13.8. Each is explained where it is used. Reconciling with billing (3.12) needs a Console organization and an Admin-capable key. If you have only an individual Console account, read it and skip the code. (Source: [usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Task, trial, step

You know two of these words from 9.3.

- A **task** is a single test with defined inputs and success criteria.
- A **trial** is one attempt at a task.

This lesson adds a third.

- A **step** is one model call plus the tool executions that follow it. This is the content team's own definition for the hand-written loop. (Team advice.)

The Agent SDK docs use their own scope words. A `query()` call is one invocation, and it produces one `result` message at the end. A **step** is one request/response cycle inside a `query()` call. A **session** is a series of `query()` calls linked by `resume`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

The two definitions of "step" agree on the core: one request to the model and its response. Ours also attaches the tool work that follows, so that tool time has a place in the report.

### 3.2 What latency is

**Latency** is "the time it takes for the model to process a prompt and generate an output". It is influenced by model size, prompt complexity and the infrastructure underneath. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

The same page names two narrower terms. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

| Term | Meaning |
|---|---|
| **Baseline latency** | The time the model takes to process the prompt and generate the response, without considering the input and output tokens per second. |
| **Time to first token (TTFT)** | In the page's words, "the time it takes for the model to generate the first token of the response, from when the prompt was sent". The page calls it "particularly relevant" with streaming. In this lesson we measure it as the time until the first text reaches your client. That is the team's measuring proxy, not the page's definition (Team advice). |

**Streaming** means the response arrives as a series of small events while it is being generated, instead of as one finished message. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) Topic 2.5 teaches it fully. Here you need only one fact: without streaming, you can measure only the total time of a call. With streaming, you can also measure TTFT.

One more term, used throughout: **wall-clock time** is time as a person waiting would experience it, measured with a clock in your own code. (Team advice.)

### 3.3 Why tokens and seconds belong in the same report

Fewer prompt tokens and fewer output tokens give a faster response. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) Tokens also set the cost. So one row that shows tokens, cost and seconds together lets you see both effects of the same cause.

A related setting: `max_tokens` is a hard cap on output length. At the cap, the API cuts the response off, "perhaps mid-sentence or mid-word". ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) A step that stops this way is fast and cheap, and also wrong. That is why each row in the report records the stop reason too.

### 3.4 Where cost comes from

This is a recap of 2.6, because every number in the report rests on it.

Every response carries `usage`. (Team advice / plain meaning: the 2.6 brief said "non-streaming"; the prompt-caching page does not state it.) Cost depends on four of its fields. The three input fields are defined on the [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) page.

| Field | Meaning |
|---|---|
| `input_tokens` | Input tokens after the last cache breakpoint. |
| `cache_creation_input_tokens` | Input tokens written to the cache in this request. |
| `cache_read_input_tokens` | Input tokens read from the cache in this request. |
| `output_tokens` | Tokens the model generated. (Team advice / plain meaning; the prompt-caching page does not define it.) |

Total input is the three input fields added together. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

Prices are quoted per **MTok**, which means per million tokens. Prices in USD per MTok, as read on 2026-11-25: ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

| Model | Input | 5-minute cache write | 1-hour cache write | Cache read | Output |
|---|---|---|---|---|---|
| Sonnet 5.5 | $2 | $2.50 | $4 | $0.10 | $10 |
| Opus 5.5 | $4 | $5 | $8 | $0.20 | $20 |
| Haiku 4.5 | $1 | $1.25 | $2 | $0.10 | $5 |
| Haiku 5.5, prompt up to 100,000 tokens | $0.10 | $0.125 | $0.20 | $0.01 | $0.50 |
| Haiku 5.5, prompt over 100,000 tokens | $0.50 | $0.625 | $1 | $0.05 | $2.50 |

Haiku 5.5 is priced by prompt length. The prompt length of a request counts all its input tokens, including cache reads and writes, and each request is priced on its own. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) So for that model, two steps of the same task can fall on different price rows.

The cost of one step is the 2.6 formula:

```text
step cost = ( input_tokens                 x input price
            + cache_creation_input_tokens  x write price
            + cache_read_input_tokens      x read price
            + output_tokens                x output price ) / 1,000,000
```

Source: [pricing](https://platform.claude.com/docs/en/about-claude/pricing)

### 3.5 What tool use adds to the bill

Tool use adds input tokens in four places: the `tools` parameter (names, descriptions, schemas), the `tool_use` blocks, the `tool_result` blocks, and a hidden tool-use system prompt. That hidden prompt is 286 tokens for Sonnet 5.5, Opus 5.5 and Haiku 5.5 with tool choice `auto` or `none`, and 496 tokens for Haiku 4.5. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

Client-side tools, the kind you wrote in 2.2, cost the same as any request: you pay for the tokens only. Server-side tools may add a charge per use. Web search, for example, is $10 per 1,000 searches. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) A cost function that prices only tokens will miss such charges.

### 3.6 The report: one row per step, then roll up

Define the shape of the report before you write code. (Team advice.)

**Level 1 — the step row.** One row per (task, trial, step). It holds the model, the four token counts, the step cost in USD, the model seconds and the tool seconds.

**Level 2 — the task roll-up.** For one trial of one task: the sum of step costs, the sum of step seconds, and the step count. "Roll up" means combine detailed rows into one summary row.

**Level 3 — across trials.** For each task: the median and the p95 of cost and of latency over all its trials, not only the mean. You met median and p95 in 9.3.

**Worked arithmetic, with made-up numbers.** These are not measured results. They only show how the three levels fit together. One trial of one task, on Sonnet 5.5, no caching.

| Step | Input | Cache write | Cache read | Output | Step cost | Model s | Tool s |
|---|---|---|---|---|---|---|---|
| 1 | 700 | 0 | 0 | 60 | (700 x $2 + 60 x $10) / 1M = $0.002000 | 1.2 | 0.3 |
| 2 | 820 | 0 | 0 | 80 | (820 x $2 + 80 x $10) / 1M = $0.002440 | 1.5 | 0.2 |
| 3 | 960 | 0 | 0 | 50 | (960 x $2 + 50 x $10) / 1M = $0.002420 | 1.0 | 0.0 |
| **Task** | 2,480 | 0 | 0 | 190 | **$0.006860** | **3.7** | **0.5** |

Read three things from this made-up table.

- The task cost is the sum of the step costs, not the cost of the last step.
- The input column grows at each step. In a tool loop the whole history is sent again on every call, so this is the pattern to look for in your own numbers. It is a common observation, not a statement from the docs. Check it against what you measure. (Team advice.)
- Task latency here is 3.7 + 0.5 = 4.2 seconds. Most of it is model time. In another agent the tools may dominate. Only the split tells you.

### 3.7 Two routes to the numbers

There are two places your numbers can come from.

**Route A — your own loop on the raw API.** You hold every response, so you read `response.usage` at each step, time each call yourself, and compute cost with your own `cost_of` and a dated price table. (Team advice, built on the `usage` fields above.)

**Route B — the Agent SDK.** The SDK runs the loop for you and reports numbers as it goes. Four facts decide how you read them. All four are from [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking).

1. **Per step.** Each `AssistantMessage` has a `usage` dictionary and a `message_id`. Messages from one turn (for example parallel tool calls) share the same `message_id` and carry identical usage. So you must deduplicate by ID, or you count the same step twice. ("Deduplicate" means keep one copy of each.) **Skip subagent messages too.** *(added 2026-12-01, fix)* The docs' per-step example "accumulates input tokens across all steps, counting each unique main-loop message ID only once and skipping subagent messages". Its TypeScript code filters with `message.type === "assistant" && !message.parent_tool_use_id` before it dedupes by message ID, and it reads the output total from the result message, "which covers the main loop". A message with `parent_tool_use_id` set is a subagent message. Without the filter, subagent steps mix into your main-loop rows, while the result's `usage` counts only the main loop, so the two will not match. The cost-tracking page shows this filter only in TypeScript. On the Python reference page, `AssistantMessage` has `parent_tool_use_id: str | None = None` ("Tool use ID if this is a nested response"). So the Python test `message.parent_tool_use_id is None` is our own translation of the TypeScript test. If you want subagent steps, record them in a separate column or table instead of dropping them. (Team advice.) ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
2. **Per-step output tokens are a placeholder.** The `output_tokens` on an assistant message is the count at the start of the message, not the final count. Read output tokens from the result message. Per-step input and cache values, once deduplicated, are accurate.
3. **Per run.** The `ResultMessage` carries `total_cost_usd`, `usage` and `model_usage`. A **subagent** is a helper agent that the main agent starts (topic 4.3). `usage` excludes subagent activity, so it undercounts when subagents run. `total_cost_usd` includes it. `model_usage` includes it and breaks it down by model. The docs advise `model_usage` for whole-tree accounting.
4. **The cost is an estimate.** `total_cost_usd` and `costUSD` are computed on the client from a price table bundled when the SDK was built. They are not authoritative billing. They can drift when prices change, when the SDK version does not recognise a model, or when billing rules apply that the client cannot model. The docs say: "Don't bill end users or trigger financial decisions from these fields."

The consequence for Route B: the SDK gives you accurate input and cache tokens per step, but output tokens and cost only per run and per model. A true per-step cost needs Route A.

### 3.8 Throughput (OTPS), TTFT, and latency versus output length (added 2026-11, deepening)

**OTPS** means output tokens per second: how fast the model writes once it has started. TTFT covers the wait before the first token. OTPS covers the speed after it. A long answer has the same TTFT as a short one, but takes longer to finish.

What the docs say, and no more:

- Fewer output tokens give a faster response. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) No official page states a formula or a number for latency against output length. So measure it yourself: log `output_tokens` and seconds on every step, then look at how the two move together. (Team advice.)
- A rough decode rate per step is `output_tokens / (total seconds - TTFT)`. This is our own arithmetic, not an official metric. It needs streaming, because only streaming gives TTFT.
- OTel (OpenTelemetry, the open telemetry standard) GenAI conventions define two server-side metrics with these names. `gen_ai.server.time_to_first_token` is a histogram in seconds: the time the model server takes to generate the first token of a successful response. `gen_ai.server.time_per_output_token` is a histogram in seconds: the average time per output token after the first (the decode phase). Their status is "Development". ([otel gen-ai-metrics](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md)) These are server-side names. Your client-side TTFT also includes the network.

**Fast mode** is a request setting, `speed: "fast"`. It gives "up to 2.5x higher output tokens per second at premium pricing". The same model runs, with "no change to intelligence or capabilities". The gain is in OTPS, "not time to first token (TTFT)", and is most visible with streaming. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))

Facts you need to price and measure fast mode:

- Models (page re-opened 2026-12-01): Claude Opus 5.5, Claude Fable 5.2 and Claude Mythos 5.2 are listed as available. Opus 5 is a research preview (access through an account manager or waitlist). Claude Opus 4.8 is no longer listed. An earlier read on 2026-11-27 showed it deprecated with removal on 2026-11-30, so treat it as removed. The beta header `fast-mode-2026-02-01` is listed for Claude Opus 5 only. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))
- Price per MTok: Opus 5.5 is $8 input and $40 output. Opus 5 is $10 and $50. Fable 5.2 and Mythos 5.2 are $16 and $80. Caching and data-residency multipliers stack on top. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))
- It has its own rate limit, with headers `anthropic-fast-input-tokens-limit/-remaining/-reset` and `anthropic-fast-output-tokens-limit/-remaining/-reset`. Going over gives a 429 with `retry-after`. The page also says: "A request that exceeds fast mode's rate limits, ramp limits, or capacity returns a `429` or `529` error." So a 429 means a limit and a 529 means capacity; count them in separate columns (re-opened 2026-12-01). The SDK retries a fast-mode 429 up to two times by default. Fast mode also has its own ramp limits: "After a sharp increase in fast mode usage, requests can return a `429` error even while you're under your fast mode rate limit." ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))
- Falling back to standard speed causes a prompt-cache miss, because "Requests at different speeds do not share cached prefixes". It is not available with the Batch API or a Priority Tier commitment. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))
- The response carries `usage.speed`, which is `"fast"` or `"standard"`. Record it on every step row so each row uses the right price. The fast-mode page's Python sample (section "Checking which speed was used", re-opened 2026-12-01) reads it as `response.usage.speed`, with the comment `# "fast" or "standard"`, so for `speed` the Python attribute path is documented. The Usage API can group and filter by `speed`. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode), [usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))

The measuring lesson: a fast-mode step shows lower seconds in the decode part and a higher cost for the same tokens. If your `cost_of` uses one price row, a fast-mode step is priced wrong. Add `speed` to the price key. (Team advice built on the facts above.)

**Batch API.** It gives "most batches finishing in less than 1 hour while reducing costs by 50 percent and increasing throughput". It is asynchronous. So it cannot give you a per-task latency number for an interactive agent. Web search through batches is priced the same as regular requests. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), [web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool)) The brief read only the opening of the batch page, so expiry time and result format are not taught here.

### 3.9 Thinking-token accounting (added 2026-11, deepening)

Thinking means the model writes reasoning before its answer (topic 2.7). It costs money.

- Thinking tokens are "billed as output tokens". Thinking blocks from earlier assistant turns that stay in context are billed as input tokens: all prior turns on models that keep every prior turn, only the last turn on the others. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
- Billing is the same whether `display` is `"summarized"` or `"omitted"`. The billed count is the full thinking Claude generated, not the visible summary: "The billed output token count does **not** match the visible token count in the response." Summary generation has no charge. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
- The field `usage.output_tokens_details.thinking_tokens` gives the billed output tokens spent on reasoning. It is always less than or equal to `output_tokens`. `output_tokens` "remains the inclusive, authoritative total used for billing". The breakdown is read-only, "for observability". When streaming, it appears only on the final `message_delta` event. The docs example: `output_tokens: 348`, `thinking_tokens: 312`. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
- In the Agent SDK, `ModelUsage.thinkingTokens` "is already counted in `outputTokens`". Do not add them. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

So the rule for your report: price from `output_tokens` only. Keep `thinking_tokens` as an extra column to explain why output is large. (Team advice.) Never add the two.

Controls, and why they matter for measuring:

- `max_tokens` is a hard cap on thinking plus text for that request. In a tool loop each request has its own `max_tokens`, "so it doesn't bound the whole turn's spend". ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) So you need the per-task sum in your report. No single request shows it.
- `effort` (`output_config.effort`: `max`, `xhigh`, `high`, `medium`, `low`) is soft guidance. The default is `medium` on Opus 5.5 and Haiku 5.5, and `high` on most others. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) Record the effort in the report label, because it changes cost and latency without changing the model ID.
- In a tool loop, "the first request after new user input typically carries most of the reasoning, and follow-up requests that only process tool results can skip thinking". Changing effort between requests can invalidate cache breakpoints. The docs show `cache_creation_input_tokens=3546, cache_read_input_tokens=0` after switching `medium` to `low`. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost)) In your table, expect step 1 to have the biggest output, and expect a cache-read drop to zero if effort changed. (Team reading of the docs, check on your own numbers.)
- The Python Agent SDK `ThinkingConfig` has three forms: `{"type": "adaptive"}`, `{"type": "enabled", "budget_tokens": N}` and `{"type": "disabled"}`. `display` is `"summarized"` or `"omitted"`. On Claude Opus 4.7 and later the API default display is `"omitted"`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) Extended thinking with `budget_tokens` is legacy: models 4.7 and later (for example Opus 5.5, Sonnet 5.5, Haiku 5.5) return a 400 error for `type: "enabled"`. ([extended-thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking))

Not shown in the docs: the Python attribute path for this thinking field in an SDK object. (For `usage.speed` the path is documented; see 3.8.) Our guess is `response.usage.output_tokens_details.thinking_tokens`. Check it on a real response. Also check what the field is on a non-thinking turn: it may be absent or `None`.

### 3.10 Pre-flight estimation with `count_tokens` (added 2026-11, deepening)

A **pre-flight** check measures a request before you send it. The endpoint is `POST /v1/messages/count_tokens`. In Python: `client.messages.count_tokens(model=..., system=..., messages=[...])`. It returns an object with `input_tokens`. The docs output is `{ "input_tokens": 14 }`. It takes the same inputs as message creation: system prompts, tools, images, PDFs and thinking. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

What to know before you trust it:

- It is free, but it has its own requests-per-minute limit by tier (Start 5,000, Build 10,000, Scale 20,000). "Token counting and message creation have separate and independent rate limits." ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- The count is "an **estimate**". It may differ by a small amount, and may include system-added tokens. "You are not billed for system-added tokens". ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- It returns `invalid_request_error` for server tools (web search, web fetch, code execution, tool search; the advisor tool is the exception), for the MCP connector, and for `image` or `document` blocks with a `url` or `file` source (send base64 instead). So a pre-flight count cannot price a request that uses server tools. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- It does not use prompt caching, even if `cache_control` blocks are present. Caching happens only at message creation. So the count cannot predict cache reads. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting)) Treat it as an upper bound for the input of a cached prompt. (Team advice.)
- It counts with the tokenizer of the `model` you pass. To compare models, count the same request once per model. Do not reuse a count across models. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- Thinking: blocks from earlier assistant turns count as input on models that keep all prior turns, and are stripped on models that keep only the last turn. Current-turn thinking counts. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

Use it as a budget gate: count first, compute the expected input cost, and refuse or trim before an expensive call. It tells you the input side only. The output side is still unknown until the call returns. (Team advice.)

### 3.11 Unit economics and cost attribution (added 2026-11, deepening)

**Unit economics** means the cost of one unit of value. For an agent, the unit is a successful task.

```text
cost per successful task = (sum of all task costs, including failed runs)
                           / (number of passing runs)
```

This is team advice. Report it next to cost per attempt, never instead of it. Failed runs go in the numerator, because they cost money. A cheap agent that passes half its tasks costs about twice as much per success as its per-attempt cost suggests.

**Attribution** means saying who or what caused the spend: a tenant (one customer), a user or a feature. What is documented:

- The Analytics API `group_by[]` dimensions seen in the response sample include `product`, `model`, `context_window`, `inference_geo`, `speed`, `workspace_id`, `service_tier`, `api_key_id`, `session_id`, `actor`, `actor_type`, `agent_id`, `environment_id`, `deployment_id` and others. Some apply only to Console orgs (`api_key_id`) or Enterprise orgs (`slack_channel_id`). There is no per-"feature" or per-"tenant" dimension in the list. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- `actor` is who a request is attributed to: a user, service account, federated cloud identity, or the API key itself. Personal and service-account keys act as the identity they are linked to. A request with a Workload Identity Federation token has `api_key_id: null`, and the `actor` is the service account. The `api_key_ids[]` and `actor_ids[]` filters answer different questions. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- Workspaces carry their own spend and rate limits. "If not set, workspace limits match the organization's limit." Limits are set per limiter type (RPM, ITPM, OTPM). The response header `anthropic-workspace-id` names the workspace a request counted against. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- Per-user Claude Code cost: the Analytics cost endpoint with `products[]=claude_code&group_by[]=actor`. Cost by key: group by `api_key_id`. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api), FAQ "How do I get per-user cost for Claude Code?", re-opened 2026-12-01)
- Claude Code OTel `claude_code.cost.usage` carries attributes such as `model`, `query_source`, `speed`, `effort`, `agent.name`, `skill.name`, `plugin.name`, `mcp_server.name` and `mcp_tool.name`. Standard attributes include `session.id`, `organization.id`, `user.account_uuid`, `user.id` and `terminal.type`. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage), first 100,000 of 183,752 characters read)

Since no tenant or feature dimension is documented, there are two options (team advice). One: one workspace or API key per tenant, then group by `workspace_id` or `api_key_id`. This adds admin work. Two: tag every call in your own log with `tenant_id`, `feature` and `task_id`, and compute cost yourself from `usage`. Own-log tagging works at any scale. Add those three columns to the step row.

### 3.12 Reconciling estimates with billing (added 2026-11, deepening)

Your `cost_of` and the SDK's `total_cost_usd` are estimates. To check them against what Anthropic recorded, use the usage and cost reports. This is **reconciliation**: matching your records to the provider's. The legacy page lists "Cost reconciliation: Match internal records with Anthropic billing for finance and accounting teams" as a purpose. Its data is "similar to" the Console Usage and Cost pages. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))

Two generations exist.

| | Legacy Usage and Cost API | Usage and Cost Analytics API (beta) |
|---|---|---|
| Endpoints | `GET /v1/organizations/usage_report/messages`, `GET /v1/organizations/cost_report` | `GET /v1/organizations/analytics/usage`, `GET /v1/organizations/analytics/cost` |
| Status | "remains supported"; new integrations should use the Analytics API | Beta: needs header `anthropic-beta: analytics-usage-cost-2026-08-24` and `anthropic-version` |
| Bucket width | `1m`, `1h`, `1d` (`bucket_width`); max buckets 1,440 / 168 / 31. Cost endpoint: daily only | `time_bucket_width`: `1m`, `1h`, `1d` |
| Grouping | `group_by[]`: `model`, `speed`, `inference_geo` (usage); `workspace_id`, `description` (cost) | `group_by[]` up to five; `order_by`, `limit`; null dimensions unless grouped |
| Filters | `api_key_ids[]`, `workspace_ids[]`, `models[]`, `service_tiers[]`, `context_window[]`, `inference_geos[]`, `speeds[]` | Bracket form, up to 100 values; same filter is OR, different filters are AND |

Sources: [usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api), [usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api).

Details that bite:

- **Auth.** An Admin API key (`sk-ant-admin01-...`), an OAuth token with `org:admin` scope, or a personal or service-account key not scoped to a workspace. "Workspace API keys don't work." The Admin API is not available to claude.ai Team plan orgs or to individual Console accounts (an individual account must first create an organization). The sample header is `x-api-key: $ANTHROPIC_ADMIN_KEY`. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api)) The Analytics page advises a separate key for the collecting service, in a secrets manager, with an expiry. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- **Freshness (corrected 2026-12-01; the two APIs differ).** For the **Analytics API** (`analytics/usage`): "Data typically refreshes within 4 hours of the underlying usage and can take up to 24 hours. Values can change later, and there's no fixed date after which a month's values are final." So compare only a window that ended at least 24 hours ago, check that `data_refreshed_at` in the response is later than the end of your window, and expect values to change later. A window that is still filling shows a false token gap, and you would wrongly blame missing calls. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api); verified on the Analytics page, re-opened 2026-12-01.) For the **legacy endpoint** only: data "typically appears within 5 minutes of API request completion, though delays might occasionally be longer" and polling once per minute is supported. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api)) **Unresolved:** the Analytics page's migration table says legacy data "typically appears within about 30 minutes". The two legacy figures disagree and the legacy page was not re-opened, so if you use the legacy endpoint, wait at least 30 minutes.
- **Paging.** The legacy usage endpoint pages with `has_more`, `next_page` and a `page` parameter. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))
- **Cost endpoint quirks.** USD as decimal strings in cents. Code execution cost appears under "Code Execution Usage" and is not in the usage endpoint. Priority Tier costs are NOT in the cost endpoint: use the usage endpoint with `service_tier` = `priority`. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))
- **Null identifiers.** Playground usage has `api_key_id` null. **Legacy API only:** the default workspace has `workspace_id` null. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api)) In the **Analytics API** the default workspace has its own `wrkspc_` ID, and you can filter it with `workspace_ids[]`; to check an unfamiliar ID, Get Workspace returns `"name": "Default"` for the default workspace. On **Claude Enterprise** orgs the Analytics API returns `null` for `workspace_id` and `api_key_id`. A dimension that does not apply to your org is `null` on every row and its filter matches nothing. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api), FAQ "How is the default workspace represented?", migration table and Enterprise notes, re-opened 2026-12-01)
- **Null model rows (Analytics).** A grouped dimension is `null` on rows that have no value for it, "such as `model` on code execution usage". The migration table says code execution "appears as usage rows with `model: null`". So when you group by `model`, `row.group.model` can be `None`. Code that uses it as a dict key and later sorts the keys with strings will fail (Part 8 handles this). ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- **Org-wide totals include other traffic.** With no filter, `analytics/usage` sums every key, workspace and user in the organization. For Enterprise orgs the page says the Analytics API counts usage from "Cowork, text chats in Claude, and Claude Code in the terminal", "so its totals can be higher" than the legacy report. So narrow the call to your agent: `api_key_ids[]` (Console orgs only) or `workspace_ids[]`. `api_key_ids[]=apikey_...` matches every request that key authenticated. Python: `api_key_ids=["apikey_..."]`, `workspace_ids=["wrkspc_..."]`. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- **Usage row fields** (Analytics): `uncached_input_tokens`, `cache_creation` (`ephemeral_1h_input_tokens`, `ephemeral_5m_input_tokens`), `cache_read_input_tokens`, `output_tokens`, `total_tokens`, `server_tool_use.web_search_requests` and `requests`. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api)) Note that cache writes are split by 5-minute and 1-hour. That is the split your Part 1 `cost_of` does not make.
- **Console export (no API key needed).** *(added 2026-12-01, fix)* The Console has a Usage page (`platform.claude.com/usage`) and a Cost page (`platform.claude.com/cost`). Both have an export button, and the export is CSV only. Usage shows data by model, date/time and API key, with a chart of input and output tokens; filters are workspace, model, month and API key; the view is daily by default, with "hour and minute granularity" when you click chart bars. Cost shows cost for one model or all models, a daily chart and a total for the period (the total includes "web search and code execution costs"); filters are workspace, model and month, and no API key filter is listed. The Developer, Billing and Admin roles can see them. The article says it is "not possible to break down usage or cost by individual users." Use this route for a one-off check by hand. Use the API for a scheduled one. ([support article: Cost and usage reporting in the Console](https://support.claude.com/en/articles/9534590-cost-and-usage-reporting-in-the-console), opened 2026-12-01.) **Not verified:** the CSV column names (the article does not show them), whether the export keeps the hour and minute granularity, and the Console pages themselves (not opened). Open an export before you build a parser.
- The SDK page says the SDK's cost fields are "client-side estimates, not authoritative billing data", and points to "Manage costs for your organization" for authoritative billing. That page (`code.claude.com/docs/en/costs.md`) is still unread: opening it timed out on 2026-12-01, for both URL forms. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- Partner integrations named on the usage page, not opened individually: CloudZero, Datadog, Grafana Cloud, Harness, Honeycomb, Tempo, Vantage. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))

**How to compare** (team advice, corrected 2026-12-01): pull `analytics/usage` grouped by `model` for the same window as your own log, **filtered to your agent's own key or workspace** (`api_key_ids=[...]` or `workspace_ids=[...]`, Console orgs). Without the filter the total is the whole organization, and other keys, users and products add tokens that are not in your log. Compare token totals first. Tokens are counts, so they should match closely. Then compare dollars, which are estimates. Where Anthropic shows more tokens than your log, check causes in this order: (1) other keys, users or products in the org that your filter did not exclude (Analytics counts Claude Code, chats and Cowork for orgs where those apply); (2) a window that is still filling (data can take up to 24 hours); (3) calls missing from your log: subagents, retries or failed calls. A dollar gap with equal tokens points to the price table. Do this weekly, not per run.

### 3.13 Server tools in `usage` on the raw API (added 2026-11, deepening)

On the raw API, a web search request returns `usage` with `server_tool_use: { "web_search_requests": 1 }` next to `input_tokens` and `output_tokens`. With caching, the same `usage` also shows `cache_read_input_tokens` and `cache_creation_input_tokens`. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

Cost rules for web search, from the same page:

- "$10 USD per 1,000 searches, plus standard token costs for search-generated content". Search results count as input tokens.
- Each search counts as one use, whatever the number of results.
- "A web search that fails with an error is not billed."
- Web search errors return HTTP 200 with a `web_search_tool_result_error`. Codes: `too_many_requests`, `invalid_tool_input`, `max_uses_exceeded`, `query_too_long`, `request_too_large`, `unavailable`. So a status check alone will not tell you a search failed.
- `max_uses` limits searches per turn, and failed searches count toward it.
- Dynamic filtering (`web_search_20260209` and later) reduces tokens on search-heavy requests. With `response_inclusion: "excluded"` (`web_search_20260318`), "Token usage is unaffected".
- In streaming, the page's sample shows a pause while the search runs. Where the search count appears in streaming `message_delta` usage was not confirmed on a page opened by the brief. Use `get_final_message()` and read it there. (Team advice.)

For your report: add a column `web_searches` to the step row, read from `usage.server_tool_use.web_search_requests`, and add `searches x $10 / 1,000` to the step cost. The field's Python attribute path is not shown in the docs. Check it on a real response.

### 3.14 Latency under concurrency and load (added 2026-11, deepening)

One task at a time shows you the best case. Production runs many tasks at once. Then latency includes waiting on rate limits. The docs give no latency-versus-concurrency numbers. They describe limits and 429 behaviour only. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

The mechanics, all from [rate-limits](https://platform.claude.com/docs/en/api/rate-limits):

- Limits are in RPM (requests per minute), ITPM (input tokens per minute) and OTPM (output tokens per minute), per model class. Exceeding any gives a 429 that names the limit, with a `retry-after` header in seconds when present.
- The API uses a **token bucket**: capacity is "continuously replenished ... rather than being reset at fixed intervals". "A rate of 60 requests per minute (RPM) might be enforced as 1 request per second", so short bursts can cause 429s even under the per-minute number.
- Cache-aware ITPM: `input_tokens` and `cache_creation_input_tokens` count toward ITPM. `cache_read_input_tokens` do not. OTPM counts actual output tokens as produced, and `max_tokens` does not factor in.
- **Ramp limits:** after a sharp usage increase, a 429 can occur while you are under ITPM and OTPM. `error.details.error_code` is `ramp_limit_exceeded`. Advice: wait `retry-after`, then raise traffic by at most one step per minute, and start bulk jobs at a low rate. Batches are not subject to ramp limits. Fast mode has its own ramp limits too: after a sharp increase in fast-mode usage, requests can return a 429 even while you are under your fast-mode rate limit. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))
- The spend-cap 429 has no `retry-after` and has `error.details.error_code` `enforced_spend_limit_reached`. Retrying fails until access resumes.
- Response headers: `anthropic-ratelimit-requests-limit/-remaining/-reset`, `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*`, `retry-after` and `anthropic-workspace-id`. Example Start-tier limits for Sonnet 5.5, as read 2026-11-27: 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM.

How to measure it (team advice): run N concurrent tasks (try 1, 5 and 20) with an `asyncio` semaphore. Record the 429 count, the 529 count and the `retry-after` waits as their own columns. A 529 is the fast-mode page's capacity error ("A request that exceeds fast mode's rate limits, ramp limits, or capacity returns a `429` or `529` error"), so a test that counts only 429s misses it. Report latency with and without the retry wait. Keep N low and use a cheap model. A sudden jump can hit a ramp limit even when under the stated limits.

### 3.15 TTFT inside a tool loop, how many trials for p95, and `duration_ms` (added 2026-11, deepening)

**TTFT in a tool loop.** Section 3.2 gave TTFT for one call. An agent has many calls. Our team definition (not from the docs): per step, TTFT is the time from sending the request to the first `content_block_delta`. Report "time to first visible token of the task" as a separate number: the first text of the last step, measured from the start of the task. The user sees nothing while tools run, so the two numbers differ a lot.

The only official per-request TTFT inside a multi-step agent run found: the Claude Code trace span `claude_code.llm_request` carries `ttft_ms`, `duration_ms`, token counts and `stop_reason`. The `claude_code.api_request` log event has `duration_ms` but "no `ttft` attribute". Spans: `claude_code.interaction` (root, one per user prompt), `claude_code.llm_request`, and `claude_code.tool` with children `claude_code.tool.blocked_on_user` and `claude_code.tool.execution`. Tracing is beta and needs `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` and `OTEL_TRACES_EXPORTER=otlp`. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))

The span name `claude_code.tool.blocked_on_user` suggests a timing problem (our reading, not stated in the brief): a tool step may include time spent waiting for a human approval. If you time tools yourself, keep approval waits apart from execution time.

**How many trials make a p95 meaningful.** No official source answers this. Our own arithmetic: the 95th percentile is set by the top 5 percent of runs. At n=20 it is about the second-largest value. Below 20 it is just the maximum. So report p50 and max for small n, and report p95 only from 50 or more runs per task. Write n beside every percentile. (Team advice.)

**`duration_ms` and `duration_api_ms`.** Both are declared on the Python `ResultMessage` as `int`. The official Python reference gives no description of what they measure (re-checked 2026-11-27; the page was read to 100,000 of 165,705 characters, and the TypeScript reference only to 100,000 of 336,224). The cost-tracking page confirms only one thing: in single-message mode, `total_cost_usd`, `duration_api_ms` and `modelUsage` "include the work done during that wait" for background subagents still running at the end of the final turn. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)) A search summary says `duration_ms` is total elapsed time including tools, and `duration_api_ms` is time in API calls only. That came from community mirrors that were not opened, so it is **not documented**. What we can do: compare both fields with your own `perf_counter()` timing on a run with a deliberately slow tool. Until then, label them "undefined in the docs".

### 3.16 Observability tooling (added 2026-11, deepening)

You can send these numbers to a tool instead of a JSON file. Full treatment is topics 9.5 and 13.8. Here is what the sources confirm.

- **Claude Code OTel.** Set `CLAUDE_CODE_ENABLE_TELEMETRY=1`. Exporters: `OTEL_METRICS_EXPORTER` (`otlp`, `prometheus`, `console`, `none`), `OTEL_LOGS_EXPORTER`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, and `OTEL_METRIC_EXPORT_INTERVAL` (default 60000 ms). Metrics: `claude_code.cost.usage` (USD) and `claude_code.token.usage` with attribute `type` = `input`, `output`, `cacheRead` or `cacheCreation` (`input` excludes cache tokens). Both increment after each API request. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))
- **Claude Code events.** `claude_code.api_request` has `model`, `cost_usd`, `duration_ms`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens`, `request_id`, `speed` and `effort`. `claude_code.api_error` has `error`, `status_code`, `duration_ms` and `attempt`. `claude_code.tool_result` has `tool_name`, `duration_ms` and `success`. Events carry `prompt.id`. Content logging (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`) is off by default. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage)) Note that `claude_code.api_request` carries a per-request `cost_usd`, so it is a per-request cost record for Claude Code.
- **OTel GenAI conventions** (status "Development"; repo `open-telemetry/semantic-conventions-genai`, the old opentelemetry.io page says they "have moved"). Span name SHOULD be `{gen_ai.operation.name} {gen_ai.request.model}`. Token attributes: `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.usage.cache_read.input_tokens`, `gen_ai.usage.cache_write.input_tokens` and `gen_ai.usage.reasoning.output_tokens`. The client-inference page was read to 100,000 of 141,459 characters. ([client-inference](https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-inference.md), [opentelemetry.io](https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/))
- **Langfuse.** Records `usage_details` and `cost_details` per `generation` or `embedding` observation. Usage must be ingested. Cost can be ingested or inferred from model price definitions, and ingested wins. Langfuse "no longer estimates tokens from inputs and outputs". Usage keys are free-form buckets (for example `input`, `output`, `cache_read_input_tokens`). They must match price keys exactly and must not overlap, or you double count. A price change applies only to later generations. The page does not cover latency. ([langfuse](https://langfuse.com/docs/observability/features/token-and-cost-tracking))
- **LangSmith.** `usage_metadata` has `input_tokens`, `output_tokens` and optional `total_tokens`. `input_token_details` has `cache_read`, `cache_creation`, `ephemeral_5m_input_tokens`, `ephemeral_1h_input_tokens` and more. `output_token_details` has `reasoning` and more. Set `ls_model_name` (and `ls_provider`) in `metadata` to get cost estimated. `traceable` and the SDK wrappers fill TTFT for streaming LLM runs automatically. With RunTree you must add a `new_token` event. ([langsmith](https://docs.langchain.com/langsmith/log-llm-trace))

Not verified: Langfuse and LangSmith install steps, and Langfuse latency features. Neither was set up by the content team.

---

## 4. Architecture and execution flow

### Diagram: where the clocks and counters sit (Route A)

```mermaid
flowchart TD
    A[Task set and number of trials] --> B{For each task,<br/>for each trial}
    B --> C[Start step n]
    C --> D[Clock on]
    D --> E[Model call: client.messages.create]
    E --> F[Clock off: model seconds]
    F --> G[Read response.usage: four token fields]
    G --> H[cost_of usage, dated prices: step cost]
    H --> I{stop_reason is tool_use?}
    I -- yes --> J[Clock on, run tools, clock off: tool seconds]
    J --> K[Append one step row]
    K --> C
    I -- no --> L[Append the last step row, tool seconds = 0]
    L --> M[Task roll-up: sum cost, sum seconds, count steps]
    M --> B
    M --> N[Across trials: median and p95 per task]
    N --> O[Save report file: model ID, prices date, task-set version]
```

### How rows roll up

```text
step rows                      task roll-up (one per trial)        across trials (one per task)
(task, trial, step)            (task, trial)                       (task)
-----------------------        ------------------------------      ---------------------------
standup, 0, 1  \
standup, 0, 2   >  sum  --->   standup, 0: cost, seconds, steps \
standup, 0, 3  /                                                 \
standup, 1, 1  \                                                  >  median and p95 of cost
standup, 1, 2   >  sum  --->   standup, 1: cost, seconds, steps  /   median and p95 of seconds
...                            standup, 2: ...                  /
```

### Step by step

1. **The harness picks a task and a trial**, as in 9.3.
2. **A step starts.** The code reads a clock, then sends the model call. (Team advice: use `time.perf_counter()` around the call.)
3. **The response arrives.** The code reads the clock again. The difference is the **model seconds** for this step. Without streaming, this is the total time of the call, not TTFT.
4. **The code reads `response.usage`.** It takes the four token fields. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
5. **The code computes the step cost** with `cost_of(usage, prices)` and the price row for the model that was called. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
6. **If the model asked for tools**, the code starts a second clock, runs every tool, and stops the clock. The difference is the **tool seconds**. Timing the two parts separately is team advice.
7. **The code appends one step row**: task, trial, step number, model, tokens, cost, model seconds, tool seconds, stop reason.
8. **The loop goes round again**, or ends when the stop reason is not `tool_use` or the turn cap is reached (2.2).
9. **After the trial, the rows roll up** into one task summary: summed cost, summed seconds, step count, and whether the run finished.
10. **After all trials, the summaries roll up** per task into median and p95. One run proves little, so each task runs several times. (Team advice.)
11. **The report is saved to a file** with the model ID, the date the prices were read and the task-set version. Without those three, a later comparison is meaningless. (Team advice.)

### The same flow on the Agent SDK (Route B)

1. The code starts a wall-clock timer and calls `query()`.
2. For each `AssistantMessage`, it checks `message_id`. It skips messages whose `parent_tool_use_id` is set (subagent messages). A new ID is a new step. It records that step's input and cache tokens. A repeated ID is skipped. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
3. At the end, a `ResultMessage` arrives. The code reads `total_cost_usd`, `usage`, `model_usage`, `num_turns`, `subtype`, `duration_ms` and `duration_api_ms`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
4. The code reads these fields whatever the `subtype`. Failed runs still cost money: both success and error results carry `usage` and `total_cost_usd`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
5. The whole loop sits in `try` / `except`. A single-shot `query()` raises after yielding an error result, and connection or process failures yield no result message at all. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

### Added flows (added 2026-11, deepening)

**Pre-flight gate (before step 2 of Route A).**

1. Build the request (system, tools, messages).
2. Call `count_tokens` with the same `model` you will run. It gives `input_tokens`, an estimate. It cannot see cache reads or server tools.
3. Multiply by the input price. If the estimate is over your budget, trim or stop. Otherwise send the real call.
4. After the real call, compare the estimate with the real total input (the three input fields added). The gap is your estimate error. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting); the comparison is team advice.)

**Thinking and server-tool columns (inside step 4 of Route A).** After reading the four token fields, also read `usage.output_tokens_details.thinking_tokens` (a column only, never added to cost), `usage.speed`, and `usage.server_tool_use.web_search_requests`. Price from `output_tokens`, from the price row for that `speed`, and add search charges. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost), [fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode), [web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

**Reconciliation loop (weekly, after step 11).**

1. Choose a window that ended at least 24 hours ago, because Analytics data typically refreshes within 4 hours and can take up to 24. After the call, check that `data_refreshed_at` is later than the window end, and expect values to change later. (The 5-minute figure belongs to the legacy endpoint only.) ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api); see 3.12.)
2. From your own log, sum tokens by model for that window.
3. From `analytics/usage` grouped by `model` and **filtered to your agent's own `api_key_ids[]` or `workspace_ids[]`** (Console orgs; without a filter you get the whole org, including other keys, users and products), read `total_tokens` or the separate fields for the same window. Rows with `model` null are code-execution usage.
4. Compare tokens. If Anthropic shows more, first rule out other traffic in the org, then a window still filling, then missing calls (subagents, retries, failed calls). Equal tokens with different dollars means the price table. (Team advice.)

**Concurrency run (replaces step 1 when load is tested).** The harness starts N tasks at once under a semaphore. Each call that gets a 429 records the `retry-after` wait in its own column. The report shows latency with and without that wait. (Team advice built on [rate-limits](https://platform.claude.com/docs/en/api/rate-limits).)

---

## 5. Small working example

The example is one script, `cost_report.py`, in four parts, plus two separate short scripts (Parts 5 and 6). Parts 1 to 4 are Route A. They build on your 2.2 script and need `client`, `tools`, `run_tool` and `MAX_TURNS` from it. Setup: Python 3.10 or later, `pip install anthropic`, and `ANTHROPIC_API_KEY` in the environment. ([PyPI: anthropic](https://pypi.org/project/anthropic/))

The agent under test is the calendar agent from 2.2. It is deliberately tiny, so that you study the report and not the agent.

### Part 1 — dated prices and the cost function (learning prototype)

```python
from types import SimpleNamespace

PRICES_READ = "2026-11-25"  # the date these prices were read. Re-check before use.
PRICES = {  # USD per million tokens
    "claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
    "claude-opus-5-5":   {"input": 4.00, "write_5m": 5.00, "read": 0.20, "output": 20.00},
}
MODEL = "claude-sonnet-5-5"

def cost_of(usage, prices):
    """Cost in USD of one call. Treats every cache write as a 5-minute write."""
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (
        usage.input_tokens * prices["input"]
        + written * prices["write_5m"]
        + read * prices["read"]
        + usage.output_tokens * prices["output"]
    )
    return total / 1_000_000

# Test 1: 40,000 cache-read tokens on Opus 5.5 = 40,000 x $0.20 / 1M = $0.008.
fake = SimpleNamespace(input_tokens=0, cache_creation_input_tokens=0,
                       cache_read_input_tokens=40_000, output_tokens=0)
assert abs(cost_of(fake, PRICES["claude-opus-5-5"]) - 0.008) < 1e-9

# Test 2: step 1 of the made-up table in section 3.6 = $0.002000.
fake = SimpleNamespace(input_tokens=700, cache_creation_input_tokens=0,
                       cache_read_input_tokens=0, output_tokens=60)
assert abs(cost_of(fake, PRICES[MODEL]) - 0.002) < 1e-9
```

Not run by the content team — you will run and verify it in the lab.

`cost_of` is the function from 2.6, unchanged. The Opus row, the `PRICES_READ` constant and the two tests are our additions. Prices are from the [pricing](https://platform.claude.com/docs/en/about-claude/pricing) page.

**What each important part does**

- `PRICES_READ` stamps the price table with the date it was read. Prices change, and a report without a prices date cannot be trusted later. (Team advice.)
- `PRICES` holds one row per model. The row you use must be the row for the model that made the call.
- The Opus 5.5 cache-read price is $0.20, which is the $4 base input price times 0.05. Opus 5.5 and Sonnet 5.5 cache reads are 0.05 times base input. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- The two `assert` lines are unit tests on made-up `usage` values. They cost nothing to run, because they make no API call. `SimpleNamespace` builds a stand-in object with the same field names as a real `usage`, as in 2.6.
- **Known limits, left in on purpose:** every cache write is priced as a 5-minute write (as in 2.6). Haiku 5.5 is not in the table, because its price depends on each request's prompt length, and this function has no such branch. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

### Part 2 — run the tools and build one step row (learning prototype)

```python
import json
import time

def run_tools(content):
    """The tool part of the 2.2 loop: one tool_result per tool_use block."""
    results = []
    for block in content:
        if block.type == "tool_use":
            try:
                out = json.dumps(run_tool(block.name, block.input))
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": out})
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
    return results

def step_row(task_id, trial, step, response, model_s, tool_s):
    u = response.usage
    return {
        "task_id": task_id, "trial": trial, "step": step, "model": MODEL,
        "input": u.input_tokens,
        "cache_write": u.cache_creation_input_tokens or 0,
        "cache_read": u.cache_read_input_tokens or 0,
        "output": u.output_tokens,
        "cost_usd": cost_of(u, PRICES[MODEL]),
        "model_s": model_s, "tool_s": tool_s,
        "stop_reason": response.stop_reason,
    }
```

Not run by the content team — you will run and verify it in the lab.

`run_tools` is the inner part of the 2.2 loop, moved into a function. `step_row` is the content team's own code, following the row shape in the team advice of `resources.md`. The usage field names are from [prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching).

**What each important part does**

- `run_tools` does exactly what the 2.2 loop body did. Moving it into a function lets you put one clock around all the tool work of a step.
- `step_row` builds the Level 1 row from section 3.6. The three input buckets stay in three separate columns. Adding them too early hides the cache share.
- `"cost_usd": cost_of(...)` prices the step at the moment it happens, with the row for `MODEL`.
- `"stop_reason"` is stored so the roll-up can tell a finished run from one that hit the cap or was cut off.
- Every value in the row is a plain number or string. That makes the rows easy to save as JSON in Part 4.

### Part 3 — the instrumented loop (learning prototype)

```python
def run_task(task_id, trial, prompt):
    messages = [{"role": "user", "content": prompt}]
    rows = []
    for step in range(1, MAX_TURNS + 1):
        t0 = time.perf_counter()
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=tools, messages=messages
        )
        model_s = time.perf_counter() - t0

        tool_s, tool_results = 0.0, []
        if response.stop_reason == "tool_use":
            t1 = time.perf_counter()
            tool_results = run_tools(response.content)
            tool_s = time.perf_counter() - t1

        rows.append(step_row(task_id, trial, step, response, model_s, tool_s))
        if response.stop_reason != "tool_use":
            break
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})
    return rows
```

Not run by the content team — you will run and verify it in the lab.

This is the 2.2 loop with two clocks and one `rows.append` added. The loop logic is unchanged. `time.perf_counter()` around the call is the team advice in `resources.md`.

**What each important part does**

- `t0` and the line after the call measure **model seconds**: the wall-clock time of one `client.messages.create` call. This includes network time, so it is what your program waited, not only what the model spent.
- `t1` and the line after `run_tools` measure **tool seconds**. The stub tools from 2.2 return at once, so expect a number near zero here. With real tools this column is where slow APIs show up.
- `rows.append(...)` runs on every step, including the last one and including a step that ends on `max_tokens`. No step is left out of the report.
- The row is appended before the `break`, so the final answer step is counted. A common bug is to append only inside the tool branch and lose the last step's cost.
- The function returns the rows for one trial of one task. If the cap runs out, the last row's `stop_reason` is still `"tool_use"`. Part 4 uses that to mark the run as not finished.
- This loop sends no `cache_control`, so expect both cache columns to be 0. If you measure the cached loop from 2.6 Part 4 instead, the cache columns fill in. Measure the agent as it really runs.

### Part 4 — roll up, report and save (learning prototype)

```python
import math
import statistics

def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)]

def summarise(rows):
    return {"task_id": rows[0]["task_id"], "steps": len(rows),
            "cost_usd": sum(r["cost_usd"] for r in rows),
            "seconds": sum(r["model_s"] + r["tool_s"] for r in rows),
            "finished": rows[-1]["stop_reason"] == "end_turn"}

def report(runs):
    print("task | trial | step | input | write | read | output | cost USD | model s | tool s | stop")
    for rows in runs:
        for r in rows:
            print(r["task_id"], r["trial"], r["step"], r["input"], r["cache_write"],
                  r["cache_read"], r["output"], f"{r['cost_usd']:.6f}",
                  f"{r['model_s']:.2f}", f"{r['tool_s']:.2f}", r["stop_reason"], sep=" | ")
    by_task = {}
    for s in map(summarise, runs):
        by_task.setdefault(s["task_id"], []).append(s)
    for task_id, group in by_task.items():
        costs = [s["cost_usd"] for s in group]
        secs = [s["seconds"] for s in group]
        done = sum(s["finished"] for s in group)
        print(f"{task_id}: {len(group)} trials, {done} finished, "
              f"cost median ${statistics.median(costs):.6f} p95 ${p95(costs):.6f}, "
              f"latency median {statistics.median(secs):.2f}s p95 {p95(secs):.2f}s")

TASK_SET = "calendar-v1"
TASKS = [
    {"id": "standup", "prompt": "Today is 2026-11-25. Add a 15-minute standup at 9am "
                                "tomorrow unless I have a clash."},
    {"id": "list", "prompt": "Today is 2026-11-25. What meetings do I have tomorrow?"},
]
TRIALS = 3
runs = [run_task(t["id"], i, t["prompt"]) for t in TASKS for i in range(TRIALS)]
report(runs)
with open("baseline_report.json", "w") as f:
    json.dump({"model": MODEL, "prices_read": PRICES_READ, "task_set": TASK_SET,
               "runs": runs}, f, indent=2)
```

Not run by the content team — you will run and verify it in the lab.

This part is the content team's own code, following the report shape in the team advice of `resources.md`. The `p95` line is the one from 9.3. The first task prompt is the 2.2 task.

**What each important part does**

- `summarise` is the Level 2 roll-up: one trial's rows become one summary with summed cost, summed seconds and a step count.
- `"finished"` is true only when the last step ended with `end_turn`. A run that hit the turn cap, or was cut off, is kept in the report and marked as not finished. Failed and max-turn runs cost money and drive the worst-case numbers, so they must stay in. (Team advice.)
- The first loop in `report` prints every step row. Read down the `input` column of one trial to see whether input grows step by step.
- `by_task` groups the summaries by task. The last loop is Level 3: the median and the p95 of cost and of latency across trials. With 3 trials the p95 is simply the largest value, as you saw in 9.3. Under the rule in 3.15, read that "p95" as the max of 3 runs and label it n=3. Report p95 only from 50 or more runs per task. (Team advice.)
- The `print` line shows the trial count and the finished count next to the numbers. A median over 3 trials is a weak number, and the reader should see that.
- `TASK_SET = "calendar-v1"` names the version of the task set. If you change a task, change the name.
- `json.dump(...)` saves the model ID, the prices date, the task-set version and every step row. This file is the **baseline**: the measurement that later changes are compared against. (Team advice.)

**What this prototype does not do**

- It does not catch API errors. If a call raises, the rows of that trial are lost. The prerequisites of this topic do not include 2.4 (errors and retries), so this is left for the lab.
- It does not grade the answers. Cost and latency numbers mean little for a run that gave a wrong answer. In the lab you join this report to your 9.3 harness, which has the grader.
- It measures total time per call, not TTFT. Part 5 shows TTFT.
- It prices tokens only. Any per-use charge from a server-side tool is not counted. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- It runs trials one after another.

### Part 5 — time to first token, with streaming (learning prototype)

This is a separate short script. It measures one model call, not a whole agent run. It needs `client` and `MODEL`.

```python
import time

t0 = time.perf_counter()
ttft = None
with client.messages.stream(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Explain what a calendar clash is, in 5 sentences."}],
    model=MODEL,
) as stream:
    for text in stream.text_stream:
        if ttft is None:
            ttft = time.perf_counter() - t0   # first text has arrived
    message = stream.get_final_message()
total_s = time.perf_counter() - t0

print("TTFT s:", ttft, "| total s:", total_s)
print("usage:", message.usage.input_tokens, message.usage.output_tokens)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs streaming sample. What we changed: the model, `max_tokens` and the prompt, and we added the two clocks and the loop over `stream.text_stream`. Source: [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)

**What each important part does**

- `client.messages.stream(...)` used with `with ... as stream` is the Python SDK's streaming helper. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- `stream.text_stream` yields pieces of text as they arrive. The first time the loop body runs, the first text has arrived, so the clock reading there is the TTFT. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) The team's definition is: TTFT is the time to the first `content_block_delta` event, and total latency is the time to `message_stop`. Report both. (Team advice.)
- `stream.get_final_message()` returns the complete message, identical to what `client.messages.create()` returns. So `message.usage` is available as on a normal response, and `cost_of` works on it unchanged. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- The events of a stream arrive in a fixed order: one `message_start`, then the content blocks (each with a `content_block_start`, zero or more `content_block_delta` events and a `content_block_stop`), then one or more `message_delta` events, then `message_stop`. `ping` events may appear anywhere. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- A warning if you read raw events yourself: the token counts in the `usage` field of a `message_delta` event are cumulative. Do not add them up. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))
- **Our assumption, not from the docs:** a step whose response contains only a tool call may yield no text, so `ttft` would stay `None`. Check this in the lab before you use this pattern inside the agent loop.

### Part 6 — the same report from the Agent SDK (learning prototype)

This is a separate script for Route B. Setup: `pip install claude-agent-sdk`, Python 3.10 or later. ([PyPI: claude-agent-sdk](https://pypi.org/project/claude-agent-sdk/)) Pass the same `options` you used in your 9.3 `run_agent`, including `max_turns` and `max_budget_usd`.

```python
import asyncio
import time
from claude_agent_sdk import query, AssistantMessage, ResultMessage

async def measure(prompt, options=None):
    steps, seen, final = [], set(), None
    start = time.perf_counter()
    try:
        async for message in query(prompt=prompt, options=options):
            if (isinstance(message, AssistantMessage)
                    and message.parent_tool_use_id is None      # main loop only
                    and message.message_id not in seen):
                seen.add(message.message_id)          # one row per message ID
                u = message.usage or {}
                steps.append({"step": len(steps) + 1,
                              "input": u.get("input_tokens", 0),
                              "cache_write": u.get("cache_creation_input_tokens", 0),
                              "cache_read": u.get("cache_read_input_tokens", 0),
                              "seen_at_s": time.perf_counter() - start})
            elif isinstance(message, ResultMessage):
                final = message
    except Exception as error:
        # query() raises after yielding an error result; connection or
        # process failures yield no result message.
        print(f"Session ended with an error: {error}")
    return steps, final, time.perf_counter() - start

steps, final, wall_s = asyncio.run(measure("Summarize this project"))
for s in steps:
    print(s)
print("wall-clock s:", wall_s)
if final is not None:
    print(final.subtype, final.num_turns, final.duration_ms, final.duration_api_ms)
    print("total_cost_usd (estimate, None = unknown):", final.total_cost_usd)
    print("output tokens:", (final.usage or {}).get("output_tokens"))
    for model, mu in (final.model_usage or {}).items():
        print(model, mu.get("inputTokens"), mu.get("outputTokens"),
              mu.get("costUSD"), mu.get("costBasis"))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample that reads the total cost of one `query()` call. What we changed: the code is wrapped in a function that returns its findings, it also collects per-step usage from `AssistantMessage` with deduplication, and it adds a wall-clock timer. Source: [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking); field names from the [python reference](https://code.claude.com/docs/en/agent-sdk/python).

**What each important part does**

- `message.message_id not in seen` is the deduplication. Messages from one turn share a `message_id` and carry identical usage. Counting each would double-count the step. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `message.parent_tool_use_id is None` is the subagent filter (see 3.7). The docs show it in TypeScript as `!message.parent_tool_use_id`; the Python test is our translation, and the Python reference lists the field as `str | None`. Without it, subagent messages become extra step rows, and your rows will not match the result's `usage`, which counts only the main loop. To keep subagent steps, add an `else` branch that records them in a separate list. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
- **Warning:** the Python reference types `message_id` as `str | None`. If it is `None` on several messages, they all collapse into one `seen` entry and steps are silently lost. A safer version skips the `seen` check when the ID is `None` (or counts those messages separately) and reports how many there were. ([python reference](https://code.claude.com/docs/en/agent-sdk/python); the guard is team advice.) This is not verified: see the list in section 10.
- The step row holds input and cache tokens only. It leaves out `output_tokens` on purpose: per step, that field is a placeholder. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `u.get("cache_read_input_tokens", 0)` reads the cache fields separately from `input_tokens`. The Agent SDK uses prompt caching automatically, so expect these to be non-zero. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `message.usage or {}` and the `.get` calls are defensive choices by us, in case a field is missing.
- `seen_at_s` is the wall-clock time at which each new step first appeared. The gap between two rows is a rough step time. This is our own approximation, not an SDK figure.
- `final = message` keeps the `ResultMessage` without leaving the loop, so that the `except` is in place when `query()` raises after an error result. This is the 9.3 pattern. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- The fields are printed whatever the `subtype`, because failed runs still cost money. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `final.total_cost_usd` is typed `float | None`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) Treat `None` as unknown, not as zero. (Team advice.)
- `final.usage` gives the run's output tokens, but it excludes subagent activity. `final.model_usage` includes subagents and is broken down by model. Its keys are camelCase, passed through from the CLI: `inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`, `costUSD` and others. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `costBasis` says how `costUSD` was priced: `list` (list price), `managed` (a `modelPricing` table) or `unknown` (neither matched). It needs Claude Code v2.1.246 or later. A value of `unknown` tells you not to trust that cost. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `duration_ms` and `duration_api_ms` are printed next to your own `wall_s` so you can compare them. The brief for this lesson found the two fields listed but not defined. Do not assume what each includes until you have read the reference yourself. (See 3.15: the reference gives no description, and community claims are not documented.)

### Part 7 — pre-flight gate, extra columns and unit economics (learning prototype) (added 2026-11, deepening)

A separate script for Route A. It needs `client`, `MODEL` and `PRICES` from Part 1.

```python
def preflight(messages, system=None, tools=None, budget_usd=0.05):
    """Estimate input cost before the call. count_tokens is an estimate."""
    kwargs = {"model": MODEL, "messages": messages}   # same model you will run
    if system:
        kwargs["system"] = system
    if tools:
        kwargs["tools"] = tools
    est = client.messages.count_tokens(**kwargs).input_tokens
    est_usd = est * PRICES[MODEL]["input"] / 1_000_000   # cannot see cache reads
    return est, est_usd, est_usd <= budget_usd

def extra_columns(response):
    """Columns to add to step_row. speed's path is from the fast-mode docs; the other two are guesses."""
    u = response.usage
    details = getattr(u, "output_tokens_details", None)
    thinking = getattr(details, "thinking_tokens", None) if details else None
    tool = getattr(u, "server_tool_use", None)
    searches = (getattr(tool, "web_search_requests", 0) or 0) if tool else 0
    return {"thinking_tokens": thinking,            # already inside output: do not add
            "speed": getattr(u, "speed", None),     # "fast" or "standard"
            "web_searches": searches,
            "search_usd": searches * 10 / 1000}     # $10 per 1,000 searches

def unit_economics(summaries):
    """summaries: Part 4 dicts, each with a 'passed' flag from your 9.3 grader."""
    total = sum(s["cost_usd"] + s.get("search_usd", 0) for s in summaries)
    passed = sum(1 for s in summaries if s.get("passed"))
    per_attempt = total / len(summaries)
    per_success = total / passed if passed else None   # None = nothing passed
    return per_attempt, per_success, len(summaries)
```

Not run by the content team — you will run and verify it in the lab.

The shape is the content team's own code, built on the reference code for `count_tokens` ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting)). The docs sample prints `response.json()`; we read `.input_tokens` instead, because the page says the call returns an object with `input_tokens`.

**What each important part does**

- `preflight` passes the same `model` you will run, because the count uses that model's tokenizer. It cannot see cache reads (counting does not use caching) and it fails with `invalid_request_error` if `tools` holds a server tool. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- `extra_columns` reads three optional fields with `getattr`, so a missing field gives `None` or 0 and not a crash. The path `usage.speed` is shown in the fast-mode page's Python sample. The paths for `thinking_tokens` and `server_tool_use` are not shown in the docs. Print `response.usage` once to confirm them.
- `thinking_tokens` is kept as a column only. It is part of `output_tokens`, which `cost_of` already prices. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))
- `search_usd` applies the page's $10 per 1,000 searches. A failed search is not billed, so check that your count matches only billed searches. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))
- `unit_economics` puts every run, failed ones included, in the numerator, and divides by passing runs. It returns the trial count, so the reader sees how small the sample is. (Team advice.)
- A Part 1 limit still stands: `cost_of` uses one price row. For fast mode, add a price row keyed by `speed`. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))

### Part 8 — reconcile token totals with the Analytics API (learning prototype) (added 2026-11, deepening)

A separate script. It needs a key that can read the Admin API (see 3.12) and the beta feature. Put that key in `ANTHROPIC_ADMIN_KEY`. Section 3.12 says workspace API keys do not work here, so the agent's own key, which `anthropic.Anthropic()` reads from `ANTHROPIC_API_KEY`, will be rejected. Never print or commit the Admin key. Replace the dates with your own window. Replace `AGENT_KEY_ID` with the ID of the API key your agent runs under (it looks like `apikey_...`; Console orgs only). Without that filter the call returns the whole organization.

```python
import os
import anthropic

# The Admin-capable key, not the agent's own key (3.12).
client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_ADMIN_KEY"])
AGENT_KEY_ID = "apikey_REPLACE_ME"   # your agent's own key ID, not the secret
NO_MODEL = "(no model: code execution)"

def anthropic_tokens_by_model(start, end):
    rows = client.beta.organization.analytics.usage.list(
        starting_at=start, ending_at=end,
        time_bucket_width="1d", group_by=["model"], limit=10,
        api_key_ids=[AGENT_KEY_ID],   # or workspace_ids=["wrkspc_..."]
    )
    totals = {}
    for row in rows:
        key = row.group.model or NO_MODEL   # code execution rows have model null
        totals[key] = totals.get(key, 0) + row.usage.total_tokens
    return totals

def compare(own_tokens_by_model, start, end):
    theirs = anthropic_tokens_by_model(start, end)
    for model in sorted(set(theirs) | set(own_tokens_by_model)):
        mine, billed = own_tokens_by_model.get(model, 0), theirs.get(model, 0)
        gap = mine - billed
        print(f"{model}: own {mine} | anthropic {billed} | gap {gap}")

# own_tokens_by_model comes from your step rows:
# sum of input + cache_write + cache_read + output per model in the window.
compare({"claude-sonnet-5-5": 123456}, "2026-11-20T00:00:00Z", "2026-11-27T00:00:00Z")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs sample for `client.beta.organization.analytics.usage.list(...)`. What we changed: the loop sums tokens per model, the `api_key_ids=[AGENT_KEY_ID]` filter is added (the parameter name and list form are shown in the page's other Python sample, `api_key_ids=["apikey_..."]`), a null model is mapped to a label, and the `compare` function and the sample numbers are ours. Source: [usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api)

**What each important part does**

- `group_by=["model"]` returns one row per model per day bucket, with `row.group.model` and `row.usage.total_tokens`. The docs sample uses `limit=10`. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- Paging and totals (corrected 2026-12-01): the SDK and the `ant` CLI fetch the remaining pages as you read the results, so iterating `rows` is enough and `limit` sets only the page size (1 to 1,000, default 20). `total_tokens` = uncached input + cache creation + cache read + output (the docs sample row: 1,284,500 + 215,300 + 3,200,000 + 891,000 = 5,590,800). A request may cover at most 31 days (24 hours with `1m` buckets). ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api); verified on the Analytics page, re-opened 2026-12-01.)
- The 123456 number is a placeholder, not a measurement.
- `api_key_ids=[AGENT_KEY_ID]` limits the result to requests that key authenticated. Why: with no filter the endpoint totals the whole organization, so every other key, user and product (the page says Analytics counts Claude Code, chats and Cowork where those apply) would show up as "extra" tokens that are not in your log. You could use `workspace_ids=["wrkspc_..."]` instead if the agent has its own workspace. Both filters are Console-org features; on Enterprise orgs `api_key_id` and `workspace_id` are `null`, so you cannot isolate one agent this way. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- `row.group.model or NO_MODEL`: rows with a null `model` are code-execution usage ("`model: null`" in the page's migration table). Without this, `None` becomes a dict key, and `sorted(set(theirs) | set(own_tokens_by_model))` mixes `None` with strings and raises `TypeError` on Python 3. That failure shows only for orgs that use code execution, so it can pass your first test and break later. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api); the `TypeError` is standard Python behaviour, not from the docs.)
- Compare tokens first, and only then dollars. If Anthropic shows more tokens, rule out other traffic in the org first (check the filter), then a window still filling, then calls missing from your log. ([team advice, resources section 7])
- Analytics data typically refreshes within 4 hours and can take up to 24, and values can change later. Compare only a window that ended at least 24 hours ago, and check that `data_refreshed_at` is later than the window end. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))

---

## 6. Real-world use

A production report keeps the same three levels. The differences are in what surrounds them.

**It is a baseline with a label**

- Every report file carries the model ID, the date the prices were read and the task-set version. (Team advice.)
- The tokenizer differs between models. Claude 4.7 and later models produce about 30% more tokens for the same text. So a report for one model says nothing reliable about another. Recount per model. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**It shows where the money goes**

- Per step: the input growth and the share of input that came from cache reads. (Team advice.)
- Per task: tool overhead. Tool definitions, `tool_use` blocks, `tool_result` blocks and the hidden tool-use system prompt all count as input on every call. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- Per task: per-use charges of server-side tools, counted separately from tokens. In the Agent SDK, `ModelUsage` has a `webSearchRequests` key for this. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

**It includes the bad runs**

- Failed and max-turn runs are in the report. They cost money and they set the worst-case numbers. (Team advice.)
- In the Agent SDK, three failure cases need care. On `error_max_budget_usd`, `usage` leaves out the response that crossed the budget, while `total_cost_usd` and `model_usage` include it. After a session crash, `error_during_execution` may carry zeroed cost fields. Connection or process failures yield no result at all. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**It adds calls up correctly**

- Independent `query()` calls each report only their own cost. Add them. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- Calls that resume the same session already include the session's earlier spend. Read the latest result and do not sum. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)) Restored session totals need Claude Code v2.1.277 or later; earlier versions started at zero. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- When subagents run, the whole-tree number comes from `model_usage`, not from `usage`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**It is cross-checked, and it is not the invoice**

- When using the Agent SDK, compare your own sum with `total_cost_usd`. Treat a difference as a finding to explain, not as a bug in the harness. (Team advice.)
- The SDK's cost fields are client-side estimates. "Don't bill end users or trigger financial decisions from these fields." ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)) Your own `cost_of` is also an estimate: it is only as good as its price table.
- `max_budget_usd` counts only the call's own spend. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python)) It stops the query when the client-side estimate reaches the value. "The estimate can pass this value, so leave headroom." ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**It reports spread**

- Each task runs several times, and the report shows median and p95, with the trial count beside them. One run proves little. (Team advice.)
- For anything a user watches arrive, TTFT is reported next to total latency. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency); reporting both is team advice.)

**It is tied to quality**

Anthropic's cookbook has a latency-optimization notebook that, as the latency page describes it, "builds a latency eval for a sample agent, applies one technique at a time, and checks that output quality stays above a threshold". ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) The brief did not open the notebook itself. The pattern is the one this module follows: measure, change one thing, measure again, and check that accuracy held.

### Production additions (added 2026-11, deepening)

**It is reconciled with the invoice side, on a schedule.**

- Weekly, not per run. Pull `analytics/usage` grouped by `model` for the same window as your own log. Filter to your agent's own `api_key_ids[]` or `workspace_ids[]` (Console orgs). Compare tokens first, then dollars. Where Anthropic shows more tokens, rule out other keys, users or products in the org first, then a window still filling (up to 24 hours), then calls missing from your log. A dollar gap with equal tokens means the price table. (Team advice; endpoints in [usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api).)
- Use a separate key for the collecting service, in a secrets manager, with an expiry. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- Do not bill tenants from SDK estimates. The docs say not to. Bill from your own usage log, reconciled to the Admin API. (Team advice.)

**It is attributed.**

- Every call is tagged in your own log with `tenant_id`, `feature` and `task_id`, because no per-feature or per-tenant dimension is documented. Optionally split by workspace or API key and group by `workspace_id` or `api_key_id`. (Team advice; dimensions from [usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api).)
- The headline is cost per successful task next to cost per attempt, with the trial count. (Team advice.)

**It watches speed and load, not only totals.**

- TTFT and decode rate per step, from streaming, with `usage.speed` stored per call so fast-mode rows use the right price. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))
- 429 counts and `retry-after` waits as their own columns. Latency is reported with and without the wait. A sudden traffic jump can hit a ramp limit, so raise load by at most one step per minute. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- A budget gate with `count_tokens` before large calls, treated as an upper bound for cached prompts. (Team advice; limits in [token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting).)

**It uses the observability stack where one exists.**

- For Claude Code runs, OTel gives `claude_code.cost.usage`, `claude_code.token.usage`, and `claude_code.api_request` events with per-request `cost_usd` and `duration_ms`. Tracing adds `ttft_ms` on `claude_code.llm_request` (beta). Prompt and tool content logging is off by default. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))
- For your own loop, Langfuse stores `usage_details` and `cost_details` per generation, and LangSmith stores `usage_metadata`. Both depend on matching names and a correct model price. ([langfuse](https://langfuse.com/docs/observability/features/token-and-cost-tracking), [langsmith](https://docs.langchain.com/langsmith/log-llm-trace))
- A no-cost local check of Claude Code telemetry: `OTEL_METRICS_EXPORTER=console` prints metrics with no backend; confirm with `claude_code.session.count`. If nothing arrives, run `claude --debug-file <path>` and look for `[3P telemetry]` errors. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))

---

## 7. Limits, alternatives and trade-offs

**Limits of measuring this way**

- **Your cost is an estimate.** `cost_of` depends on a price table you typed in. Prices change. Keep the read date next to the table. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **The SDK's cost is also an estimate.** It comes from a price table bundled at build time and can drift. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- **The SDK has no accurate per-step output count.** Per-step `output_tokens` is a placeholder, so the SDK route cannot give an exact per-step cost. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- **Some prices are not flat.** Haiku 5.5 is priced by each request's prompt length. A 1-hour cache write costs more than a 5-minute one. A simple price row gets both wrong. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Token cost is not the whole bill.** Server-side tools may add per-use charges. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Wall-clock time includes more than the model.** Latency depends on infrastructure as well as on the model and the prompt. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) Your clock also includes the network between you and the API. Two runs of the same step will differ.
- **Few trials give weak numbers.** A p95 over 3 trials is just the worst trial. Show the count. (Team advice.)
- **No typical numbers exist in the brief.** No benchmark or typical latency figure was found, so this lesson gives none. Your own measurements are the only reference. *(added 2026-11, deepening)* This also holds for OTPS and TTFT of any model (only fast mode's "up to 2.5x" claim exists), for latency against output length (only "fewer output tokens is faster"), and for latency against concurrency (only rate-limit mechanics).
- **Pre-flight counts are blind in places.** *(added 2026-11, deepening)* `count_tokens` is an estimate. It cannot see cache reads and rejects server tools and URL-sourced images or documents. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))
- **Attribution has no built-in tenant or feature key.** *(added 2026-11, deepening)* You tag in your own log, or you split by workspace or key. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api))
- **Reconciliation needs an Admin-capable key and a Console organization.** *(added 2026-11, deepening)* The Analytics API is beta. The legacy API is "legacy". Priority Tier costs are not in the legacy cost endpoint. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))
- **`duration_ms` and `duration_api_ms` are undefined in the official reference.** *(added 2026-11, deepening)* Do not build a report on an assumed meaning. See 3.15.
- **Tracing and GenAI conventions are not stable.** *(added 2026-11, deepening)* Claude Code tracing is beta and the OTel GenAI conventions are in "Development", so names can change. ([monitoring-usage](https://code.claude.com/docs/en/monitoring-usage))

**Route A or Route B?**

| | Route A: your loop, your `cost_of` | Route B: Agent SDK fields |
|---|---|---|
| Maturity | Established | Emerging |
| Per-step input and cache tokens | Yes | Yes, after deduplicating by `message_id` |
| Per-step output tokens and cost | Yes | No: placeholder per step; totals per run and per model |
| Per-step model and tool seconds | Yes, you place the clocks | Not provided per step; you can only time message arrival |
| Subagents | You must add them up yourself | `model_usage` and `total_cost_usd` include them |
| Price table | Yours; you keep it current | Bundled in the SDK; may drift |
| Effort | You write the loop and the instrumentation | A few lines |

Sources: [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python). The comparison itself is the content team's own.

**Other things that change the numbers, covered in later topics**

These are not measured here. They are named so that you record which of them was in use when you took a baseline.

- **Batch API.** A 50 percent discount on input and output (Sonnet 5.5 batch: $1 input, $5 output per MTok). Caching and batch discounts stack. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) Topic 11.3.
- **Fast mode.** "Up to 2.5x higher output tokens per second at premium pricing" on listed models (Opus 5.5 fast: $8 input, $40 output per MTok). Not available with the Batch API. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) *(added 2026-11, deepening)* It speeds output, not time to first token. It has its own rate limit and headers, causes a cache miss if you fall back to standard speed, and shows as `usage.speed`. It is not available with a Priority Tier commitment. Record `speed` per call. Details in 3.8. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))
- **Batch API, measuring view.** *(added 2026-11, deepening)* Batch is asynchronous, with "most batches finishing in less than 1 hour". It cuts cost by 50 percent but gives no interactive per-task latency. Use it for offline cost, not for a latency baseline. Its expiry time and result format were not read by the brief. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- **A smaller model for a step.** Topic 11.2.
- **Prompt caching.** Topic 2.6, applied in 11.3. A 5-minute cache pays off after one read, a 1-hour cache after two. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**When not to do this**

- **Before the agent works.** Anthropic's guidance is to get a prompt that works well first, then reduce latency. A detailed cost report on an agent that fails its tasks measures the wrong thing. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))
- **As a billing system.** Do not bill end users or trigger financial decisions from the SDK's cost fields. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)) Use this report to compare designs, not to send invoices.
- **Per step, when one total answers the question.** If you only need to know whether a nightly job stays under a budget, the 9.3 per-trial total is enough. The step breakdown is for finding where to cut. (Team advice.)

---

## 8. Common mistakes

**1. Counting an SDK step twice**

- *How to spot it:* the sum of your per-step input tokens is far larger than the totals on the result message, and it is worst on runs with parallel tool calls.
- *How to fix it:* deduplicate by `message_id`. Messages from one turn share the ID and carry identical usage. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**2. Trusting per-step `output_tokens` from the SDK**

- *How to spot it:* per-step output counts are tiny, and their sum does not match the result message.
- *How to fix it:* per step, that field is a placeholder. Read output tokens from the result's `usage` or `model_usage`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**3. Reporting `input_tokens` as the total input**

- *How to spot it:* input looks very small on a cached run, and the cost looks too good.
- *How to fix it:* total input is the three input fields added. Keep the three columns and price each with its own price. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**4. Leaving failed runs out**

- *How to spot it:* the report has fewer rows than tasks times trials, or the code reads cost only when `subtype` is `success`.
- *How to fix it:* read `usage` and `total_cost_usd` from every result, whatever the `subtype`. Keep max-turn runs in, marked as not finished. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**5. Treating an unknown cost as zero**

- *How to spot it:* `total_cost_usd or 0` in the summing code, or a total that looks too low.
- *How to fix it:* `total_cost_usd` can be `None`. Count it as unknown and say how many runs were unknown. Also check `costBasis`: `unknown` means the SDK could not price that model. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking); the treatment is team advice.)

**6. Summing the costs of resumed calls**

- *How to spot it:* a session's cost grows much faster than its token counts.
- *How to fix it:* calls that resume the same session already include the earlier spend. Read the latest result. Only independent `query()` calls are added. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**7. Using `usage` for a run that has subagents**

- *How to spot it:* token totals from `usage` are far below what `total_cost_usd` implies.
- *How to fix it:* `usage` excludes subagent activity. Use `model_usage` for whole-tree accounting. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**8. Adding up cumulative streaming counts**

- *How to spot it:* output tokens from a streamed call are several times larger than the same call without streaming.
- *How to fix it:* the `usage` on `message_delta` events is cumulative. Take the last value, or read `usage` from `stream.get_final_message()`. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**9. One clock for the whole step**

- *How to spot it:* the report has one "seconds" column, and nobody can say whether the model or a tool is slow.
- *How to fix it:* put one clock around the model call and a separate one around the tool work. (Team advice.)

**10. Losing the last step**

- *How to spot it:* the step count in the report is one less than the number of model calls, and the summed cost is below the true cost.
- *How to fix it:* append the row before the `break`, as in Part 3, so the final answer step is recorded.

**11. Prices without a date, or the wrong model's prices**

- *How to spot it:* a price dictionary with no read date, or a cost that is off by a fixed ratio.
- *How to fix it:* stamp the table with the date read. Look up the row for the exact model called. For Haiku 5.5, price each request by its own prompt length. Recount tokens per model, because newer tokenizers produce about 30% more tokens for the same text. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**12. One run, or only the mean**

- *How to spot it:* one trial per task, or a single average latency.
- *How to fix it:* run each task several times and report median and p95 with the trial count. (Team advice.)

**13. Calling a truncated step "fast"**

- *How to spot it:* a step with low latency and a `stop_reason` of `max_tokens`.
- *How to fix it:* `max_tokens` is a hard cap, and the response is cut off at it, perhaps mid-sentence. Read latency together with the stop reason. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

**14. Using the estimate as a bill**

- *How to spot it:* `total_cost_usd` feeds a customer invoice or an automatic financial decision.
- *How to fix it:* do not. The docs say so directly. Use it to compare runs. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**15. Adding thinking tokens on top of output tokens (added 2026-11, deepening)**

- *How to spot it:* your output cost is higher than `output_tokens x output price`; the code has `output_tokens + thinking_tokens`.
- *How to fix it:* price from `output_tokens` only. `thinking_tokens` is already inside it, and `ModelUsage.thinkingTokens` is already counted in `outputTokens`. Keep it as a column. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

**16. Reading billed thinking from the visible text (added 2026-11, deepening)**

- *How to spot it:* output tokens are far above what the visible reply or summary would suggest.
- *How to fix it:* the billed count is the full thinking generated, not the summary, and is the same for `summarized` and `omitted`. Read `usage`. ([thinking-steering-and-cost](https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost))

**17. Trusting `count_tokens` as the bill, or across models (added 2026-11, deepening)**

- *How to spot it:* a cached or tool-heavy request costs much less than the estimate, or you reuse one count for two models.
- *How to fix it:* it is an estimate that ignores caching, and it uses the tokenizer of the `model` you pass. Count once per model. Use it as an upper bound for input. ([token-counting](https://platform.claude.com/docs/en/build-with-claude/token-counting))

**18. Pricing a fast-mode step at standard price, or losing the cache on fallback (added 2026-11, deepening)**

- *How to spot it:* cost per token is off by a fixed ratio on some rows, or `cache_read_input_tokens` drops to 0 after a fallback.
- *How to fix it:* store `usage.speed` and price by it. Requests at different speeds do not share cached prefixes. ([fast-mode](https://platform.claude.com/docs/en/build-with-claude/fast-mode))

**19. Reconciling too soon, or with the wrong key (added 2026-11, deepening)**

- *How to spot it:* your totals are above the API's for the newest hours (a false token gap), `data_refreshed_at` is not later than your window end, or the call fails with an auth error.
- *How to fix it:* for `analytics/usage`, data typically refreshes within 4 hours and can take up to 24, so compare only a window that ended at least 24 hours ago and expect values to change later. The 5-minute figure is for the legacy endpoint only. ([usage-cost-analytics-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api)) Workspace API keys do not work for the Admin endpoints; use an Admin-capable key. ([usage-cost-api](https://platform.claude.com/docs/en/manage-claude/usage-cost-api))

**20. Reporting p95 from a handful of runs, or averaging away retries (added 2026-11, deepening)**

- *How to spot it:* a p95 with n under 20, or one latency number with no 429 column under load.
- *How to fix it:* report p50 and max for small n, p95 only from 50 or more runs, and n beside each. Under load, report latency with and without `retry-after` waits. (Team advice; limits mechanics in [rate-limits](https://platform.claude.com/docs/en/api/rate-limits).)

**21. Counting only token cost for web search, or counting failed searches (added 2026-11, deepening)**

- *How to spot it:* cost is below the invoice on search-heavy runs; or a step with a `web_search_tool_result_error` is charged.
- *How to fix it:* add $10 per 1,000 searches from `server_tool_use.web_search_requests`. A failed search is not billed, and errors come back as HTTP 200, so inspect the result block. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

**22. Building a report on an assumed meaning of `duration_ms` (added 2026-11, deepening)**

- *How to spot it:* a report column labelled "tool time" computed as `duration_ms - duration_api_ms`.
- *How to fix it:* the official reference does not define either field. Time the tools yourself, and compare the two fields with your clock on a run with a slow tool before using them.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Follow one step of the hand-written loop from "clock on" to "row appended". Name each number that goes into the row and say exactly where it comes from. Then explain how step rows become a task number, and how task numbers become the two numbers you report per task across trials. Why is one trial not enough?
2. You measure the same agent run two ways: your own sum of per-step costs, and the Agent SDK's `total_cost_usd`. They differ. Give three possible reasons, each taken from how the SDK reports usage and cost. Then say which SDK field you would use for per-step input tokens, which for output tokens, and which when subagents are involved, and why.
3. A colleague shows you a report that says "the agent costs $0.004 and takes 2 seconds". List five things that are missing or possibly wrong before you would accept it as a baseline. Then say what TTFT is, when it matters more than total latency, and why you should not start cutting latency before the agent passes its tasks.

**Added 2026-11, deepening**

4. A step returns `output_tokens: 348` and `thinking_tokens: 312`. Say what you price, what you do with the 312, and why the visible reply may look much shorter than 348 tokens. Then say what `count_tokens` can tell you before the call, and name three things it cannot see.
5. Your weekly log total and the Analytics API total differ. Say which you compare first, tokens or dollars, and why. Give two causes of a token gap and one cause of a dollar gap with equal tokens. Then say how you would split spend by tenant, given what the API dimensions do and do not offer, and what "cost per successful task" adds to "cost per attempt".
6. Explain OTPS against TTFT and what fast mode changes. Explain what happens to your numbers when 20 tasks run at once (name the limits, the header you would read, and the ramp rule). Say how you would define TTFT for a whole tool-loop task, how many runs you need before you quote a p95, and why you will not rely on `duration_ms` yet.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Track cost and usage (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Pricing — https://platform.claude.com/docs/en/about-claude/pricing
- Reducing latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Streaming messages — https://platform.claude.com/docs/en/build-with-claude/streaming (the brief read this page in part: the SDK examples and the event-order section)
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python (the brief read the first 100,000 of 165,705 characters)
- Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching (re-read 2026-11-26: confirms the three input fields and the total-input formula; output_tokens and "non-streaming" rest on the 2.6 brief)
- `anthropic` on PyPI — https://pypi.org/project/anthropic/ (version 2.14.0, Python 3.10 or later)
- `claude-agent-sdk` on PyPI — https://pypi.org/project/claude-agent-sdk/ (version 0.2.189, Python 3.10 or later)

**Added 2026-11, deepening**

- Usage and Cost Analytics API — https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
- Usage and Cost API (legacy) — https://platform.claude.com/docs/en/manage-claude/usage-cost-api
- Token counting — https://platform.claude.com/docs/en/build-with-claude/token-counting
- Steering thinking: cost and pricing — https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
- Extended thinking — https://platform.claude.com/docs/en/build-with-claude/extended-thinking
- Rate limits — https://platform.claude.com/docs/en/api/rate-limits
- Fast mode — https://platform.claude.com/docs/en/build-with-claude/fast-mode
- Batch processing — https://platform.claude.com/docs/en/build-with-claude/batch-processing (only the opening was read)
- Web search tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
- Claude Code monitoring (OTel) — https://code.claude.com/docs/en/monitoring-usage (first 100,000 of 183,752 characters read)
- OTel GenAI metrics — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md
- OTel GenAI client inference — https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-inference.md and https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/
- Langfuse token and cost tracking — https://langfuse.com/docs/observability/features/token-and-cost-tracking
- LangSmith log LLM trace — https://docs.langchain.com/langsmith/log-llm-trace
- Cost and usage reporting in the Console (support article, cited in 3.12) — https://support.claude.com/en/articles/9534590-cost-and-usage-reporting-in-the-console (opened 2026-12-01; CSV columns not shown)

**Could not verify (added 2026-11, deepening)**

- Official definitions of `duration_ms` and `duration_api_ms`. None on the pages opened. Only an unopened community claim exists, and it is not taught as fact.
- Any official TTFT, OTPS or latency figure for any model, latency against output length, or latency against concurrency. None found.
- How many trials make a p95 meaningful. The guidance in 3.15 is team arithmetic.
- Any documented per-tenant or per-feature attribution dimension. Only `actor`, `api_key_id` and `workspace_id` are documented.
- The Python attribute paths for `output_tokens_details.thinking_tokens` and `usage.server_tool_use` on SDK objects. (`usage.speed` is documented: the fast-mode page's Python sample reads `response.usage.speed`.)
- Whether streaming `message_delta` carries `server_tool_use` counts.
- Batch API expiry time and result format.
- The Analytics freshness, paging, `limit` and `total_tokens` figures (3.12, Part 8) are verified on the Analytics page, re-opened 2026-12-01. The legacy freshness figure is still unresolved (the legacy page itself was not re-opened): 5 minutes on the legacy page versus "about 30 minutes" in the Analytics migration table.
- (Resolved 2026-12-01: the fast-mode page says a request over fast mode's rate limits, ramp limits or capacity returns a `429` or `529`; 3.8 and 3.14 now count both.) The docs do not say how often 529s happen. Measure it in your own load test.
- The "Manage costs for your organization" page (`code.claude.com/docs/en/costs.md`) was not opened: both URL forms timed out on 2026-12-01. The Console CSV column names and the platform.claude.com Console pages themselves were not opened either (see 3.12). Langfuse and LangSmith install steps and Langfuse latency features were not verified. Claude Code monitoring and OTel client-inference pages were read only in part.
- Prices were not re-read in the deepening pass; they are from 2026-11-25.

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson has been run.
- The definitions of `duration_ms` and `duration_api_ms`. The reference lists them but the part read does not define them. This lesson prints them and teaches no definition.
- That `AssistantMessage` can be imported from `claude_agent_sdk` by that name, that its `usage` is never `None`, and that a `ModelUsage` entry supports `.get(...)`. The brief confirms the field and key names only. Part 6 depends on these.
- Whether `stream.text_stream` yields nothing for a response that holds only a tool call. Part 5's note on this is our assumption.
- The Python standard-library pieces (`time.perf_counter`, `statistics.median`, `math.ceil`, `json.dump`, `types.SimpleNamespace`) have no source in the brief beyond the team's advice to use `time.perf_counter()`.
- The Messages API `response.usage` field list was not confirmed on an API reference page for this topic. Print `response.usage` once before relying on attribute names.
- `output_tokens` is not defined in prose on the prompt-caching page, and that page does not say "non-streaming". Both rest on the 2.6 brief and plain meaning.
- `message_id` is typed `str | None` in the Python reference. When it is `None`, the deduplication in Part 6 can drop steps. What the SDK actually does in that case was not checked. Print the IDs in the lab.
- Where usage appears at `message_start` in a stream. Only the event order and the cumulative `message_delta` warning were read.
- The cookbook latency notebook was not opened. Only its description on the latency page was read.
- The one-line description of a subagent in section 3.7 is the content team's own gloss. Topic 4.3 teaches subagents.
- The observation that input tokens grow at each step of a tool loop is team advice, to be confirmed from your own numbers.
- No benchmark or typical latency numbers were found. None are given.
- Prices were read on 2026-11-25 and change.
