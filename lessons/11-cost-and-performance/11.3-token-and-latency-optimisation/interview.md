# 11.3 Interview questions — cutting tokens and latency

Five questions an interviewer may ask for an agent engineering role. They map to JD line R7 (optimise token usage, context management, caching and model selection for cost and performance).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my lab run, the cache read tokens were ..." is stronger than a general statement. Quote only numbers you measured.

---

## Question 1 — "Make this agent cheaper and faster." What do you do first?

**A strong answer contains**

- Measure before changing anything: a baseline report per task with several trials, step rows, cost from the `usage` fields, wall-clock latency.
- Read the step rows to pick the lever: the same large block each step points to caching; fast-growing input points to trimming; large `tool_s` with several calls per step points to parallel tools; a bulk job nobody waits for points to batch.
- Write down the expected effect, change one thing, re-measure on the same task set, model and trial count.
- Check quality with an evaluation set. Keep the change or revert it.
- First get the agent working well, then optimise.

**A common weak answer**

"I'd turn on caching and run tools in parallel and use a cheaper model." It makes three changes at once, with no baseline and no quality check, so no effect can be attributed.

---

## Question 2 — Caching was turned on and the bill went up. Why?

**A strong answer contains**

- A cache write costs more than normal input (1.25x for 5 minutes, 2x for 1 hour). Savings need reads.
- Cause 1: prefix below the model's minimum (512 tokens on Sonnet 5.5). Silent: both cache fields are 0.
- Cause 2: the prefix changes each request (a timestamp or run ID before the breakpoint, a changed tool definition or `tool_choice`). Writes on every step, reads 0.
- Cause 3: requests too far apart for the TTL (5 minutes by default), or a prefix that is never read again, so each write is wasted.
- The `usage` fields name each cause: `cache_creation_input_tokens` and `cache_read_input_tokens`.
- Fix: stable content first (tools, system), breakpoint on the last stable block, changing content after it. Cost computed from the three input fields.

**A common weak answer**

"Maybe the cache is not working, I'd check the logs." It names no `usage` field, does not know that writes cost more, and does not know about the silent failure below the minimum.

---

## Question 3 — When is it safe to run tool calls in parallel, and what must you get right?

**A strong answer contains**

- Parallel tool calls cut latency, not tokens. How the calls run is the developer's choice. Independent read-only calls are usually safe; side effects, shared state and ordering needs may be better sequential.
- The format does not change: one `tool_result` per `tool_use`, all in one user message, matched by `tool_use_id`, results before any text. A separate message per result is wrong and reduces future parallel calls.
- A skipped call still gets a `tool_result` with `is_error: true`.
- The switch `disable_parallel_tool_use` sits inside `tool_choice`.
- Check it worked: average tool calls per tool-using message above 1.0. If it is exactly 1.0, nothing ran in parallel.
- An example from your own work: a read-only set and a guard that keeps any turn with a side-effect tool sequential.

**A common weak answer**

"Use `asyncio.gather` for all the tools." It ignores side effects and ordering, says nothing about the result message format, and gives no way to check that the model made parallel calls.

---

## Question 4 — Where does batch processing fit, and where doesn't it?

**A strong answer contains**

- All usage at 50% of standard prices, asynchronous, most batches finish in under an hour, expire after 24 hours, results available for 29 days.
- It fits evaluation runs and bulk jobs where every request is known in advance and nobody is waiting. It does not fit an interactive agent loop, because each step needs the previous answer.
- Shape: `custom_id` (unique, matching the allowed pattern) and `params`. Not allowed: `stream`, `speed`, `fallbacks`, `max_tokens` of 0.
- Errors appear only when the batch ends, so test one request through the normal Messages API first.
- Four result types: succeeded, errored (fix or retry), canceled, expired. Only succeeded is billed. Read `request_counts`.
- Batch is not ZDR-eligible, and it stacks with caching (use the 1-hour cache for shared context).

**A common weak answer**

"Batch is half the price so I'd use it for everything." It forgets the waiting time, the interactive loop, the late validation and the data-retention limit.

---

## Question 5 — You trim the context and also use caching. What can go wrong?

**A strong answer contains**

- Trimming at the source (return fewer fields from your own tool) comes first. It does not alter the prefix after the fact.
- Context editing (beta) clears old tool results on the server. It changes the history, so cached prefixes are invalidated. The docs advise `clear_at_least` so each clearing is worth the lost cache.
- The default trigger is 100,000 input tokens, so a small agent may see no clearing. Evidence of an edit: `context_management.applied_edits`.
- Trimming can drop information the agent still needs, so a quality check is required. `exclude_tools` protects results that must stay.
- One optimisation can cancel another, which is the reason to change one thing at a time. The docs also point to server-side compaction for most long conversations.
- Ask for length in sentences, not with a small `max_tokens`, which cuts off mid-sentence.

**A common weak answer**

"Just clear old messages to save tokens." It does not mention the clash with caching, the trigger, the risk of dropping needed information or the quality check.

---

## Senior-level questions (added 2026-11, deepening)

These four go beyond the first five. Answer them the same way, and use your lab steps 13 to 18 and Part E of the exercise as examples. Quote only numbers you measured or numbers from the lesson, and say which they are.

---

## Question 6 (senior) — "Run 50 independent questions against one cached 4,000-token prefix, fast, without hitting rate limits. Design it."

**A strong answer contains**

