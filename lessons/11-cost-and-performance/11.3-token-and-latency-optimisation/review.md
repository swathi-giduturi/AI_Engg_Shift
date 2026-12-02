# Review — 11.3 Cutting tokens and latency: caching, context trimming, parallel work, batch work

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 18 run, 14 passed, 0 reported failures before fixes; not run: 4 LIVE blocks compiled only, not run (they call the paid API and need a key): lesson.md Parts 7 to 10 (lines 775, 820, 866, 906). Lab Step 19 is optional and live and has no Python block. Offline blocks: 14 run, all exit 0, 9 with stated output all matched, and the exercise check script (check_scale.py) gave 42 of 42 PASS. One extra assembled check (fixed debug fan-out) also matched the solution proofs. The results section was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/code-check.md. Per-block run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/11.3/runs/
- Links checked: https://platform.claude.com/docs/en/api/rate-limits: matched. The page confirms RPM/ITPM/OTPM; that input_tokens and cache_creation count toward ITPM and cache_read does not; the 2M ITPM at 80% hits = 10M example; Sonnet 5.5 Start/Build/Scale limits of 4,000/2M/400k, 10,000/5M/1M and 13,000/10M/2M; spend caps of $500/$1,000/$200,000; ramp_limit_exceeded with its advice, and that cache reads and Batches are exempt; enforced_spend_limit_reached with no retry-after; batch limits of 1,000/200k, 2,000/300k and 4,000/500k with 100k per batch; and the header names. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand: matched. The page confirms the compact-2026-09-04 header and compaction={"type":"summarize"}; the block fields type/content/signature; stop_reason "compaction"; that compaction cannot be combined with context_management; the placement rules; compacting again; the error codes and the 529 compaction_unavailable; the four extra 400 cases; that usage.iterations is summed while the top-level fields are zero; the 16,384-character instructions limit; compact_before_next_turn with Python SDK 1.8.0; and the stop_reason table. Minor omissions are in items 3 and 4. https://docs.python.org/3/library/asyncio-task.html: matched. The page confirms that by default gather propagates the first exception without cancelling the others, that return_exceptions=True works as described, and that TaskGroup (3.11) cancels the remaining tasks and raises an ExceptionGroup. It also documents asyncio.to_thread, which the lesson wrongly says has no source (item 2).

### Open items

1. [Minor] solution.md — Part E heading, line 246 ('Not run by the content team. Reference answer...'): This line says the scale_kit reference was not run. It contradicts line 4 of the same file and line 3 of exercise.md, which both say the 2026-11-27 code check ran scale_kit.py against check_scale.py and got 42 of 42 passing. A learner cannot tell which statement is true. FIX: Change line 246 so it matches line 4, for example: 'Run offline by the code check on 2026-11-27 (check_scale.py 42/42). Reference answer; yours can differ if it passes check_scale.py.' The other option is to correct line 4 and exercise.md line 3 if the run did not happen.
2. [Minor] lesson.md — Section 10, 'Not verified by this lesson', line 1477; also Part 3 gloss at line 654: The lesson says '`asyncio.to_thread` still has no source in this lesson's sources'. That is wrong. The asyncio-task page, which is already in resources.md, documents `async asyncio.to_thread(func, /, *args, **kwargs)`: 'Asynchronously run function func in a separate thread', added in 3.9. I opened that page in this review. FIX: Add one fact to resources.md section 1c citing https://docs.python.org/3/library/asyncio-task.html for asyncio.to_thread (Python 3.9+). Cite it in the Part 3 gloss. Remove the 'no source' clause from line 1477.
3. [Minor] lesson.md — Section 3.4b, Errors bullet (line 217: 'this lesson did not record an error code name for them'): The on-demand page's Errors table lists the four extra 400 cases with no error_code. The page says parameter errors 'carry the message only'. It also gives the message text for both missing-header cases: the parameter 'requires anthropic-beta: compact-2026-09-04', and ''compaction' is not one of the expected content block types'. The lesson presents this as a gap in its own notes when the page in fact gives no code. FIX: Reword the bullet to say the page gives no error_code for these four cases. Quote the two documented header-error messages. Then update the matching 'Closed 2026-12-01' note in section 10 and resources.md fact 42.
4. [Minor] lesson.md — Section 3.4b on-demand bullets (lines 213 and 226): Two small omissions from the on-demand page. (1) The lost-content list misses `container_upload` blocks: the page says 'Images, documents, container_upload blocks, and fetched URLs' are gone. (2) The lesson does not say that threshold compaction (`compact_20260112`) cannot run on a request that carries a signed on-demand block. A learner mixing the two kinds could hit this. FIX: Add 'container_upload blocks' to the lost-content bullet. Add one line under 'You cannot combine compaction with context_management': 'Threshold compaction cannot run on a request that carries a signed block; use one kind per conversation.' Cite compaction-on-demand for both, and add both to resources.md fact 43.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/resources.md. Added facts 27-69, setup, samples D-K, versions, resources, maturity, advice. All added headings carry "(added 2026-11, deepening)".

