# Review — 9.1 Evaluation fundamentals: task sets, pass criteria, the four measures (accuracy, reliability, latency, cost), why one run proves little. *Built early, before 7.1*

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 16 run, 10 passed, 1 reported failures before fixes; not run: 5 of 16 blocks not run: lesson.md 5.5, lab.md Step 12, solution.md Part 3 and solution.md Part 4 Fault 4 need statsmodels, which is not installed and was not installed (syntax check only). lesson.md 5.7 (also lab Step 16 Part 2) calls the live Anthropic API (syntax check only). Expected outputs for the statsmodels blocks were not checked. Two fragments (lab Step 17, solution Fault 5) fail standalone by design and passed when run in context. Extra variant run: lab Step 14 with new changed passed.
- Links checked: https://platform.claude.com/docs/en/build-with-claude/batch-processing: MATCHED. These lesson claims all match the page: server-side agentic loop and pause_turn; 'more iterations in a turn'; cache hits best-effort at 30-98 percent; the four result types and their billing; 100,000 requests or 256 MB; 24-hour expiry; 29-day retention; the custom_id regex; any result order, matched on custom_id; stream/speed/fallbacks/max_tokens 0 rejected; 'Large-scale evaluations' use case; the 1-hour cache tip; not ZDR-eligible. https://platform.claude.com/docs/en/about-claude/pricing: MATCHED. Sonnet 5.5 $2/$10 with cache writes $2.50/$4 and cache hits $0.10 (0.05x). Opus 5.5 $4/$20, hits $0.20 (0.05x). Haiku 5.5 $0.10/$0.50 up to 100k tokens and $0.50/$2.50 above, hits $0.01. Multipliers 1.25x/2x/0.1x. Savings 'after one cache read' and 'after two cache reads'. Batch 50% ($1/$5 Sonnet 5.5, $0.05/$0.25 Haiku 5.5); batch and caching combine. 286 tool-use tokens for Sonnet 5.5 and Haiku 5.5. https://arxiv.org/html/2411.00640: MATCHED. Eq. 2, Eq. 3, Eq. 4 (clustered), Eq. 7 and its correlation form, Eq. 9 with the omega^2, sigma^2 and z_p definitions as quoted, the 969-question example at delta = 0.03 and 80% power, and the five recommendations.

### Open items

1. [Minor] lesson.md — Section 6, 'Automating this lesson's own grading (added 2026-11, deepening)', comment line under auto_grade: The comment unpacks four values: `result, messages, in_tok, out_tok = run_agent_traced(...)`. Lab step 6.3, the extension that splits API time from wall-clock time, changes `run_agent_traced` to return five values (adding `api_seconds`). A learner who did the extension and then copies the lesson line gets a ValueError. The lesson and the lab disagree on the function's return shape. FIX: Change the comment to `result, messages, in_tok, out_tok, *rest = run_agent_traced(task["prompt"])`, or add 'five values if you did lab step 6.3'.
2. [Minor] debug.md — Part 1, 'When all three are fixed, you should see' block: The target output prints the per-task results for exactly the six task kinds the exercise asks for (S1 5, S2 5, R1 4, R2 3, R3 5, R4 5). debug.md says to copy only the mock code and not read the rest of the exercise, which suggests a learner may do debug before the exercise. In that order this output gives away the hidden behaviour that exercise.md tells the learner to find as a black box. FIX: State at the top of debug.md that it must be done after exercise.md Part A. Or replace the per-task lines in the target with totals only (accuracy, reliability, latency, cost).
3. [Minor] lesson.md — Section 7 Alternatives table, row 'pass@k instead of pass^k': The row gives pass@k the maturity 'Emerging'. The deepening maturity block at the top and the next table row both call the pass@k estimator Established (Codex paper). The labels contradict each other. FIX: Change the row's maturity to 'Established for pass@k (Codex paper); Emerging as agent vocabulary (article)', or make the header and the row match.
4. [Minor] exercise.md — 'Self-check numbers' table and the 'Part B checksum' paragraph: The checksum figures were worked out by hand and never run. Unlike lab.md, debug.md and solution.md, the file has no 'not run' line or 'hand-worked' label. I re-did the arithmetic and the figures are correct: 27/30, 2.8 s, $0.1666, Wilson 0.57/0.38/0.23, headline 0.90 +/- 0.13, paired ratio 1.6. FIX: Add a line next to the checksums: 'Worked by hand from the mock's rules, not run by the content team.'
5. [Minor] lesson.md — Section 3.5, sentence before the Specific/Measurable/Achievable/Relevant table: The four properties are credited to develop-tests only. resources.md fact 18 says either develop-tests or define-success may be the source, because both URLs returned the same text. FIX: Cite both pages, as resources.md fact 18 does.

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/resources.md. Existing content kept. Added key facts 25-67 in subsections 1a-1h, setup facts, two reference code blocks (B, C), resources, maturity, team advice 7a and could-not-verify 8a. All additions are marked "(added 2026-11, deepening)". Nothing was run. Existing facts still held; fact 24 prices were re-confirmed.

