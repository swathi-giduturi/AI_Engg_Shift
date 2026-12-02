# Cheat sheet 11.1: Measuring cost and latency per task

## 1. What it is, maturity, code status

**What it is:** a report with one row per step (tokens, cost, model seconds, tool seconds), rolled up per trial and then per task as median and p95, so you can see where the time and money go.

**Maturity:** measuring tokens, cost and wall-clock latency is **Established**. Agent SDK cost fields are **Emerging** (SDK 0.2.189, client-side estimates, `costBasis` changed recently). Prices were read on 2026-11-25 and change.

**Code status:** all lesson code is a learning prototype, "Not run by the content team". Run and verify it in the lab.

## 2. Key terms

| Term | Meaning |
|---|---|
| Task | One test with defined inputs and success criteria (from 9.3). |
| Trial | One attempt at a task. |
| Step (this lesson) | One model call plus the tool executions after it. |
| Step (Agent SDK) | One request/response cycle inside a `query()` call. No tool time attached. |
| Session | A series of `query()` calls linked by `resume`. |
| Latency | Time for the model to process a prompt and generate an output. |
| Baseline latency | Time to process the prompt and generate the response, without considering input and output tokens per second (reduce-latency page). |
| TTFT | Time to first token. Team proxy: time until first text reaches your client (needs streaming). |
| Wall-clock time | Time a waiting person experiences, measured by a clock in your code. |
| `input_tokens` | Input tokens after the last cache breakpoint. NOT the total input. |
| Total input | `input_tokens` + `cache_creation_input_tokens` + `cache_read_input_tokens`. |
| MTok | Million tokens. Prices are USD per MTok. |
| Roll up | Combine detailed rows into one summary row. |
| Baseline (report) | The saved measurement that later changes are compared against. |
| `max_tokens` | Hard cap on output. At the cap the response is cut off, perhaps mid-word. |
| OTPS (added 2026-11, deepening) | Output tokens per second after the first token. Fast mode raises it, not TTFT. |
| `thinking_tokens` (added 2026-11, deepening) | `usage.output_tokens_details.thinking_tokens`. Already inside `output_tokens`. Never add. |
| Pre-flight (added 2026-11, deepening) | `count_tokens` before the call. Estimate, input only, blind to cache reads and server tools. |
| Unit economics (added 2026-11, deepening) | Cost per successful task = all task costs (failed too) / passing runs. |
| Reconciliation (added 2026-11, deepening) | Match your log to the Usage and Cost APIs. Tokens first, dollars second. |

## 3. How it works (Route A, your own loop)

1. Harness picks a task and a trial.
2. Clock on, call `client.messages.create`, clock off = **model seconds**.
3. Read `response.usage` (four token fields).
4. `cost_of(usage, prices)` with the price row for the model called = **step cost**.
5. If `stop_reason == "tool_use"`: second clock around all tool work = **tool seconds**.
6. Append one step row **before** the `break` (so the last step is counted). Loop, or stop on non-`tool_use` or the turn cap.
7. Roll up per trial: sum cost, sum seconds, count steps, `finished`.
8. Roll up per task across trials: median and p95 of cost and latency, with trial count. Save the file with model ID, prices date, task-set version.

```text
step rows (task,trial,step) --sum--> task roll-up (task,trial) --median,p95--> per task
```

**Route B (Agent SDK):** `query()` then per `AssistantMessage` dedupe by `message_id`, then read the `ResultMessage` for totals. Wrap in `try` / `except`.

## 4. Syntax and commands

Setup: Python 3.10+, `pip install anthropic` (Route A), `pip install claude-agent-sdk` (Route B), `ANTHROPIC_API_KEY` in the environment.

Cost formula and function (Part 1; `cost_of` is "the function from 2.6"):

```python
def cost_of(usage, prices):
    written = usage.cache_creation_input_tokens or 0
    read = usage.cache_read_input_tokens or 0
    total = (usage.input_tokens * prices["input"] + written * prices["write_5m"]
             + read * prices["read"] + usage.output_tokens * prices["output"])
    return total / 1_000_000
```

Two clocks in the loop (Part 3):

```python
t0 = time.perf_counter()
response = client.messages.create(model=MODEL, max_tokens=1024, tools=tools, messages=messages)
model_s = time.perf_counter() - t0
if response.stop_reason == "tool_use":
    t1 = time.perf_counter()
    tool_results = run_tools(response.content)
    tool_s = time.perf_counter() - t1
```

p95 and roll-up (Part 4):

```python
def p95(values):
    s = sorted(values)
    return s[max(0, math.ceil(0.95 * len(s)) - 1)]
```

