# Review — 2.4 Errors, retries and rate limits

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 3
- Open items: 6 (Blockers: 0)
- New problems from the fixes: No new contradictions. One Minor leftover: cheatsheet.md line 199 still gives the pre-flight call as count_tokens(model=..., messages=[...]).input_tokens, with no tools or system. That is out of step with the fixed lesson 3.16 and Part 10 and with resources fact 60a, which say to pass the same tools and system as the real request. Possible fix: add 'tools=..., system=...' to that line. I re-checked the token-counting page (https://platform.claude.com/docs/en/build-with-claude/token-counting). It matches resources fact 60a and the lesson's quotes: the endpoint accepts system prompts and tools; the Python samples show tools= and system=; 'Token counting supports client tools and the advisor tool. Requests that include other server tools return an error.'; the count is an estimate; counting is free; the Start tier gets 5,000 RPM.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/quiz.md: Answer 12 presents 'tool_use block id or a business key' as equal choices for a write tool such as send_invoice. Lesson 3.11, and resources.md section 7 as now edited, say a block-id key does not catch a model re-issue, which arrives with a new tool_use id. FIX: Reword: 'for a write tool, build the key from business fields (for example the invoice number); the tool_use id only catches a replay of the same block'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md: Section 6, run_bulk worker() catches only RetriesExhausted and anthropic.APIError. A TimeoutError raised by asyncio.timeout in acall_with_retry escapes and aborts gather. Also, requests_bucket.slow_down is monkey-patched and never restored. FIX: Add 'except TimeoutError as exc: failed[i] = exc' in worker(), restore requests_bucket.slow_down in a finally block, or add a bullet that names both limits.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md: Part 5 has the comment 'DEADLINE = 120.0  # seconds for the whole job'. The asyncio.timeout actually bounds one logical call, not the whole job, so the comment mixes two scopes. FIX: Change the comment to 'seconds for all attempts of one call: our choice'. Add a sentence saying that a whole-job deadline wraps the loop or the run_bulk call in its own asyncio.timeout.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md: Section 2 lists 1.4 Async as a prerequisite, but the 2.4 row in curriculum/TOPICS.md lists only 2.2 and 1.5. FIX: Add 1.4 to the TOPICS.md row as an optional prerequisite, or mark it 'optional' in section 2.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lab.md: Step 0, item 7 quotes the section title 'Setting your own spend limit', which is not recorded in resources.md (facts 17 and 42 do not name it). FIX: Record the section name in resources.md fact 17 or 42, or drop the quoted title and cite fact 17.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lab.md: Step 20 'Why' bullet ('a refusal may carry no details at all in your fake') could suggest that a real refusal may lack stop_details. The refusals page says stop_details is always present, though category and explanation can be null. FIX: Add the quote to resources.md fact 46. In the lab, say the bare case is only defensive coding for the fake.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 9 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 24 run, 17 passed, 3 reported failures before fixes; not run: 4 of 24 blocks were not run. Three need the Claude API (lesson.md Parts 5, 8 and 10, live calls): compile only, all compile OK, and Part 5 also lacks an anthropic import. One is solution.md B.7 fix line, a single indented line, not a file: py_compile fails as expected. No API key was set and no live call was made. code-check.md names no failure blocks, so none were added. Results are appended to code-check.md under "## Deepening run (2026-11-27)" with counts, a failures table and notes. Extra check: the solution.md B.7 one-line fix applied to the order poster gives the expected True, 1, 1.
- Links checked: https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback: matched (categories, 'text is not stable', discarding partial output, billing as of September 2026, the 'returned to you as-is' sentence, recommended_model, Haiku 5.5 with no server-side fallback and no fallback credit, about 1 hour sticky routing, batch refusals returned as 'succeeded'). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python: matched ('exact same interface' appears only under streaming and file uploads, as the lesson says; httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0); DefaultAioHttpClient; to_dict/to_json; count_tokens; the 'Long requests' sentence; DefaultHttpxClient note and TypeError). https://platform.claude.com/docs/en/build-with-claude/context-windows: matched (400 'prompt is too long', model_context_window_exceeded on 4.5+ with the beta header for earlier models, tool definitions count toward the window, compaction 'primary strategy', Sonnet 5.5 1M window with 128k max_tokens, no 413 content). Not checked: https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter, because the fetch tool hit its usage limit, so the AWS quotes (243x, retry token bucket, client errors) were not re-confirmed this round.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — Section 5, Part 10, function too_big (and the while-loop in 3.16 item 4 that calls it): too_big calls client.messages.count_tokens(model=model, messages=messages) with no tools and no system prompt. The same lesson (3.16), resources fact 60 and the context-windows page I opened all say that tool definitions and the system prompt count toward the window. Part 3 sends tools=tools on every request, so the pre-flight check undercounts. The trim loop can then stop early and the real request still gets the 400 'prompt is too long'. This is a new contradiction between the added code and the added text. FIX: Pass the same tools (and any system prompt) that the real request sends, e.g. count_tokens(model=model, messages=messages, tools=tools). First record in resources.md, from the token-counting page (https://platform.claude.com/docs/en/build-with-claude/token-counting), that count_tokens accepts tools and system. If you cannot verify that, add a note saying the count leaves out tool definitions and keep TOKEN_BUDGET well below the window to leave room for them.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/interview.md — Question 7, bullet 'Checkpoint design' ('State what is stored: messages, turn counter, token totals, completed tool-call ids'): This contradicts the 2026-12 fix in lesson 3.19, Part 4 and lab step 16 ('One keying scheme'). There, the done store is keyed by tool_key(block), a business key for write tools, and the lesson says a check on raw tool_use ids makes every write look like it still has to run. The interview model answer teaches the scheme the lesson now calls wrong. FIX: Replace 'completed tool-call ids' with 'the done store of completed write results, keyed by tool_key (a business key for writes, the block id for other tools)'. Add that the replay check is tool_key(block) in done, not block.id.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/resources.md — Section 7, 'Team advice added 2026-11, deepening': the idempotency bullet ('derive an idempotency key from the tool_use block id (stable inside one run) or from a business key') and the checkpoints bullet ('the set of completed tool-call ids'): Two older team-advice lines contradict the 2026-12 fixes in the same file (the line at about 380) and in lesson 3.11 and 3.19. The fixes say block id alone is not enough for write tools, because a model re-issue arrives with a new id, and that the checkpoint stores the tool_key-keyed done store, not raw ids. A later writer who reads the brief gets two answers. FIX: Edit the two bullets to match lesson 3.11 and 3.19. For write tools, use a business key built from every field that makes two writes different; the block id covers only a replay or read-only tools. The checkpoint stores the done dict keyed by tool_key.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/quiz.md — Answer 12 ('build an idempotency key from the tool_use block id or a business key such as an invoice number'): For a write tool like send_invoice, lesson 3.11 now says a block-id key does not catch a model re-issue (new tool_use id), so write tools need a business key. The answer presents the two keys as equal choices. FIX: Reword: 'for a write tool, build the key from business fields (for example the invoice number); the tool_use id only catches a replay of the same block'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — Section 6, 'A bulk driver: run_bulk', worker(): acall_with_retry (Part 5) wraps each call in asyncio.timeout(DEADLINE), so it can raise TimeoutError. worker() catches only RetriesExhausted and anthropic.APIError. A TimeoutError escapes. asyncio.gather then raises it and aborts run_bulk while the other worker tasks keep running. The monkey-patched requests_bucket.slow_down is also never restored. The bullet list below the code mentions the patch shortcut but not the escaping TimeoutError. FIX: Add 'except TimeoutError as exc: failed[i] = exc' (or re-queue through the budget) in worker(). Restore requests_bucket.slow_down = slow in the finally block. Or add a bullet naming both limits.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — Section 5, Part 5, line 'DEADLINE = 120.0     # seconds for the whole job: our choice': The asyncio.timeout in acall_with_retry bounds one logical call (all its attempts and waits), not the whole job. Section 3.17 and mistake 21 talk about a deadline 'for a whole job', and run_bulk gives each item its own 120 s. The comment mixes the two scopes. FIX: Change the comment to 'seconds for all attempts of one call: our choice'. Add one sentence: a deadline for a whole multi-turn job wraps the loop or the run_bulk call in its own asyncio.timeout.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — Section 2 Prerequisites, '1.4 Async code (added 2026-12, fix)': The TOPICS.md row lists prerequisites 2.2 and 1.5 only. The deepened lesson now depends on 1.4 for 3.13, 3.17, Parts 5 and 6, run_bulk and lab steps 18 and 21. The lesson does mark these parts as skippable, but the curriculum row no longer matches. FIX: Either add 1.4 to the 2.4 row in curriculum/TOPICS.md (as an optional prerequisite for the async parts), or keep the row and add 'optional' to the heading in section 2.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lab.md — Step 0, item 7 ('The rate-limits page ("Setting your own spend limit") documents that you can set your own limit'): The section name 'Setting your own spend limit' is not recorded in resources.md. Facts 17 and 42 cover self-set limits but do not name this section. FIX: Record the section name in resources.md fact 17 or 42, or drop the quoted section title and cite fact 17.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lab.md — Step 20, 'Why' bullet on refusals ('a refusal may carry no details at all in your fake'): The refusals-and-fallback page (opened) says 'The stop_details object is always present on a refusal, but its category and explanation fields can be null' and 'Check for stop_reason equal to "refusal" directly.' The 'bare' scenario could leave a learner thinking a real refusal may have no stop_details. FIX: Add the quote to resources.md fact 46. In the lab, say the bare case is only defensive coding for the fake: a real refusal always has stop_details, but category and explanation can be null.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/resources.md. It now has 64 key facts, 4 new code samples (D-G), setup facts and 6 new resources. Added headings are marked "(added 2026-11, deepening)". Section 8 now says SDK jitter was found in the source. No code was run.