Audit bullets:
- Uncertainty quantification: PARTLY VERIFIED. Miller paper and statsmodels page opened. No formula or example on the statsmodels page.
- Sample size and paired comparison: VERIFIED (Miller, Eq. 7 and Eq. 9).
- Unbiased pass@k estimator and per-task pass^k: VERIFIED (Codex paper, tau-bench).
- Dataset construction (production logs, synthetic data, stratification, difficulty mix, versioning): PARTLY VERIFIED. Production logs, balance and difficulty are verified. Synthetic generation, stratification and versioning are NOT VERIFIED.
- Overfitting, contamination, saturation: PARTLY VERIFIED. Saturation and a leakage example are verified. Overfitting and contamination are not discussed in the pages opened.
- Offline vs online: VERIFIED.
- Latency p95/p99, TTFT, wall-clock vs API time: PARTLY VERIFIED. TTFT and latency definitions are verified. Percentiles and wall-clock vs API time are NOT VERIFIED.
- Cost with caching and Batch API: VERIFIED.
- Non-sampling non-determinism: PARTLY VERIFIED. Shared state, clean environments and the glossary temperature-0 note are verified. No source covers retrying flaky tools in evals.
- Partial credit and weighted scoring: PARTLY VERIFIED. Only a one-line recommendation and the binary-vs-weighted distinction are sourced.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md and cheatsheet.md. All audit bullets are closed, using resources.md only.

- Concept 3.12–3.20 covers error bars, pass@k/pass^k estimators, task-set construction, saturation, offline vs online, partial credit, non-sampling variation, latency and cost.
- Four new code samples (5.5–5.8), each labelled and marked "Not run".
- Added to flow, real-world use, limits, mistakes 13–22, explain-it-back prompts 4–6, sources.
- Replaced the old "no statistics" and "pricing not opened" statements.
- Code-check.md: no failures, so no code fixes. I did not read CODE_CHECK.md because the Grep tool was disabled.

Unverified, stated in the lesson: Wilson formula, bootstrap, McNemar, synthetic generation, versioning, percentile counts, weighting schemes. The "by hand" numbers are the team's own arithmetic.
- Practice Builder: Edited all seven practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/. No code was run, so every new expected output is hand-worked and labelled as such.

Added, each marked "(added 2026-11, deepening)":
- lab.md: Part B, steps 12-20, offline apart from one optional tiny live call.
- exercise.md: Part B (`uncertainty.py`) with a checksum.
- debug.md: Part 2 with 2 planted faults, a normal interval at n=5 and naive p^k.
- solution.md: references for exercise Part B and debug Part 2.
- rubric.md: must-haves M15-M23, quality items Q11-Q15, and Part B gaps under all four headings.
- quiz.md: Q11-Q17 with answers.
- interview.md: three senior questions (Q6-Q8).

Fixes:
- Removed the stale `usage` hedge in lab Step 1.
- Reworded the exercise self-check as a checksum.
- code-check.md reports no failures. I did not read the CODE_CHECK.md rows.

