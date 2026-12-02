# Review — 11.4 Improving accuracy and reliability from evaluation results: prompt and tool-description fixes, retries, fallbacks

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 2
- Open items: 5 (Blockers: 0)
- New problems from the fixes: none. Item 1 is closed: lesson.md line 1120 and interview.md Q6 now describe ONE retry layer, and the retry budget attaches to that one layer. This matches 4b step 2, Sample 6c and failure mode 5. Item 2 is closed: lesson.md 3.6b (lines 266-268), resources.md fact 56 and section 7, cheatsheet line 153 and interview line 153 now give the ramp-limit mechanism. They also say RampedLimiter is only a concurrency stand-in, tell the learner to read the step from the error message, and add the failure mode for trials of mixed token sizes. I reopened https://platform.claude.com/docs/en/api/rate-limits, and every quoted sentence matches the page word for word. The old 'page does not define how big a step is' wording is gone from all files.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/resources.md: Section K, fact 80 does not record the handle-errors statement that the connection branch 'might not catch' a mid-stream connection drop, which lab.md Step 22 quotes. Only lab.md contains 'might not catch'. FIX: Add to fact 80: handle-errors says 'No error event arrives, and the connection branch in Catch errors by kind might not catch the error. To find what does, see SDK error types.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/code-check.md: The 'Deepening run (2026-11-27)' record is out of date. It lists 8 reliability.py subcommands but leaves out 'budget' (Step 21) and 'stream' (Step 22). Lesson Sample 6i, and Sample 6a run with the budget argument, have never been executed. FIX: Re-run the code check on reliability.py budget and stream, on lesson 6i, and on 6a with the budget argument. Then update the counts table.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md: Four 3.6b subheadings are missing the exact '(added 2026-11, deepening)' marker: Idempotency (line 283), Retrying on invalid model output, Stop reasons are successes, and Streaming error handling. The cheatsheet.md 8b heading is also missing it. FIX: Append '(added 2026-11, deepening)' to the four lesson subheadings and to the cheatsheet 8b heading.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md: Line 200, in the 504 bullet: 'For long requests, use streaming.' Streaming is used here before the lesson defines it. FIX: Add a short definition at this first use: 'streaming (the reply arrives in pieces while it is generated; see Streaming error handling below)'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lab.md: Step 7b, item 1 (line 497) says 'exactly as in Step 9'. That points forward to a step the learner has not done yet. The original thin ORDER_TOOL is in the Step 0 kit.py. FIX: Change it to 'exactly as in the Step 0 kit.py (description "Gets the status of an order.", no description on order_id)'.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 15 run, 9 passed, 0 reported failures before fixes; not run: 6 blocks were py_compile only and not executed: lesson.md 6c (live anthropic ladder), 6d (live stream error), 6e (max_tokens fragment with undefined names), 6f (live Pydantic structured output), lab.md Step 20 paired_from_runs.py (needs run files from live Steps 3 and 6), and exercise.md Part B usage fragment (undefined fn_a, fn_b, clock_fn). Passed count of 9 covers 16 invocations: lesson 6a, 6b, 6g, 6h; lab reliability.py (8 subcommands plus usage line); exercise check_ladder.py (run against the reference ladder.py from solution Part 3); debug broken debug_idem.py; solution Part 4 fix assembled into the debug file. cheatsheet.md had no Python block in scope, and its heading lacks the exact marker. code-check.md has the "## Deepening run (2026-11-27)" section appended at /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/code-check.md.
- Links checked: https://platform.claude.com/docs/en/api/handle-errors: matched. It confirms the catch order, the APIConnectionError comment, that a mid-stream error arrives as APIStatusError with status 200 or missing and is not retried, the e.type check, that an error event can carry error_code, and the 'might not catch' wording that lab Step 22 quotes. https://platform.claude.com/docs/en/api/rate-limits: matched on the token bucket, the 60 RPM example, cache-aware ITPM, max_tokens not counting toward OTPM, ramp_limit_exceeded with its three pieces of advice, the Batches exemption, the spend caps ($500, $1,000, $200,000), the pause until 00:00 UTC, the self-set limit 400 message and the retry-after header note. One partial mismatch: the lesson says the page does not define the step, but the page defines the ramp limit as recent peak per-minute token usage plus a step and says the error message usually states the step (item 2). https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices: matched. Confirmed the colleague test, the ellipses/text-to-speech example and 'Claude can generalize from the explanation', '3–5 examples', 'up to 30 percent', the default_to_action and do_not_act_before_instructions blocks, the Opus 4.5/4.6 over-triggering sentence with 'soften any aggressive language', the prefill removal from Claude 4.6 and Mythos Preview with 400 error and migration advice, 'especially if implemented with retries', the 'names a specific model' sentence and the Prompting Claude Sonnet 5.5 page.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — Section 6, paragraph 'Layered reliability (added 2026-11, deepening)' (about line 1118); same problem in interview.md Question 6, first bullet of the strong answer: This text stacks 'SDK retries with backoff and retry-after' and 'a retry budget' as two separate layers. That contradicts the newer material: section 4b step 2 says 'Use one retry layer only ... Never both'. Sample 6c sets max_retries=0 for this reason, and failure mode 5 in 3.6b says to set max_retries=0 so there is only one layer. A learner who reads section 6 or the interview notes will build two nested retry layers, which the lesson itself says multiplies load. FIX: Reword both places to say there is one retry layer: either the SDK's max_retries, or call_with_budget with max_retries=0, and the retry budget attaches to that one layer. Example: 'a per-model breaker, then ONE retry layer (SDK max_retries, or call_with_budget with a RetryBudget and max_retries=0), then a stop_reason check, ...'.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — 3.6b 'Client-side throttling of evaluation traffic' (about line 266) and Sample 6i notes; resources.md fact 56: The lesson says 'The page does not define how big a step is.' The rate-limits page does explain the mechanism. Your ramp limit is your organization's highest recent per-minute usage of the model plus a step. Input tokens and output tokens are counted separately. Tokens read from the cache do not count. 'A burst of requests within a few seconds can also count as a sharp increase.' 'The step and the starting amount vary by model and can change. The error message usually states your current ramp limit, the step, and your rate limit.' So the statement misreports the page. It also leaves out that ramp limits are measured in tokens, while RampedLimiter counts trials in flight. FIX: Add these sentences to fact 56 and to 3.6b, with a citation to the rate-limits page. Say that RampedLimiter is a concurrency stand-in for token-usage growth. Advise reading the step and the current ramp limit from the ramp_limit_exceeded error message. Add a failure mode: trials with very different token sizes can break the ramp even when the in-flight count rises slowly.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/resources.md — Section K, fact 80: lab.md Step 22 quotes the handle-errors page: the connection branch 'might not catch' a mid-stream connection drop. The page does say this (verified), but resources.md does not record it. Fact 80 attributes only the httpx2.TransportError and PHP message_stop statements. FIX: Add to fact 80: handle-errors says 'No error event arrives, and the connection branch in Catch errors by kind might not catch the error. To find what does, see SDK error types.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/code-check.md — 'Deepening run (2026-11-27)' section: The record is out of date. It reports 8 reliability.py subcommands, but the file now has 'budget' (Step 21) and 'stream' (Step 22, added later). Lesson Sample 6i (RetryBudget and RampedLimiter) and the 6c dependency on it are not listed. Those blocks have never been run. Their expected outputs match the reviewer's hand arithmetic (Step 21 A to E, the capacity=5 answer [4, 3, 1, 1], and the Step 22 lines), but that is not an execution. FIX: Re-run the code check on reliability.py budget and stream, on lesson 6i, and on lesson 6a with the budget argument. Then update the counts table.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — 3.6b subheadings '#### Idempotency: when a retry is not safe', '#### Retrying on invalid model output', '#### Stop reasons are successes, not errors', '#### Streaming error handling'; cheatsheet.md heading '## 8b. Added 2026-11, deepening: key new facts': These added headings do not carry the exact marker '(added 2026-11, deepening)' that the task requires. code-check.md already notes that the cheatsheet heading fell outside its scope for this reason. FIX: Append '(added 2026-11, deepening)' to each of the four lesson subheadings and to the cheatsheet 8b heading.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — 3.6b, 504 bullet (about line 200): 'For long requests, use streaming.': The word streaming is used here before it is defined. The first definition is about 140 lines later, under 'Streaming error handling' and in 3.7. FIX: Add a short gloss at this first use: 'streaming (the reply arrives in pieces while it is generated; see Streaming error handling below)'.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lab.md — Step 7b, item 1: 'Put the thin ORDER_TOOL back, exactly as in Step 9': This points forward to Step 9, which the learner has not done yet. The original thin definition is in the Step 0 kit.py. FIX: Change it to 'exactly as in the Step 0 kit.py (description "Gets the status of an order.", no description on order_id)'.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/resources.md. Added key facts 41-94 (subsections F-O), setup facts, reference Samples 4-6, versions, 11 resource rows, maturity and team-advice notes, and could-not-verify items. Existing facts unchanged. Nothing was run. No existing fact was found to be wrong.