Audit bullets (Missing, then Shallow):
- Idempotency of write tools on retry/replay: PARTLY VERIFIED (general principle from AWS and tool_result docs; no documented Messages API idempotency key)
- Fallback to another model on 529 or refusal: VERIFIED (refusal); 529 fallback is NOT an API feature and is only in section 7 advice
- Client-side throttling (semaphore or token bucket): PARTLY VERIFIED (asyncio.Semaphore docs, AWS token-bucket retry budget, Anthropic limits; no official limiter code)
- Circuit breaker / graceful degradation: VERIFIED (Microsoft pattern page; not Anthropic-specific)
- Async retries with AsyncAnthropic and separate httpx timeouts: VERIFIED
- Handling 413/context overflow by trimming: VERIFIED (overflow is a 400 "prompt is too long", not a 413; count_tokens, context editing)
- Checkpoints so long runs can resume: PARTLY VERIFIED (Anthropic harness article for multi-session runs; in-process checkpoint code is advice only)
- Shallow: bulk work with no rate-shaping code: PARTLY VERIFIED (Batch API, rate-limit page and ramp limits verified; shaping code is advice only)
- Shallow: observability limited to print lines: PARTLY VERIFIED (ANTHROPIC_LOG, request_id, SDK middleware, per-request OpenTelemetry span; OTel setup page not opened)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/. I did not run any code.

