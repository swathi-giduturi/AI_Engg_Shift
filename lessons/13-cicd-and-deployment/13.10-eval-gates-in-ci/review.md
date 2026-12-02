# Review — 13.10 **New.** Evaluation gates in CI

## Current status (blocker fix round, 2026-11-27)

- Status: PASS
- Items closed in this round: 6
- Open items: 0 (Blockers: 0)
- New problems from the fixes: No contradictions of substance. I re-opened the GitHub troubleshooting page, and its third row matches the new wording exactly: "A job depends on a failed job" / "The dependent job is skipped and may not block merging" / "Use `always()` with `needs` for required checks that depend on other jobs."

Three small wording slips (Minor, optional):
(a) resources.md line 277: the 7b heading still says "none of this is stated by a source", but the bullet under it (line 279) now cites documented fact 30b. Suggest changing the heading to "(team design, except where a fact number is cited)".
(b) lesson.md line 288 (section 4b): says the pattern is "built from the two documented behaviours in section 3.5", but the 3.5 table now has three rows. Suggest changing it to "the documented behaviours".
(c) resources.md line 46: fact 30b comes after fact 31. Suggest moving it to just after fact 30. This is cosmetic.

Per-item check:
1. lab.md now has a single Step 16b (line 787). It gives no interval digits, and the "too few for BCa" claim is gone. Closed.
2. lab.md Step 17 item 5 (line 841) and lesson.md 4b step 5 (line 294) now require both `unit-tests` and `eval`, with the `gate-status` alternative. A failing-unit-test merge check was added (lab line 842, lesson 4b step 7). Closed.
3. resources.md: fact 30b added with both quotes and the URL, section 8 (line 332) corrected, and 7b now cites 30b. Closed.
4. lesson.md: third row added to the 3.5 table, 4b step 6 rewritten as the documented fix, Sample 4 bullet (line 521) updated, and the "not verified" item revised (line 1112). Closed.
5. solution.md Fault 2 Proof (line 235) and interview.md lines 103 and 105 now quote the page. Closed.
6. lesson.md line 133 now has the forward pointer for power and effect size. Closed.

Links checked: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks — matched.

### Open items

None.

## History
### Deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 6 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 18 run, 11 passed, 0 reported failures before fixes; not run: Five blocks need scipy, which is not in the venv, so only py_compile ran: B01 (lesson.md:544), B05 (lab.md:416), B06 (lab.md:450), B13 (exercise.md:273, pytest) and B15 (solution.md:296). One block is LIVE (paid Batch API, lesson.md:742), so only py_compile ran. B11 (lab.md:678) is a two-line fragment, so it was skipped after py_compile showed IndentationError. The three intended-failure debug blocks (F1 debug.md:13, F2 debug.md:61, F3 solution.md:272) failed as their text describes, which counts as PASS. The F3 mirror test was not re-run against the fixed gate. B14 ran against the solution's drift YAML, not the learner's file. Results are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/results13_10.json. Section "## Deepening run (2026-11-27)" appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.10-eval-gates-in-ci/code-check.md.
- Links checked: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/collaborating-on-repositories-with-code-quality-features/troubleshooting-required-status-checks: matched. The path-skipped workflow stays Pending and blocks; a job skipped by a conditional reports Success; the page says 'Avoid requiring workflows that can be skipped'; and the same-name rule is there. The page also documents the dependency-skip case and the always()-with-needs fix, which the topic says is unverified. https://www.anthropic.com/research/statistical-approach-to-model-evals: matched. The page has the five recommendations, the 1.96 x SEM rule, clustered errors 'over three times as large', correlations of 0.3 to 0.7, and the 3-percentage-point example, and it gives no binary SEM formula, as the lesson says. https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html: matched. The signature, the methods 'percentile', 'basic' and 'bca' with the default written 'BCa', the DegenerateDataWarning and NaN case, the (data,) sequence and the ConfidenceInterval(low, high) output all match.