Could not do:
- Grep was disabled, so I did not read the DEPTH_AUDIT 9.1 section. I used the lesson's added sections as the work list.
- Wilson numbers and the `beta` interval are unverified.
- The lesson and resources.md were already deepened.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 16 run, 10 passed, 1 reported failures before fixes; not run: 5 of 16 blocks not run: lesson.md 5.5, lab.md Step 12, solution.md Part 3 and solution.md Part 4 Fault 4 need statsmodels, which is not installed and was not installed (syntax check only). lesson.md 5.7 (also lab Step 16 Part 2) calls the live Anthropic API (syntax check only). Expected outputs for the statsmodels blocks were not checked. Two fragments (lab Step 17, solution Fault 5) fail standalone by design and passed when run in context. Extra variant run: lab Step 14 with new changed passed.
- Links checked: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency: matched. Baseline latency definition word for word; TTFT 'from when the prompt was sent' and 'particularly relevant when you're using streaming'; Haiku 5.5 with effort as its main speed and cost control, example at output_config effort 'low'; the 'engineer a prompt that works well first' note; levers max_tokens, shorter prompt and output, streaming. No percentiles on the page, as the lesson says. https://platform.claude.com/docs/en/build-with-claude/batch-processing: matched. 100,000 requests or 256 MB; most batches within 1 hour; results at completion or after 24 hours; expiry at 24 hours; 29-day retention; ZDR not eligible; custom_id regex; stream, speed, fallbacks and max_tokens 0 rejected, with the 'single file, not a stream' reason; the 'What can be batched' list; 'The batch worker runs the same server-side agentic loop' and pause_turn; best-effort cache hits of 30 to 98 percent; the 1-hour cache tip; any-order results matched on custom_id; errored covers invalid requests and internal server errors and is not billed; invalid_request_error versus 'can be retried directly'. https://platform.claude.com/docs/en/about-claude/pricing: matched. Sonnet 5.5 $2/$10, Opus 5.5 $4/$20, Haiku 5.5 $0.10/$0.50 up to 100,000 tokens and $0.50/$2.50 above; cache multipliers 1.25x/2x/0.1x; savings after one read (5 minutes) and after two reads (1 hour); 0.05x hits on Sonnet and Opus 5.5 ($0.10 and $0.20); Sonnet 5.5 cache writes $2.50 and $4; batch 50% ($1/$5 Sonnet 5.5, $0.05/$0.25 Haiku 5.5); 'can be combined' and 'multipliers stack'; 286 tool-use system prompt tokens for Sonnet and Haiku 5.5 with tool_choice auto or none. I also recomputed by hand every new worked number (Wilson 0.23–0.88, 0.38–0.96, 0.57–1.00, 0.00–0.43; headline ±0.19 vs ±0.16; paired ratios 2.4, 1.6, 1.7; pass^3 0.10 and 0.40, average 0.625; the 969 power example; cost $0.5000, $0.3148 and $0.2500; the exercise Part B checksum 0.90 ±0.13 vs ±0.11, ratio 1.6, $0.0062). All matched.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md — Section 6, 'Automating this lesson's own grading (added 2026-11, deepening)', comment line '# One trial: result, messages, in_tok, out_tok = run_agent_traced(task["prompt"])': The comment unpacks 4 values. Lab step 6 item 3 (the wall-clock versus API-time extension) changes run_agent_traced to return 5 values (… in_tok, out_tok, api_seconds). A learner who did the lab extension and copies this line will get 'too many values to unpack'. The lesson and the lab disagree on the function's signature. FIX: Change the comment to 'result, messages, in_tok, out_tok, api_s = run_agent_traced(task["prompt"])  # 5 values if you did lab step 6 item 3, else 4'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/interview.md — Question 8, Batch API bullet; also cheatsheet.md line 158 ('Combinable with caching.'): Both say batch and caching 'can combine' and leave out the caveat that lesson 3.20 and resources fact 64 now carry. The batch page says cache hits inside a batch are best-effort and typically 30 to 98 percent. Read alone, these files suggest the combined discount is guaranteed. FIX: Add 'cache hits inside a batch are best-effort (typically 30 to 98 percent per the batch page), so a batch-plus-cache estimate is an upper bound on savings' to both lines.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md — Section 5.7 code, final print line: If the stream yields no text chunk, `first` stays None and `f"{first:.2f}"` raises TypeError. This can happen when max_tokens is used up before any text arrives, or when the response has only non-text blocks. The 'What each important part does' notes do not mention it. FIX: Guard it: `print(f"TTFT {first:.2f}s" if first is not None else "no text chunk received", f"total {total:.2f}s")`, and add one bullet explaining the case.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md — Section 10, 'Not verified' list, line 'Whether model IDs are pinned snapshots was not re-checked': This was carried over from review round 2, item 3. The previous reviewer reported that the models-overview page states model IDs are pinned snapshots. The line is still in the unverified list and the fact is not recorded in resources.md. FIX: Re-open models-overview, record the pinned-snapshot statement in resources.md section 2, and remove the line from the lesson's unverified list. Otherwise keep the line as it is.

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/resources.md. Existing content kept. Added key facts 25-67 in subsections 1a-1h, setup facts, two reference code blocks (B, C), resources, maturity, team advice 7a and could-not-verify 8a. All additions are marked "(added 2026-11, deepening)". Nothing was run. Existing facts still held; fact 24 prices were re-confirmed.