- One async client, one `asyncio.run` at the entry point, `await` everywhere inside.
- Warm the cache first: a cache entry is readable only after the first response starts, so send one request, wait, then fan out. Otherwise each of the concurrent calls pays the write price (a cold burst).
- A semaphore for concurrency. Start small (for example 5), raise it while watching 429s and the `anthropic-ratelimit-*-remaining` headers. The token bucket refills continuously, so a short burst can get a 429 even under the average.
- Size from tokens, not only requests: `input_tokens` and `cache_creation_input_tokens` count toward ITPM, `cache_read_input_tokens` does not. A warm prefix raises effective throughput (the docs' example: 2,000,000 ITPM at 80 percent hits is about 10,000,000 total input). A cold prefix can be limited by ITPM long before RPM.
- Failure handling: the SDK already retries (default 2 retries, honouring `retry-after`), so add a semaphore and a total time budget and do not stack a second retry loop. `gather(..., return_exceptions=True)` keeps failures in the list; `TaskGroup` if one failure should cancel the rest.
- `ramp_limit_exceeded`: wait at least `retry-after`, hold traffic at the level that works, raise by one step a minute, spread requests evenly. A spend-cap 429 has no `retry-after`; stop, retrying does not help.
- It costs N times one call; if nobody waits, a batch (50 percent, no ramp limits) may beat a fan-out. Measure it.

**A common weak answer**

"Use `asyncio.gather` on all 50 calls." No cache warming, no concurrency limit, no token-based sizing, failures hidden or fatal, and no cost view.

---

## Question 7 (senior) — "A long-running agent's context keeps growing. What are your options, and how do you decide between them?"

**A strong answer contains**

- Three paths. Trim at the source (return fewer fields from your own tool); context editing (`clear_tool_uses_20250919`, and `clear_thinking_20251015` for thinking blocks); compaction (a server-written summary, on demand or at a threshold).
- What each removes and costs. Source trimming changes nothing after the fact. Context editing clears old tool results at no extra step but the cleared content is gone. Compaction adds a billed sampling step and loses whatever the summary omits (images, documents and fetched URLs are lost).
- Cache effects. Clearing tool results or thinking breaks the cached prefix where it acts (`clear_at_least` so each clearing is worth it); compaction breaks the messages prefix once; keep a breakpoint at the end of the system prompt. Context editing's default trigger is 100,000 input tokens, so a small agent sees nothing.
- The docs recommend compaction as the primary strategy for most long conversations and context editing for finer control. Both are beta behind headers: Emerging.
- Measurement: run the same long task three ways, sum total billed tokens (for compaction, sum `usage.iterations`, not the top-level fields), and run the 9.x eval set. `count_tokens` can preview the effect of context edits without a billed call.
- On-demand swap rules: block first and unchanged, remove exactly the summarised messages, exactly one block on later requests; check `stop_reason` because a missing summary returns 200.

**A common weak answer**

"Summarise old messages with the model." It names no mechanism or parameter, ignores the extra billed call, the cache break and lost images, and proposes no quality check.

---

## Question 8 (senior) — "Your cache hit rate fell after a deploy. How do you find the cause and stop it recurring?"

**A strong answer contains**

- Hit rate is `cache_read / (cache_read + cache_creation + input)`, tracked per prompt template next to dollars. The Console usage page also charts the cache rate.
- Turn on cache diagnostics (`diagnostics={"previous_message_id": ...}`) and read `cache_miss_reason`: `tools_changed`, `system_changed`, `messages_changed`, `model_changed`. Only the earliest divergence is reported.
- Typical causes: a timestamp or ID before the breakpoint, an edited tool description, a changed `tool_choice` or `disable_parallel_tool_use`, re-serialised history, toggled web search or citations, a changed thinking configuration, a changed `effort`, a router or fast-mode fallback that switched model or speed.
- Prevention: stable content first (tools, system), breakpoint on the last stable block, volatile content after it; pin model, speed, effort and thinking setting for the life of a cached conversation; route per conversation, not per request; alert on the hit rate; a test that sends two requests and asserts the prefix is identical.
- Honest limit: diagnostics fingerprints expire after a short time and are scoped to the workspace, so compare consecutive turns.

**A common weak answer**

"The cache must have expired, so I'd raise the TTL." It skips the measurement, cannot name a miss reason, and does not see that a changed prefix is not fixed by a longer TTL.

---

## Question 9 (senior) — "Your manager wants fast mode, a Priority Tier commitment and a semantic response cache. What do you say?"

**A strong answer contains**

- Fast mode: `speed="fast"`, up to 2.5x output tokens per second at premium price (2x on Opus 5.5), benefit is OTPS and not time to first token. Not available in a batch. A fallback to standard speed is a cache miss. Opus 4.8 support ends November 30, 2026. Measure OTPS and wall-clock; it mainly helps long outputs.
- Priority Tier is legacy: commitments are no longer sold and it is not supported on current models. Do not plan around it.
- A semantic cache has no official source in this course. It is team judgement: exact-match caches keyed on a hash of the full normalised request are safe and save 100 percent of a repeat call; a similarity cache can return a wrong answer for a near-duplicate, so measure the false-hit rate first; never share entries across users or tenants.
- Frame it as measure, change one thing, re-measure, and say plainly what you could not verify.

**A common weak answer**

"Fast mode makes everything faster, so turn it on." It misses the cost, that TTFT does not improve, the cache miss on fallback, and says nothing about the legacy tier or about the risks of a semantic cache.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
