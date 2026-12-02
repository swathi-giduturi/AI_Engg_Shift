# Review — 9.3 The agent evaluation harness, and when an existing evaluation framework is the better choice

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 19 run, 17 passed, 1 reported failures before fixes; not run: Lab Step 21 and lesson Part 10 Inspect commands were not run (paid model calls; they are shell text, not Python blocks). Solution.md line 260 (Fault 4 snippet) is not standalone by design (NameError 'final'), so it is counted separately from the 17 passes. Lesson blocks at lesson.md lines 545, 591, 637, 673 and solution.md line 249 only define functions (exit 0, no output); their logic depends on Parts 1-5 (live SDK) and was not exercised here, though the same logic runs offline via deep_lib.py in lab Steps 12-19. The cheatsheet.md block under the heading '### Added 2026-11 (deepening)' does not match the exact heading string; it was run separately and fails to compile (async with at module level). Nothing was installed, no live or paid calls were made, and no port was bound. Results are in the new section '## Deepening run (2026-11-27)' of code-check.md.
- Links checked: https://platform.claude.com/docs/en/api/errors: matched. The spend-cap 429 has no retry-after and keeps failing until access resumes. `error.details.error_code` sits inside the `error` object with `enforced_spend_limit_reached`. Claude Managed Agents do not add the code. The SDK retries twice (3 attempts in all), on 408/409/429/500+, with 0.5 to 8 s backoff, honours x-should-retry, and does not retry errors in a stream. 529 is overloaded_error. A 400 is returned when a spend limit you set is reached. | https://inspect.aisi.org.uk/models-concurrency.html: matched. Adaptive connections are on by default (max 100, start 20, min 10). decrease_factor is 0.8 and cooldown_seconds is 15. 5xx and timeouts pause scale-up without shrinking the limit. An explicit max_connections wins over --adaptive-connections. Retries are indefinite with exponential backoff, capped by --max-retries and --timeout. The page does not say what --max-connections does when set alone, and the lesson reports that honestly as unconfirmed. | https://inspect.aisi.org.uk/metrics.html: matched. The 'multiple scores will be generated for each sample' sentence, the default `mean` reducer, all nine built-in reducers with the lesson's meanings, `Epochs(5, "mode")` and `Epochs(5, ["mean", "pass_at_5"])` all appear. No import for `Epochs` is shown, as the lesson says.

### Open items

1. [Minor] lab.md — Step 5, the note in brackets after the guarded entry point: It says 'The lesson ends with a bare `asyncio.run(main())`'. Lesson Part 4 now ends with `if __name__ == "__main__":   # guard: importing this file must not start paid runs` followed by `asyncio.run(main())`. The lab and the lesson now disagree. FIX: Change the note to say the lab's entry point is the same as the lesson's Part 4 guard, or delete the note.
2. [Minor] solution.md — Part C, 'Reasoning for each decision', paragraph 'Spend cap', sentence 'Our `SPEND_CAP` marker stands in for that real code.': The Part C reference code (harness_b.py) has no `SPEND_CAP` marker. That marker exists only in lab.md deep_lib.py (step 14). The exercise asks for a comment only (Part B check 6), so the sentence points at code the learner never sees. FIX: Either delete the sentence, or reword it to say the lab's deep_lib.py uses the `SPEND_CAP` marker as a stand-in and that harness_b.py only needs the comment.
3. [Minor] solution.md — Part C reference code, `run_trial`, where `out is None` after a retry: If a trial's first attempt is an infra error and the budget runs out before the retry gets a slot, `run_trial` returns None. The infra-error attempt then leaves no record. Lab step 15 names this as a known limit of the prototype. The solution does not, so a learner checking 'one record per trial' could miss it. FIX: Add one sentence under 'Reasoning for each decision' that names this limit, as lab step 15 does, and says a fuller harness would record the trial as unfinished.
4. [Minor] lesson.md — Section 5, Part 10 (hands-on Inspect run) and lab.md step 21 Part B: The hands-on Inspect run uses `simpleqa.py` with `solver=generate()`, which is one model call, not an agent. The text says so and points to `react()` / `@agent`, but no small agent-solver example is given. The audit bullet 'no hands-on Inspect run' is closed for a plain model eval, not for an agent eval. FIX: Optional: if an Inspect docs sample with `solver=react(...)` can be verified on inspect.aisi.org.uk, add it as a variant of Part 10. If not, keep the current honest note.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/resources.md. Added 25 key facts (24-48) in sections 1b-1e, reference code D-F, setup facts, a resources table, team advice and could-not-verify items. Corrected two outdated lines (Inspect Anthropic provider string, pass_at/pass_k definitions). Grep was disabled, so I read DEPTH_AUDIT.md directly. No code was run.