Audit bullets:
- Parallel calls and asyncio concurrency limits: VERIFIED (SDK and Python docs). Claude Code/SDK subagent fan-out: NOT VERIFIED.
- Rate limits, headers, cache reads and ITPM, client throttling: VERIFIED.
- Automatic caching sample: VERIFIED.
- Multi-turn, tool definitions, thinking caching: VERIFIED.
- Cache hit rate metric: PARTLY VERIFIED (usage fields, Console chart). Cache-aware routing: PARTLY VERIFIED (docs give only the per-model and per-speed cache facts).
- Server-side compaction: VERIFIED. Two pages partly unread.
- Clearing thinking: VERIFIED.
- Output cuts: effort and stop_sequences VERIFIED. Structured outputs NOT VERIFIED.
- Batch cancel, JSONL, partial retry: PARTLY VERIFIED (the retry recipe is our own).
- Semantic response caching: NOT VERIFIED (advice only).
- Priority Tier and fast mode: VERIFIED. Priority Tier is legacy.
- Tool search: VERIFIED.
- Shallow asyncio.run item: VERIFIED. Compaction measurement is team advice only.

No code run.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/. Each addition is marked "(added 2026-11, deepening)".

**Added to lesson.md:**
- Sections 3.3b–3.9: caching in depth, hit rate, diagnostics and routing; compaction; thinking clearing; tool search; effort and stop sequences; asyncio fan-out; rate limits; batch cancel, JSONL results and partial retry; fast mode and Priority Tier; app-level caching.
- Diagram 3 and a compaction walk-through in section 4.
- Parts 7–10 in section 5, plus an async-safe `run_tools_async` and a `canceled` branch in Part 6.
- Real-world, limits, mistakes 16–28, explain-it-back 4–6, and updated sources.

**Audit bullets that could not be verified:**
- The audit's bullets on structured outputs as a token lever and on semantic response caching had no official source. The lesson says so and gives the caching only as labelled team judgement.
- Subagent fan-out, the compaction variants and `asyncio.as_completed` were not in the brief and are not covered.
- The attribute names inside `usage.iterations` entries and batch error results are also unconfirmed.

**code-check.md:** 0 failures, so nothing to fix. I checked CODE_CHECK.md only indirectly.

**Audit file:** the Grep tool was disabled, so I located the 11.3 audit section by reading DEPTH_AUDIT.md in chunks.
- Practice Builder: I extended all seven practice files in `/Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/` (lab, exercise, debug, solution, rubric, quiz, interview). Nothing was run. The lab and exercise checks use hand-computed expected outputs and need a real run.

- **Lab:** Steps 13 to 19: cached fan-out with a mock client, failure handling, a local stand-in for cache diagnostics, the compaction swap, deferred-tools check, rate-limit sizing, and an optional paid automatic-caching step.
- **Exercise:** Part E, a `scale_kit.py` task with a `check_scale.py` script.
- **Debug:** 3 new faults in `buggy_fanout.py`: cold-cache fan-out, summarised messages left after a compaction swap, and billed tokens read from top-level usage.
- **Solution, rubric:** reference code and answers, rubric items and gaps for the new material.
- **Quiz:** 6 new questions (11 to 16).
- **Interview:** 4 new senior questions.

Every new heading is marked "(added 2026-11, deepening)". `code-check.md` listed no failures, so I changed nothing for it.