Closed every audit bullet: idempotency, model fallback and refusals, throttling, circuit breaker, async and timeouts, 413 and context overflow, checkpoints, bulk rate-shaping, observability. That is new sections 3.10-3.19, a full production flow diagram, Parts 4-10, a Batches table, limits, mistakes 13-23, three extra explain-it-back prompts, and sources. The old "not verified" items on jitter, formula and retry-after are replaced with the real material.

Code-check fix: the 3.6 fragment now has its missing import.

Not done: Grep was disabled, so I did not read CODE_CHECK.md. code-check.md showed no other failures.

Gaps still in the brief: an idempotency key, 402/404 retry rules, the middleware request/response fields, and converting SDK blocks for checkpoints.
- Practice Builder: Practice files for topic 2.4 are extended to cover the deepened lesson material. Nothing was run. All new outputs are worked out by hand.

**Not done**
- Grep was disabled and I never found the DEPTH_AUDIT "#### 2.4" section. I mapped the new material to the lesson's added sections 3.10–3.19 and Parts 4–10 instead.
- I did not read `curriculum/CODE_CHECK.md`. `code-check.md` for this folder reported no failures.

**Changed in `/Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/`**
- `lab.md`: offline steps 15–23. I also fixed two stale "not confirmed" sentences, in steps 7 and 9.
- `exercise.md`: Part B, with 45 offline checks.
- `debug.md`: a fourth planted fault, in a separate file.
- `solution.md`: answers for Part B and the fourth fault.
- `rubric.md`: new items and gaps.
- `quiz.md`: questions 11–17.
- `interview.md`: senior questions 6–9.

## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 24 run, 17 passed, 3 reported failures before fixes; not run: 4 of 24 blocks were not run. Three need the Claude API (lesson.md Parts 5, 8 and 10, live calls): compile only, all compile OK, and Part 5 also lacks an anthropic import. One is solution.md B.7 fix line, a single indented line, not a file: py_compile fails as expected. No API key was set and no live call was made. code-check.md names no failure blocks, so none were added. Results are appended to code-check.md under "## Deepening run (2026-11-27)" with counts, a failures table and notes. Extra check: the solution.md B.7 one-line fix applied to the order poster gives the expected True, 1, 1.
- Links checked: 1) https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback: matched. Refusal is a normal response with stop_reason "refusal"; categories cyber, bio, frontier_llm, reasoning_extraction, general_harms; "The text is not stable, so display it rather than parse it"; partial output is discarded; billed before output only for bio, frontier_llm and reasoning_extraction, "as of September 2026"; "A rate limit, overload, or server error on the requested model is returned to you as-is"; recommended_model; Haiku 5.5 has no server-side fallback or credit; BetaRefusalFallbackMiddleware sample with claude-opus-4-8; beta header server-side-fallback-2026-07-01. 2) https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter: matched on the 243x amplification, jitter, token-bucket retry budget, circuit-breaker "modal behavior" and idempotency quotes. Partial mismatch: the page says "client errors" and never says "4xx" (item 1). 3) https://platform.claude.com/docs/en/build-with-claude/context-windows: matched. 400 invalid_request_error "prompt is too long"; model_context_window_exceeded on Claude 4.5 and newer, with the model-context-window-exceeded-2025-08-26 beta header for earlier models; Sonnet 5.5 has a 1M window with up to 128k output; server-side compaction is "the primary strategy"; everything counts toward the window; no 413 or byte-limit content on this page, as resources.md says.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/resources.md — Section 1b, fact 36 (and lesson.md section 3.12, third bullet): The AWS article is quoted as saying "Client errors (4xx) should not be retried with the same request." The page I opened says "client errors should not be retried with the same request because they aren't going to succeed later". It never mentions 4xx. With "(4xx)" added, lesson 3.12 also contradicts lesson 3.3, Part 1 `is_retryable` and the SDK default, which all retry 408, 409 and 429, and those are 4xx codes. So the brief claims something the page does not say, and the lesson ends up contradicting itself. FIX: In fact 36, quote the page's actual sentence and drop "(4xx)". In lesson 3.12, write: "Client errors should not be retried with the same request, because they aren't going to succeed later." Then add one sentence saying that 408, 409 and 429 are 4xx codes the SDK still retries, because they report timing or load, not a bad request (team reading).
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — Section 2 Prerequisites; sections 3.13 and 3.17; Parts 5 and 6 (also lab steps 18 and 21, exercise K3 discussion): The added material relies on async Python (`async def`, `await`, `async with`, `asyncio.run`, `asyncio.gather`, task cancellation, `asyncio.Lock`). Async is taught in topic 1.4, but 1.4 is not in this topic's prerequisite chain: 2.4 needs 2.2 and 1.5; 2.2 needs 2.1 and 1.3; 2.1 needs 1.5, 1.6 and 1.9. The only definition in 3.17 is "An async program can do other work while it waits". So a learner who follows the listed prerequisites meets coroutines and cancellation with no teaching. FIX: In section 2, add "1.4 Async code (needed for sections 3.13 and 3.17, Parts 5 and 6, lab steps 18 and 21)". Alternatively, add a short primer to 3.17 defining coroutine, `await`, event loop, task and cancellation. Either way, mark lab steps 18 and 21 as needing 1.4.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — Section 3.19 Team advice; Part 4 (`tool_key`, `done`); lab.md steps 16 and 16b: Two different keys are used for `done`. Part 4 stores write results under a business key (`create_calendar_event:<title>:<start>`). Section 3.19 says to checkpoint "the set of completed tool-call ids". Lab steps 16 and 16b store `done = {"toolu_1": ...}` and decide what still has to run with `[i for i in asked if i not in state["done"]]`. A learner who joins Part 4 with the step 16 replay check will find every `tool_use` id "still to run", because `done` holds business keys, not ids. FIX: Choose one scheme and say so in 3.19 and Part 4. Either store both keys (for example `done_ids` for replay checks and `done` keyed by business key for writes), or make the replay check call `tool_key(block)` rather than compare raw ids. Then update lab steps 16 and 16b and their expected output to match.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lab.md — Cost section at the top and Step 0: This item is still open from the earlier review. The lab still says "The content team did not check current prices, so we cannot give a figure" and still does not suggest a Console spend limit, although the rate-limits page (already in resources.md) documents self-set spend limits. FIX: Add a Step 0 tip to set a low monthly spend limit in the Console, citing rate-limits, and point out that hitting it returns a 400 (mistake 9). Add a Sonnet 5.5 price per MTok only if it is first recorded with its source in resources.md.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/review.md — Header and Open items 1, 2 and 4: The record is stale. Items 1 (Claude Code workspace 429 exception) and 2 (409 "Resolve the conflict" note) are now fixed in resources.md and lesson.md 3.3, 3.7 and mistake 9. The "Notes from the team" section still says claude-sonnet-5-5 and the jitter formula are unverified, but both are now resolved. FIX: Close items 1, 2 and 4. Update the open-item count and round number. Strike the resolved notes about the model ID and jitter.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — Section 6, "Shaping bulk work"; Part 6: The bulk-work section now points to Part 6's semaphore and bucket and adds the Batches API. However, no code anywhere in the lesson drives a bulk job: fan out N items with a bounded worker pool, ramp the rate up by one step per minute after successes, and share a global retry budget. Ramping up exists only as `speed_up` in exercise K3. Part 6 says "There is no code to speed up again". FIX: Add a short `run_bulk(items)` sketch (learning prototype) that combines `throttled_call`, a `speed_up` step after a run of successes, and a shared retry budget. Cite the rate-limits ramp advice.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — Part 4, bullet "Saving a real transcript": "Pydantic models" is used without being defined, and Pydantic is not among the listed prerequisites. FIX: Add a clause such as "Pydantic models (typed Python objects the SDK uses for responses)", or name the topic where Pydantic is taught.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/resources.md. It now has 64 key facts, 4 new code samples (D-G), setup facts and 6 new resources. Added headings are marked "(added 2026-11, deepening)". Section 8 now says SDK jitter was found in the source. No code was run.

