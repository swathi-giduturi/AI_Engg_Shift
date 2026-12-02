# Review — 1.4 Async code

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 2
- Open items: 1 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md: The table in 'Sources and what could not be verified' > 'Source list' (around lines 1235-1258) has only Title/URL/Covers/Rating columns. CLAUDE.md section 3 requires Prerequisites and Time for every resource. This item was left alone on purpose because it is Minor. FIX: Add Prerequisites and Time columns. Copy the values already in resources.md section 5 (for example Queues: Tasks, 15 min; contextlib: with statements, 15 min). Fill the same columns for the aiolimiter PyPI row.

## History

### lesson rewritten for teaching quality, 2026-12-02 (superseded)

- Status: USABLE (items open, no blockers)
- What changed: `lesson.md` was rewritten (mental model first, one idea at a time, source labels kept short and inline, deepening material woven in). The previous lesson is in Git history (commit 1a9ee15). The practice files were not rewritten; the lesson ends with a table that maps the old section and sample names they use to the new headings.
- Review: The first review said FIX FIRST (three blocking items); the final fixes were applied but not re-reviewed. Two independent reviews checked it against the original and the sources; every lost fact they listed was restored.
- Open items: the final fixes need one more check, and `lab.md`, `quiz.md`, `debug.md` and `solution.md` still use the old section names (the mapping table covers them).

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 43 run, 26 passed, 2 reported failures before fixes; not run: Not run: 02 (lesson.md:195), 24 (lab.md:1266) and 32 (lab.md:1513) are fragments that are not valid Python on their own; py_compile fails. 09 (lesson.md:821) and 34 (lab.md:1562) import aiolimiter, which is not installed; installs are prohibited, so py_compile only (passes). Observed only, no expected output stated: 01, 05, 06, 07, 08, 35, 37, 38, 39, 41. Support modules were copied in for 16, 17, 36, 38, 39, 40 from the existing lab, exercise and solution blocks. Work copies are under deepen/run/ rather than deepen/1.4/. Results appended to code-check.md under "## Deepening run (2026-11-27)". Passed counts 18 exact-output matches, 6 expected-error runs (03, 22, 23, 27, F1, F2), 2 check-kit or pytest runs (36, 40).
- Links checked: https://docs.python.org/3/library/asyncio-task.html: matched. Confirmed: uncancel 'isn't expected to be used by end-user code' with the 3.13 rescind change; the TaskGroup body-cancel text 'will not bubble out'; as_completed async iteration in 3.13 with 'remaining tasks continue to run'; wait() 'does not raise TimeoutError' and coroutines forbidden since 3.11; shield 'not recommended'; Timeout when/reschedule/expired; TaskGroup.cancel added in 3.15; wait_for implemented with timeout() since 3.12; create_task context copy. https://aiolimiter.readthedocs.io/en/latest/: matched. Confirmed: 'A leaky bucket rate limiter', AsyncLimiter(max_rate, time_period=60), burst equal to max_rate, max_rate=1 for no bursts, Python 3.10+, token bucket not mentioned, consistent with the lesson's 'not verified' note. https://anyio.readthedocs.io/en/stable/cancellation.html: matched. Confirmed: level vs edge cancellation, 'hit with a cancellation exception any time it hits a yield point', the asyncio.Condition busy-wait warning, move_on_after/fail_after, CancelScope(shield=True), tg.cancel_scope.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lab.md — Step 16, the 'Optional, Python 3.13 or newer only' paragraph (around line 902): The note tells the learner to replace the first loop with `async for earliest in asyncio.as_completed(tasks): result = await earliest`. In step16.py the first loop works on `coros`, and `tasks` is only defined further down. On 3.13+ the swap raises NameError instead of showing the 3.13 feature. On 3.11 and 3.12 it also raises NameError, not the version error that mistake 21 asks the learner to write down. So the optional step teaches nothing and points the learner at the wrong cause. FIX: Point the note at a loop that already has tasks: either (a) wrap the coroutines first (`tasks = [asyncio.create_task(c) for c in coros]`, then `async for earliest in asyncio.as_completed(tasks): result = await earliest`), or (b) tell the learner to put the `async for` form in the second loop, where `tasks` exists. Give the expected output for 3.13+ (same finish order b, c, a) and say that on 3.11/3.12 the error to record comes from `async for` itself.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md — Section 3.18, last bullet under the Condition example (line 323): 'The matching lab sub-step has not been added: lab.md is outside this edit's scope.': This line is out of date and now contradicts lab.md. Lab Step 23(c) is that sub-step: it runs this exact Condition example, including the break-it-on-purpose run without the lock, and the Part 2 checklist lists it. A learner reading the lesson is told there is no lab practice for Condition when there is. FIX: Replace the bullet with a pointer such as 'You run this, and the failure mode above, in lab step 23(c).' Or delete the bullet.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md — Section 10, the 'Added 2026-11 (deepening)' sources table (lines 1130-1142): The added resources table has only Title/URL/Covers/Rating columns. It drops the Prerequisites and Time columns that CLAUDE.md section 3 requires for every resource. The original table and resources.md section 5 both have those columns. FIX: Add the Prerequisites and Time columns, copying the values already in resources.md section 5 (for example Queues: Tasks, 15 min; contextlib: with statements, 15 min). Fill the same columns for the aiolimiter PyPI row.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md — Section 10 'Not verified' list (lines 1152 and 1158): Two lines disagree. Line 1152 says the separate check run 'ran most samples'. Line 1158 says 'Samples D to I ... have not been run by the team'. code-check.md's deepening run did execute most of the added blocks, with 18 output matches, and it did not run the aiolimiter blocks or fragments. A learner cannot tell which samples have observed evidence behind them. FIX: Reword line 1158 to: 'Samples D to I were built by the content team and not run by it; the separate check run in code-check.md (Python 3.12) ran them, except the aiolimiter samples and fragments.' Keep the per-sample 'Not run by the content team' lines unchanged.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/resources.md. I added key facts 29-92 in subsections 1A-1H, reference samples D-J, setup and version lines, 9 resource rows, and maturity, team-advice and could-not-verify entries. Every added heading is marked "(added 2026-11, deepening)". Sample J (timeout inside a TaskGroup) is my own composition, not from the docs, and I did not run it. Samples E and F are shortened from the docs and also unrun. The only existing line I changed was the old "subgroup/split not verified" item, which is now resolved.
  
  I read the DEPTH_AUDIT 1.4 list directly because Grep was disabled.
  
  Audit bullets:
  Missing subtopics
  - Cancellation semantics: VERIFIED
  - as_completed: VERIFIED
  - wait with FIRST_COMPLETED / FIRST_EXCEPTION: VERIFIED
  - Queue and worker pools: VERIFIED
  - Async iteration and async generators: PARTLY VERIFIED (asend/athrow method reference not read)
  - Async context managers: VERIFIED
  - ExceptionGroup .exceptions/split/subgroup: VERIFIED
  - Running async where a loop already runs, run_coroutine_threadsafe: PARTLY VERIFIED (no Jupyter guidance, no error text on the page)
  - contextvars: VERIFIED
  - Rate limiting, token bucket vs semaphore: PARTLY VERIFIED (aiolimiter leaky bucket only; no official token-bucket source)
  - Event, Lock, Condition, races: VERIFIED (race advice is my own inference, labelled as such)
  - anyio/trio: PARTLY VERIFIED (anyio only; Trio docs not opened)
  
  Shallow sections
  - Blocking code with run_in_executor and process pools: PARTLY VERIFIED (pickling rules not on the page)
  - Semaphore vs per-second limits: PARTLY VERIFIED (the docs are silent on rate limits)
  - Sample B, timeout inside a TaskGroup: PARTLY VERIFIED (composed from documented behaviours, no official example)
  - Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md and cheatsheet.md. Nothing was run.
  
  Added to the lesson:
  - Sections 3.11-3.19: cancellation, as_completed/wait, ExceptionGroup members, queues and worker pools, async iteration/generators/context managers, sync/async bridging, contextvars, locks/events/conditions and race conditions, semaphore vs rate limit.
  - Also added: internals diagrams and flows (section 4), Samples D-I (section 5), aiolimiter and contextvars examples (section 6), alternatives, AnyIO and version gates (section 7), mistakes 12-21 (section 8), prompts 4-8 (section 9) and new sources (section 10).
  
  Edits to existing text:
  - The "not shown" line on reading group exceptions now points to Sample D.
  - The sub-exception wording and the unmarked pytest test are now recorded as observed in a check run, not as docs claims.
  
  Missing or unverified, all listed in section 10:
  - Exact `RuntimeError` text for `asyncio.run()` inside a running loop, and Jupyter guidance.
  - Debug-mode wrong-thread message.
  - Process-pool pickling rules.
  - Official token-bucket description.
  - Trio's own docs.
  - Any docs example of a timeout inside a TaskGroup.
  
  Samples D-I are unrun. `code-check.md` showed no defects. I did not read `CODE_CHECK.md` and had no Grep tool.
  - Practice Builder: Topic 1.4 practice deepened. Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/: lab.md (new steps 14-24), exercise.md (Part 2 with check_pipeline.py kit, 15 checks), solution.md (A2 and B2), debug.md (fault 4: task_done skipped), rubric.md, quiz.md (Q11-17), interview.md (Q6-9).
  Code-check fixes: the lab's unmarked-test step now says "failed, not skipped". I also added the observed SyntaxError and debug-mode wording to the lab.
  Not done: the DEPTH_AUDIT.md "#### 1.4" section could not be searched, because Grep is disabled. I worked from the lesson and resources instead. CODE_CHECK.md was not read, only the folder's code-check.md. None of the new code was run, so its expected outputs come from reading the docs.
  

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://docs.python.org/3/library/asyncio-task.html (mostly matched; the TaskGroup safety guarantee, the create_task weak-reference note, the timeout 3.11 notes and 'only caught outside', the gather 'won't be cancelled' sentence, wait() not raising TimeoutError, the to_thread GIL sentence, the ExceptionGroup and KeyboardInterrupt sentences and the wait_for 3.11 change note all match. Mismatch: 'more modern alternative' is said of create_task(), not gather); https://docs.python.org/3/reference/compound_stmts.html (matched: both except* sentences are verbatim); https://pytest-asyncio.readthedocs.io/en/stable/concepts.html (mostly matched: the strict and auto definitions match; the 'simplest default for asyncio-only projects' phrasing is a paraphrase of two separate statements)

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/resources.md — Key fact 13 (first sentence) and section 6 Maturity: Both say the docs call TaskGroup 'a more modern alternative with stronger safety guarantees' and use that to say gather and wait_for 'show an older style'. The page's only 'more modern alternative' sentence is 'The asyncio.TaskGroup class provides a more modern alternative to create_task()'. It is about create_task, not gather or wait_for. The 'stronger safety guarantees than gather' sentence is real but is a separate sentence. Fact 13 does note the distinction in its parenthesis, but the headline claim and section 6 still merge the two. FIX: Split the claim into two. (a) The docs say TaskGroup is 'a more modern alternative to create_task()'. (b) The docs say TaskGroup 'provides stronger safety guarantees than gather ... will, while gather will not, cancel the remaining scheduled tasks'. In section 6, drop 'older tutorials ... show an older style' as a docs claim, or label it as the team's own observation.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md — Header Maturity paragraph; section 7 alternatives table (rows for plain gather, wait_for and TaskGroup); and interview.md Question 2, last bullet: These repeat the misattribution. The lesson says the docs describe TaskGroup as a more modern alternative with stronger safety guarantees than gather. The table says plain gather is 'older style (the docs call TaskGroup the more modern alternative)'. The docs only call TaskGroup a more modern alternative to create_task(). They do not call gather or wait_for an older style. FIX: Quote the two docs sentences separately and attach each to the right comparison. Remove the parenthesis '(the docs call TaskGroup the more modern alternative)' from the gather row. Say 'older tutorials use gather and wait_for' as the team's observation, not a docs statement.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/resources.md — Key fact 44 and the Setup facts line on asyncio_mode: It says the source 'recommends [auto] as the simplest default for asyncio-only projects'. The concepts page says auto mode is 'meant for projects that use asyncio as their only async library' and that it 'makes for the simplest test and fixture configuration and is the recommended default'. The sentence is close but merges two statements. The lesson section 6 copies it. FIX: Reword to the page's wording: auto mode is meant for projects that use asyncio as their only async library, and the page calls it 'the recommended default' that 'makes for the simplest test and fixture configuration'. Also add the page's line that unmarked tests and fixtures 'will not be handled by pytest-asyncio' in strict mode. That closes the 'Could not verify' item and lets lab step 13 be accurate.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md — Section 3.7, sentence 'If a task raises ValueError, then except ValueError around the TaskGroup does not match' (cited to asyncio-task): The cited page says only that exceptions are combined in an ExceptionGroup and raised. The 'does not match' consequence is the team's inference (resources fact 9 marks it with 'So'). The lesson attaches it to the page without that label. FIX: Add 'This follows from the rule above' or 'content-team inference', as the lesson already does elsewhere. Alternatively, cite the errors tutorial's `except*` section for how plain `except` and `except*` differ.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md — Section 3.6, failure rule, uses 'asyncio.CancelledError' before the line 'Cancelled means the task is stopped before it finishes': 'CancelledError' and 'cancelled' appear before the definition, one paragraph later. This breaks the 'no term before it is defined' rule slightly. FIX: Move the 'Cancelled means ...' definition above the failure-rule paragraph.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/review.md — Notes from the team (Researcher and Practice Builder entries): The notes are stale. They say 26 key facts and 6 resources, but resources.md has 28 key facts and 7 resources. They also say the `return` inside `except*` rule is not in resources.md, but it is now fact 28. FIX: Update the counts and drop the stale 'unverified return in except*' note. This is a bookkeeping item for the pipeline owner, not a learner-facing fault.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/resources.md with all 8 sections. It has 26 key facts, 3 reference code samples and 6 resources.