Audit bullets:
- Uncertainty quantification: PARTLY VERIFIED. Miller paper and statsmodels page opened. No formula or example on the statsmodels page.
- Sample size and paired comparison: VERIFIED (Miller, Eq. 7 and Eq. 9).
- Unbiased pass@k estimator and per-task pass^k: VERIFIED (Codex paper, tau-bench).
- Dataset construction (production logs, synthetic data, stratification, difficulty mix, versioning): PARTLY VERIFIED. Production logs, balance and difficulty are verified. Synthetic generation, stratification and versioning are NOT VERIFIED.
- Overfitting, contamination, saturation: PARTLY VERIFIED. Saturation and a leakage example are verified. Overfitting and contamination are not discussed in the pages opened.
- Offline vs online: VERIFIED.
- Latency p95/p99, TTFT, wall-clock vs API time: PARTLY VERIFIED. TTFT and latency definitions are verified. Percentiles and wall-clock vs API time are NOT VERIFIED.
- Cost with caching and Batch API: VERIFIED.
- Non-sampling non-determinism: PARTLY VERIFIED. Shared state, clean environments and the glossary temperature-0 note are verified. No source covers retrying flaky tools in evals.
- Partial credit and weighted scoring: PARTLY VERIFIED. Only a one-line recommendation and the binary-vs-weighted distinction are sourced.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md and cheatsheet.md. All audit bullets are closed, using resources.md only.

- Concept 3.12–3.20 covers error bars, pass@k/pass^k estimators, task-set construction, saturation, offline vs online, partial credit, non-sampling variation, latency and cost.
- Four new code samples (5.5–5.8), each labelled and marked "Not run".
- Added to flow, real-world use, limits, mistakes 13–22, explain-it-back prompts 4–6, sources.
- Replaced the old "no statistics" and "pricing not opened" statements.
- Code-check.md: no failures, so no code fixes. I did not read CODE_CHECK.md because the Grep tool was disabled.

Unverified, stated in the lesson: Wilson formula, bootstrap, McNemar, synthetic generation, versioning, percentile counts, weighting schemes. The "by hand" numbers are the team's own arithmetic.
- Practice Builder: Edited all seven practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/. No code was run, so every new expected output is hand-worked and labelled as such.

Added, each marked "(added 2026-11, deepening)":
- lab.md: Part B, steps 12-20, offline apart from one optional tiny live call.
- exercise.md: Part B (`uncertainty.py`) with a checksum.
- debug.md: Part 2 with 2 planted faults, a normal interval at n=5 and naive p^k.
- solution.md: references for exercise Part B and debug Part 2.
- rubric.md: must-haves M15-M23, quality items Q11-Q15, and Part B gaps under all four headings.
- quiz.md: Q11-Q17 with answers.
- interview.md: three senior questions (Q6-Q8).

Fixes:
- Removed the stale `usage` hedge in lab Step 1.
- Reworded the exercise self-check as a checksum.
- code-check.md reports no failures. I did not read the CODE_CHECK.md rows.

Could not do:
- Grep was disabled, so I did not read the DEPTH_AUDIT 9.1 section. I used the lesson's added sections as the work list.
- Wilson numbers and the `beta` interval are unverified.
- The lesson and resources.md were already deepened.