Audit bullets (Missing, then Shallow):
- Idempotency of write tools on retry/replay: PARTLY VERIFIED (general principle from AWS and tool_result docs; no documented Messages API idempotency key)
- Fallback to another model on 529 or refusal: VERIFIED (refusal); 529 fallback is NOT an API feature and is only in section 7 advice
- Client-side throttling (semaphore or token bucket): PARTLY VERIFIED (asyncio.Semaphore docs, AWS token-bucket retry budget, Anthropic limits; no official limiter code)
- Circuit breaker / graceful degradation: VERIFIED (Microsoft pattern page; not Anthropic-specific)
- Async retries with AsyncAnthropic and separate httpx timeouts: VERIFIED
- Handling 413/context overflow by trimming: VERIFIED (overflow is a 400 "prompt is too long", not a 413; count_tokens, context editing)
- Checkpoints so long runs can resume: PARTLY VERIFIED (Anthropic harness article for multi-session runs; in-process checkpoint code is advice only)
- Shallow: bulk work with no rate-shaping code: PARTLY VERIFIED (Batch API, rate-limit page and ramp limits verified; shaping code is advice only)
- Shallow: observability limited to print lines: PARTLY VERIFIED (ANTHROPIC_LOG, request_id, SDK middleware, per-request OpenTelemetry span; OTel setup page not opened)
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/. I did not run any code.

Closed every audit bullet: idempotency, model fallback and refusals, throttling, circuit breaker, async and timeouts, 413 and context overflow, checkpoints, bulk rate-shaping, observability. That is new sections 3.10-3.19, a full production flow diagram, Parts 4-10, a Batches table, limits, mistakes 13-23, three extra explain-it-back prompts, and sources. The old "not verified" items on jitter, formula and retry-after are replaced with the real material.

Code-check fix: the 3.6 fragment now has its missing import.

Not done: Grep was disabled, so I did not read CODE_CHECK.md. code-check.md showed no other failures.

Gaps still in the brief: an idempotency key, 402/404 retry rules, the middleware request/response fields, and converting SDK blocks for checkpoints.
- Practice Builder: Practice files for topic 2.4 are extended to cover the deepened lesson material. Nothing was run. All new outputs are worked out by hand.

**Not done**
- Grep was disabled and I never found the DEPTH_AUDIT "#### 2.4" section. I mapped the new material to the lesson's added sections 3.10–3.19 and Parts 4–10 instead.
- I did not read `curriculum/CODE_CHECK.md`. `code-check.md` for this folder reported no failures.