I did not read the `DEPTH_AUDIT.md` 11.3 section. Grep was disabled and the file's first 60 lines held no 11.3 content. I built the work list from `lesson.md` and `resources.md`, which already carry the deepened material. The `usage.iterations` entry field names are labelled stand-ins because the lesson did not verify them.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 18 run, 14 passed, 0 reported failures before fixes; not run: 4 LIVE blocks compiled only, not run (they call the paid API and need a key): lesson.md Parts 7 to 10 (lines 775, 820, 866, 906). Lab Step 19 is optional and live and has no Python block. Offline blocks: 14 run, all exit 0, 9 with stated output all matched, and the exercise check script (check_scale.py) gave 42 of 42 PASS. One extra assembled check (fixed debug fan-out) also matched the solution proofs. The results section was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/code-check.md. Per-block run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/11.3/runs/
- Links checked: https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics matched: status stable, client.beta.messages.create with diagnostics.previous_message_id (None on the first turn), the three response values, the six miss types, the `unavailable` cases (tool_choice, thinking, context_management, output_config, output_format, beta headers, comparison horizon), cache_missed_input_tokens as 'a magnitude indicator rather than a billing number', and workspace scoping. https://platform.claude.com/docs/en/api/rate-limits matched: RPM/ITPM/OTPM, cache-aware ITPM (cache reads excluded), the 2M ITPM at 80 percent equals 10M example, max_tokens not counted toward OTPM, token bucket and 60 RPM example, ramp_limit_exceeded advice (cache reads and Batches excluded), enforced_spend_limit_reached with no retry-after, the Start/Build/Scale figures for the 5.5 models, batch limits 'shared across all models' with 1,000/200,000/100,000 etc., header names, and the Console 'cache rate' wording. https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand matched: beta header compact-2026-09-04, compaction={"type":"summarize"}, block fields type/content/signature, stop_reason 'compaction', the placement and swap rules, compact-again, the 400/529 error table including the four uncoded 400 cases, the two silent mistakes, the missing-summary stop_reason table, instructions up to 16,384 characters, the parameters it rejects, 'sum across usage.iterations', no combining with context_management, and compact_before_next_turn with Python SDK 1.8.0.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/lesson.md — Section 5, Part 10 (cancel a batch and retry only the failures), the line `by_id = {f"question-{i}": q for i, q in enumerate(QUESTIONS)}`: Part 10 is presented as a standalone script with its own imports, but it uses `QUESTIONS` without defining or loading it. Run as written, it fails with a NameError. The comment says the map was 'saved to disk when the batch was made', yet the code rebuilds the map in memory from a list that does not exist. That contradicts the lesson's own advice to keep the custom_id map on disk. FIX: Load the map from a file that Part 5 writes, for example `by_id = json.load(open("batch_map.json"))`, and add the matching `json.dump(...)` line to Part 5. Or say plainly that Part 10 continues the Part 5 script and reuses its `QUESTIONS`.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/resources.md — Section 1c (facts 37 to 39b); lesson.md section 10 'Not verified' bullet on `asyncio.to_thread`: Lesson Part 3, the lab `agent.py` and the solution all depend on `asyncio.to_thread`, but resources.md has no fact for it. The lesson admits it 'still has no source'. The asyncio-task page is already listed in resources.md, so the gap is easy to close. FIX: Open https://docs.python.org/3/library/asyncio-task.html, add a fact on `asyncio.to_thread(func, /, *args, **kwargs)` (it runs a blocking function in a separate thread, added in Python 3.9), and cite it in lesson Part 3. Then remove the 'no source' line from lesson section 10.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/interview.md — Question 9, first bullet: 'Opus 4.8 support ends November 30, 2026.': This is stale and contradicts the updated lesson. That date has passed (today is 2026-12-01), and lesson section 3.8 and resources fact 68 say the fast-mode page no longer mentions Opus 4.8 at all. FIX: Replace it with the lesson's wording: fast mode on Opus 4.8 was scheduled for removal on November 30, 2026; that date has passed and the page no longer lists Opus 4.8, so check the fast-mode page before using it there.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/interview.md — Question 8, second and third bullets: The strong answer lists only the four `*_changed` miss labels. The next bullet then names a changed `tool_choice`, thinking configuration and effort as typical causes. The cache-diagnostics page, which I re-opened, reports those causes as `unavailable`, not as a `*_changed` label. A learner could expect `tools_changed` for a `tool_choice` change, which is the confusion the lesson (3.3c) and quiz answer 14 warn against. FIX: Add to the diagnostics bullet: `unavailable` when model, system and tools match but `tool_choice`, `thinking`, `context_management`, `output_config`, `output_format` or the beta headers differ, and also for very long conversations.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/lab.md — Step 13, `MockAsyncClient.create` and its 'Why' paragraph (also the `Mock` class in exercise.md `check_scale.py`): The 'Why' text says the mock copies the docs rule that a cache entry becomes available 'after the first response starts'. The mock sets `self.warm = True` only after the sleep, when the response has finished. The expected numbers (cold, k=3 giving written 9000) depend on that stricter rule. The docstring in check_scale.py correctly says 'finishes', so the two files describe the mock differently. FIX: In the Step 13 'Why' paragraph and the mock docstring, say the mock uses the stricter 'after the first response finishes' rule as a simplification of the docs' 'starts', and that real overlap can give somewhat more reads.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/resources.md. Added facts 27-69, setup, samples D-K, versions, resources, maturity, advice. All added headings carry "(added 2026-11, deepening)".