TTFT with streaming (Part 5):

```python
with client.messages.stream(max_tokens=1024, messages=[...], model=MODEL) as stream:
    for text in stream.text_stream:
        if ttft is None:
            ttft = time.perf_counter() - t0   # first text arrived
    message = stream.get_final_message()      # message.usage works with cost_of
```

Agent SDK per-step and per-run (Part 6):

```python
from claude_agent_sdk import query, AssistantMessage, ResultMessage
async for message in query(prompt=prompt, options=options):
    if isinstance(message, AssistantMessage) and message.message_id not in seen:
        seen.add(message.message_id)      # one row per message ID
        u = message.usage or {}
    elif isinstance(message, ResultMessage):
        final = message
```

Result fields to read: `total_cost_usd` (`float | None`), `usage`, `model_usage`, `num_turns`, `subtype`, `duration_ms`, `duration_api_ms`. `model_usage` keys are camelCase: `inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`, `webSearchRequests`, `costUSD`, `costBasis`.

Report file: `baseline_report.json` with keys `model`, `prices_read`, `task_set`, `runs`. Step row columns: `task_id, trial, step, model, input, cache_write, cache_read, output, cost_usd, model_s, tool_s, stop_reason`.

### Added 2026-11, deepening: extra syntax

```python
# Pre-flight (same model you will run; estimate only)
n = client.messages.count_tokens(model=MODEL, system=s, messages=m).input_tokens
# Reconcile with billing (Admin-capable key, beta)
rows = client.beta.organization.analytics.usage.list(
    starting_at=..., ending_at=..., time_bucket_width="1d", group_by=["model"], limit=10)
# row.group.model, row.usage.total_tokens
# Extra step columns (attribute paths unverified: print usage first)
# usage.output_tokens_details.thinking_tokens, usage.speed, usage.server_tool_use.web_search_requests
```

- Analytics API: `GET /v1/organizations/analytics/usage` and `/analytics/cost`, headers `anthropic-beta: analytics-usage-cost-2026-08-24` and `anthropic-version`. Legacy: `/v1/organizations/usage_report/messages` and `/cost_report`. Admin key `sk-ant-admin01-...`; workspace keys do not work.
- Claude Code OTel: `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_METRICS_EXPORTER=console` for a local check. Metrics `claude_code.cost.usage`, `claude_code.token.usage`. Event `claude_code.api_request` (`cost_usd`, `duration_ms`, `speed`, `effort`). Span `claude_code.llm_request` has `ttft_ms` (tracing is beta).
- Own log columns to add: `tenant_id`, `feature`, `task_id`, `speed`, `thinking_tokens`, `web_searches`, `retry_wait_s`, `n429`, `n529`.

## 5. Decision rules

- **Use Route A** (own loop, own `cost_of`) when you need per-step output tokens, cost and model/tool seconds. Not when a few lines of totals will do.
- **Use Route B** (Agent SDK fields) for accurate per-step input and cache tokens, and per-run totals. Not for exact per-step cost: per-step `output_tokens` is a placeholder.
- **Use `model_usage`** when subagents run. Not `usage`, which excludes subagents.
- **Add costs** of independent `query()` calls. Do not add calls that resume the same session: read the latest result.
- **Use streaming** when you need TTFT. Without it you only get total call time.
- **Use the step breakdown** to find where to cut. Not when one total answers the question (for example a nightly budget check: the 9.3 per-trial total is enough).
- **Measure first, tune later.** Get a prompt that works, then reduce latency. Not before the agent passes its tasks.
- **Use the SDK cost to compare designs.** Not to bill customers or trigger financial decisions.
- **`finished` is true only for `end_turn`.** Keep capped and failed runs in, marked not finished.
- **(added 2026-11, deepening) Price from `output_tokens` only.** Keep `thinking_tokens` as a column.
- **(added 2026-11, deepening) Use `count_tokens` as a budget gate.** Upper bound for cached prompts. Not for server-tool requests (it errors). Count once per model.
- **(added 2026-11, deepening) Reconcile weekly.** Filter `analytics/usage` to your agent's `api_key_ids[]` or `workspace_ids[]` (Console orgs). Anthropic shows more tokens: rule out other keys, users or products in the org first, then a window still filling, then missing calls (subagents, retries, failures). Rows with `model` null are code execution. Dollar gap with equal tokens = price table. For `analytics/usage` use a window that ended at least 24 hours ago (data typically refreshes within 4 hours, up to 24; values can change later) and check `data_refreshed_at` is later than the window end. The 5-minute figure is for the legacy endpoint only (the Analytics page says about 30 minutes: unresolved). Paging is automatic in the SDK; `limit` is page size; max window 31 days; `total_tokens` includes cache and output tokens.
- **(added 2026-11, deepening) Attribute by tagging your own log.** No tenant or feature dimension is documented. Optional: one workspace or key per tenant, group by `workspace_id` or `api_key_id`.
- **(added 2026-11, deepening) Report cost per successful task next to cost per attempt.** Never instead.
- **(added 2026-11, deepening) Tool-loop TTFT (team definition):** per step, send to first `content_block_delta`. Also report time to first visible token of the whole task.
- **(added 2026-11, deepening) p95:** p50 and max below n=20; p95 only from 50 or more runs; always print n. (Team arithmetic.)
- **(added 2026-11, deepening) Load test:** N = 1, 5, 20 with a semaphore. Log 429 count, 529 count (fast mode capacity errors) and `retry-after` waits. Report latency with and without the wait.
- **(added 2026-11, deepening) Batch is for offline cost, not an interactive latency baseline.**

