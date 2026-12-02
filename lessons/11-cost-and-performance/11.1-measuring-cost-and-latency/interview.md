# 11.1 Interview questions — measuring cost and latency per task

Five questions an interviewer may ask for an agent engineering role, plus four senior-level questions added at the end (added 2026-11, deepening). They map to JD lines R6 (build evaluation harnesses that measure accuracy, reliability, latency and cost) and R7 (optimise token usage, caching and model selection for cost and performance).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own lab and exercise as the example where you can: "in my report for the calendar agent I saw ..." is stronger than a general statement.

---

## Question 1 — How would you measure what one run of an agent costs and how long it takes?

**A strong answer contains**

- Define the unit first: task, trial, and step (one model call plus the tool work after it).
- One row per (task, trial, step) with model, the four token counts kept separate, step cost, model seconds and tool seconds, and the stop reason.
- Cost from the `usage` fields with a price table that has a read date. Total input is the three input fields added, not `input_tokens`.
- Two clocks per step: one around the model call, one around the tools.
- Roll up per trial, then per task across several trials: median and p95, with the trial count shown.
- Save the report with model ID, prices date and task-set version, so it is a baseline.

**A common weak answer**

"I read the total cost and time from the run and log them." It gives one number per run, so it cannot say which step is slow or expensive. It does not separate model time from tool time, ignores cache tokens, and has no spread or trial count.

---

## Question 2 — Your own sum of step costs and the Agent SDK's `total_cost_usd` disagree. What do you do?

**A strong answer contains**

- Treat the difference as a finding to explain, not a bug in the harness and not a reason to pick one at random.
- Possible reasons from how the SDK reports: the SDK number is a client-side estimate from a price table bundled at build time; it can drift when prices change or when the SDK does not recognise a model; billing rules the client cannot model; `usage` leaves out subagents while `total_cost_usd` and `model_usage` include them; per-step output tokens are a placeholder; a double-counted step from missing dedupe by `message_id`; a resumed session summed twice; `None` read as zero.
- Look at `costBasis` in `model_usage`. `unknown` means the SDK could not price that model.
- Both numbers are estimates. Neither is the invoice. Do not bill or take financial decisions from them.

**A common weak answer**

"The SDK is the source of truth, so I use its number" or "mine is right, theirs is a bug". Both skip the idea that each is only an estimate that depends on a price table, and neither names a cause.

---

## Question 3 — An agent costs more than you expected. How do you find where the money goes?

**A strong answer contains**

- Start from the per-step table, not the total.
- Look at input growth step by step (the history is resent each call, a common pattern to confirm in your own numbers, not assume), and at the cache-read share.
- Check output tokens per step, and whether any step ended on `max_tokens`.
- Check tool overhead: tool definitions, `tool_use` and `tool_result` blocks and the hidden tool-use system prompt all count as input on every call. Server-side tools may add per-use charges that a token-only cost function misses.
- Look at the worst trials (p95, capped runs, failed runs), not only the median.
- Change one thing, measure again, and check that accuracy held.

**A common weak answer**

"Switch to a cheaper model." That is a possible fix but it is a guess, it can lower accuracy, and it skips the measurement that says which step to change. It also forgets the tokenizer differs between models, so token counts must be recounted.

---

## Question 4 — Why report the median and p95 rather than one run or an average, and how many trials is enough?

**A strong answer contains**

- Runs differ: model output varies, network time varies, and agents sometimes take more steps. One run proves little.
- The median shows the typical run. The p95 shows the bad runs a user will meet, and failed and capped runs drive it, so they must stay in.
- With 3 trials the p95 is just the worst trial. Show the trial count next to the number.
- The honest answer on "how many" is that it depends on how stable the agent is and how much a decision rides on the number. The lesson gives a team rule: report p95 only from 50 or more runs per task, report only p50 and max below that, and write n beside every percentile. Say that this rule is the team's own arithmetic and not from the docs. Cost limits how many runs you can afford. More trials cost more money, so use a small task set and a cheap model while building, then more repeats for the number you will compare against.