Could not verify:
- Whether Python 3.15.2 (shown on the docs pages) is the right version for learners to install; I did not open python.org downloads.
- `ExceptionGroup.subgroup()` and `split()` details, which are not on the tutorial page.
- A pytest-asyncio version on its docs site; the version comes from PyPI only.
- The status of the `asyncio.TimeoutError` alias.
- Names from the 1.1 lesson, because no 1.1 `lesson.md` existed yet.

No note in "Notes for the content team" names topic 1.4.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/lesson.md

Missing from brief (flagged in lesson, not filled from docs):
- How to read individual exceptions out of an ExceptionGroup.
- Sourced definitions of coroutine, await, event loop (content-team wording used, labelled).
- Behaviour when asyncio.timeout fires around a TaskGroup.
- 1.1 lesson.md absent; names not aligned.

Unsure:
- Sample B shows a deliberately broken try mixing except/except*, then a nested fix. The "cannot mix" rule is not in the brief; I stated it uncited and marked it for lab verification. Reviewer may prefer removing the broken form.
- R1 wording copied from the 2.2 lesson, not JD.md.
- Practice Builder: Written in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.4-async-python/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from inputs:
- No code was run; all expected outputs and timings are stated as expectations.
- exercise.md warns that `return` inside `except*` may be a SyntaxError. That rule is not in resources.md; flagged as unverified, and the solution avoids depending on it.
- Exercise and lab use `if __name__ == "__main__":`, `sys.argv` and star-unpacking for `gather`, each explained in one line; none is in lesson.md.
- Exact asyncio debug-mode and strict-mode pytest wording is not in the brief; learner is told to read and record it.
