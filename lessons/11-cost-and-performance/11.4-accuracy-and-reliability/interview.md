# 11.4 Interview questions — improving accuracy and reliability from evaluation results

Nine questions an interviewer may ask for an agent engineering role: five core ones, then four senior-level ones added 2026-11 (deepening). They map to JD lines R6 (build evaluation harnesses and iterate on results) and R8 (monitor, debug failures and drive continuous improvement).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Use your own lab and exercise as the example where you can: "in my order-status agent I ..." is stronger than a general statement.

---

## Question 1 — Your agent passes 60% of its evaluation. What do you do first?

**A strong answer contains**

- Read the transcripts and grades from many trials before changing anything.
- Ask whether each failure is fair. Rule out a grading bug, a harness constraint (such as a turn limit) and an ambiguous task. A task at 0% across many trials is most often a broken task.
- Use a reference solution to show that a task is solvable and the grader agrees with a correct answer.
- Label failures by category and count them. Pick the biggest category.
- Write one hypothesis that names a cause and the number expected to move.
- A real example, such as finding a case-sensitive grader bug before the baseline.

**A common weak answer**

"I'd improve the prompt and try a better model." This skips diagnosis, changes things at random and cannot say what helped.

---

## Question 2 — How do you prove that a change made the agent better?

**A strong answer contains**

- One change per experiment. The task set, the grader and the number of trials are frozen before and after.
- Several trials per task, because output varies. pass@k for "one success is enough", pass^k for consistency. The 75% per trial becomes about 42% for 3 of 3.
- Per-task results, not only the average, to catch regressions.
- Repeat the run to see the noise. A small gain on few trials may be chance.
- Accuracy, cost per task and latency in one table. A log row for each change, including reverted ones.
- Note that trials that fail from one shared limit are not independent.

**A common weak answer**

"I ran it again and it worked." One run against one run is not evidence. This answer has no baseline, no trial count and no mention of cost.

---

## Question 3 — The model keeps passing the wrong value to a tool. What do you try, in what order, and what does it cost?

**A strong answer contains**

- The model sees only the tool definition, so the description is the first suspect. The docs call detailed descriptions the most important factor in tool performance.
- Four parts: what the tool does, when to use it and when not to, what each parameter means, caveats. At least 3 to 4 sentences.
- Then `input_examples` for format-sensitive inputs (each is about 100 to 200 input tokens), then `strict: true` for the shape of inputs. Strict mode cannot make a well-shaped wrong value right.
- Make error messages actionable: say what went wrong and what to try next.
- Cost: the `tools` parameter counts as input tokens on every request, so every added word is paid for on every call. Measure it.
- Do not force a tool with `tool_choice` set to `any` or `tool` as the fix: on Claude Sonnet 5.5 these return a 400, and changing `tool_choice` invalidates cached message blocks.

**A common weak answer**

"I'd add a line to the system prompt, or force the tool with `tool_choice`." This leaves a one-line description alone, ignores the cost of each choice and may not work on the model in use.

---

## Question 4 — A teammate says "just raise `max_retries`" to make the agent more accurate. Do you agree?

**A strong answer contains**

- A retry fixes a failed call, not a wrong answer. It cannot move accuracy of finished trials. It can raise the share of trials that finish.
- The SDK already retries twice (three attempts), with `retry-after` or exponential backoff from 0.5 to 8 seconds, for connection errors, timeouts, 408, 409, 429 and 5xx.
- Never retry 400, 401, 403 or the spend-cap 429 (`enforced_spend_limit_reached`, caught before `RateLimitError`). They will fail again.
- Retries multiply cost and latency. With defaults, one request can take three attempts of up to 10 minutes each, and the team advice is to lower `timeout` and `max_retries` together and on purpose. (Team advice; our arithmetic: attempts x timeout.)
- Separate tool-level retries: after an `is_error` result the model may call again. Cap them and make the error actionable.
- How to test the claim: measure pass rate of finished trials and the count of trials lost to API errors, before and after.

**A common weak answer**

"More retries means more chances to get it right, so yes." This confuses a failed call with a wrong answer and ignores cost, latency and errors that never succeed.

---

## Question 5 — What is a fallback, and how can it make your numbers look better than they are?

**A strong answer contains**

- A fallback is a second path when the main path fails: a cheaper or different model, a cached answer, or an honest "I could not do this" with a handoff. (Team advice. Model-fallback features should be checked in the official docs before use.)
- The danger: it hides the main failure rate. If 20% of trials quietly take the fallback, a dashboard can still look green.
- Measure it separately: how often it triggers, its accuracy, its cost.
- Report the rate over all trials, and the rate over finished trials, next to the fallback count.
- Do not use a fallback to hide a bug: 400, 401 and 403 should be raised, not hidden.
- A concrete example: a harness that dropped fallback trials from the denominator and reported 100%.

**A common weak answer**

"A fallback makes the system more robust, so you add one everywhere." This gives no measurement, no cost view and no mention of what it hides.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 — Design the reliability layer for an agent that calls Claude in production. What goes in, in what order, and what do you count?

**A strong answer contains**

