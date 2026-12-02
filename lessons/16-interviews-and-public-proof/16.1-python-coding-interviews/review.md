# Review — 16.1 Python coding interviews for agent roles: timed problems on loops, async code, parsing, retries and tool handling

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 6 (Blockers: 0)
- New problems from the fixes: none. Item 1 is closed. resources.md now has fact 97 (line 147) with the gather order quote, and I confirmed the quote on https://docs.python.org/3/library/asyncio-task.html ('The order of result values corresponds to the order of awaitables in aws.' and 'If all awaitables are completed successfully, the result is an aggregate list of returned values.'). In lesson.md, the Sample 3 bullet (line 583) now quotes and cites asyncio-task. The old section 10 line about the brief not restating it is gone; line 1774 now points to fact 97. One small point, not a contradiction: fact 97 sits after fact 96 at the end of section 1 rather than next to facts 15-22, and it says so ('belongs with facts 15 to 22'). The lab's line 291 remark '(taught in 1.4)' is still accurate.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md: 3.7 SDK retry paragraph (line 138): the gloss '408, 409, 429 and 5xx (any code from 500 up)' is cited only to sdk-python. That page does not contain the gloss. The errors page does ('500 and above'). FIX: Add the [errors](https://platform.claude.com/docs/en/api/errors) link to that sentence, or replace the gloss with the errors-page wording '500 and above'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lab.md: Step 18a, change 1 (line 1289): 'Call chunks([1, 2, 3, 4, 5], 0)' does not raise ValueError, because chunks is a generator and its body only runs when iterated. FIX: Change the step to 'Run list(chunks([1, 2, 3, 4, 5], 0))'. Add one sentence saying the error appears only when the generator is iterated.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/solution.md: Part 4, Fault 4 'Why it is a fault': the 'Task exception was never retrieved' mechanism is stated as fact, but resources.md has no source for it. FIX: Mark it as a content-team observation, not from the docs, or remove the sentence. Keep debug.md's hedged 'You may also see'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/rubric.md: Q9 'Explained aloud' is a self-report with no artefact, so the 'talking through your reasoning' part of the outcome cannot be checked. FIX: In exercise.md Part A, ask for an audio recording or transcript of the first three minutes and the closing 'what I would add'. Score Q9 against lesson 3.2.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/resources.md: Section 8 'Status 2026-11-27' bullet (line 521) says 'Nothing is open in this brief.' This contradicts the unverified items listed in the same section. FIX: Reword to: 'No fix-list items are open; the unverified items listed in this section still stand.'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md: Sample 7 is_retryable bullet and 3.9: anthropic.EnforcedSpendLimitReachedError is not mentioned anywhere in the lesson or resources.md, nor is the rule to catch it before RateLimitError. FIX: Add the class and the 'put the narrower class first' example to resources.md fact 89. In lesson 3.9 and Sample 7, add one line telling the learner to catch EnforcedSpendLimitReachedError before RateLimitError and not retry it. Cite https://platform.claude.com/docs/en/api/errors.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 30 run, 30 passed, 0 reported failures before fixes; not run: 6 of 36 samples were not executed. (1) lesson 5B error-in-stream live client block calls the API, so it was only py_compiled (compiles). (2) lab Step 16 main-guard fragment was applied to retry.py instead of run alone. (3) and (4) exercise Part B and Part C signature lines have no body (py_compile SyntaxError, expected). (5) solution Part 4 worker fragment was only py_compiled (compiles). (6) solution Part 4 except fragment with a placeholder was only py_compiled (IndentationError, expected). Of the 30 executed, 3 are designed failures (debug Task 1 and Task 2 broken versions), counted as PASS per the debug rule, and 0 failures are unexpected. The exercise checks ran against the solution.md reference batch.py and stream.py, since no learner files exist. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/code-check.md under "## Deepening run (2026-11-27)". Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/16.1/
- Links checked: https://platform.claude.com/docs/en/api/errors: matched. The SDK retry rule ('408, 409, 429, and 500 and above', 'exponential backoff from 0.5 to 8 seconds', 'follow x-should-retry and retry-after in your own code'), 'limit your retries after a 429', the forced tool_choice model list and exact 400 text, the prefill 400 text for Claude 4.6 and later, httpx2.TransportError for a mid-stream drop, the Python class-by-status table and 'put the narrower class first' all match. https://platform.claude.com/docs/en/api/rate-limits: matched. The retry-after sentence and header description, the spend-cap 429 (no retry-after, 'Retrying, including the SDK's automatic retries, fails until access resumes'), the ramp_limit_exceeded advice ('at most one step per minute'), token bucket and '60 RPM ... 1 request per second', the ITPM counting rules, max_tokens not counting toward OTPM, and the anthropic-ratelimit-* header names all match. https://docs.python.org/3/library/asyncio-queue.html: matched. maxsize<=0 is infinite, the task_done ValueError, shutdown(immediate) added in 3.13 with the join warning, QueueShutDown on get, and the worker-pool sample with cancel plus gather(return_exceptions=True) all match.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/resources.md — Section 1 'Async' (facts 15-22); also lesson.md Sample 3 last bullet and section 10 'Not verified' line 'That gather returns results in input order is taught in topic 1.4. This topic's brief does not restate it.': Sample 3, lab Step 4 and solution Part 1 all rely on asyncio.gather returning results in the order the awaitables were passed: the zip(calls, done) pairing is what keeps each tool_use_id matched to its result. resources.md still has no fact for this. The round-1 review raised it and it is still open. Under the review rules, a load-bearing claim with no source in resources.md is not acceptable. FIX: Add a numbered fact to resources.md section 1 quoting the asyncio-task page ('The order of result values corresponds to the order of awaitables in aws') with https://docs.python.org/3/library/asyncio-task.html. Change the lesson Sample 3 bullet to cite asyncio-task directly, and remove or update the section 10 line that says the brief does not restate it.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md — 3.7, SDK retry paragraph: '408, 409, 429 and 5xx (any code from 500 up)' cited only to sdk-python: The gloss 'any code from 500 up' is not on the SDK page cited. The errors page does say 'the statuses 408, 409, 429, and 500 and above', so the claim is true but has the wrong citation. FIX: Add the [errors](https://platform.claude.com/docs/en/api/errors) link to that sentence, or replace the gloss with the errors-page wording '500 and above'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lab.md — Step 18a, change 1: 'Call chunks([1, 2, 3, 4, 5], 0) ... (range(0, 5, 0) raises ValueError in Python. Confirm it.)': chunks is a generator function, so calling it only builds a generator. Its body, and so range(0, 5, 0), does not run until the generator is iterated. A learner who only calls it will see no ValueError and will wrongly decide the note is false. This is the same laziness the step is meant to teach. FIX: Change the step to 'Run list(chunks([1, 2, 3, 4, 5], 0))'. Add one sentence: the error appears only when the generator is iterated, not when chunks(...) is called.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/solution.md — Part 4, Fault 4 'Why it is a fault' (the 'Task exception was never retrieved' explanation); also debug.md Task 2 Symptoms item 1: The mechanism given for the 'Task exception was never retrieved' message (a dead task's exception is never collected because gather comes after join) has no source in resources.md. It is stated as fact. FIX: Mark it as content team observation, not from the docs (as the solution does for the task_done trap), or remove the sentence. Keep debug.md's hedged 'You may also see'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/rubric.md — Q9 'Explained aloud': The outcome includes 'talking through your reasoning'. The only evidence is a self-report: no step records or writes down the talk-through, so nothing can be checked. This round-1 item is still open. FIX: In exercise.md Part A 'Say it aloud', ask the learner to record audio or write a transcript of the first three minutes and the closing 'what I would add'. Make rubric Q9 score that artefact against lesson 3.2 (restatement, two edge-case questions, plan with cost, three additions).
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/resources.md — Section 8, the 'Status 2026-11-27' bullet: '... Nothing is open in this brief.': This contradicts the open items listed just above it (raw_decode start index, pytest-asyncio unmarked-test behaviour, install commands, AWS jitter formulas, and others) and the next line ('Real interview question banks ... remain unverified'). FIX: Reword to: 'No fix-list items are open; the unverified items listed in this section still stand.'
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md — Sample 7, the is_retryable bullet ('This sample's retryable lambda does not look at the error code; a real one should'); resources.md fact 29/89: The errors page names a dedicated Python class for the spend-cap 429: 'Its own class, such as anthropic.EnforcedSpendLimitReachedError', and 'RateLimitError also catches EnforcedSpendLimitReachedError'. The lesson does not mention it. A learner using the real SDK therefore has no sourced way to detect the spend cap other than reading the body, and could put except RateLimitError before the narrower class. FIX: Add the class and the 'put the narrower class first' example to resources.md fact 89. In lesson 3.9 and the Sample 7 bullet, add one line: with the SDK, catch anthropic.EnforcedSpendLimitReachedError before RateLimitError and do not retry it. Cite https://platform.claude.com/docs/en/api/errors.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/resources.md. I added key facts 27-89 in sections 1A-1H, plus setup facts, reference code D-G, versions, 9 resources, maturity, advice and gaps. Existing content is unchanged. The section headings carry "(added 2026-11, deepening)". No code was run.

Audit bullets:
- Jitter and total-time budget: PARTLY VERIFIED. Jitter is described, but the AWS formulas page was unreadable. Time budget is advice only.
- retry-after in a hand-written retry: VERIFIED.
- Idempotency keys: PARTLY VERIFIED. Stripe and AWS pages only; no Claude idempotency header found.
- Circuit breaker, token bucket: VERIFIED.
- asyncio.Queue, workers, shutdown: VERIFIED.
- Streaming: VERIFIED.
- Tool input validation: VERIFIED.
- tool_choice, disable_parallel_tool_use: PARTLY VERIFIED. The `auto` meaning of the flag is not stated.
- Context/token budget: PARTLY VERIFIED. Trimming rule is inferred; last 2,146 characters of the context-editing page unread.
- JSON extraction: PARTLY VERIFIED. The `raw_decode` start-index argument and the end of the structured-outputs page are unconfirmed.
- Testing practice: PARTLY VERIFIED. pytest install commands and pytest-asyncio mode meanings not found.
- Typing, Big-O: PARTLY VERIFIED. `TypedDict` not read.
- Generic Python screen: PARTLY VERIFIED. `functools` not opened.
- Sample 4/3.7 shallow: VERIFIED.
- Observability: VERIFIED.
- wait/as_completed: VERIFIED.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/.

**Closed**
- Every "Missing subtopics" and "Shallow sections" bullet in the audit's 16.1 section, plus the missing-prose items it implied.
- Added concept sections 3.9 to 3.17, extra diagrams in section 4, and Samples 7 to 16.
- Added section 6 reliability/observability, a section 7 trade-off table, mistakes 11 to 20, explain-it-back prompts 4 to 6, and sources.
- Replaced the outdated "jitter not shown" text.
- Fixed the section 8 intro, which miscounted code versus habit mistakes.

**Not fixed**
- code-check.md had no real defects. I did not read CODE_CHECK.md.

**Unverified (stated in the lesson)**
- `raw_decode` error type and start index.
- Event payload shapes in Sample 13.
- `AsyncMock` with an iterable `side_effect`.
- `assert_not_awaited`.
- pytest-asyncio behaviour with a missing marker.
- pytest install commands.

**Caveat**
- Nothing run.
- Practice Builder: Edited all seven practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/. Nothing was run, so every expected output was traced by hand.

- **lab.md:** added Steps 9 to 16 (retry with jitter, `retry-after` and budget; idempotency keys; breaker; token bucket; worker pool and `wait`/`as_completed`; stream rebuild; validation, trimming and `raw_decode`; pytest), plus checklist items. The header already promised these steps but they did not exist.
- **exercise.md:** Part B (batch processor with queue, retries and idempotency keys) and Part C (stream assembly, history trimming), each with a check script.
- **debug.md:** Task 2 with two planted faults (`task_done` not in `finally`, spend-cap 429 retried).
- **solution.md:** reference answers for Parts B and C and Task 2.
- **rubric.md:** new section with must-haves, quality items, and the four gap headings.
- **quiz.md:** Q11 to Q18, with answers.
- **interview.md:** Questions 6 to 9.
- **exercise.md and debug.md:** added the "not run" line.

Not done:
- **DEPTH_AUDIT.md:** Grep was disabled and I did not read the 16.1 section. I worked from the lesson's added sections 3.9 to 3.17, so audit bullets are not checked one by one.
- **code-check.md:** no real defects to fix.
- **pytest steps:** the install commands and the missing-marker behaviour were never verified in the sources.


- Status: PASS with minor items
- Review rounds: 1
- Open items: 8 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls matched. https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use matched, including the 'How you run those calls is your decision' and 'Not executed: the preceding write_file call failed.' text. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python matched on retries, timeouts and the 3.10 requirement. I also opened handling-stop-reasons (seven values and the max_tokens and empty end_turn claims matched, but I read only the first 100,000 of 124,071 characters) and asyncio-task (gather order, 3.11 and GIL claims matched).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/resources.md — Section 1 Async (facts 15-22), and lesson.md 3.6, Sample 3 and lab Step 4: The lesson, lab and solution rely on `asyncio.gather` returning results in the order the awaitables were passed (the `zip(calls, done)` pairing that keeps tool_use_id matched to results). resources.md does not record this. The lesson defers it to topic 1.4 and says so. 1.4 does state it, and I confirmed the Python docs say it ('The order of result values corresponds to the order of awaitables in aws'). FIX: Add a numbered fact to resources.md with the Python docs quote and URL. Change the lesson sentence to cite asyncio-task directly as well as 1.4.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/exercise.md — Top of file and the check_agent.py block: Contains code (check_agent.py) that was never run, but has no 'Not run by the content team' line. lab.md and solution.md have one. debug.md has the same gap for debug_agent.py and debug_check.py. The check scripts decide whether the learner thinks they passed, so an unrun check is a real risk. FIX: Add the standard 'Not run by the content team - if a step fails, check the current official docs listed in resources.md' line at the top of exercise.md and debug.md. Add that the check scripts have not been run, so a FAIL on a correct solution should be reported.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/debug.md — Symptoms section, items 1-3: The symptoms nearly name the faults: 'the loop returned fewer than three results', 'tool boom failed ... and the model is never told', 'take about 0.6 seconds' (a sequential await), 'the loop does not stop and report it' at max_tokens. For a task meant to test finding faults under time pressure, this leaks most of the diagnosis. It also states the 400 error text. FIX: Reduce symptoms to observable output only (the check's FAIL lines, the timing, the IndexError). Remove the explanatory sentences about causes and about the API's 400 error. Keep those in solution.md.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md — Section 2 (Prerequisites), third paragraph of the 2.2 bullet: Says the lesson reuses the 2.2 names `run_tool`, `MAX_TURNS`, `messages`. The samples, lab and solution use `max_turns` (a parameter) and never `MAX_TURNS`. The exercise and solution use `max_parallel`, while Sample 3 and the lab use `max_at_once`. Names drift between the lesson and the practice. FIX: Change the sentence to name what is actually reused (`run_tool`, `messages`, a turn cap as `max_turns`). Use one name for the concurrency limit across lesson, lab and solution, or note the rename in exercise.md.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md — 3.7, SDK retry paragraph: The text adds '(any code from 500 up)' after 5xx. The SDK page says only '5xx server errors'. The code `code >= 500` also matches 600 and above, so the gloss is an unsourced claim. FIX: Remove the gloss or write '5xx (500 to 599)'. Make `is_retryable` use `500 <= code <= 599` in lesson, lab and solution, or note that the simplification is deliberate.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md — Section 5 intro, 'Five short samples. Sample 1 ... Samples 2 to 5 ... Sample 6': Says five samples, then lists six. FIX: Change to 'Six short samples'.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md — 3.4 and 3.7 (HTTP status codes): The status codes 408, 409 and 429 are used without saying what they mean. A learner working from zero may not know 429 is 'too many requests' or that 5xx means a server fault. FIX: Add one line in 3.7 giving the meaning of 408, 409, 429, 5xx and 400, using the names the SDK page gives (Request Timeout, Conflict, Too Many Requests, server errors).
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md — Outcome coverage (exercise.md 'Say it aloud', rubric Q9, lab Step 8): The outcome includes 'talking through your reasoning'. The practice asks the learner to speak aloud but has nothing to check it. Q9 is a self-report, and no step has a partner, recording or transcript. FIX: Add to the exercise or rubric a step to record or write a transcript of the first three minutes and the closing 'what I would add', then score it against 3.2.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/resources.md with all 8 sections and 26 key facts.

Could not verify:
- No official source lists real agent-role coding interview questions. The problem types and interview habits are in section 7 as team advice.
- The stop-reasons page was cut off at 100,000 of 124,071 characters.
- Several pages (asyncio, json, Semaphore, PyPI, Anthropic blog) were read only as summaries.
- Retry libraries such as tenacity and model pricing were not opened.
- No code was run.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md

Missing from the brief:
- No source for real agent-role interview questions or format, so all interview advice is labelled team advice.
- No random-number API source, so the retry sample has no jitter.
- No `retry-after` handling code.
- No retry library.
- `gather` result ordering is not restated; Sample 3 relies on 1.4 for it.

Unsure:
- All six samples are content-team code built on a fake client, none run.
- Sample 1 uses `self.__dict__.update`, slightly beyond entry-level Python.
- Sample 2 is about 41 lines.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Nothing was run.

- The practice is built on the lesson's fake-client samples. It needs no API key and costs nothing.
- The exercise is a combined async runner with a retry and JSON parsing. It comes with a check script, which I wrote but never ran.
- The debug task plants three faults: an unanswered failed tool call, tools run one after another, and a loop that exits only on end_turn. It comes with a check script.
- The inputs had no section for this topic in the "Notes for the content team" part of TOPICS.md, so I did not read it.
- The inputs have no source for jitter or the retry-after header. The solution names them as gaps and shows no code.