### Open items

1. [Blocker] lab.md — Step 16b appears twice (lines 787-827 and 830-872); the second copy, expected-output block at lines 859-865 and the 'Why' bullet at line 869: The step is duplicated. The second copy gives an expected bootstrap result, 'ConfidenceInterval(low=0.6..., high=0.9...)', that no source supports and that nobody ran. It contradicts lesson 3.9b line 168 ('No expected digits are given, because none were verified') and the first copy of 16b ('no expected digits are given'). It is also probably wrong. With the data [1,1,0.67,1,0.33], about 7.8 percent of resamples are all 1.0, so the upper bound is likely 1.0, not 0.9. The same copy also says 'five tasks are too few for the default BCa method', which the SciPy page does not say. The page only describes the degenerate, all-identical case. FIX: Delete the second Step 16b block (lines 830-872) and keep the first. If the 'mean: 0.8' print is useful, move it into the first block, but give no interval digits.
2. [Should fix] lab.md — Step 17, item 5 ('add the `eval` check'), plus lesson.md 4b step 5: The lab makes only `eval` a required check. The troubleshooting page (re-opened in this review) says that when a needed job fails, 'The dependent job is skipped and may not block merging.' So in the lab's real-repository flow, a failing `unit-tests` job skips `eval`, and the merge may not be blocked. Lesson Sample 4 says to 'require unit-tests as well', but the lab step and section 4b step 5 tell the learner to require only `eval`. The parts of the topic contradict each other, and the gap is a safety problem. FIX: In lab step 17 item 5 and lesson 4b step 5, require `unit-tests` as well as `eval`, or require a single `gate-status` job that uses `needs: [unit-tests, eval]` and `if: always()`. Add a lab check: push a failing unit test and confirm the merge is blocked.
3. [Should fix] resources.md — Key fact 30 (section 1b); section 8 line 331; section 7b first bullet: Fact 30 leaves out a row that the troubleshooting page does contain. The page says a job skipped because a job in its `needs` failed 'is skipped and may not block merging', and gives the fix 'Use `always()` with `needs` for required checks that depend on other jobs.' The brief and section 7b call the `always()` pattern team design, and section 8 implies the dependency case is unknown, but the cited page documents both. FIX: Add a key fact 30b that quotes both sentences with the troubleshooting URL. Remove the dependency case from 'Could not verify'. In 7b, cite fact 30b for the `gate-status` / `always()` pattern.
4. [Should fix] lesson.md — Section 3.5 table (lines 80-83); 4b step 6 (line 294); Sample 4 bullet on unit-tests (line 519); 'Not verified' list lines 1110-1111: The lesson says the `always()` form is 'from the team design, not from a page I read' and that how a skipped-because-dependency-failed job counts for a required check is 'not confirmed'. Both are documented on the troubleshooting page the lesson already cites. The 3.5 table also leaves out this third case, which is the one that matters for the `needs: [changes, unit-tests]` design. FIX: Add a third row to the 3.5 table: a job skipped because a needed job failed may not block merging, and the docs' fix is `always()` with `needs`. Cite the troubleshooting page. Rewrite 4b step 6 as the documented fix, not an optional team idea. Update line 519, and remove the item from lines 1110-1111.
5. [Should fix] solution.md, interview.md — solution.md Fault 2 'Proof' (line 235); interview.md lines 103 and 105: Both files repeat that the dependency-skip behaviour is 'not confirmed by the sources' and call `gate-status` with `if: always()` 'team design'. The troubleshooting page documents both, so these files now disagree with the corrected source. FIX: Change both to say: the docs say the dependent job 'may not block merging', so use `always()` with `needs` on the required check, or require `unit-tests` too. Cite the troubleshooting page.
6. [Minor] lesson.md — Section 3.9, point 5 (line 132) and the binomtest paragraph (line 136): Section 3.9 uses 'statistical power', 'effect size' and 'p-value' before they are defined. The definitions come later, in the 3.9b word list. Line 136 points forward for p-value, but point 5 has no pointer for power or effect size. FIX: In point 5, add '(power and effect size are defined in the word list in 3.9b)', or move the 3.9b word list to the start of section 3.9.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.10-eval-gates-in-ci/resources.md. Added key facts 28-60 in sections 1b-1i, plus setup, three reference samples, versions, six resource rows, maturity notes, advice (7b) and unverified items. Every added heading carries "(added 2026-11, deepening)". Nothing was run.