**A common weak answer**

"Average over a few runs." An average hides the tail, and a single average of three runs has no spread and no count.

---

## Question 5 — A teammate wants to start cutting latency now, and also to put `total_cost_usd` on customer invoices. What do you say?

**A strong answer contains**

- On latency: first engineer a prompt and agent that work, then reduce latency. Anthropic's guidance says trying too early might stop you seeing what top performance looks like. Before that, a detailed report measures an agent that may be failing its tasks.
- Measure first, then change one thing at a time, then check that quality stayed above a threshold. The report is the baseline.
- On invoices: the SDK's cost fields are client-side estimates, not authoritative billing. The docs say not to bill end users or trigger financial decisions from them. Use the report to compare designs.
- If one total is enough (for example a nightly budget check), the step breakdown is not needed. The breakdown is for finding where to cut.

**A common weak answer**

"Sure, the SDK already gives the cost, so we can invoice with it, and fast is always better." It treats an estimate as a bill and starts optimising before there is a baseline or a quality check.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 — You run a multi-tenant agent product. Design how you attribute cost per tenant and per feature, and how you know your numbers are right. (added 2026-11, deepening)

**A strong answer contains**

- Start with what the provider offers: the Analytics API has dimensions such as `workspace_id`, `api_key_id`, `actor` and `model`, but no documented per-tenant or per-feature dimension. So attribution needs your own design.
- Two options with a trade-off. One workspace or key per tenant, then group by `workspace_id` or `api_key_id`: simple to read, but admin work and limits per workspace. Or tag every call in your own log with `tenant_id`, `feature` and `task_id` and compute cost from `usage`: works at any scale, but your price table must be right.
- The step row carries the tags, the model, `speed`, the four token fields, and the search count, so each row is priced correctly.
- Reconcile on a schedule, weekly rather than per run: filter the Analytics call to the agent's own `api_key_ids[]` or `workspace_ids[]` (Console orgs), then compare token totals first (counts, so they should match closely), then dollars (estimates). Where Anthropic shows more tokens, the first cause to rule out is other keys, users or products in the org (Analytics counts Claude Code, chats and Cowork); then a window still filling; then calls missing from your log such as subagents, retries or failed calls. A dollar gap with equal tokens points to the price table.
- The reconciliation uses a separate Admin-capable key, kept in a secrets manager with an expiry. Workspace keys do not work for these endpoints, and it needs a Console organization. The Analytics API data typically refreshes within 4 hours and can take up to 24 hours, and values can change later, so compare only a window that ended at least 24 hours ago and check `data_refreshed_at` is later than the window end.
- Do not bill tenants from SDK estimates, which the docs say not to do. Bill from your own log, reconciled to the provider.
- Say what you could not verify: the Analytics API is beta, and the 4-to-24-hour freshness figures come from one docs page.

**A common weak answer**

"Use the SDK's `total_cost_usd` per tenant." It is a client-side estimate, it undercounts or drifts in documented ways, it has no tenant tag, and the docs say not to use it for billing. Another weak answer names a per-tenant dimension in the API that does not exist.

---

## Question 7 — The agent looks fine in a single-user test, then slows down when 20 tasks run at once. How do you measure and explain it? (added 2026-11, deepening)

**A strong answer contains**