Audit bullets:
- Parallel calls and asyncio concurrency limits: VERIFIED (SDK and Python docs). Claude Code/SDK subagent fan-out: NOT VERIFIED.
- Rate limits, headers, cache reads and ITPM, client throttling: VERIFIED.
- Automatic caching sample: VERIFIED.
- Multi-turn, tool definitions, thinking caching: VERIFIED.
- Cache hit rate metric: PARTLY VERIFIED (usage fields, Console chart). Cache-aware routing: PARTLY VERIFIED (docs give only the per-model and per-speed cache facts).
- Server-side compaction: VERIFIED. Two pages partly unread.
- Clearing thinking: VERIFIED.
- Output cuts: effort and stop_sequences VERIFIED. Structured outputs NOT VERIFIED.
- Batch cancel, JSONL, partial retry: PARTLY VERIFIED (the retry recipe is our own).
- Semantic response caching: NOT VERIFIED (advice only).
- Priority Tier and fast mode: VERIFIED. Priority Tier is legacy.
- Tool search: VERIFIED.
- Shallow asyncio.run item: VERIFIED. Compaction measurement is team advice only.

No code run.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/. Each addition is marked "(added 2026-11, deepening)".

**Added to lesson.md:**
- Sections 3.3b–3.9: caching in depth, hit rate, diagnostics and routing; compaction; thinking clearing; tool search; effort and stop sequences; asyncio fan-out; rate limits; batch cancel, JSONL results and partial retry; fast mode and Priority Tier; app-level caching.
- Diagram 3 and a compaction walk-through in section 4.
- Parts 7–10 in section 5, plus an async-safe `run_tools_async` and a `canceled` branch in Part 6.
- Real-world, limits, mistakes 16–28, explain-it-back 4–6, and updated sources.

**Audit bullets that could not be verified:**
- The audit's bullets on structured outputs as a token lever and on semantic response caching had no official source. The lesson says so and gives the caching only as labelled team judgement.
- Subagent fan-out, the compaction variants and `asyncio.as_completed` were not in the brief and are not covered.
- The attribute names inside `usage.iterations` entries and batch error results are also unconfirmed.

**code-check.md:** 0 failures, so nothing to fix. I checked CODE_CHECK.md only indirectly.

**Audit file:** the Grep tool was disabled, so I located the 11.3 audit section by reading DEPTH_AUDIT.md in chunks.
- Practice Builder: I extended all seven practice files in `/Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/` (lab, exercise, debug, solution, rubric, quiz, interview). Nothing was run. The lab and exercise checks use hand-computed expected outputs and need a real run.

- **Lab:** Steps 13 to 19: cached fan-out with a mock client, failure handling, a local stand-in for cache diagnostics, the compaction swap, deferred-tools check, rate-limit sizing, and an optional paid automatic-caching step.
- **Exercise:** Part E, a `scale_kit.py` task with a `check_scale.py` script.
- **Debug:** 3 new faults in `buggy_fanout.py`: cold-cache fan-out, summarised messages left after a compaction swap, and billed tokens read from top-level usage.
- **Solution, rubric:** reference code and answers, rubric items and gaps for the new material.
- **Quiz:** 6 new questions (11 to 16).
- **Interview:** 4 new senior questions.

Every new heading is marked "(added 2026-11, deepening)". `code-check.md` listed no failures, so I changed nothing for it.

I did not read the `DEPTH_AUDIT.md` 11.3 section. Grep was disabled and the file's first 60 lines held no 11.3 content. I built the work list from `lesson.md` and `resources.md`, which already carry the deepened material. The `usage.iterations` entry field names are labelled stand-ins because the lesson did not verify them.