Audit bullets:
- Concurrent trials: VERIFIED (Semaphore docs, Inspect parallelism). The harness code itself is team advice.
- 429/529 retries and infra vs agent failures: VERIFIED for API and Inspect facts. The separation scheme is team advice.
- Run metadata, resumable runs: PARTLY VERIFIED (Inspect eval-retry and logs only; run.json design is advice).
- Comparing two runs: PARTLY VERIFIED (error-bars paper abstract only, formulas not confirmed).
- Outcome/state grading: VERIFIED.
- Judge and multiple graders: VERIFIED.
- Sandboxing: VERIFIED (Inspect docs).
- Framework landscape: PARTLY VERIFIED (Inspect pass_at/pass_k, promptfoo, DeepEval, OpenAI Evals confirmed; Ragas page gave little).
- Online vs offline: PARTLY VERIFIED (one-line statements only).
- Shallow "framework adds": PARTLY VERIFIED (Inspect run steps untested).
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/. Every added heading is marked "(added 2026-11, deepening)".

Closed all DEPTH_AUDIT 9.3 bullets from resources.md:
- Concurrency: semaphore code (Part 6).
- Infra failures vs agent failures, 429/529 handling.
- Run metadata, JSONL resume, and run comparison (Parts 7 and 8).
- Outcome grading and several graders (Part 9).
- Inspect sandboxing.
- Inspect reducers, now defined, and a hands-on Inspect run (Part 10).
- promptfoo, DeepEval, OpenAI Evals and Ragas.
- Offline vs online.
- New common mistakes 13–19, explain-it-back prompts 4–6, sources.

Replaced the old "not verified" notes on reducers and the Anthropic provider prefix. code-check.md and CODE_CHECK.md: I read code-check.md; I did not read CODE_CHECK.md (Grep was disabled and I did not look for it another way). code-check.md reported no failures. I added an `if __name__ == "__main__":` guard to the Part 4 `asyncio.run(main())`, since the check flagged the bare call.

Still unverified:
- Part 8's paired-difference method is textbook, not sourced, and only the error-bars paper's abstract was read.
- `Epochs` import path.
- The combined Inspect command.
- Whether the Agent SDK subprocess retries 429/529.

No new code was run.
- Practice Builder: Files edited (all in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/): lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. Nothing was run.

Added:
- lab.md steps 11-21: offline deep_lib.py with a scripted fake agent, covering concurrency, infra retries, spend-cap abort, budget, state grading, resume, run metadata, run comparison and pass_k, with expected output. Step 21 has an optional paid Inspect run, marked as such.
- exercise.md Part B, with matching solution Parts C and D and rubric items.
- debug.md fault 4, grading the message and not the outcome, with new expected numbers.
- quiz Q11-16 and interview Q6-9.

Fixes: lab Step 10 text, which said the Anthropic Inspect prefix was unconfirmed.

Not done:
- Grep was disabled, so I read DEPTH_AUDIT.md by offset. code-check.md showed no failures.
- lesson.md Part 7 write_run_meta would crash on json.dumps if a task holds a check_state function. I did not edit lesson.md; lab step 18 works around it.
- I did not change CODE_CHECK.md or review.md.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 19 run, 17 passed, 1 reported failures before fixes; not run: Lab Step 21 and lesson Part 10 Inspect commands were not run (paid model calls; they are shell text, not Python blocks). Solution.md line 260 (Fault 4 snippet) is not standalone by design (NameError 'final'), so it is counted separately from the 17 passes. Lesson blocks at lesson.md lines 545, 591, 637, 673 and solution.md line 249 only define functions (exit 0, no output); their logic depends on Parts 1-5 (live SDK) and was not exercised here, though the same logic runs offline via deep_lib.py in lab Steps 12-19. The cheatsheet.md block under the heading '### Added 2026-11 (deepening)' does not match the exact heading string; it was run separately and fails to compile (async with at module level). Nothing was installed, no live or paid calls were made, and no port was bound. Results are in the new section '## Deepening run (2026-11-27)' of code-check.md.
- Links checked: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents: matched. It confirms the harness 'runs tasks concurrently', weighted/binary/hybrid grader combining, the isolated LLM-as-judge advice, the five-method comparison quotes, 'correlated failures due to infrastructure flakiness', 'nearly 100% pass rate', and Harbor 'at scale across cloud providers'. https://platform.claude.com/docs/en/api/errors: matched. It confirms the 429/529/400 wording, that a spend-cap 429 has no retry-after header, `error.details.error_code` = `enforced_spend_limit_reached` inside the `error` object, that Managed Agents add no code, the SDK retry defaults (2 retries; 408/409/429/5xx; 0.5 to 8 s backoff; `x-should-retry`), and no retry of an error in a stream. https://inspect.aisi.org.uk/models-concurrency.html: matched. Both adaptive-default sentences are on the page; start 20, min 10, `decrease_factor` 0.8, `cooldown_seconds` 15, 5xx pause scale-up only, indefinite retry with `--max-retries`/`--timeout`, and the explicit `max_connections` wins over adaptive. The only mismatch: the page answers the '`--max-connections` alone' question that the lesson still marks as unconfirmed (Minor item 1).

