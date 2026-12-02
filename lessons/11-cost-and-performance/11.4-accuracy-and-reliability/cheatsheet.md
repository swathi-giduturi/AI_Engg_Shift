# 11.4 Cheat sheet: Improving accuracy and reliability from evaluation results

**What it is:** take a failing evaluation result, find the cause by reading transcripts, change one thing (tool description or prompt, retry, or fallback), and show the measured gain with cost and latency in the same table.

**Maturity:** core method **Established**. Tool descriptions, SDK retries, `is_error` results: documented and stable. Server-side `fallbacks` on refusal: beta, so **Emerging**. Fallbacks for overload or wrong answers: team advice only. Code in the lesson is "not run by the content team". Re-check model names, prices and API version before use.

## 1. Key terms

| Term | Meaning |
|---|---|
| Task / trial / grader | One test / one attempt at it / code or model that scores a trial |
| Transcript (trajectory) | Full record of one trial |
| Accuracy | When a trial finishes, is the answer right? |
| Reliability | Same behaviour every time, and the trial finishes at all |
| Fair failure | Clear what the agent got wrong and why |
| pass@k | Chance of at least one success in k tries (rises with k) |
| pass^k | Chance all k trials succeed (falls with k); the reliability number |
| Reference solution | Known-good answer that passes all graders; proves task is solvable |
| Experiment | One hypothesis, one change, one before-and-after measurement |
| Transient failure | Temporary; may pass on a second attempt (network drop, busy server) |
| Exponential backoff | Each retry wait is longer than the last (0.5 s up to 8 s in the SDK) |
| Tool-level retry | Model calls the tool again after an `is_error` result (a full extra model call) |
| Fallback | Second path when the main path fails (other model, cached answer, honest "could not do this") |
| Cost surprise | Cost or latency rise you did not measure before shipping |
| Regression suite / saturated | Graduated passing evals kept as a guard / agent passes all solvable tasks, so write harder ones |

## 2. How it works

1. Save a baseline: pass rate per task, pass^k, cost per task, latency. Freeze task set and grader.
2. Read transcripts and grades from many trials (failed and some passed).
3. Check each failure is fair: grading bug, harness constraint (e.g. low turn limit), ambiguous task. 0% on a task across many trials is most often a broken task. Fix that first and re-run the baseline.
4. Label and count failure categories (9.4 method). Pick the biggest.
5. Write one hypothesis: cause plus the number you expect to move.
6. Match failure to fix: wrong or invalid tool call -> description or prompt line; call failed (timeout, 429, 5xx) -> retry or timeout settings; main path cannot succeed -> fallback.
7. Make the one change. Re-run: same tasks, same trials, same grader.
8. Compare pass rate, pass^k, cost per task, latency, per task (not only the average).
9. Keep if the target moved and cost is acceptable; otherwise revert. Log either way. Repeat with the next category.

Core rule: **a retry cannot fix a wrong answer, only a failed call.**

## 3. Syntax and commands