Audit bullets (Grep was disabled, so I read the 11.4 section directly):
Missing subtopics
- Prompt fixes: VERIFIED (Claude prompting-best-practices page; only the first third was read)
- Idempotency and retry safety: PARTLY VERIFIED (Stripe and AWS pages; no Anthropic idempotency-key doc found; RFC 9110 not read)
- Fallbacks for 529, timeout, degraded mode, cached answers, human handoff: PARTLY VERIFIED (Azure circuit-breaker page, Agent SDK `fallback_model`; no official doc for 529 fallback or human handoff)
- Circuit breakers, token bucket, time and cost budgets, jitter: PARTLY VERIFIED (jitter formula not in the AWS article; the code is labelled as our own)
- Retry on invalid model output: PARTLY VERIFIED (the invalid-output cases are documented; no official re-ask loop)
- Streaming error handling: VERIFIED
- Statistical significance: PARTLY VERIFIED (Anthropic article gives SEM, ±1.96×SEM, paired tests, clustering; no formulas on the page)
- LLM-as-judge failures and calibration: VERIFIED
- Regression gating in CI: PARTLY VERIFIED (Anthropic's CI statements only; no CI mechanics)
- Retry status for 402, 404, 413: PARTLY VERIFIED (the errors page has no explicit retry rule; full error-code list not read)
- Production reliability metrics: PARTLY VERIFIED (SRE book, `request_id`; no fallback-rate alert source)

Shallow sections
- 3.5 prompt fixes: VERIFIED
- 3.7 fallbacks beyond refusal: PARTLY VERIFIED
- Step 5 fallback code returns None: VERIFIED (fallback ladder in team advice, not from docs)
- 6 jitter and time budget in prose only: PARTLY VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md and cheatsheet.md. All 11 audit gaps are closed from resources.md. New sections are marked "(added 2026-11, deepening)": 3.5b prompt fixes, 3.6b retry rules (status codes, rate and ramp limits, jitter, retry budget, idempotency, invalid output, stop reasons, streaming), 3.7b non-refusal fallbacks and circuit breaker, 3.9 to 3.12 (statistics, LLM judge, regression gate, SLO metrics), 4b flow diagram, samples 6a to 6h, mistakes 14 to 24, explain-it-back 4 to 6, new sources. Stale "not covered" statements are replaced.

Code check: code-check.md reports no failures, so nothing was fixed. I could not read CODE_CHECK.md (Grep was disabled).

Not verifiable and stated in the lesson:
- A Messages API idempotency key.
- Which failures trigger `fallback_model`.
- Anthropic fallback on 529 or timeout.
- Alert thresholds.
- The full error-code list.

My own code: samples 6a to 6c, 6g and 6h; the 6h arithmetic is by hand. None run.
- Practice Builder: Practice set for 11.4 extended. Nothing was run.

Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/:
- lab.md: Part B, Steps 11-20, offline and free. `reliability.py` with 8 demos and expected output shown.
- exercise.md: Part B, `ladder.py` plus `check_ladder.py`.
- debug.md: Part B, fault 4 (idempotency key made inside the retry loop).
- solution.md: Parts 3 and 4.
- rubric.md: M12-M17, Q11-Q14, plus gap bullets under all four headings.
- quiz.md: Q11-16.
- interview.md: Q6-9, senior level.

Expected outputs were worked out by hand.

Limits:
- Grep was disabled, so I did not find the DEPTH_AUDIT 11.4 section or the CODE_CHECK.md rows.
- I used lesson.md, which already has the deepening sections, as the source of the new material.
- code-check.md lists no failures, so I changed no existing code.
- I did not edit lesson.md or resources.md.


> Note, 2026-11-27: this is an earlier review artifact. The "Could not verify" and "Missing from brief" items below about prompt-wording advice, the rate-limits page and fallbacks for non-refusal failures were closed by the 2026-11-27 deepening (resources.md facts 41 to 64). Only the prompt-caching page is still not opened. Read lesson.md and resources.md for the current state.

- Status: ROUND 4 FIXES APPLIED 2026-11-27, awaiting re-review (no blockers)
- Review rounds: 4 (round 4 fix list had 10 items; all 10 were applied by the author, see "Round 4 fixes" below)
- Open items: 0 known after round 4 fixes; items 1 to 7 below are the round 3 list, now closed (item 1 to 3 closed in round 4, items 4 to 6 closed in round 4, item 7 closed by this header)
- Links re-opened by the author in round 4: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (APIConnectionError/APITimeoutError subclass table row, Retries, Timeouts, `response` field of APIStatusError), https://platform.claude.com/docs/en/api/handle-errors (catch order, stream section), https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools (tool_choice note: message blocks invalidated, tool definitions and system prompts stay cached). Not re-opened in round 4: rate-limits, errors, streaming, prompting pages (their facts are unchanged from earlier rounds).
- Links checked by reviewer in round 3: https://platform.claude.com/docs/en/api/errors - matched (SDK retries twice, x-should-retry, 408/409/429/5xx, backoff 0.5 to 8 s, spend-cap 429 has no retry-after, error types). https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback - matched (classifier list, categories and billing, beta header, Haiku 5.5 and Batches limits, fallback_message). https://www.anthropic.com/engineering/writing-tools-for-agents - matched (quotes, 206 and 72 token captions, prefix versus suffix). Also opened and matched, except the one subclass attribution above: pricing, handle-errors, Python SDK, define-tools, handle-tool-calls, strict-tool-use, develop-tests (first 100,000 characters) and demystifying-evals.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/resources.md — Key fact 26 (section C): The statement that APITimeoutError is a subclass of APIConnectionError is attributed to https://platform.claude.com/docs/en/api/handle-errors. That page does not say it. It says only that APIConnectionError covers 'an error with no response, such as a network failure or a timeout'. The subclass statement is on the Python SDK page, under 'Handling errors'. The page also does not show a 'type' field in the sense of the lesson's description beyond the printed e.type, which is fine. FIX: Split fact 26. Keep the retry-ordering, status_code/type/request_id and no-retry-inside-a-stream claims on handle-errors. Move 'APITimeoutError is a subclass of APIConnectionError' to https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python. Also fix the Python SDK page's row in section 5 so it lists this claim.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — Section 3.6 bullet on APIConnectionError (about line 161), and section 5 'What each important part does' (about line 451): Both places cite [handle-errors] for 'APITimeoutError is a subclass of APIConnectionError' and 'includes timeouts'. That page does not state the subclass relationship; the Python SDK page does. FIX: Change the citation on those two sentences to the Python SDK page. Keep handle-errors for the exception-ordering and 'error reaches your code after retries' claims.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — Section 8, common mistake 13, 'How to spot it' (about line 597): It says 'cache reads drop to zero after a tool_choice change'. The define-tools page says changing tool_choice invalidates cached message blocks, and that 'Tool definitions and system prompts remain cached'. So reads do not drop to zero; the lesson's own section 3.8 and resources fact 20 say 'message blocks' only. FIX: Reword to 'cache reads on the message part of the prompt drop after a tool_choice change (tool definitions and the system prompt stay cached)', and cite define-tools.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lab.md — Step 8, last paragraph (about line 514): It says to 'confirm timeout=60.0 works: step 8 ran without an error from anthropic.Anthropic(...)'. The client has been built with timeout=60.0 since Step 3, so the check is already done earlier. The wording suggests Step 8 is where it is first tested. FIX: Say 'Steps 3 to 8 all built the client with timeout=60.0 without an error, so the value is accepted'. Keep the pointer to the SDK Timeouts section.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lab.md — Cost paragraph and Step 0 item 4: The kit's BUDGET_USD guard is only an estimate in the learner's own code. The TOPICS.md notes ask for a spending limit 'where one is possible'. The errors page says a spend limit set in the Console returns a 400, which kit.py re-raises as a raw traceback in cmd_run. The lab does not mention this. FIX: Add one line recommending a spend limit in the Console, and say that a 400 caused by that limit will stop the run with an exception, which is expected.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md — Section 5 Step 1 table and the log row (MTok, p95): 'MTok' and 'p95' are used without a definition in this lesson. 11.1 is a prerequisite, but 11.1's lesson was not available to confirm it defines them. FIX: Add a short gloss at first use: 'MTok = million tokens' and 'p95 = the time that 95% of trials beat'.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/review.md — Header lines 3 to 6: Status still reads 'ROUND 2 FIXES APPLIED, awaiting re-review' and 'Review rounds: 2'. This is round 3. 'Links checked by reviewer' is 'not recorded'. FIX: After the fixes above, update the status and round count, and record the links checked in this round.

## Round 4 fixes (2026-11-27)

1. resources.md fact 26 split into 26 (handle-errors) and 26b (Python SDK, subclass statement); lesson.md 3.6 and Step 5 bullets now cite the Python SDK page.
2. lesson.md mistake 13 reworded: message-block cache reads drop; tool definitions and system prompt stay cached (define-tools).
3. lesson.md Sample 6c rebuilt with `max_retries=0` and `call_with_budget(..., budget=budgets[model])`; 4b diagram and step 2 and 4 updated; 6c now lists its dependencies (6a, 6b, 6i).
4. lab.md Part B intro corrected; optional Step 7b (system-prompt fix) added.
5. 6c dependency note added (item 3 covers it).
6. lab.md Step 22 (offline streaming-error demo) added.
7. MTok and p95 glossed at first use (lesson.md Step 5 intro, 3.12, log row).
8. lab.md cost paragraph and Step 0 item 4 now say to set a Console spend limit and expect the 400.
9. lab.md Step 8 timeout sentence fixed; Step 0 "Why" sentence fixed to match.
10. This header.

Not run: none of the new code was executed by the author.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/resources.md (8 sections, 32 key facts, 3 code samples, 7 resource rows). The TOPICS.md notes section has no note naming 11.4.

Could not verify:
- Model-fallback guidance. I did not open the refusals-and-fallback page.
- The tail of the develop-tests page (about 51k of 151k characters unread).
- The writing-tools article, which I read only through a summarising fetch, not the raw text.
- Prompt-wording advice for prompt fixes: no source opened.
- The rate-limits and prompt-caching pages: not opened.
- The 9.4 and 11.1 lesson files: they do not exist yet.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/lesson.md

Missing from brief:
- Model fallbacks: no verified source; taught as team advice only.
- Prompt-wording fixes: no cited source; lesson points back to 1.9.
- Where `timeout=` is set, and whether `count_tokens` accepts tools.

Unsure:
- Retries (2.4) are not in 11.4's prerequisite chain, so I taught them from zero.
- "Writing tools for agents" quotes came from a summary; flagged for re-check.
- Section 5 numbers are made up and labelled so.
- The `call_model` wrapper and tool-error cap are my additions to the docs samples.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.4-accuracy-and-reliability/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- Lab: starter kit.py with a planted weak tool description and a planted grader bug; costs money, with a BUDGET_USD guard.
- Exercise: offline compare.py with a check script.
- Debug: offline fake-model harness with 3 planted faults.

Could not do or verify:
- Nothing was run.
- The 404 error type for a bad model name is unconfirmed.
- Whether `timeout=` is accepted on the client is unconfirmed (lab step 8 checks it).
- No fallback-model practice, because resources.md has no verified fallback source.
- The cost figures are rough estimates.