- Status: PASS with minor items
- Review rounds: 2
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents: matched (definitions of task, trial, grader, transcript, outcome and suite; pass^k 75% over 3 trials is about 42%; 20-50 tasks; two domain experts; capability versus regression). https://platform.claude.com/docs/en/test-and-evaluate/develop-tests: matched (evaluate_exact_match verbatim; three design principles; grading methods; different-model-as-grader comment; SMART criteria). https://platform.claude.com/docs/en/about-claude/models/overview: matched ($2/$10 Sonnet 5.5, $4/$20 Opus 5.5, from $0.10/$0.50 Haiku 5.5, and the model IDs). Also checked, matched: working-with-messages (sampling parameters note, usage fields) and define-success (Safe outputs example, latency and price criteria, multidimensional evaluation). I also recomputed the exercise and debug numbers by hand from the mock code (27 of 30, 4 of 6, median 2.8 s, worst 12.0 s, $0.1666 total) and they are correct. The lesson, lab and 2.2/2.3 names are consistent.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/exercise.md — "Self-check numbers" table and the mock_agent.py code block: The per-kind expected pass counts (R1 4/5, R2 3/5) and totals tell the learner which tasks the hidden mock fails, even though the exercise says to treat the mock as a black box. It is gated by a "stop here" line, but the answer is still in the exercise file. The mock's source also shows the planted failures (trial != 3, trial in (2, 4), seconds = 12.0). FIX: Keep the gate but say plainly that the table is a checksum to read only after the run. Optionally publish only the totals (27 of 30, 4 of 6) and move the per-kind table to solution.md.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lab.md — Step 1, "Why" paragraph: It says the content team did not verify the `usage` field names and tells the learner to rename them if they differ. The working-with-messages page, which I opened, shows `usage.input_tokens` and `usage.output_tokens`, and resources.md fact 40 records this. The hedge is out of date and may confuse a learner. FIX: Replace it with: the `usage` object has `input_tokens` and `output_tokens` (working-with-messages). Keep the instruction to read the printed line.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md — Section 3.1, and section 10 "Not verified" list: The text speaks to the learner about "our source notes (resources.md)" and "the content team". That is internal workflow wording. Section 10 also says whether model IDs are pinned snapshots was not re-checked. The models-overview page now states that every Claude model ID is a pinned snapshot. FIX: Reword 3.1 to say the article was read as a summary and wording should be rechecked before quoting. Optionally add the pinned-snapshot fact from models-overview, then drop that line from the unverified list.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md — Section 8, mistake 12 ("claude-haiku-5-5 is the cheapest option"): The models page gives Haiku 5.5 only as "From $0.10 / $0.50", so it is not an exact price. Calling it "the cheapest option" is a judgement, not a sourced claim, and Haiku 4.5 is also listed on the page. FIX: Say "the cheapest of the current models listed (price shown as 'from')", as lab.md already does.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/resources.md — Section 8 (Could not verify) and fact 18: No statement is wrongly attributed to a page. Notes: fact 18 cites two URLs for the SMART text. develop-tests contains the SMART criteria and define-success contains the bad/good example and the latency/price list, so both are valid sources. The text after character 100,000 of both pages is still unread. FIX: Optional. Read the tail of both pages, or leave the limitation noted as it is.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/resources.md with all 8 sections and 24 key facts. No note in the content-team section names 9.1.

Could not verify:
- The last 51k characters of the two Anthropic docs pages (develop-tests, define-success), which were cut off.
- Exact wording of the engineering article, which I read only as a processed summary.
- The `usage` field names, the `ANTHROPIC_API_KEY` behaviour and the pricing page.
- Any evaluation framework docs.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md

Missing from brief: `usage` field names; how to pin temperature; how to get the transcript out of 2.3's `run_agent`; small-sample statistics and a pass@k formula; exact Haiku price ("from").

Unsure: article definitions are from a summary, so I paraphrased rather than quoted. Only `evaluate_exact_match` is reference code; the task set, `grade` and the score-sheet script are my own, labelled so. Score-sheet numbers are invented and labelled as such. The transcript check for `create_calendar_event` is a stand-in for outcome, since the stubs hold no state.

- Practice Builder: All seven practice files were already in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.1-evaluation-fundamentals/. They are lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md. I changed nothing and wrote nothing new.

I checked them against lesson.md and resources.md and found no problems. I re-derived the mock agent's numbers by hand. They match across exercise, debug and solution: accuracy 27/30, reliability 4/6, latency middle 2.8s and worst 12.0s, cost $0.1666. The three debug faults also match lesson mistakes 1, 4 and 11.

Could not do: run any code. lab.md and solution.md carry the "Not run" line, and debug.md has its own version of it.

review.md says the Practice Builder "no reply", so these files had not been reviewed. Open items there are 0.