Corrections: fact 16 (a path-skipped workflow leaves the check Pending; only a job skipped by `if` reports Success), the paths-filter advice in section 7, and the job timeout item in section 8 (default 360).

Audit bullets:
- Paths-filter defect: VERIFIED
- Drift tracking: PARTLY (schedule mechanism only)
- Statistics: PARTLY (no pass@k estimator, no Wilson on SciPy page)
- Cost/latency gating: PARTLY
- LLM-judge/grader drift: PARTLY (grading-tips section unread)
- PR comments: PARTLY (github-script step syntax unconfirmed)
- Baseline-refresh workflow: NOT VERIFIED (my advice only)
- Record-and-replay: PARTLY (VCR.py only; SDK interception is my inference)
- Batch API: VERIFIED (agent-run batching: no source)
- Eval frameworks: VERIFIED (promptfoo, Inspect, Braintrust)
- Noise tolerance method: PARTLY
- Job timeout: VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.10-eval-gates-in-ci/. Every added heading is marked "(added 2026-11, deepening)".

Closed:
- Paths-filter defect: corrected in 3.5, the diagram, step 2, Sample 4 (new `changes` job plus job-level `if`), planted-test step 5, mistakes 5 and 13, and the cheatsheet.
- Drift tracking and baseline refresh (Samples 7b and 7c).
- Statistics: 3.8 (pass@k vs pass^k), 3.9 (SEM, intervals, tolerance method), Sample 5 (per-task strict check).
- Cost, latency and error-subtype gating: 3.11 and Sample 6.
- Judge graders and drift: 3.12.
- PR comments and job permissions: Sample 7a and section 4b.
- Cache and replay: Sample 8.
- Batch API: Sample 9.
- Frameworks: new section 7b (promptfoo, Inspect, Braintrust).
- Job-level `timeout-minutes`.
- Also added: eval saturation (3.14), mistakes 14 to 22, and explain-it-back prompts 4 to 6.

Code-check defect fixed: Sample 1 was an unindented fragment that failed to compile and was missing the `Path` import.

Unverified (listed in the lesson):
- The `changes` pattern is untested.
- `$GITHUB_OUTPUT`, `fetch-depth`, `always()` and the github-script step shape come from general practice, not the brief.
- SciPy interval field names `.low` and `.high`.
- No pass@k estimator, binary SEM formula or Wilson source was found.

Not editable by me:
- lab.md, solution.md, exercise.md and debug.md still use the `paths` trigger, which now contradicts the lesson.
- solution.md has a wording slip about the mirror test.
- Practice Builder: 13.10 practice set deepened. All edits are in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.10-eval-gates-in-ci/. No code was run, and expected outputs were traced by hand.

Files changed: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md. lesson.md and resources.md were not touched.

- **Lab:** new offline steps 11-16 (per-task strict check and exact interval, cost and error-subtype checks with an SDK stand-in, tolerance from synthetic runs, cache, batch matching by `custom_id`, `changes` filter and drift workflow). The old step 11 is now step 17.
- **Exercise:** new Parts C (`gate_extra.py` with a checker), D (drift workflow with a checker) and E (written answers).
- **Debug:** fault 4, a `paths` filter plus a required check, leaves a docs-only PR Pending.
- **Quiz:** questions 11-16.
- **Interview:** senior questions 6-9.
- **Rubric:** matching items.