**Changed in `/Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/`**
- `lab.md`: offline steps 15–23. I also fixed two stale "not confirmed" sentences, in steps 7 and 9.
- `exercise.md`: Part B, with 45 offline checks.
- `debug.md`: a fourth planted fault, in a separate file.
- `solution.md`: answers for Part B and the fourth fault.
- `rubric.md`: new items and gaps.
- `quiz.md`: questions 11–17.
- `interview.md`: senior questions 6–9.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: 1) https://platform.claude.com/docs/en/api/errors - matched (SDK default of 2 retries, x-should-retry and retry-after rules, 0.5 to 8 s backoff, exception table, 128 MB limit, spend-cap 429 note, 503 vs 529 note, request-id header). 2) https://platform.claude.com/docs/en/api/rate-limits - matched (token bucket, 60 RPM as 1 per second, ramp_limit_exceeded advice, spend-cap 429 with no retry-after, self-set limit as 400, ITPM/OTPM rules, Start-tier Sonnet 5.5 limits, spend caps, headers). 3) https://platform.claude.com/docs/en/api/handle-errors - matched (code sample, errors arrive after SDK retries, stream error event with status 200 or missing, no SDK retry in streams). Also checked and matched: Python SDK page, models overview (claude-sonnet-5-5), PyPI anthropic 2.14.0, jsonschema validate docs.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/resources.md — Key fact 2 (400 invalid_request_error) and fact 17: The errors page says the 400 for a self-set spend limit has an exception: limits on the Claude Code workspace can return a 429 with a retry-after header instead (the rate-limits page says the same). resources.md omits this. lesson.md 3.7 and mistake 9 say flatly that a spend limit you set yourself 'does not return a 429'. FIX: Add the Claude Code workspace exception to facts 2 and 17. Add one clause in lesson.md 3.7 such as 'except limits on the Claude Code workspace, which can return a 429 with retry-after'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md — 3.3 Team advice and 3.2 table row 409: The errors page says of 409 'Resolve the conflict, then retry the request'. The lesson and is_retryable retry a 409 with the identical request and no mention that a conflict may need a changed request. This matches the SDK default, but the nuance is lost. FIX: Add one sentence in 3.3 or 7 saying the SDK retries 409 by default, but the docs advise resolving the conflict first, so an unchanged resend may keep failing.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lab.md — Cost section (top) and Step 0: The lab says the content team did not check current prices and gives no figure. The models overview page, already cited in resources.md, lists Claude Sonnet 5.5 at $2 per million input tokens and $10 per million output tokens (opened 2026-11-26). The lab also does not suggest setting a spend limit in the Console, which the TOPICS.md cost note asks for 'where one is possible' and the rate-limits page documents. FIX: Add the Sonnet 5.5 price per MTok to resources.md section 2 and cite it in the lab cost table. Add a Step 0 tip to set a low monthly spend limit in the Console (rate-limits page, 'Setting your own spend limit'), noting that hitting it returns a 400, which makes a good link to mistake 9.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/review.md — Status line and 'Notes from the team': The record is stale: it still says NOT REVIEWED, 1 round, and that claude-sonnet-5-5 could not be verified. resources.md now confirms the ID on the models overview page (I re-confirmed it). It is not learner-facing, but it contradicts the topic's current state. FIX: Update the status, round count (now 3) and links-checked line. Strike the resolved model-ID note.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/resources.md (all 8 sections, 27 key facts, 3 reference samples, 4 resources).

Could not verify:
- the exact model ID claude-sonnet-5-5 (not shown on the pages read)
- the SDK's backoff formula beyond "0.5 to 8 seconds", and whether it adds jitter
- the errors page sections "Long requests" and "Common validation errors", and the streaming error-events page (not read)
- no code was run

Source pages were read through WebFetch (processed text), not raw.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/lesson.md

Missing from brief:
- No reference code for a hand-written retry loop, input check or hard stops; section 5 Parts 1-3 are team-written from doc rules and team advice, labelled so.
- No doc source for fake-client testing.
- Model ID `claude-sonnet-5-5` not confirmed; lesson reuses `MODEL` from 2.2.

Unsure:
- `retry-after` parsed with `float()`; format unconfirmed.
- Part 3 is 39 lines.
- `check_input` only checks required keys, since 1.3's validator is unknown.
- 1.5 lesson absent; relied on its TOPICS row. I also read curriculum/JD.md for the R1/R8 wording.
- Practice Builder: No files written. All seven practice files for 2.4 already existed in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.4-errors-retries-rate-limits/ (lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md), with no review.md. I read them against lesson.md, resources.md and the job rules by reading only (nothing run), found no defects, and left them unchanged rather than overwrite.

Not confirmed from this topic's inputs: `jsonschema` 4.26.0 and `Draft202012Validator`/`iter_errors` come from topic 1.3, whose brief I did not open.