Client retry and timeout (lesson example; `60.0` is the author's value):
```python
client = anthropic.Anthropic(max_retries=2, timeout=60.0)
# per request: client.with_options(max_retries=5).messages.create(...)
# timeout forms: Anthropic(timeout=20.0) / client.with_options(timeout=5.0)
```

Catch errors, most specific first:
```python
except anthropic.EnforcedSpendLimitReachedError as e:
    print("Monthly spend cap reached:", e.api_message)
except anthropic.RateLimitError as e:
    print("Rate limited. Request ID:", e.request_id)
except anthropic.APIConnectionError:   # includes APITimeoutError
    print("Connection failed")
except anthropic.APIStatusError as e:  # status_code, type, request_id
    print(e.status_code, e.type, e.request_id)
```

Tool error result:
```json
{"type": "tool_result", "tool_use_id": "toolu_01A09q90qw90lq917835lq9",
 "content": "Error: Missing required 'location' parameter", "is_error": true}
```

Cap tool-level retries (learning prototype fragment from the lesson, not run by the content team):
```python
MAX_TOOL_ERRORS = 3   # our cap; choose your own
tool_errors = 0

# inside the loop, in the except branch that builds an is_error result:
#     tool_errors += 1
# after appending the tool results:
#     if tool_errors >= MAX_TOOL_ERRORS:
#         break   # then report "stopped: too many tool errors"
```

Tool definition fields: `name`, `description`, `input_schema`, optional `input_examples`, `strict: true` (with `"additionalProperties": false`).

Refusal check: `stop_reason == "refusal"`; `stop_details` has `category`, `explanation`, `recommended_model`. Server-side fallback: `fallbacks: "default"` plus beta header `server-side-fallback-2026-07-01`. Fallback served if `usage.iterations` has `type == "fallback_message"` and `stop_reason != "refusal"`.

Other: `message.usage` (cost from tokens), `export ANTHROPIC_LOG=debug`, `pip install anthropic`, `ANTHROPIC_API_KEY`.

## 4. Decision rules

- Use a **description fix** when transcripts show invalid or wrong parameters or wrong tool; not when the model already uses the tool correctly.
- Add **`input_examples`** for complex or format-sensitive inputs, only after the description is improved.
- Use **`strict: true`** for input shape; not when the value is wrong but well-shaped.
- Use **retries** for transient failures (connection, 408, 429 with `retry-after`, 5xx, 529); not for 400, 401, 403 or a spend-cap 429 (team advice).
- Use **actionable error messages plus a cap** for tool-level retries; not unbounded.
- Use a **fallback** only if you count it separately (triggers, accuracy, cost); not to hide 400/401/403 bugs.
- Use **`tool_choice: auto`** with better descriptions; not `any`/`tool` on Sonnet 5.5 or Opus 5.5 (400 error).
- Fix the **task or grader** first when a task is at 0% or an answer looks right but is marked wrong; not the agent.
- Do not parse `explanation`; display it. For `reasoning_extraction`, change the prompt (ask for a short explanation or evidence).

## 5. Common mistakes

- Several changes at once -> revert to baseline, one change per experiment, one log row each.
- Fixing the agent when grader or task is broken -> fix them first; write a reference solution.
- Looking only at the score -> read transcripts before the hypothesis.
- One run vs one run -> multiple trials, per-task results, repeat the run; report pass^k.
- Changing task set or grader between runs -> freeze; re-run baseline if grader changes.
- Expecting retries to raise accuracy -> check finished-trial pass rate; retries only fix failed calls.
- Retrying errors that never succeed -> raise 400/401/403; stop the run on spend-cap 429.
- Broad `except` first -> order most specific to broadest.
- Accuracy without cost -> add cost per task and latency to the same table.
- No cap on tool-level retries -> cap tool errors per trial, make errors actionable.
- Fallback hides the failure rate -> report rate over all trials, finished-trial rate and fallback count.
- Default timeout in a loop -> lower `timeout` and `max_retries` together, on purpose.
- Forcing a tool with `tool_choice` -> use `auto`; changing it also invalidates cached message blocks.

## 6. Numbers and limits

- 75% per trial -> about 42% for 3 of 3 (0.75^3). (evals article)
- SDK: 2 retries (3 attempts), `max_retries=0` disables; backoff 0.5 to 8 s; retries 408, 409, 429, 500+ and connection errors/timeouts. (errors page)
- Default timeout 10 minutes; worst case about 3 x 10 = 30 minutes per call plus backoff (lesson's arithmetic).
- Description: at least 3 to 4 sentences. (define-tools)
- `input_examples`: about 100 input tokens flat, about 200 nested, every request. (define-tools)
- Tool-use system prompt: 286 tokens for Sonnet 5.5 with `auto`/`none`. (pricing)
- Sonnet 5.5: $2 per MTok input, $10 output. Cost = (in x $2 + out x $10) / 1,000,000. (pricing)
- Run cost = trials x tasks x turns. A before/after comparison is at least two full runs.
- Concise vs detailed tool response: 72 vs 206 tokens (writing-tools article, read via summary only).
- Versions recorded 2026-11-25: `anthropic` 2.14.0, Python 3.10+, API header `2026-10-21`. Re-check.

## 7. Interview one-liners

- **Agent passes 60%. First step?** Read transcripts, rule out grader bug, harness limit and ambiguous task, count failure categories, write one hypothesis.
- **How do you prove a change helped?** One change, frozen tasks/grader/trial count, several trials, per-task results, repeat the run, accuracy plus cost plus latency in one table.
- **Model passes wrong values to a tool?** Improve the description first (what, when/when not, parameters, caveats), then `input_examples`, then `strict: true`, with actionable errors. Measure the token cost.
- **"Raise `max_retries` for accuracy"?** Disagree: retries fix failed calls, not wrong answers, and multiply cost and latency. Never retry 400/401/403 or spend-cap 429.
- **How can a fallback flatter your numbers?** Quietly absorbed failures keep the dashboard green. Count triggers, accuracy and cost separately; report all-trials and finished-trials rates.

## 8. Self-check questions (lesson section 9)

1. Agent passes 60% of trials: what do you read, which three causes besides a weak agent must you rule out, and what does 0% across many trials usually mean?
2. A colleague raised `max_retries` from 2 to 5 for accuracy: what can and cannot a retry fix, which errors are never retried, and what happens to worst-case cost and latency?
3. One description rewrite raised the pass rate: what else must be in the results table, where does the extra cost come from, and why change only one thing?

## 8b. Added 2026-11, deepening: key new facts

**Prompt fixes** (prompting best-practices page): be clear and direct (colleague test); give the reason behind a rule; 3 to 5 examples in `<example>` tags; XML tags to separate instruction, context, input; say what to do, not what not to do; "Change this function" acts, "Can you suggest changes" only suggests; soften "CRITICAL: You MUST" (newer models over-trigger); long docs on top, query at the end. Prefilled assistant turns return 400 on Claude 4.6+. Model-specific tips: re-check on your own evals.

**Status codes with no retry advice:** 402 check billing in Console; 404 check path and IDs; 413 shrink the request (Messages API 128 MB, Batch 256 MB, Files 500 MB). Not in the SDK retry list. 409 "Resolve the conflict, then retry". 500: retry unless `x-should-retry` is `false`.

**Python exception classes:** `BadRequestError` 400, `AuthenticationError` 401, `PermissionDeniedError` 403, `NotFoundError` 404, `ConflictError` 409, `ContentTooLargeError` 413, `UnprocessableEntityError` 422, `RateLimitError` 429 (also catches `EnforcedSpendLimitReachedError`), `GatewayTimeoutError` 504, `OverloadedError` 529, `InternalServerError` 5xx, `APIStatusError` any error, `APITimeoutError`, `APIConnectionError`. Matching is by status and code, not `error.type`. For 402 catch `APIStatusError` and read `status_code`. Unknown `error_code`: handle by `type` or status.

**Rate limits:** RPM, ITPM, OTPM; token bucket, so bursts trip limits; cached reads do not count toward ITPM. `ramp_limit_exceeded` (429): wait `retry-after`, raise traffic at most one step per minute; Batches API has no ramp limits. Spend caps: Start $500, Build $1,000, Scale $200,000 per month; the 429 has no `retry-after`; set your own limit below it (a self-set limit gives 400).

**Backoff and budgets:** retries amplify overload (nested retries multiply, about 243x in AWS's example); add jitter; limit retries with a token bucket; pick timeouts from a latency percentile (for example p99.9 for 0.1% false timeouts). Agent SDK: `max_turns`, `max_budget_usd` (estimate can overshoot, leave headroom), `fallback_model` (which failures trigger it: not documented).

**Retry budget and client-side ramp (lesson 6i, our code; AWS idea and rate-limits page):** `RetryBudget(capacity, refill_per_s)` with `try_spend()`; only retries spend a token; empty bucket means stop retrying and fall back, and count it. One bucket per model (a shared one lets a sick model starve a healthy one). Keep `refill_per_s` x 60 well below your RPM. The rate-limits page's token bucket is server-side, a different thing. For evaluation traffic, cap trials in flight and raise the cap by at most one step per minute (step size is ours). The page defines the ramp limit as your recent peak per-minute token usage plus a step; the error message usually states the step, so read it there. The limit is in tokens, so an in-flight cap is only a stand-in; trials of very different token sizes can still break it. On `ramp_limit_exceeded` wait `retry-after`, drop one step, hold.

**Circuit breaker:** Closed (count failures) -> Open (fail fast, return fallback or cached answer) -> Half-Open (few trial calls; success closes, failure reopens). Do not retry while open. Hard to test; test the open state. Ladder (team advice): retry same model, other model, cached/default answer, "could not do this" plus human. Count each rung.

**Idempotency:** writes are unsafe to retry without it. Key made once per tool call (UUID), reused on retry, first result stored (Stripe pattern: up to 255 chars, 24 h pruning, parameter mismatch is an error). No Anthropic idempotency key was found for the Messages API.

**Invalid output:** strict schemas still fail on `refusal`, `max_tokens` and enum casing; unsupported schema features give 400 (no `oneOf`, recursion, `minimum`; 20 strict tools, 24 optional params, 16 union params). `client.messages.parse(..., output_format=Model)` gives `parsed_output`. Validate-then-re-ask: one or two re-asks, count them as retries (team advice).

**Stop reasons (200, not errors):** `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded`. Empty 2 to 3 token reply: change the request, do not just retry. Refusal `category`: `cyber`, `general_harms` not billed before output; `bio`, `frontier_llm`, `reasoning_extraction` billed.

**Streaming errors:** error event mid-stream arrives as `APIStatusError` with status 200 or none, SDK does not retry, check `e.type`. Silent drop is `httpx2.TransportError`. Resume: 4.5 and earlier assistant prefix; 4.6+ user message "Your previous response was interrupted...". Tool and thinking blocks cannot be partially recovered. Discard a refused stream.

**Statistics:** report SEM; 95% CI = mean +/- 1.96 x SEM; compare before/after per task as pairs. Rough pass-rate SEM sqrt(p(1-p)/n) (our application). 10 tasks x 3 trials gives a wide interval; repeat the run.

**LLM judge:** isolated judge per dimension, clear rubric, an "Unknown" option, a different model from the generator, calibrate on 20 to 30 hand-graded outputs.

**Regression gate:** regression evals near 100% pass; run in CI on every agent or model change; fail on pass rate or cost past a tolerance set in advance (mechanics: 13.10).

**Reliability metrics:** SLI (measure), SLO (target), SLA (contract); error budget; start loose, tighten. Track error rate by `error.type`, 429/529 share, fallback rate (`usage.iterations` with `type == "fallback_message"`), retries per request, p95 latency, cost per request, `request_id` of every failure.

**Could not verify:** Messages API idempotency key; Agent SDK `fallback_model` triggers; fallback on 529 or timeout from Anthropic; alert thresholds; full error-code list.

## 9. Links

- Demystifying evals for AI agents: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Define tools: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
- Claude API errors: https://platform.claude.com/docs/en/api/errors
- Rate limits: https://platform.claude.com/docs/en/api/rate-limits
- Prompting best practices: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Circuit Breaker pattern: https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
- Timeouts, retries and backoff with jitter: https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
- Idempotent requests (Stripe): https://docs.stripe.com/api/idempotent_requests
- Adding error bars to evals: https://www.anthropic.com/research/statistical-approach-to-model-evals
- Stop reasons: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
- Structured outputs: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Streaming: https://platform.claude.com/docs/en/build-with-claude/streaming
- SRE book, SLOs: https://sre.google/sre-book/service-level-objectives/