Not verifiable: the `.low`/`.high` field names, `github.event_name` handling for manual runs, `$GITHUB_OUTPUT` and `fetch-depth: 0`. The lesson's Sample 4 would skip the eval on a manual run; I added an `||` condition in my files and did not edit lesson.md.


- Status: PASS with minor items
- Review rounds: 2
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/api/rate-limits matched: tier caps $500/$1,000/$200,000; HTTP 400 invalid_request_error with both the organisation and the workspace message text; HTTP 429 enforced_spend_limit_reached with no retry-after and the retry quote; 'If not set, workspace limits match the organization's limit'. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents matched: CI/CD 'first line of defense', 'nearly 100% pass rate', backsliding, 'baselines and regression tests for free', 'static bank of tasks', noise quote, production-parity wording, and the page does not use the word 'gating'. https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches matched: 'all required status checks must pass before collaborators can merge'; successful, skipped or neutral; 'make sure that job names are unique across all workflows'.

## Open items

1. [Minor] solution.md — Part 2, 'The new test for step 4 of the task': The test is named `test_second_task_has_no_records_blocks`, but the records it builds contain only `status` trials. That means the first task (`order-number`) is the missing one. The prose under it says the same. The name contradicts the test body and debug.md step 4. FIX: Rename the test to `test_first_task_has_no_records_blocks` (or `test_order_number_missing_blocks`).
2. [Minor] lab.md — Top COST WARNING box: The box says 'The content team did not measure token use or check current prices'. But resources.md fact 26 and lesson Sample 3 quote current prices from the pricing page. Only the token use was not measured. FIX: Change the sentence to 'The content team did not measure token use, so we cannot give you a real figure; prices are from the pricing page in resources.md.'
3. [Minor] lab.md — Step 4, 'You should see': Question 2 asks how many of the 10 pushes the `paths` filter skips (4 docs-only) and how many the concurrency group cancels. The expected answer gives no numbers for either, so a learner working alone cannot check that part. FIX: Add the expected answers: 4 skipped, so 6 runs (about $0.054 hypothetical). For two pushes within a minute, the older run is cancelled, but anything it already spent is still billed.
4. [Minor] debug.md — Symptom 3, last sentence: 'Add the last test in `test_gate.py` (it is already in the file)' contradicts itself. The learner cannot tell whether to add anything. FIX: Change it to 'The last test in `test_gate.py`, `test_run_stopped_after_first_task_blocks`, reproduces this. Run `pytest`: it fails.'

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.10-eval-gates-in-ci/resources.md with all 8 sections and 27 key facts. TOPICS.md notes for 13.10 (cost warning, push approval, fallback starter) are applied.

Could not verify:
- Job-level `timeout-minutes`: not found in the workflow-syntax text I read, so only the step-level one is cited.
- `actions/checkout` and `actions/setup-python` version tags.
- GitHub runner pricing.
- Any documented gating threshold method: the Anthropic article does not give one, so the tolerance advice is marked as team advice.
- No code was run.
- Lesson Builder: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.10-eval-gates-in-ci/lesson.md (all 10 sections; cost warning, approval note, local-only and zero-cost routes, fallback stub included).

Missing from the brief (listed in the lesson): job-level timeout-minutes, checkout/setup-python tags, runner pricing, any threshold method (the tolerance is team advice), exact Console workspace-limit text.

Unsure: the Sample 3 token counts are invented practice numbers and are labelled as such. The "fork PR with empty key fails" claim is marked as inference. No code was run.

- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.10-eval-gates-in-ci/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- The cost warning, spend limit, approval gates, local-only route and zero-cost route from the TOPICS.md notes are covered.
- The debug task plants the lesson's mistakes 1, 4 and 6.
- Nothing was run. Action version tags and the SDK are as unverified as in resources.md.
- No real token or price figures exist, so the lab gives no cost number. It points to the lesson's invented Sample 3 arithmetic and asks the learner to measure their own.
- The 9.3 harness was only partly consulted; the lab assumes `harness.py` as in lesson.md.