- Latency under load includes waiting on rate limits. The docs describe limits and 429 behaviour only, with no latency-against-load numbers, so you measure it.
- The mechanics: limits are in RPM, ITPM and OTPM per model class. A 429 names the limit and carries `retry-after`. The limiter is a token bucket, replenished continuously, so a rate of 60 per minute may be enforced as 1 per second and a burst can 429 even under the per-minute number.
- Cache-aware limits: `cache_read_input_tokens` do not count toward ITPM, `input_tokens` and `cache_creation_input_tokens` do, and OTPM counts the tokens actually produced, not `max_tokens`.
- Ramp limits: after a sharp increase you can get a 429 while under ITPM and OTPM, with `error.details.error_code` of `ramp_limit_exceeded`. Wait `retry-after`, then raise traffic one step per minute. The spend-cap 429 has no `retry-after` and retrying will not help.
- Method: run N of 1, 5 and 20 concurrent tasks with a semaphore on a cheap model, and record the 429 count and the retry waits as their own columns. Report latency with and without the wait, so the model time and the queueing are separate.
- Report the n beside each percentile. Keep N low, since the test costs money.
- Read the response headers (`anthropic-ratelimit-*`, `anthropic-workspace-id`) to see which limit was hit and which workspace counted it.

**A common weak answer**

"Add more servers" or "the model is slow under load". It does not separate the model's call time from the limiter's wait, quotes one latency number, and does not know that a 429 can occur under the stated limits.

---

## Question 8 — Product wants to switch on thinking and fast mode to make answers better and quicker. How do you measure the cost and latency effect before agreeing? (added 2026-11, deepening)

**A strong answer contains**

- Thinking: reasoning tokens are billed as output tokens, whether the summary is shown or omitted, and the billed count does not match what you see. `output_tokens` is the authoritative total and `thinking_tokens` is a breakdown inside it, so you price from `output_tokens` and keep `thinking_tokens` as a column. Adding them double-counts.
- Controls: `max_tokens` caps thinking plus text for one request only, so in a tool loop it does not bound the task, and you need the per-task sum. `effort` is soft guidance, so record it in the report label. Expect most reasoning on the first request after new user input. Changing effort between requests can break the cache.
- Fast mode: up to 2.5x higher output tokens per second at premium pricing (Opus 5.5 $8 and $40 per MTok), same model. The gain is in output speed, not TTFT. Record `usage.speed` per call. It has its own rate limit and header set, and a fallback to standard speed misses the cache.
- Method: baseline first with the same task set, then change one setting at a time, rerun, and check that accuracy held. Compare cost per successful task, not only cost per attempt, since thinking may raise pass rates.
- Measure TTFT and decode rate per step with streaming. A rough decode rate is `output_tokens / (total seconds - TTFT)`, which is your own arithmetic and not an official metric.
- Say what is unverified: no official TTFT or OTPS figure for any model exists in the sources, so you rely on your own numbers.

**A common weak answer**

"Thinking makes it better, fast mode makes it faster, turn both on." It names no measurement, does not know thinking is billed as output, and thinks fast mode lowers time to first token.

---

## Question 9 — Which numbers in your report would you refuse to show without a caveat, and which would you not trust at all yet? (added 2026-11, deepening)

**A strong answer contains**

- Percentiles: always with n. A p95 under about 20 runs is the maximum. The "50 or more" threshold is our own arithmetic, not an official figure, and you say so.
- Cost: an estimate from a dated price table. The SDK's `total_cost_usd` is a client-side estimate too. Compare against the provider's usage data weekly.
- `count_tokens`: an estimate, an upper bound for cached prompts, blind to server tools.
- TTFT: our measuring proxy is time to first streamed text or delta. In a tool loop, per-step TTFT and the time to the first visible token of the task are different numbers, and you report both.
- `duration_ms` and `duration_api_ms`: the official reference lists them without defining them, so you do not build a "tool time" on them. You time tools yourself, and compare the fields against your own clock on a slow-tool run before using them.
- Field paths such as `output_tokens_details.thinking_tokens` or `server_tool_use`: print a real response first. Treat absent as unknown.
- Observability conventions: Claude Code tracing is beta and the OTel GenAI conventions are in "Development", so names can change.

**A common weak answer**

"All the numbers come from the API, so they are accurate." It confuses tokens (counts) with dollars (estimates), treats an undefined field as defined, and shows a percentile with no sample size.