- Status: PASS with minor items
- Review rounds: 2
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: Opened and matched: (1) https://platform.claude.com/docs/en/build-with-claude/prompt-caching matched (read only the first 100,000 of 155,417 characters). The 512-token minimum for Sonnet 5.5, Haiku 5.5 and Opus 5.5, the 5-minute and 1-hour TTL, the price multipliers, the usage fields, the 20-block lookback, stacking with the Batch discount, and the max_tokens 0 pre-warming rules all match. I did not check the other models' minimums, the Bedrock automatic-caching 400 or the tool_choice invalidation claim. (2) https://platform.claude.com/docs/en/build-with-claude/batch-processing matched. This covers the 50% discount, most batches under 1 hour, the custom_id pattern, max_tokens at least 1, the max_tokens 0 and fallbacks restrictions, the possible spend-limit overshoot, the 1-hour cache tip, and ZDR not eligible. (3) https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use matched. It names asyncio.gather and Promise.all as options, shows is_error, uses ANTHROPIC_API_KEY, and has the 'Should be > 1.0' check. Also opened and matched: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency, https://platform.claude.com/docs/en/build-with-claude/context-editing (last 2,146 characters not read), https://platform.claude.com/docs/en/models/overview and https://pypi.org/project/anthropic/ (2.14.0, 24 Nov 2026, Python 3.10 or later).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/resources.md — Header line 3 and section 8 'Could not verify', last bullet: Says 11.1 and 8.1 have no lesson.md yet and that their names could not be matched. Both files now exist. I checked 11.1: its PRICES, cost_of, run_tools, step_row, a 'runs' list in the saved JSON, and the cache_write/cache_read/input row keys all match what lesson.md and lab.md assume. 8.1 section 3.7 'Trimming tool results at the source' also exists. FIX: Update the note to say the names were matched against the 11.1 and 8.1 lessons on the review date. Keep the note that 11.1's step_row has no tool_calls argument, which Part 3 of the lesson adds.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/lesson.md — Section 2 (prerequisites), section 3.4 ('The brief for this lesson did not read the compaction pages'), section 5 Part 1 ('The brief has no code sample'), section 10: The wording refers to 'the brief', 'the content team' and 'the brief read the first 100,000 of 155,417 characters'. A learner has no brief, so this is internal process wording that confuses a self-study reader. The 'Not verified' list also says 8.1 and 11.1 may not match, which is now stale. FIX: Reword to 'this lesson did not check ...' or 'the source page was only partly read'. Remove or update the stale prerequisite caveats.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/debug.md — Code comments and the last line ('compare your three faults with the common mistakes in lesson.md section 8'): The file already names the three helpers and says 'one fault per helper', which narrows the search. The final line points at lesson section 8, which lists the same faults. This is a mild hint, not an answer leak. All three faults are real, and the solution's hand arithmetic ($0.0074 buggy, $0.0017 fixed) is correct. FIX: Optionally tell the learner to read section 8 only after submitting their fixes. Optionally drop the 'one fault per helper' sentence.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/lesson.md — Section 3.3, paragraph after the minimum-size table: Says the 2.2 calendar agent is 'very likely below 512 tokens'. This is a guess with no source and no way for the learner to check it before the lab. FIX: Add 'count it with the 2.6 token counter' to that sentence. The lab already makes this check unnecessary by generating a long policy file.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/resources.md (8 sections, 26 key facts, 3 code samples, 5 resources).

Could not verify:
- The Pricing page and the server-side compaction (`compact_20260112`) page were not opened.
- The prompt-caching page was cut off at 100,000 of 155,417 characters. The last 55,417 were not read.
- The last 2,146 characters of the context-editing page were not read.
- The Claude Cookbook latency notebook was not opened.
- The 11.1 and 8.1 lesson.md files don't exist yet, so I could not match their names.
- No source gives measured speed-up numbers.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/lesson.md

Missing from brief (lesson works around each, listed under "Not verified"):
- No reference code for parallel tool execution, automatic caching, or context editing parameter shapes.
- No measured savings figures; none given.
- Compaction and pricing pages not opened.

Unsure of:
- Part 3 uses asyncio (`gather`, `to_thread`, `run`); topic 1.4 is not in the 11.1/8.1 prerequisite chain, so I glossed it briefly.
- `outcome.message.usage` attribute name in batch results is assumed.
- Combining `system` blocks with `tools` in one cached request is not shown in the docs sample.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/11-cost-and-performance/11.3-token-and-latency-optimisation/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Nothing was run, as the "Not run" line says. No TOPICS.md note names 11.3.

Notes:
- The lab carries its own fallback starter, so the learner needs no 11.1 files.
- The exercise has an offline check script (check_offline.py), a live trimming comparison and an optional batch stretch.
- The debug task runs offline and plants the three faults from lesson mistakes 4, 8 and 5.
- Dollar estimates for the lab and exercise are my own, derived from the lesson's prices.
- The 10% keep/revert limit in the exercise is my own rule, not from the lesson.