- An order of defences, and why: a per-model circuit breaker first (skip a dependency that keeps failing instead of waiting on timeouts); then ONE retry layer (either the SDK's `max_retries` with its backoff and `retry-after` handling, or your own `call_with_budget` with a retry budget and `max_retries=0`; the budget attaches to that one layer); a `stop_reason` check on every HTTP 200; output validation; then a fallback ladder (retry same model for transient errors, another model, a cached or default answer with the user told, an honest "could not do this" with a human handoff). The ladder is team advice built from sourced pieces, and the answer should say so.
- Retry at one layer only: never stack the SDK's retries under a second retry loop or budget. Nested retries multiply load (AWS: three retries at five layers is about 243 times), and retries make an overload worse. Use jitter, a cap and a total time budget.
- Non-retryable list: 400, 401, 403 and the spend-cap 429 (`enforced_spend_limit_reached`, caught before `RateLimitError`). Stop the run, raise the bug.
- Stop reasons are successes: `refusal` (discard output, `stop_details`, fallback), `max_tokens` (higher limit), `pause_turn`, empty responses (change the request, do not retry unchanged).
- What to count so a fallback cannot hide failures: error rate by `error.type`, share of 429 and 529, fallback rate per rung, retries per request, p95 latency, cost per request, and the `request_id` of every failed call. Thresholds are a team choice and no source gives numbers; start loose and tighten (SLO and error budget idea).
- Honesty about the unverified: which failures trigger the Agent SDK `fallback_model` is not stated; no Anthropic page documents automatic fallback on a 529 or timeout; no Messages API idempotency key was found.

**A common weak answer**

"Wrap the call in try/except with retries three times and fall back to a smaller model." No ordering, retries at every layer, no list of what not to retry, no stop-reason handling, nothing counted, and no mention of cost.

---

## Question 7 — Your fix lifted the pass rate from 63% to 90% on 10 tasks x 3 trials. How sure are you, and what would you do before shipping?

**A strong answer contains**

- Thirty trials is small. A rise of 8 trials may be real, but give an error bar, not two percentages.
- The data is paired (same tasks before and after): compare per task, then use the mean of the differences, the standard error of the mean, and a 95% interval of mean plus or minus 1.96 x SEM, as in Anthropic's statistics article. Say that the article gives the SEM and paired-difference advice and that applying `stdev / sqrt(n)` to 10 tasks is your own rough use.
- The interval will be wide (for the made-up data, about 8 to 46 points). Repeat the run, add tasks or trials, and compare two identical runs to measure noise. Trials that share an environment limit are not independent.
- Check for regressions per task, and put cost per task and latency in the same table. A rise in cost above a tolerance chosen in advance is a fail even with a gain.
- If an LLM judge graded, calibrate it: clear rubric, one dimension per judge, an Unknown option, a different model from the one under test, and an agreement rate against 20 to 30 hand-graded outputs. A judge bug is a grading bug.
- Put the improved tasks into a frozen regression suite that runs on every prompt, tool or model change, with a tolerance on pass rate and cost per task. CI mechanics belong to a later topic; say so.

**A common weak answer**

"It went from 63% to 90%, so it works. I ran it twice and it looked the same." No pairing, no interval, no per-task view, no cost, and "looked the same" is not a measurement.

---

## Question 8 — An agent retried a tool call after a timeout and a customer was charged twice. What happened, and how do you make retries safe?

**A strong answer contains**

- The timeout hid a success: the first call may have finished and only the reply was lost. APIs with side effects are not safe to retry unless they provide idempotency (AWS).
- Two sources of retries in an agent: the SDK retries a failed request, and after an `is_error` result the model may call the tool again with a new `tool_use` block.
- The fix: an idempotency key made once per tool call and reused on every retry (a V4 UUID or similar), the tool stores the first result against the key and returns it on a repeat. Stripe's rules as a pattern: keys on POST, none needed on GET and DELETE, first result saved even if it was a 500, parameters compared on reuse, keys pruned after at least 24 hours. A key made inside the retry loop defeats it.
- A read-only tool needs no key. Cap tool-level retries and make errors actionable.
- Say plainly that no opened Anthropic page documents an idempotency key for the Messages API, so the protection belongs on your own tools.
- A model call is not a side-effect tool, but a duplicated call still costs money, which is why retries are budgeted.

**A common weak answer**

"Add a lock, or lower the retry count to one." A lower count only shrinks the window. A lock in one process does not survive a lost reply, and the answer never names a key, who makes it or what is stored.

---

## Question 9 — Your evaluation run starts returning 429s. How do you tell the three causes apart, and what do you do for each?

**A strong answer contains**

- Spend cap: a 429 with no `retry-after`, error code `enforced_spend_limit_reached`, SDK class `EnforcedSpendLimitReachedError` (caught before `RateLimitError`). Retrying, including the SDK's own retries, fails until access resumes (00:00 UTC on the first of the next month). Stop the run and raise the limit or wait. A limit you set yourself is a 400 `invalid_request_error`, not a 429. Set your own limit below the tier cap before a repeated-trial run.
- Ordinary rate limit: RPM, ITPM or OTPM exceeded under a token bucket that refills continuously, so short bursts trip it even at a low average rate. Wait the `retry-after` seconds; read the `anthropic-ratelimit-*` headers; cached reads do not count toward ITPM.
- Ramp limit: a sharp rise in usage gives a 429 with `error.details.error_code` of `ramp_limit_exceeded` even under ITPM and OTPM. Hold traffic where requests succeed and raise it by at most one step per minute (the rate-limits page says the error message usually states the current ramp limit and the step, so read them from there; the step varies by model and can change); start bulk jobs low and spread them out; the Batches API is not subject to ramp limits.
- For an evaluation: do not fire all trials at once, and treat trials that failed from one shared limit as not independent. Report them as `api_error` and count them separately from wrong answers.
- Handle by `error.details.error_code` when present, and by type or status when a code is unknown, because the set of codes can grow. Say that the full code list was not verified.

**A common weak answer**

"Add exponential backoff and retry until it works." That never ends for a spend cap, ignores ramp limits, and hides which cause it was.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