## 6. Common mistakes (mistake -> fix)

- Counting an SDK step twice -> dedupe by `message_id`.
- Trusting per-step SDK `output_tokens` -> read output from the result's `usage` or `model_usage`.
- Treating `input_tokens` as total input -> add the three input fields, keep three columns.
- Leaving failed runs out -> read cost from every result whatever `subtype`.
- `total_cost_usd or 0` -> `None` is unknown, not zero. Count unknowns. Check `costBasis`: `unknown` means untrusted cost.
- Summing resumed calls -> read the latest result.
- Using `usage` with subagents -> use `model_usage`.
- Adding cumulative `message_delta` usage -> take the last value or use `get_final_message()`.
- One clock per step -> separate model and tool clocks.
- Losing the last step -> append the row before the `break`.
- Undated or wrong-model prices -> stamp the read date, use the exact model row. Haiku 5.5: price each request by its own prompt length.
- One run or only the mean -> several trials, median and p95 with the trial count.
- Calling a `max_tokens` step "fast" -> read latency with the stop reason.
- Using the estimate as a bill -> the docs say not to.
- (added 2026-11, deepening) Adding `thinking_tokens` to output -> it is already inside `output_tokens`.
- (added 2026-11, deepening) Judging thinking cost from visible text -> billed count is the full thinking, same for `summarized` and `omitted`.
- (added 2026-11, deepening) `count_tokens` as the bill, or one count for two models -> estimate, no caching, per-model tokenizer.
- (added 2026-11, deepening) Fast-mode step at standard price -> store `usage.speed`; different speeds do not share cache.
- (added 2026-11, deepening) Reconciling a window that just ended, or with a workspace key -> for Analytics wait 24 hours and check `data_refreshed_at`; use an Admin-capable key.
- (added 2026-11, deepening) p95 from under 20 runs -> report max, show n.
- (added 2026-11, deepening) Web search priced by tokens only -> add $10 per 1,000 searches; failed searches are not billed, errors arrive as HTTP 200.
- (added 2026-11, deepening) Building on `duration_ms` / `duration_api_ms` meanings -> undefined in the official reference; time it yourself.

## 7. Numbers and limits (as read on 2026-11-25)

Source: pricing page unless noted. USD per MTok.

| Model | Input | 5m write | 1h write | Cache read | Output |
|---|---|---|---|---|---|
| Sonnet 5.5 | $2 | $2.50 | $4 | $0.10 | $10 |
| Opus 5.5 | $4 | $5 | $8 | $0.20 | $20 |
| Haiku 4.5 | $1 | $1.25 | $2 | $0.10 | $5 |
| Haiku 5.5, prompt up to 100,000 | $0.10 | $0.125 | $0.20 | $0.01 | $0.50 |
| Haiku 5.5, prompt over 100,000 | $0.50 | $0.625 | $1 | $0.05 | $2.50 |