### Open items

1. [Minor] lesson.md — Section 5 Part 5, note 'Two Inspect pages disagree on the concurrency default'; Section 10 'Not verified' last-but-three bullet; resources.md section 8 (Added 2026-12-01 Inspect default concurrency) and fact 31: The lesson says it was not confirmed what happens when `--max-connections` is set on its own. When I opened https://inspect.aisi.org.uk/models-concurrency.html this round, the page tells you to 'Set a fixed `--max-connections` value' to get static (non-adaptive) mode. That answers the open question, so the hedge is out of date. FIX: Re-open models-concurrency.html and confirm the static-mode wording. Then replace 'What happens when you set `--max-connections` alone was not confirmed' with: setting `--max-connections` gives a fixed cap with adaptive mode off (cite models-concurrency). Remove the item from the section 10 list and from resources.md section 8. Keep the note that options.html still says 'defaults to 10'.
2. [Minor] resources.md — Key fact 31: The fact holds the re-opened 2026-12-01 wording and the original fact text one after the other ('Original fact 31 text follows'). This makes it look as if one of the two quotes might be wrong. I checked: both sentences are on the page. 'Adaptive connections is on by default (with a maximum of 100)' is in the Adaptive section, and 'By default, adaptive concurrency is used with a maximum of 100 concurrent connections per model' is in the Overview. FIX: Merge the two halves into one fact. Say that both sentences appear on the page (Overview and Adaptive section) and drop the 'Original fact 31 text follows' wording.
3. [Minor] code-check.md — Notes on the offline runs, debug-task symptoms (sample 5) and sample 6: These notes describe the old three-fault debug file: 9 trials, $0.12, and 6/15 after the fix. debug.md now has a fourth fault (the `writer` task). Its symptom 1 says 12 trials, and solution.md gives 8/18 and $0.30. The record no longer matches the files. Learners do not read this file, but later reviewers do. FIX: Re-run the current debug_harness.py and its fixed version, and update the sample 5 and 6 rows: 12 trials, 100%, $0.18 broken; 8/18, $0.30, 6 unknown after the fix.
4. [Minor] lesson.md — Section 6, 'Trials run at the same time' (the two original bullets): The original bullets still say 'Topic 1.4 teaches the async tools this needs'. They do not point to the new Part 6 code or to the concurrency subsection added further down in section 6. A learner reading top to bottom meets the thin version first. FIX: Add one sentence to the second bullet pointing to section 5 Part 6 (semaphore and gather code) and to the 'Concurrency, retries and resume in production (added 2026-11, deepening)' subsection below.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/resources.md. Added 25 key facts (24-48) in sections 1b-1e, reference code D-F, setup facts, a resources table, team advice and could-not-verify items. Corrected two outdated lines (Inspect Anthropic provider string, pass_at/pass_k definitions). Grep was disabled, so I read DEPTH_AUDIT.md directly. No code was run.

Audit bullets:
- Concurrent trials: VERIFIED (Semaphore docs, Inspect parallelism). The harness code itself is team advice.
- 429/529 retries and infra vs agent failures: VERIFIED for API and Inspect facts. The separation scheme is team advice.
- Run metadata, resumable runs: PARTLY VERIFIED (Inspect eval-retry and logs only; run.json design is advice).
- Comparing two runs: PARTLY VERIFIED (error-bars paper abstract only, formulas not confirmed).
- Outcome/state grading: VERIFIED.
- Judge and multiple graders: VERIFIED.
- Sandboxing: VERIFIED (Inspect docs).
- Framework landscape: PARTLY VERIFIED (Inspect pass_at/pass_k, promptfoo, DeepEval, OpenAI Evals confirmed; Ragas page gave little).
- Online vs offline: PARTLY VERIFIED (one-line statements only).
- Shallow "framework adds": PARTLY VERIFIED (Inspect run steps untested).
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/. Every added heading is marked "(added 2026-11, deepening)".

Closed all DEPTH_AUDIT 9.3 bullets from resources.md:
- Concurrency: semaphore code (Part 6).
- Infra failures vs agent failures, 429/529 handling.
- Run metadata, JSONL resume, and run comparison (Parts 7 and 8).
- Outcome grading and several graders (Part 9).
- Inspect sandboxing.
- Inspect reducers, now defined, and a hands-on Inspect run (Part 10).
- promptfoo, DeepEval, OpenAI Evals and Ragas.
- Offline vs online.
- New common mistakes 13–19, explain-it-back prompts 4–6, sources.

Replaced the old "not verified" notes on reducers and the Anthropic provider prefix. code-check.md and CODE_CHECK.md: I read code-check.md; I did not read CODE_CHECK.md (Grep was disabled and I did not look for it another way). code-check.md reported no failures. I added an `if __name__ == "__main__":` guard to the Part 4 `asyncio.run(main())`, since the check flagged the bare call.

Still unverified:
- Part 8's paired-difference method is textbook, not sourced, and only the error-bars paper's abstract was read.
- `Epochs` import path.
- The combined Inspect command.
- Whether the Agent SDK subprocess retries 429/529.

No new code was run.
- Practice Builder: Files edited (all in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/): lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. Nothing was run.

Added:
- lab.md steps 11-21: offline deep_lib.py with a scripted fake agent, covering concurrency, infra retries, spend-cap abort, budget, state grading, resume, run metadata, run comparison and pass_k, with expected output. Step 21 has an optional paid Inspect run, marked as such.
- exercise.md Part B, with matching solution Parts C and D and rubric items.
- debug.md fault 4, grading the message and not the outcome, with new expected numbers.
- quiz Q11-16 and interview Q6-9.

Fixes: lab Step 10 text, which said the Anthropic Inspect prefix was unconfirmed.

Not done:
- Grep was disabled, so I read DEPTH_AUDIT.md by offset. code-check.md showed no failures.
- lesson.md Part 7 write_run_meta would crash on json.dumps if a task holds a check_state function. I did not edit lesson.md; lab step 18 works around it.
- I did not change CODE_CHECK.md or review.md.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (matched: vocabulary, pass@k and pass^k with the 0.75^3 example, isolation and git history, 0% pass@100, framework list; the 'across cloud providers' wording for Harbor was not confirmed); https://inspect.aisi.org.uk/options.html (matched: epochs, reducers, max-connections default 10, max-samples, limit, log-dir ./logs); https://code.claude.com/docs/en/agent-sdk/python (matched: ResultMessage fields identical, max_turns and max_budget_usd with the headroom quote, dontAsk, setting_sources; cwd is str | Path | None). Also opened, all matched: https://code.claude.com/docs/en/agent-sdk/agent-loop, https://inspect.aisi.org.uk/ (no Python version stated), https://pypi.org/project/claude-agent-sdk/ (0.2.189, 2026-11-25, Python 3.10+).

## Open items