- Haiku 5.5 prompt length counts all input tokens including cache reads and writes. Each request is priced on its own.
- Cache multipliers: 5m write 1.25x, 1h write 2x, read 0.1x on most models. Opus 5.5 and Sonnet 5.5 read 0.05x. A 5-minute cache pays off after one read, a 1-hour cache after two.
- Hidden tool-use system prompt: 286 tokens (Sonnet 5.5, Opus 5.5, Haiku 5.5, tool choice `auto` or `none`); 496 for Haiku 4.5.
- Web search: $10 per 1,000 searches (server-side tools may add per-use charges).
- Tokenizer: Claude 4.7 and later produce about 30% more tokens for the same text. Recount per model.
- Batch API: 50 percent off input and output (Sonnet 5.5 batch: $1 in, $5 out). Stacks with caching.
- Fast mode: up to 2.5x output tokens per second at premium pricing (Opus 5.5 fast: $8 in, $40 out). Not with Batch API.
- p95 of 3 trials = the worst trial (index `ceil(0.95 x 3) - 1` = 2).
- Version minimums (cost-tracking): `costBasis` needs Claude Code v2.1.246+; restored resumed-session totals need v2.1.277+.
- `max_budget_usd`: counts only the call's own spend. "The estimate can pass this value, so leave headroom." (Python reference.)
- Versions: `anthropic` 2.14.0, `claude-agent-sdk` 0.2.189.
- Not verified in the lesson: official definitions of `duration_ms` and `duration_api_ms` (none found; a community claim is not taught); no typical latency, OTPS or load benchmarks exist in the sources.
- (added 2026-11, deepening) Fast mode: `speed: "fast"`; Opus 5.5 $8 / $40 per MTok (Fable 5.2 and Mythos 5.2 $16 / $80); own rate limit with `anthropic-fast-*` headers; SDK retries a fast 429 twice; not with Batch or Priority Tier. Available on Opus 5.5, Fable 5.2, Mythos 5.2; research preview on Opus 5 (beta header `fast-mode-2026-02-01`, Opus 5 only); Opus 4.8 no longer listed.
- (added 2026-11, deepening) Rate limits: RPM, ITPM, OTPM, token bucket. `cache_read_input_tokens` do not count toward ITPM; `max_tokens` does not count toward OTPM. 429 has `retry-after`, except spend cap (`enforced_spend_limit_reached`, no `retry-after`). Ramp: `ramp_limit_exceeded`, raise one step per minute. Batches are exempt from ramp limits. Start-tier Sonnet 5.5 (read 2026-11-27): 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM.
- (added 2026-11, deepening) `count_tokens`: free; 5,000 / 10,000 / 20,000 RPM (Start / Build / Scale), separate from message limits.
- (added 2026-11, deepening) Web search: $10 per 1,000 searches plus tokens; `max_uses` per turn; usage field `server_tool_use.web_search_requests`.
- (added 2026-11, deepening) Thinking: effort default `medium` on Opus 5.5 and Haiku 5.5, `high` on most others; `budget_tokens` (`type: "enabled"`) returns 400 on 4.7 and later models; changing effort can break cache breakpoints.
- (added 2026-11, deepening) Analytics API is beta (Emerging); count_tokens Established; OTel GenAI (Development) and Claude Code tracing (beta) Experimental. Admin key needs a Console organization.

## 8. Interview one-liners

1. **How do you measure one agent run?** One row per (task, trial, step) with four token counts, cost, model seconds, tool seconds, stop reason. Roll up per trial, then median and p95 per task, saved with model ID, prices date, task-set version.
2. **Your sum and `total_cost_usd` differ?** Treat it as a finding. Likely causes: client-side estimate, `usage` excludes subagents, placeholder per-step output, missed dedupe, resumed calls summed, `None` read as zero. Check `costBasis`.
3. **Agent costs too much, where to look?** Per-step table: input growth, cache-read share, output per step, `max_tokens` stops, tool overhead, worst trials. Change one thing, re-measure, check accuracy held.
4. **Why median and p95, not one run or the mean?** Runs vary. Median is typical, p95 shows the bad runs users meet. Show trial count, because p95 over 3 trials is just the worst.
5. **Cut latency now and invoice with `total_cost_usd`?** Get it working first, then measure and change one thing at a time. The SDK cost is a client-side estimate: do not bill from it.

## 9. Links

- Track cost and usage (Agent SDK), Essential: https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Pricing, Essential: https://platform.claude.com/docs/en/about-claude/pricing
- Reducing latency, Essential: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- (added 2026-11, deepening) Usage and Cost Analytics API, Essential: https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
- (added 2026-11, deepening) Token counting, Essential: https://platform.claude.com/docs/en/build-with-claude/token-counting
- (added 2026-11, deepening) Steering thinking: cost, Essential: https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
- (added 2026-11, deepening) Rate limits, Essential: https://platform.claude.com/docs/en/api/rate-limits
- (added 2026-11, deepening) Fast mode, Optional: https://platform.claude.com/docs/en/build-with-claude/fast-mode
- (added 2026-11, deepening) Claude Code monitoring (OTel), Optional: https://code.claude.com/docs/en/monitoring-usage
- (added 2026-11, deepening) Langfuse cost tracking, Optional: https://langfuse.com/docs/observability/features/token-and-cost-tracking