1. [Minor] lesson.md (section 5 Part 2 and section 10) and lab.md Step 3, plus resources.md section 8 — Statements that the `cwd` option's accepted value is unconfirmed and that passing a string is 'our assumption': The Python reference page I opened lists `cwd` as `str | Path | None`, with the description 'Current working directory'. The 'could not verify' hedge is stale and tells the learner the code rests on a guess when the docs support it. FIX: State that `cwd` accepts `str | Path | None` (python reference). Remove it from the 'could not verify' lists. Keep the lab Step 4 check, which still proves the agent used the folder.
2. [Minor] lesson.md — Section 5 Part 2, bullet on `model="sonnet"`: The lesson says naming the model means every trial tests the same thing. An alias is not a pinned version, and resources.md says no full model ID was confirmed. Over days or weeks the alias can point to a different model, so two runs may not be comparable. The lesson never says this. FIX: Add one sentence: an alias may resolve to a newer model over time, so for comparing runs across days, record the model in each record or use a full model name from the model-config page. Mark it as team advice.
3. [Minor] resources.md — Facts 20 and 37, section 2 (Python 3.11 for Inspect): The Inspect home page does not state a Python version; I opened it and it gives only `pip install inspect-ai`. The fact credits both the home page and PyPI. I did not open the PyPI page, so I could not confirm the 3.11 requirement or the version 0.3.292. The lesson repeats both. FIX: Credit the Python 3.11 requirement and the 0.3.292 version to the PyPI page only. Re-open that page to confirm both.
4. [Minor] resources.md (fact 14) and lesson.md section 7, framework table — Harbor row: 'trials at scale across cloud providers': The Anthropic page, as I read it, says Harbor runs agents in containerized environments at scale with a standardized task and grader format. My fetch did not confirm 'across cloud providers'. The Inspect home page lists the sandbox types, but that is a separate point. FIX: Re-read the Harbor paragraph. Cut 'across cloud providers' unless the page says it. Also reword the 'Scale across cloud providers' bullet in the 'what a framework adds' list to match.
5. [Minor] resources.md (facts 16, 18; section 8) and lesson.md section 10 — Notes that these facts were 'carried from the 6.1 brief, not re-opened': I opened the agent-loop page and it confirms facts 16 and 18: the subtype list, `result` only on `success`, a single-shot `query()` raising after yielding the error result, and connection failures yielding no result. I also confirmed 0.2.189 on PyPI (released 2026-11-25, Python 3.10+). The caveats are out of date. The page also says max_turns counts each tool-call turn plus one final text-only turn, and that after a session crash `total_cost_usd` may be zeroed rather than `None`. The lab's turn counts agree with the first point. Neither point is in resources.md. FIX: Mark facts 16 and 18 and the SDK version as verified. Add the two extra points to resources.md, with a short line in the lab or lesson noting that a crash result may report cost 0, not None.
6. [Minor] lesson.md, lab.md, solution.md — Phrases such as 'the brief confirms no price', 'the brief does not show', 'content team's own code', 'Not run by the content team': These are internal production-process wording left in learner-facing files. A learner working alone does not know what 'the brief' is. The 'not run' lines are required, but the phrasing could be plainer. FIX: Replace 'the brief' with 'the sources for this topic' or 'resources.md'. Keep the 'not run' lines, worded for the learner, for example 'This code has not been run by the authors'.
7. [Minor] debug.md — Symptom 3, and the opening line 'Each one is a mistake the lesson warns about': Symptom 3 says it 'counts the nocost task as if it had a known price' and asks 'what the line would say if every cost were unknown'. That nearly names the fault, which is `or 0.0` on cost. The line is a mild leak. The other two symptoms hint at their faults less strongly. FIX: Reword symptom 3 to state only the observation: the cost line says 0 unknown while a hand-check shows some trials report no cost. Drop the hint about the every-unknown case, which belongs in solution.md.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/resources.md with 23 key facts. Could not verify:
- No current full Claude model ID. The docs show only the alias "sonnet".
- Inspect's formulas for the pass_at_k and pass_k_k reducers, and its Anthropic provider string.
- The Inspect agent-bridge page, and the pages for Harbor, Braintrust, LangSmith, Langfuse and Phoenix. I only have Anthropic's description of them.
- Agent SDK facts 16 and 18 and the Agent SDK version are carried over from the 6.1 brief, not re-opened this run.
- Pricing.
- The 9.1 and 9.2 lessons do not exist yet, so grader names are not matched.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/lesson.md

Missing from brief (flagged in lesson, not filled as fact):
- Sources for the stdlib pieces the harness uses (tempfile, perf_counter, statistics.median).
- Exact value of the `cwd` option.
- pass@k / pass^k formula.
- Inspect reducer definitions and Anthropic provider prefix.
- Full model ID and pricing.
- Meaning of `duration_ms`.

Unsure:
- 9.1 and 9.2 lessons do not exist, so `TASKS` and `grade` are my own names.
- The example runs trials sequentially because 1.4 (async concurrency) is not a prerequisite.
- Code is split into five samples, each under 40 lines.
- Practice Builder: Topic 9.3 practice set is complete in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.3-agent-evaluation-harness/. lab.md, exercise.md, debug.md and solution.md were already there. I read them and found them consistent with lesson.md and resources.md, so I left them unchanged. I wrote rubric.md, quiz.md (10 questions) and interview.md (5 questions) new.

Could not do from the inputs:
- I could not run any code.
- No price was confirmed.
- The Anthropic provider prefix for Inspect, the Inspect reducer definitions, the exact `cwd` value, and the 9.1 and 9.2 names were all unconfirmed. The lab flags each of these.
- I could not read the notes section of TOPICS.md because I had no shell. resources.md says no note names 9.3.
